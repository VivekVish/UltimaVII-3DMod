using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

// Only the pairing line uses the Magic Wormhole Transit Relay protocol.
// Once paired, the same end-to-end TLS link as a direct game takes over.
// https://github.com/magic-wormhole/magic-wormhole-transit-relay
internal sealed class MultiplayerRelay : IDisposable
{
    private const string Alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private readonly object gate = new object();
    private readonly string host;
    private readonly int port;
    private readonly byte[] request;
    private TcpClient pending;
    private bool stopped;
    internal readonly string Code;

    private static string NewCode()
    {
        var code = new StringBuilder(8);
        using (var random = RandomNumberGenerator.Create())
        {
            var bytes = new byte[16];
            while (code.Length < 8)
            {
                random.GetBytes(bytes);
                foreach (byte value in bytes)
                {
                    // Avoid favouring letters at the start of the alphabet.
                    if (value >= 256 / Alphabet.Length * Alphabet.Length) continue;
                    code.Append(Alphabet[value % Alphabet.Length]);
                    if (code.Length == 8) break;
                }
            }
        }
        return code.ToString();
    }

    internal MultiplayerRelay(bool hosting, string address, bool test)
    {
        var code = hosting ? NewCode() : (address ?? "").Replace("-", "").Replace(" ", "").ToUpperInvariant();
        if (code.Length != 8 || Array.Exists(code.ToCharArray(), c => Alphabet.IndexOf(c) < 0))
            throw new MultiplayerLink.RoomError("Enter the eight characters of the game code.");
        Code = code.Insert(4, "-");
        string token;
        using (var sha = SHA256.Create())
            token = BitConverter.ToString(sha.ComputeHash(Encoding.ASCII.GetBytes("UltimaVII-3DMod/transit/v1/" + code)))
                .Replace("-", "").ToLowerInvariant();
        // All guests use the same side so concurrent joiners cannot match
        // each other while the host is opening the next waiting connection.
        request = Encoding.ASCII.GetBytes("please relay " + token + " for side " +
            (hosting ? "0000000000000001" : "0000000000000002") + "\n");

        var server = Environment.GetEnvironmentVariable("U7_TRANSIT_RELAY");
        if (String.IsNullOrWhiteSpace(server)) server = "transit.magic-wormhole.io:4001";
        int split = server.LastIndexOf(':');
        if (split < 1 || !Int32.TryParse(server.Substring(split + 1), out port) || port < 1 || port > 65535 ||
            Uri.CheckHostName(server.Substring(0, split)) == UriHostNameType.Unknown)
            throw new MultiplayerLink.RoomError("Set U7_TRANSIT_RELAY to a relay hostname and port, such as localhost:4001.");
        host = server.Substring(0, split).Trim('[', ']');
        if (test && host != "127.0.0.1")
            throw new MultiplayerLink.RoomError("Multiplayer tests can only use a loopback relay.");
    }

    private TcpClient Pair(Action registered, int timeout)
    {
        var client = new TcpClient(host.Contains(":") ? AddressFamily.InterNetworkV6 : AddressFamily.InterNetwork);
        bool paired = false;
        try
        {
            lock (gate)
            {
                if (stopped) throw new ObjectDisposedException("MultiplayerRelay");
                pending = client;
            }
            if (!client.ConnectAsync(host, port).Wait(8000)) throw new TimeoutException();
            client.SendTimeout = 8000;
            client.ReceiveTimeout = timeout;
            // Detect a lost route while waiting for someone to join. There
            // is no application keepalive until both sides have paired.
            if (registered != null)
            {
                var keepAlive = new byte[12];
                Buffer.BlockCopy(new uint[] { 1, 45000, 5000 }, 0, keepAlive, 0, keepAlive.Length);
                client.Client.IOControl(IOControlCode.KeepAliveValues, keepAlive, null);
            }
            var stream = client.GetStream();
            stream.Write(request, 0, request.Length);
            if (registered != null) registered();
            // Leave any following TLS bytes in the socket, even if they
            // arrived in the same packet as the relay's acknowledgement.
            int first = stream.ReadByte();
            if (first < 0) throw new EndOfStreamException();
            if (first != 'o' || stream.ReadByte() != 'k' || stream.ReadByte() != '\n')
                throw new InvalidDataException();
            paired = true;
            return client;
        }
        finally
        {
            lock (gate) pending = null;
            if (!paired) client.Close();
        }
    }

    private bool Pause(int milliseconds)
    {
        lock (gate)
        {
            if (!stopped) Monitor.Wait(gate, milliseconds);
            return !stopped;
        }
    }

    internal TcpClient Join()
    {
        // Transit discards redundant same-side requests when the host
        // arrives. Allow simultaneous guests to queue again in that case.
        var clock = Stopwatch.StartNew();
        var jitter = new Random(Guid.NewGuid().GetHashCode());
        for (int attempt = 0; ; ++attempt)
        {
            int left = 12000 - (int)clock.ElapsedMilliseconds;
            if (left <= 0) throw new TimeoutException();
            try { return Pair(null, left); }
            catch (IOException e)
            {
                var socket = e.InnerException as SocketException;
                if (attempt >= 3 || !(e is EndOfStreamException || socket != null &&
                    socket.SocketErrorCode == SocketError.ConnectionReset) || !Pause(jitter.Next(200, 650))) throw;
            }
        }
    }

    internal void Listen(Action started, Action<TcpClient> accept, Action<string> status)
    {
        bool ready = false, retrying = false;
        int failures = 0;
        while (true)
        {
            TcpClient client;
            var clock = Stopwatch.StartNew();
            try
            {
                client = Pair(() =>
                {
                    if (!ready) started();
                    else if (retrying) status("");
                    ready = true;
                    retrying = false;
                }, 0);
            }
            catch (Exception)
            {
                if (!ready) throw new MultiplayerLink.RoomError("Cannot reach the game relay. Check your connection or try a direct game.");
                // An idle waiting socket can expire. Keep admitted guests
                // connected while reopening just this one invitation.
                if (clock.ElapsedMilliseconds >= 30000) failures = 0;
                if (failures > 0 && !retrying)
                {
                    status("The game relay is unavailable. Retrying new invitations...");
                    retrying = true;
                }
                if (!Pause(Math.Min(30000, 1000 << Math.Min(failures++, 5)))) return;
                continue;
            }
            failures = 0;
            accept(client);
        }
    }

    public void Dispose()
    {
        lock (gate)
        {
            stopped = true;
            if (pending != null) pending.Close();
            Monitor.PulseAll(gate);
        }
    }
}
