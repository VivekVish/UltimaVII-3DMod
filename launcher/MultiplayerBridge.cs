using System;
using System.Collections.Concurrent;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;

// The two players share the session protocol. DX12 uses anonymous pipes.
// WebView queues commands in order so large updates never block its UI.
internal sealed class MultiplayerBridge : IDisposable
{
    private readonly BlockingCollection<string> commands = new BlockingCollection<string>(64);
    private volatile bool stopped;

    internal MultiplayerBridge(Action<string> emit)
    {
        var worker = new Thread(() =>
        {
            using (var room = new Multiplayer(emit))
            {
                foreach (string command in commands.GetConsumingEnumerable())
                {
                    if (stopped) break;
                    room.Handle(command);
                }
            }
        });
        worker.IsBackground = true;
        worker.Start();
    }

    internal bool Send(string command) { return !stopped && commands.TryAdd(command); }

    public void Dispose()
    {
        stopped = true;
        commands.CompleteAdding();
    }

    internal static int Serve(bool test)
    {
        if (!Console.IsInputRedirected || !Console.IsOutputRedirected) return 1;
        var utf8 = new UTF8Encoding(false);
        var input = new StreamReader(Console.OpenStandardInput(), utf8);
        var output = TextWriter.Synchronized(new StreamWriter(Console.OpenStandardOutput(), utf8) { AutoFlush = true });
        Action<string> emit = line =>
        {
            try { output.WriteLine(line); }
            catch (IOException) { } // The player has closed its pipe.
        };
        using (var room = test ? new Multiplayer(emit, new IPEndPoint(IPAddress.Loopback, 25937)) : new Multiplayer(emit))
        {
            string line;
            while ((line = input.ReadLine()) != null) room.Handle(line);
        }
        return 0;
    }
}
