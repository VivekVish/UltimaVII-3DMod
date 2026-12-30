using System;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

// The two renderers share this local store. Only complete performances become
// visible, by renaming a working directory after all the actors are finished.
internal sealed class SpokenNames : IDisposable
{
    private readonly string home, game;
    private readonly object gate = new object();
    private string active, failed, error, stage;
    private int done;
    private CancellationTokenSource stop;
    private Task job;
    private bool closed;
    private static readonly Regex Line = new Regex(@"\A[0-9]{1,3}-[0-9]{1,16}\z");
    private static readonly Regex Take = new Regex(@"\A[0-9]{1,3}-[0-9]{1,16}-[0-2]\.wav\z");

    internal SpokenNames(string profile, string installation)
    {
        home = Path.Combine(profile, "SpokenNames");
        game = installation;
    }

    // DirectX uses redirected pipes to the same player, with no socket,
    // shell commands, paths from the web page or dependency on WebView2.
    internal static int Serve()
    {
        string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "UltimaVII-3DMod");
        using (var host = new SpokenNames(profile, Environment.GetEnvironmentVariable("U7_SPOKEN_GAME")))
        {
            string line;
            while ((line = Console.ReadLine()) != null) Console.WriteLine(host.Reply(line));
        }
        return 0;
    }

    internal string Reply(string request)
    {
        int id = 0;
        object answer = null;
        try
        {
            string[] parts = request.Split('|');
            if (request.Length > 100 || parts.Length != 5 || parts[0] != "spoken" ||
                !Int32.TryParse(parts[1], out id) || id <= 0) throw new InvalidDataException();
            lock (gate) if (!closed) answer = Command(parts[2], parts[3], parts[4]);
        }
        catch (Exception) { answer = new { state = "unavailable", message = "Local voice files unavailable." }; }
        return new JavaScriptSerializer { MaxJsonLength = 10 * 1024 * 1024 }
            .Serialize(new { spokenName = id, value = answer });
    }

    private object Command(string action, string name, string line)
    {
        if (!Regex.IsMatch(name, @"\A[A-Za-z0-9 '.-]{1,16}\z") || !Regex.IsMatch(name, "[A-Za-z0-9]"))
            throw new InvalidDataException();
        name = Regex.Replace(name.Trim(), " +", " ");
        string key = name.ToLowerInvariant();
        if (key == "avatar") throw new InvalidDataException();
        // Hex also covers DOS device names and trailing periods.
        string dir = Path.Combine(home, "v1", BitConverter.ToString(Encoding.ASCII.GetBytes(key)).Replace("-", ""));
        if (action == "read")
        {
            if (!Line.IsMatch(line) || !Directory.Exists(dir)) return null;
            var clips = new System.Collections.Generic.List<string>();
            for (int i = 0; i < 3; ++i)
            {
                string path = Path.Combine(dir, line + "-" + i + ".wav");
                if (!File.Exists(path)) break;
                var info = new FileInfo(path);
                if (info.Length < 1024 || info.Length > 2 * 1024 * 1024 ||
                    (info.Attributes & FileAttributes.ReparsePoint) != 0) return null;
                clips.Add(Convert.ToBase64String(File.ReadAllBytes(path)));
            }
            return clips.Count == 0 ? null : clips;
        }
        if (action == "cancel" && active == key) stop.Cancel();
        if (active == key) return new { state = "running", done, total = 348,
            message = stop.IsCancellationRequested ? "Stopping" : stage };
        if (action == "remove")
        {
            DeleteTakes(dir);
            if (failed == key) failed = null;
            return new { state = "missing" };
        }
        if (Directory.Exists(dir)) return new { state = "ready" };
        if (action == "generate")
        {
            if (active != null) return new { state = "error", message = "Another name is being generated." };
            Directory.CreateDirectory(Path.GetDirectoryName(dir));
            active = key;
            failed = null;
            stage = "Preparing local voices";
            done = 0;
            stop = new CancellationTokenSource();
            job = Task.Run(() => Generate(key, name, dir, stop.Token));
            return new { state = "running", message = stage };
        }
        if (action != "status" && action != "cancel") throw new InvalidDataException();
        if (failed == key) return new { state = "error", message = error };
        return new { state = "missing" };
    }

    private static void DeleteTakes(string dir)
    {
        if (!Directory.Exists(dir)) return;
        if ((File.GetAttributes(dir) & FileAttributes.ReparsePoint) != 0) throw new IOException();
        string[] files = Directory.GetFiles(dir);
        foreach (string file in files)
            if (!Take.IsMatch(Path.GetFileName(file))) throw new InvalidDataException();
        foreach (string file in files) File.Delete(file);
        Directory.Delete(dir);
    }

    private void Generate(string key, string name, string dir, CancellationToken token)
    {
        string draft = dir + ".working";
        string failure = "Could not create local dialogue. Check disk space and retry.";
        try
        {
            using (File.Open(Path.Combine(home, "generation.lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None))
            {
                if (Directory.Exists(dir)) { failure = null; return; }
                DeleteTakes(draft);
                Directory.CreateDirectory(draft);
                try
                {
                    SpokenNameWorker.Run(home, game, name, draft, token,
                        message => { lock (gate) stage = message; },
                        count => { lock (gate) done = count; });
                    string[] files = Directory.GetFiles(draft);
                    if (files.Length != 348) throw new InvalidDataException();
                    foreach (string file in files)
                        if (!Take.IsMatch(Path.GetFileName(file)) || new FileInfo(file).Length < 1024)
                            throw new InvalidDataException();
                    token.ThrowIfCancellationRequested();
                    Directory.Move(draft, dir);
                    failure = null;
                }
                finally { DeleteTakes(draft); }
            }
        }
        catch (SpokenNameWorker.Failure bad) { failure = bad.Message; }
        catch (Exception) { /* Keep filesystem paths out of the player UI. */ }
        finally
        {
            lock (gate)
            {
                if (!token.IsCancellationRequested && failure != null) { failed = key; error = failure; }
                active = null;
                stop.Dispose();
            }
        }
    }

    public void Dispose()
    {
        lock (gate)
        {
            closed = true;
            if (active != null) stop.Cancel();
        }
        if (job != null) job.Wait(3000);
    }
}
