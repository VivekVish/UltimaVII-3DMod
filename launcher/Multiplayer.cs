using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography.X509Certificates;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

// The WebView2 and DirectX bridges both pass local JSON commands to this
// service. Only the host owns the roster. Guests can send input and voice,
// never a world update or a launcher command.
internal sealed class Multiplayer : IDisposable
{
    private readonly Action<string> emit;
    private readonly IPEndPoint bind;
    private readonly byte[] profile;
    private readonly object gate = new object();
    private Session session;
    private bool disposed;

    internal Multiplayer(Action<string> emit) : this(emit, new IPEndPoint(IPAddress.Any, 25937)) { }

    internal Multiplayer(Action<string> emit, IPEndPoint bind)
    {
        this.emit = emit;
        this.bind = bind;
        profile = IPAddress.IsLoopback(bind.Address) ? Guid.NewGuid().ToByteArray() : LocalProfile();
    }

    // A local random identifier survives save restores, room changes and
    // renderer switches. Neither a Windows user name nor a machine ID is used.
    private static byte[] LocalProfile()
    {
        var id = Guid.NewGuid();
        try
        {
            var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "UltimaVII-3DMod");
            Directory.CreateDirectory(dir);
            var file = Path.Combine(dir, "player-id.txt");
            if (!File.Exists(file))
            {
                using (var stream = new FileStream(file, FileMode.CreateNew, FileAccess.Write))
                using (var writer = new StreamWriter(stream)) writer.Write(id.ToString("N"));
            }
            Guid saved;
            if (Guid.TryParseExact(File.ReadAllText(file), "N", out saved)) id = saved;
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        return id.ToByteArray();
    }

    private sealed class Command
    {
        public string type { get; set; }
        public string name { get; set; }
        public string address { get; set; }
        public bool relay { get; set; }
        public string password { get; set; }
        public bool? voice { get; set; }
        public bool? enabled { get; set; }
        public string data { get; set; }
        public int? slot { get; set; }
    }

    internal static string PlayerName(string name)
    {
        if (String.IsNullOrWhiteSpace(name) || !Regex.IsMatch(name, @"\A[ -~]{1,24}\z"))
            throw new MultiplayerLink.RoomError("Use 1 to 24 printable English characters for your name.");
        return name.Trim();
    }

    private static JavaScriptSerializer Json()
    {
        return new JavaScriptSerializer { MaxJsonLength = 6 * MultiplayerLink.MaxState + 1024, RecursionLimit = 8 };
    }

    internal void Handle(string json)
    {
        lock (gate)
        {
            if (disposed) return;
            try
            {
                var command = Json().Deserialize<Command>(json);
                switch (command.type)
                {
                    case "host":
                    case "join":
                        if (session != null) session.Close(null);
                        session = new Session(emit, command, bind, profile);
                        break;
                    case "leave":
                        if (session != null) session.Close("");
                        session = null;
                        break;
                    default:
                        if (session != null) session.Command(command);
                        break;
                }
            }
            catch (Exception e)
            {
                if (session != null) session.Close(null);
                session = null;
                emit(Json().Serialize(new { type = "closed", message = e is MultiplayerLink.RoomError ?
                    e.Message : "Cannot start or update multiplayer. Check your settings." }));
            }
        }
    }

    public void Dispose()
    {
        lock (gate)
        {
            disposed = true;
            if (session != null) session.Close(null);
            session = null;
        }
    }

    private sealed class Player
    {
        public int slot;
        public string name;
        public bool voice;
        public string identity;
    }

    private sealed class Session
    {
        private readonly Action<string> emit;
        private readonly object sync = new object();
        private readonly bool hosting;
        private readonly byte[] profile;
        private readonly MultiplayerRelay relay;
        private readonly int port;
        private readonly Player self;
        private readonly Player[] players = new Player[4];
        private readonly MultiplayerLink[] links = new MultiplayerLink[4];
        private readonly HashSet<MultiplayerLink> connecting = new HashSet<MultiplayerLink>();
        private TcpListener listener;
        private MultiplayerVoice audio;
        private string address;
        private bool closed;

        internal Session(Action<string> emit, Command command, IPEndPoint bind, byte[] profile)
        {
            this.emit = emit;
            this.profile = profile;
            hosting = command.type == "host";
            port = bind.Port;
            self = new Player { name = PlayerName(command.name), slot = hosting ? 0 : -1, voice = command.voice ?? true };
            string password = command.password;
            // Only an explicit empty string opens a game without a password.
            if (password == null || password.Length > 64)
                throw new MultiplayerLink.RoomError("Use a password of up to 64 characters.");
            if (command.relay)
            {
                relay = new MultiplayerRelay(hosting, command.address, IPAddress.IsLoopback(bind.Address));
                address = relay.Code;
                // Bind the password proof to this particular invitation.
                password = relay.Code + ":" + password;
            }
            if (hosting)
            {
                players[0] = self;
                new Thread(() => Listen(bind, password)) { IsBackground = true }.Start();
            }
            else
            {
                IPEndPoint endpoint = null;
                if (relay == null)
                {
                    IPAddress host;
                    if (!IPAddress.TryParse(command.address, out host) || host.AddressFamily != AddressFamily.InterNetwork ||
                        host.ToString() != command.address || IPAddress.IsLoopback(bind.Address) && !IPAddress.IsLoopback(host))
                        throw new MultiplayerLink.RoomError("Enter the host's IPv4 address, such as 192.168.1.20.");
                    address = host.ToString();
                    endpoint = new IPEndPoint(host, port);
                }
                new Thread(() => Join(endpoint, password)) { IsBackground = true }.Start();
            }
        }

        private void Join(IPEndPoint endpoint, string password)
        {
            TcpClient socket = null;
            try
            {
                socket = relay == null ? new TcpClient() : relay.Join();
                var link = new MultiplayerLink(socket);
                lock (sync)
                {
                    if (closed) { socket.Close(); return; }
                    links[0] = link;
                }
                Run(link, () =>
                {
                    link.Connect(endpoint, password, self.name, self.voice, profile);
                    password = null;
                });
            }
            catch (Exception)
            {
                if (socket != null) socket.Close();
                Close(relay != null ? "Cannot join. Check the game code, the host's connection and your internet connection." :
                    "Cannot connect to the host.");
            }
        }

        private static string LocalAddress(IPAddress bind)
        {
            if (!bind.Equals(IPAddress.Any)) return bind.ToString();
            try
            {
                return String.Join(", ", NetworkInterface.GetAllNetworkInterfaces()
                    .Where(n => n.OperationalStatus == OperationalStatus.Up)
                    .SelectMany(n => n.GetIPProperties().UnicastAddresses)
                    .Select(u => u.Address)
                    .Where(a => a.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(a))
                    .Select(a => a.ToString()).Distinct());
            }
            catch (NetworkInformationException) { return ""; }
        }

        private void Listen(IPEndPoint bind, string password)
        {
            try
            {
                using (var certificate = MultiplayerLink.Certificate())
                {
                    var proof = MultiplayerLink.Proof(password, certificate);
                    password = null;
                    if (relay != null)
                    {
                        relay.Listen(() => { lock (sync) if (!closed) Publish(); },
                            client => Accept(client, certificate, proof),
                            message =>
                            {
                                lock (sync) if (!closed) emit(Json().Serialize(new { type = "relayStatus", message }));
                            });
                        return;
                    }
                    string lan = LocalAddress(bind.Address);
                    lock (sync)
                    {
                        if (closed) return;
                        listener = new TcpListener(bind);
                        listener.Start(8);
                        address = lan;
                        Publish();
                    }
                    while (true)
                    {
                        TcpClient client;
                        try { client = listener.AcceptTcpClient(); }
                        catch (SocketException e)
                        {
                            if (e.SocketErrorCode == SocketError.ConnectionReset ||
                                e.SocketErrorCode == SocketError.ConnectionAborted) continue;
                            throw;
                        }
                        Accept(client, certificate, proof);
                    }
                }
            }
            catch (MultiplayerLink.RoomError e) { Close(e.Message); }
            catch (Exception) { Close(relay != null ? "Cannot start an online game." :
                "Cannot host. Check that TCP port " + bind.Port + " is available."); }
        }

        private void Accept(TcpClient client, X509Certificate2 certificate, byte[] proof)
        {
            lock (sync)
            {
                if (closed || connecting.Count >= 6) { client.Close(); return; }
                MultiplayerLink link;
                try { link = new MultiplayerLink(client); }
                catch (SocketException) { client.Close(); return; }
                connecting.Add(link);
                new Thread(() => Run(link, () =>
                {
                    link.Accept(certificate, proof, profile);
                    if (!Admit(link))
                    {
                        link.RejectFull();
                        throw new IOException();
                    }
                })) { IsBackground = true }.Start();
            }
        }

        private bool Admit(MultiplayerLink link)
        {
            lock (sync)
            {
                if (closed) throw new IOException();
                int slot = Array.IndexOf(players, null);
                if (slot < 1) return false;
                connecting.Remove(link);
                link.Slot = slot;
                links[slot] = link;
                players[slot] = new Player { slot = slot, name = link.Name, voice = link.Speaking,
                    identity = players.Any(p => p != null && p.identity == link.Identity)
                        ? Guid.NewGuid().ToString("N") : link.Identity };
                Publish();
                return true;
            }
        }

        private void Run(MultiplayerLink link, Action authenticate)
        {
            string error = null;
            try
            {
                link.Run(hosting, authenticate, (kind, data) => Receive(link, kind, data));
            }
            catch (MultiplayerLink.RoomError e) { error = e.Message; }
            catch (Exception) { } // A transport or protocol failure closes only this connection.
            finally
            {
                link.Dispose();
                lock (sync)
                {
                    connecting.Remove(link);
                    if (!closed && !hosting)
                        Close(error ?? (self.slot >= 0 ? "Disconnected from the host." :
                            relay != null ? "Cannot reach the host. Check the game code and try again." :
                            "Cannot reach the host. Check the IP address and TCP port " + port + "."));
                    else if (!closed && link.Slot > 0)
                    {
                        links[link.Slot] = null;
                        players[link.Slot] = null;
                        Publish();
                    }
                }
            }
        }

        // Binary roster is small and bounded. Never deserialize JSON from
        // the network into application objects or forward it as a command.
        private void Publish()
        {
            var members = players.Where(p => p != null).ToArray();
            if (hosting)
            {
                using (var stream = new MemoryStream())
                using (var writer = new BinaryWriter(stream, MultiplayerLink.Utf8))
                {
                    writer.Write((byte)0);
                    foreach (var member in members)
                    {
                        writer.Write((byte)member.slot);
                        writer.Write((byte)member.name.Length);
                        writer.Write(MultiplayerLink.Utf8.GetBytes(member.name));
                        writer.Write(member.voice);
                    }
                    foreach (var peer in links)
                    {
                        if (peer == null) continue;
                        byte[] data = stream.ToArray();
                        data[0] = (byte)peer.Slot;
                        peer.Send(new MultiplayerLink.Frame(MultiplayerLink.Room, data));
                    }
                }
            }
            emit(Json().Serialize(new { type = "room", slot = self.slot, relay = relay != null, address, players = members }));
            UpdateAudio();
        }

        private void ReadRoster(byte[] data)
        {
            using (var stream = new MemoryStream(data))
            using (var reader = new BinaryReader(stream, MultiplayerLink.Utf8))
            {
                int slot = reader.ReadByte();
                if (slot < 1 || slot > 3 || self.slot >= 0 && self.slot != slot) throw new InvalidDataException();
                Array.Clear(players, 0, players.Length);
                while (stream.Position < stream.Length)
                {
                    int i = reader.ReadByte();
                    if (i > 3 || players[i] != null) throw new InvalidDataException();
                    int size = reader.ReadByte();
                    if (size < 1 || size > 24) throw new InvalidDataException();
                    string name = PlayerName(MultiplayerLink.Utf8.GetString(reader.ReadBytes(size)));
                    players[i] = new Player { slot = i, name = name, voice = reader.ReadBoolean() };
                }
                if (players[0] == null || players[slot] == null) throw new InvalidDataException();
                self.slot = slot;
                players[slot] = self;
                Publish();
            }
        }

        internal void Command(Command command)
        {
            lock (sync)
            {
                if (closed || self.slot < 0) return;
                if (command.type == "voice" && command.enabled.HasValue)
                    SetVoice(command.enabled.Value);
                else if (!hosting && command.type == "input")
                {
                    byte[] data = MultiplayerLink.Utf8.GetBytes(command.data);
                    if (data.Length <= MultiplayerLink.MaxInput)
                        links[0].Send(new MultiplayerLink.Frame(MultiplayerLink.Input, data));
                }
                else if (hosting && command.type == "state")
                {
                    byte[] data = MultiplayerLink.Utf8.GetBytes(command.data);
                    if (data.Length > MultiplayerLink.MaxState)
                        throw new MultiplayerLink.RoomError("The scene is too large for multiplayer.");
                    var frame = new MultiplayerLink.Frame(MultiplayerLink.State, data);
                    foreach (var peer in links)
                        if (peer != null && (!command.slot.HasValue || peer.Slot == command.slot.Value)) peer.Send(frame);
                }
            }
        }

        private void Receive(MultiplayerLink link, byte kind, byte[] data)
        {
            lock (sync)
            {
                if (closed) return;
                if (kind == MultiplayerLink.Full) throw new MultiplayerLink.RoomError("Game full. Four players are already connected.");
                if (kind == MultiplayerLink.Room) ReadRoster(data);
                else if (self.slot < 0) throw new InvalidDataException();
                else if (kind == MultiplayerLink.State)
                    emit(Json().Serialize(new { type = "state", data = MultiplayerLink.Utf8.GetString(data) }));
                else if (kind == MultiplayerLink.Input)
                    emit(Json().Serialize(new { type = "input", slot = link.Slot, data = MultiplayerLink.Utf8.GetString(data) }));
                else if (kind == MultiplayerLink.Toggle)
                {
                    players[link.Slot].voice = data[0] == 1;
                    Publish();
                }
                else
                {
                    int source = kind - MultiplayerLink.Voice;
                    if (source == self.slot || hosting && source != link.Slot) throw new InvalidDataException();
                    if (players[source] == null || !players[source].voice) return;
                    if (audio != null) audio.Receive(source, data);
                    if (hosting) ForwardVoice(source, data);
                }
            }
        }

        private void SetVoice(bool enabled)
        {
            self.voice = enabled;
            if (!hosting) links[0].Send(new MultiplayerLink.Frame(MultiplayerLink.Toggle, new byte[] { (byte)(enabled ? 1 : 0) }));
            Publish();
        }

        private void ForwardVoice(int source, byte[] data)
        {
            var frame = new MultiplayerLink.Frame((byte)(MultiplayerLink.Voice + source), data);
            for (int i = 0; i < links.Length; ++i)
                if (links[i] != null && i != source && (!hosting || players[i].voice)) links[i].Send(frame);
        }

        private void UpdateAudio()
        {
            if (closed || !self.voice || !players.Any(p => p != null && p != self && p.voice))
            {
                var old = audio;
                audio = null;
                // The device thread can be in a callback waiting for sync.
                if (old != null) ThreadPool.QueueUserWorkItem(_ => old.Dispose());
            }
            else if (audio == null)
            {
                // Ignore delayed callbacks from a previous device, including
                // an error arriving just after the user turns voice off.
                MultiplayerVoice device = null;
                try
                {
                    audio = device = new MultiplayerVoice(packet =>
                    {
                        lock (sync) if (device != null && device == audio) ForwardVoice(self.slot, packet);
                    }, message =>
                    {
                        lock (sync) if (device != null && device == audio) VoiceFailed(message);
                    });
                }
                catch (Exception) { VoiceFailed("Cannot start voice chat. Check your audio devices."); }
            }
        }

        private void VoiceFailed(string message)
        {
            SetVoice(false);
            emit(Json().Serialize(new { type = "warning", message }));
        }

        internal void Close(string message)
        {
            lock (sync)
            {
                if (closed) return;
                closed = true;
                UpdateAudio();
                if (listener != null) listener.Stop();
                if (relay != null) relay.Dispose();
                foreach (var peer in connecting) peer.Close();
                foreach (var peer in links) if (peer != null) peer.Close();
                if (message != null) emit(Json().Serialize(new { type = "closed", message }));
            }
        }
    }
}
