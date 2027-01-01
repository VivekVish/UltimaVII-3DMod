using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Threading;
using System.Web.Script.Serialization;

// Stand-in only for the local audio devices. The production network code
// uses real TLS sockets, including for relay between the three guests.
internal sealed class MultiplayerVoice : IDisposable
{
    internal const int PacketSize = 320;
    internal static readonly ConcurrentDictionary<MultiplayerVoice, bool> Devices =
        new ConcurrentDictionary<MultiplayerVoice, bool>();
    internal readonly ConcurrentQueue<int> Sources = new ConcurrentQueue<int>();
    internal readonly Action<byte[]> Send;
    internal readonly Action<string> Fail;

    internal MultiplayerVoice(Action<byte[]> send, Action<string> fail)
    {
        Send = send;
        Fail = fail;
        Devices.TryAdd(this, true);
    }

    internal void Receive(int slot, byte[] data)
    {
        if (data.Length == PacketSize && data[0] == 13) Sources.Enqueue(slot);
    }

    public void Dispose()
    {
        bool active;
        Devices.TryRemove(this, out active);
    }
}

internal static class MultiplayerTest
{
    private static IPEndPoint endpoint;

    private static void Check(bool valid, string message)
    {
        if (!valid) throw new Exception(message);
    }

    private sealed class Client : IDisposable
    {
        private readonly BlockingCollection<Dictionary<string, object>> events = new BlockingCollection<Dictionary<string, object>>();
        private readonly Multiplayer game;
        private readonly string name;
        private static JavaScriptSerializer Json() { return new JavaScriptSerializer { MaxJsonLength = 24 * 1024 * 1024 }; }

        internal Client(string name)
        {
            this.name = name;
            game = new Multiplayer(line => events.Add((Dictionary<string, object>)Json().DeserializeObject(line)), endpoint);
        }

        internal void Send(object message) { game.Handle(Json().Serialize(message)); }

        internal void Start(string password, bool? voice = null)
        {
            Send(new { type = name == "Host" ? "host" : "join", name, address = "127.0.0.1", password, voice });
        }

        internal Dictionary<string, object> Get(string type)
        {
            Dictionary<string, object> next;
            Check(events.TryTake(out next, 15000), name + " timed out waiting for " + type);
            Check((string)next["type"] == type, name + " wanted " + type + ", got " + next["type"]);
            return next;
        }

        internal void Room(int slot, params int[] slots)
        {
            var response = Get("room");
            var members = ((object[])response["players"]).Cast<Dictionary<string, object>>().ToArray();
            Check((int)response["slot"] == slot && (string)response["address"] == "127.0.0.1", "Wrong slot or address");
            Check(members.Select(x => (int)x["slot"]).SequenceEqual(slots), "Wrong roster");
            Check(members.Any(x => (int)x["slot"] == slot && (string)x["name"] == name), "Name missing from roster");
            Check(!response.ContainsKey("password"), "Roster leaked a password");
        }

        public void Dispose() { game.Dispose(); }
    }

    private static void Devices(int count)
    {
        Check(SpinWait.SpinUntil(() => MultiplayerVoice.Devices.Count == count, 3000), "Incorrect count of open microphones");
    }

    private static void Speak(params int[] expected)
    {
        Devices(expected.Length);
        var devices = MultiplayerVoice.Devices.Keys.ToArray();
        var packet = new byte[MultiplayerVoice.PacketSize];
        packet[0] = 13;
        foreach (var device in devices) device.Send(packet);
        Check(SpinWait.SpinUntil(() => devices.All(d => d.Sources.Count == expected.Length - 1), 3000), "Voice relay");
        var sources = devices.SelectMany(d => d.Sources).OrderBy(i => i);
        Check(sources.SequenceEqual(expected.SelectMany(i => Enumerable.Repeat(i, expected.Length - 1))), "Voice slots");
        foreach (var d in devices)
        {
            int id;
            while (d.Sources.TryDequeue(out id)) { }
        }
    }

    private static void Main()
    {
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        endpoint = (IPEndPoint)listener.LocalEndpoint;
        listener.Stop();
        using (var host = new Client("Host"))
        using (var first = new Client("A"))
        using (var second = new Client("B"))
        using (var third = new Client("C"))
        using (var fourth = new Client("D"))
        using (var stalled = new TcpClient())
        {
            const string key = "loopback only";
            host.Start(null);
            Check(((string)host.Get("closed")["message"]).Contains("password"), "A missing password should fail closed");
            host.Start(key);
            host.Room(0, 0);
            Devices(0);
            // Neither an interrupted TLS handshake nor a stalled one can
            // prevent real players from joining or fill a player slot.
            using (var canceled = new TcpClient()) canceled.Connect(endpoint);
            stalled.Connect(endpoint);
            first.Start("incorrect");
            Check(((string)first.Get("closed")["message"]).Contains("password"), "Incorrect password");
            Devices(0);
            first.Start(key, false);
            host.Room(0, 0, 1);
            first.Room(1, 0, 1);
            Devices(0);
            second.Start(key);
            host.Room(0, 0, 1, 2);
            first.Room(1, 0, 1, 2);
            second.Room(2, 0, 1, 2);
            Speak(0, 2);
            third.Start(key);
            host.Room(0, 0, 1, 2, 3);
            first.Room(1, 0, 1, 2, 3);
            second.Room(2, 0, 1, 2, 3);
            third.Room(3, 0, 1, 2, 3);
            Speak(0, 2, 3);
            fourth.Start(key);
            Check(((string)fourth.Get("closed")["message"]).Contains("full"), "Fifth player should be denied");
            Devices(3);
            var previous = MultiplayerVoice.Devices.Keys.ToArray();
            host.Send(new { type = "voice", enabled = false });
            host.Room(0, 0, 1, 2, 3);
            first.Room(1, 0, 1, 2, 3);
            second.Room(2, 0, 1, 2, 3);
            third.Room(3, 0, 1, 2, 3);
            Devices(2);
            var retired = previous.Except(MultiplayerVoice.Devices.Keys).Single();
            retired.Fail("Ignore a late callback");
            var late = new byte[MultiplayerVoice.PacketSize];
            late[0] = 13;
            retired.Send(late);
            Speak(2, 3);

            const string move = "{\"slot\":3,\"x\":42,\"y\":9,\"test\":\"\\u00e9\"}";
            first.Send(new { type = "state", data = "guest" });
            first.Send(new { type = "input", data = new string('x', 1025) });
            first.Send(new { type = "input", slot = 3, data = move });
            var input = host.Get("input");
            Check((int)input["slot"] == 1 && (string)input["data"] == move, "Only server-assigned slot is trusted");
            var world = new string('x', 3 * 1024 * 1024) + "\u00e9\r\n";
            host.Send(new { type = "state", slot = 2, data = world });
            host.Send(new { type = "state", data = "next" });
            Check((string)second.Get("state")["data"] == world, "Complete scene");
            foreach (var player in new[] { first, second, third })
                Check((string)player.Get("state")["data"] == "next", "State order and targeting");

            first.Send(new { type = "leave" });
            Check((string)first.Get("closed")["message"] == "", "Voluntary exit");
            host.Room(0, 0, 2, 3);
            second.Room(2, 0, 2, 3);
            third.Room(3, 0, 2, 3);
            fourth.Start(key, false);
            host.Room(0, 0, 1, 2, 3);
            fourth.Room(1, 0, 1, 2, 3);
            second.Room(2, 0, 1, 2, 3);
            third.Room(3, 0, 1, 2, 3);
            host.Send(new { type = "leave" });
            host.Get("closed");
            foreach (var player in new[] { second, third, fourth }) player.Get("closed");
            Devices(0);

            host.Start("", false);
            host.Room(0, 0);
            first.Start("");
            first.Room(1, 0, 1);
            host.Room(0, 0, 1);
            Devices(0);
            host.Send(new { type = "voice", enabled = true });
            host.Room(0, 0, 1);
            first.Room(1, 0, 1);
            Speak(0, 1);
            foreach (var device in MultiplayerVoice.Devices.Keys) device.Fail("Unavailable");
            Devices(0);
        }
        Console.WriteLine("Passed TLS, password, roster, limit, slot reuse, input, state, voice and teardown.");
    }
}
