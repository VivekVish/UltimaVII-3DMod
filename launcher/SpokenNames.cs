using System;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

// Both renderers share the store. Existing local performances take precedence.
// Verified downloads and complete generated directories appear atomically.
internal sealed class SpokenNames : IDisposable
{
    private readonly string home, game;
    private readonly SpokenNameDownloads downloads;
    private readonly object gate = new object();
    private string active, failed, error, stage;
    private int done, downloadSize;
    private CancellationTokenSource stop;
    private Task job;
    private bool closed;
    private static readonly Regex Line = new Regex(@"\A[0-9]{1,3}-[0-9]{1,16}\z");
    private static readonly Regex Take = new Regex(@"\A[0-9]{1,3}-[0-9]{1,16}-[0-2]\.wav\z");

    internal SpokenNames(string profile, string installation, SpokenNameDownloads packs = null)
    {
        home = Path.Combine(profile, "SpokenNames");
        game = installation;
        downloads = packs ?? new SpokenNameDownloads(home);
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
        var pack = downloads.Find(key);
        // Hex also covers DOS device names and trailing periods.
        string dir = Path.Combine(home, "v1", BitConverter.ToString(Encoding.ASCII.GetBytes(key)).Replace("-", ""));
        if (action == "read")
        {
            if (!Line.IsMatch(line)) return null;
            if (!Directory.Exists(dir)) return pack == null ? null : downloads.ReadLine(pack, line);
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
        if (line.Length != 0 || !Regex.IsMatch(action, @"\A(status|generate|download|cancel|remove)\z"))
            throw new InvalidDataException();
        if (action == "cancel" && active == key) stop.Cancel();
        if (active == key) return Running();
        if (action == "remove")
        {
            if (Directory.Exists(dir)) DeleteTakes(dir);
            else if (pack != null) downloads.Remove(pack);
            if (failed == key) failed = null;
        }
        if (Directory.Exists(dir)) return new { state = "ready" };
        if (pack != null)
        {
            if (downloads.Installed(pack)) return new { state = "ready" };
            if (active != null) return new { state = "busy", message = "Another voice is in progress." };
            if (action != "download")
                return new { state = "download", size = pack.Size, message = failed == key ? error : null };
        }
        else if (action == "download") return new { state = "unavailable" };
        if (action == "generate" || action == "download")
        {
            if (active != null) return new { state = "error", message = "Another voice is in progress." };
            if (pack == null) Directory.CreateDirectory(Path.GetDirectoryName(dir));
            active = key;
            failed = null;
            downloadSize = pack == null ? 0 : pack.Size;
            stage = pack == null ? "Preparing local voices" : "Downloading voice";
            done = 0;
            stop = new CancellationTokenSource();
            job = Task.Run(() => Prepare(key, name, dir, pack, stop.Token));
            return Running();
        }
        if (failed == key) return new { state = "error", message = error };
        return new { state = "missing" };
    }

    private object Running()
    {
        string message = stop.IsCancellationRequested ? "Stopping" : stage;
        if (downloadSize != 0)
            return new { state = "running", size = downloadSize, done, total = downloadSize, message };
        return new { state = "running", done, total = 348, message };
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

    private void Prepare(string key, string name, string dir, SpokenNameDownloads.Pack pack, CancellationToken token)
    {
        string failure = null;
        try
        {
            if (pack == null) Generate(name, dir, token);
            else downloads.Install(pack, token, Progress);
        }
        catch (SpokenNameWorker.Failure bad) { failure = bad.Message; }
        catch (Exception)
        {
            failure = pack == null ? "Could not create local dialogue. Check disk space and retry." :
                "Download failed. Check your connection and retry.";
        }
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

    private void Progress(int count) { lock (gate) done = count; }

    private void Generate(string name, string dir, CancellationToken token)
    {
        string draft = dir + ".working";
        using (File.Open(Path.Combine(home, "generation.lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None))
        {
            if (Directory.Exists(dir)) return;
            DeleteTakes(draft);
            Directory.CreateDirectory(draft);
            try
            {
                SpokenNameWorker.Run(home, game, name, draft, token, message => { lock (gate) stage = message; }, Progress);
                string[] files = Directory.GetFiles(draft);
                if (files.Length != 348) throw new InvalidDataException();
                foreach (string file in files)
                    if (!Take.IsMatch(Path.GetFileName(file)) || new FileInfo(file).Length < 1024)
                        throw new InvalidDataException();
                token.ThrowIfCancellationRequested();
                Directory.Move(draft, dir);
            }
            finally { DeleteTakes(draft); }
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
