using System;
using System.IO;
using System.Threading;

// Isolate the actual store and IPC handler from both the player and the model.
// A test signal stands in for each turn, never using real cast or game data.
internal static class SpokenNameWorker
{
    internal sealed class Failure : Exception {}
    internal static void Run(string home, string game, string name, string output, CancellationToken token,
        Action<string> stage, Action<int> progress)
    {
        if (name == "Stop")
        {
            File.WriteAllBytes(Path.Combine(output, "1-1-0.wav"), new byte[8]);
            progress(1);
            token.WaitHandle.WaitOne(10000);
            token.ThrowIfCancellationRequested();
        }
        var clip = File.ReadAllBytes(Path.Combine(game, "tone.wav"));
        for (int i = 0; i < (name == "Incomplete" ? 347 : 348); ++i)
        {
            string id = i == 0 ? "1-1-1" : "1-" + i + "-0";
            File.WriteAllBytes(Path.Combine(output, id + ".wav"), clip);
            progress(i + 1);
        }
    }
    public static void Main()
    {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        using (var host = new SpokenNames(Path.Combine(root, "test"), root))
        {
            string line;
            while ((line = Console.ReadLine()) != null) Console.WriteLine(host.Reply(line));
        }
    }
}
