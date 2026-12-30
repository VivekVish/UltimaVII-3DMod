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
    private static byte[] Fetch(Uri url, int size, CancellationToken token, Action<int> progress)
    {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        File.WriteAllText(Path.Combine(root, "requested"), url.AbsoluteUri);
        progress(1024);
        if (File.Exists(Path.Combine(root, "hold")))
        {
            token.WaitHandle.WaitOne(10000);
            token.ThrowIfCancellationRequested();
        }
        return File.ReadAllBytes(Path.Combine(root, "response"));
    }

    public static void Main()
    {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        SpokenNameDownloads.Redirect("https://release-assets.githubusercontent.com/files/example");
        foreach (string url in new[] { "https://github.com", "http://release-assets.githubusercontent.com",
            "https://user@release-assets.githubusercontent.com", "https://release-assets.githubusercontent.com:8443",
            "https://release-assets.githubusercontent.com.invalid" })
        {
            try { SpokenNameDownloads.Redirect(url); throw new Exception("Unexpected redirect accepted"); }
            catch (InvalidDataException) { }
        }
        string profile = Path.Combine(root, "test");
        string digest = Path.Combine(root, "fixture-digest");
        var packs = new SpokenNameDownloads(Path.Combine(profile, "SpokenNames"),
            File.Exists(digest) ? File.ReadAllText(digest) : "", Fetch);
        using (var host = new SpokenNames(profile, root, packs))
        {
            string line;
            while ((line = Console.ReadLine()) != null) Console.WriteLine(host.Reply(line));
        }
    }
}
