using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Threading;

// One authenticated TCP stream per guest. No incoming frame can name a
// destination, select a command on the local bridge or claim another slot.
internal sealed class MultiplayerLink : IDisposable
{
    internal const int MaxState = 12 * 1024 * 1024, MaxInput = 1024;
    internal const byte Ping = 0, Room = 1, Input = 2, State = 3, Toggle = 4, Full = 5, Voice = 8;
    internal static readonly Encoding Utf8 = new UTF8Encoding(false, true);
    private const int TimeoutMs = 20000;
    private const byte ProtocolVersion = 3;
    private readonly TcpClient client;
    private readonly Queue<Frame> pending = new Queue<Frame>();
    private SslStream tls;
    private int queuedBytes, queuedVoice;
    private bool closed;
    internal int Slot = -1;
    internal string Name;
    internal string Identity;
    internal bool Speaking;

    internal MultiplayerLink(TcpClient socket)
    {
        client = socket;
        client.NoDelay = true;
        client.SendTimeout = client.ReceiveTimeout = TimeoutMs;
    }

    // The Framework's SChannel server needs a Windows key handle. A temporary
    // PFX import supplies it without installing the cert or retaining its key.
    internal static X509Certificate2 Certificate()
    {
        using (var rsa = new RSACryptoServiceProvider(2048))
        {
            rsa.PersistKeyInCsp = false;
            var request = new CertificateRequest("CN=Ultima VII Multiplayer", rsa,
                HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
            var now = DateTimeOffset.UtcNow;
            using (var cert = request.CreateSelfSigned(now.AddMinutes(-5), now.AddDays(7)))
            {
                byte[] pfx = cert.Export(X509ContentType.Pfx);
                try { return new X509Certificate2(pfx); }
                finally { Array.Clear(pfx, 0, pfx.Length); }
            }
        }
    }

    // Room passwords are never written to the socket. The fresh TLS cert
    // salts PBKDF2. The host proves one half of the result inside TLS before
    // the guest sends the other half, binding both proofs to this cert.
    internal static byte[] Proof(string password, X509Certificate certificate)
    {
        using (var sha = SHA256.Create())
        using (var key = new Rfc2898DeriveBytes(password, sha.ComputeHash(certificate.GetRawCertData()),
            210000, HashAlgorithmName.SHA512)) return key.GetBytes(64);
    }

    private bool Verify(byte[] proof, int offset)
    {
        var received = Read(32);
        int difference = 0;
        for (int i = 0; i < 32; ++i) difference |= received[i] ^ proof[i + offset];
        return difference == 0;
    }

    internal void Accept(X509Certificate2 certificate, byte[] proof, byte[] profile)
    {
        tls = new SslStream(client.GetStream());
        tls.AuthenticateAsServer(certificate, false, SslProtocols.Tls12, false);
        tls.WriteByte(ProtocolVersion);
        tls.Write(proof, 0, 32);
        if (!Verify(proof, 32)) throw new AuthenticationException();
        // Only exchange a host-specific pack tag after authenticating.
        // The local profile itself never leaves either player's machine.
        using (var sha = SHA256.Create()) tls.Write(sha.ComputeHash(profile), 0, 16);
        Identity = new Guid(Read(16)).ToString("N");
        int size = tls.ReadByte();
        if (size < 1 || size > 24) throw new InvalidDataException();
        Name = Multiplayer.PlayerName(Utf8.GetString(Read(size)));
        Speaking = Read(1)[0] == 1;
    }

    internal void Connect(IPEndPoint endpoint, string password, string name, bool voice, byte[] profile)
    {
        if (endpoint != null) client.Connect(endpoint); // Relay sockets are already paired.
        // No public CA or server name is needed. Provisionally accept a
        // self-signed cert, then require its password proof before sending
        // even the player name. Open rooms have no identity guarantee.
        tls = new SslStream(client.GetStream(), false, (sender, cert, chain, errors) => cert != null);
        tls.AuthenticateAsClient("UltimaVII", null, SslProtocols.Tls12, false);
        if (tls.ReadByte() != ProtocolVersion) throw new RoomError("Use the same mod version as the host.");
        byte[] proof = Proof(password, tls.RemoteCertificate);
        if (!Verify(proof, 0)) throw new RoomError("Incorrect password. Check the invitation and password.");
        tls.Write(proof, 32, 32);
        using (var hash = new HMACSHA256(profile)) tls.Write(hash.ComputeHash(Read(16)), 0, 16);
        var bytes = Utf8.GetBytes(name);
        tls.WriteByte((byte)bytes.Length);
        tls.Write(bytes, 0, bytes.Length);
        tls.WriteByte((byte)(voice ? 1 : 0));
    }

    internal sealed class RoomError : Exception
    {
        internal RoomError(string message) : base(message) { }
    }

    internal void RejectFull()
    {
        var full = new Frame(Full, new byte[0]).Bytes;
        tls.Write(full, 0, full.Length);
    }

    // A broadcast is compressed once on a writer thread. No compression
    // work or socket writes happen on the renderer or microphone thread.
    internal sealed class Frame
    {
        internal readonly byte Kind;
        internal readonly int Size;
        private readonly Lazy<byte[]> encoded;
        internal byte[] Bytes { get { return encoded.Value; } }

        internal Frame(byte kind, byte[] data)
        {
            Kind = kind;
            Size = data.Length;
            encoded = new Lazy<byte[]>(() => Encode(kind, data));
        }

        private static byte[] Encode(byte kind, byte[] data)
        {
            using (var stream = new MemoryStream())
            {
                stream.Position = 5;
                if (kind == State)
                {
                    using (var zip = new DeflateStream(stream, CompressionLevel.Fastest, true))
                        zip.Write(data, 0, data.Length);
                }
                else stream.Write(data, 0, data.Length);
                var packet = stream.ToArray();
                packet[0] = kind;
                Buffer.BlockCopy(BitConverter.GetBytes(packet.Length - 5), 0, packet, 1, 4);
                return packet;
            }
        }
    }

    internal void Send(Frame frame)
    {
        lock (pending)
        {
            if (closed) return;
            // Drop stale speech on congestion. Game updates are ordered
            // deltas, so a stalled client must reconnect for a fresh scene.
            if (frame.Kind >= Voice && queuedVoice >= 12) return;
            if (pending.Count >= 256 || queuedBytes + frame.Size > 2 * MaxState)
            {
                Close();
                return;
            }
            if (frame.Kind >= Voice) ++queuedVoice;
            queuedBytes += frame.Size;
            pending.Enqueue(frame);
            Monitor.Pulse(pending);
        }
    }

    private void WriteLoop()
    {
        var ping = new Frame(Ping, new byte[0]);
        try
        {
            while (true)
            {
                Frame frame;
                lock (pending)
                {
                    if (pending.Count == 0 && !closed) Monitor.Wait(pending, 4000);
                    if (closed) return;
                    frame = pending.Count == 0 ? ping : pending.Dequeue();
                    if (frame.Kind >= Voice) --queuedVoice;
                    queuedBytes -= frame.Size;
                }
                var bytes = frame.Bytes;
                tls.Write(bytes, 0, bytes.Length);
            }
        }
        catch (Exception) { Close(); }
    }

    private byte[] Read(int size)
    {
        byte[] data = new byte[size];
        for (int offset = 0; offset < size;)
        {
            int count = tls.Read(data, offset, size - offset);
            if (count == 0) throw new EndOfStreamException();
            offset += count;
        }
        return data;
    }

    private static byte[] Inflate(byte[] data)
    {
        using (var zip = new DeflateStream(new MemoryStream(data), CompressionMode.Decompress))
        using (var output = new MemoryStream())
        {
            byte[] buffer = new byte[16384];
            int count;
            while ((count = zip.Read(buffer, 0, buffer.Length)) > 0)
            {
                if (output.Length + count > MaxState) throw new InvalidDataException();
                output.Write(buffer, 0, count);
            }
            return output.ToArray();
        }
    }

    internal void Run(bool hosting, Action authenticate, Action<byte, byte[]> receive)
    {
        // Also impose an absolute deadline on authentication and on each
        // frame. A stream of partial reads must not reserve a slot forever.
        using (var deadline = new Timer(_ => Close(), null, TimeoutMs, Timeout.Infinite))
        {
            authenticate();
            new Thread(WriteLoop) { IsBackground = true }.Start();
            var clock = Stopwatch.StartNew();
            int packets = 0, bytes = 0, changes = 0, inputs = 0;
            while (true)
            {
                deadline.Change(TimeoutMs, Timeout.Infinite);
                var header = Read(5);
                byte kind = header[0];
                int length = BitConverter.ToInt32(header, 1);
                if (length < 0 || !(kind == Ping && length == 0 ||
                    kind >= Voice && kind < Voice + 4 && length == MultiplayerVoice.PacketSize ||
                    hosting && (kind == Input && length <= MaxInput || kind == Toggle && length == 1) ||
                    !hosting && (kind == State && length <= MaxState + 65536 ||
                        kind == Room && length <= 256 || kind == Full && length == 0)))
                    throw new InvalidDataException();
                if (clock.ElapsedMilliseconds >= 1000)
                {
                    clock.Restart();
                    packets = bytes = changes = inputs = 0;
                }
                if (++packets > 512 || kind == Toggle && ++changes > 12 || kind == Input && ++inputs > 180)
                    throw new InvalidDataException();
                if (kind == Ping) continue;
                var data = Read(length);
                if (kind == State) data = Inflate(data);
                bytes += data.Length;
                if (bytes > 3 * MaxState) throw new InvalidDataException();
                receive(kind, data);
            }
        }
    }

    internal void Close()
    {
        lock (pending)
        {
            if (closed) return;
            closed = true;
            pending.Clear();
            Monitor.Pulse(pending);
            // The reader, writer, deadline and local Leave can race here.
            // A failure during teardown must stay local to this socket.
            try { client.Close(); } catch (Exception) { }
        }
    }

    public void Dispose()
    {
        Close();
        try { if (tls != null) tls.Dispose(); } catch (Exception) { }
    }
}
