using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;

internal sealed class UpdateTest
{
    private static readonly string Previous = new string('a', 40), Next = new string('b', 40);
    private const string Title = "dist/3d.html", Player = "Play Ultima VII 3D Mod.exe",
        Voice = "dist/first-person/voices/unchanged.ogg", Added = "native/new module.mjs",
        Obsolete = "dist/first-person/old.js", Stamp = "$Format:%H$";
    private readonly Dictionary<string, string> before = new Dictionary<string, string> {
        {Title, "<button id=\"checkUpdates\" data-revision=\"" + Stamp + "\"></button>"},
        {Player, "old binary"}, {Obsolete, "obsolete"}, {Voice, "large asset"}
    };
    private readonly Dictionary<string, string> after;
    private readonly List<string> requests = new List<string>();
    private readonly string root;
    private bool corrupt;

    private UpdateTest(string work, string name)
    {
        root = Path.Combine(work, name);
        after = new Dictionary<string, string>(before);
        after[Player] = "new binary";
        after.Add(Added, "new module");
        after.Remove(Obsolete);
        foreach (var file in before) Write(file.Key, file.Value.Replace(Stamp, Previous));
        Write("renderer.txt", "WebGL");
        Write("dist/extra.txt", "local");
    }

    private void Write(string path, string value)
    {
        string file = Path.Combine(root, path);
        Directory.CreateDirectory(Path.GetDirectoryName(file));
        File.WriteAllText(file, value);
    }

    private static Blob GitBlob(string text)
    {
        int length = Encoding.UTF8.GetByteCount(text);
        byte[] bytes = Encoding.UTF8.GetBytes("blob " + length + "\0" + text);
        using (var hash = SHA1.Create())
            return new Blob { size = length, sha = BitConverter.ToString(hash.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant() };
    }

    private static void Check(bool condition, string message)
    {
        if (!condition) throw new Exception(message);
    }

    private void Apply()
    {
        ZipUpdate.Apply(root, Next, revision => {
            Check(revision == Previous || revision == Next, "Unexpected tree");
            return (revision == Next ? after : before).ToDictionary(x => x.Key, x => GitBlob(x.Value));
        }, (revision, path, file) => {
            Check(revision == Next, "Download used the wrong commit");
            lock (requests) requests.Add(path);
            File.WriteAllText(file, corrupt && path == Player ? "bad binary" : after[path]);
        }, message => {});
    }

    private void Success(bool newTitle, bool interrupted = false)
    {
        if (newTitle) after[Title] += "<p>Updated</p>";
        if (interrupted) Write(Player, after[Player]);
        Write(Voice, "local version of unchanged asset");
        Apply();
        var expected = after.Keys.Except(before.Keys).ToList();
        if (!interrupted) expected.Add(Player);
        if (newTitle) expected.Add(Title);
        Check(requests.OrderBy(x => x).SequenceEqual(expected.OrderBy(x => x)), "Unexpected downloads");
        foreach (var file in after) {
            string value = file.Key == Voice ? "local version of unchanged asset" : file.Value.Replace(Stamp, Next);
            Check(File.ReadAllText(Path.Combine(root, file.Key)) == value, "Wrong contents for " + file.Key);
        }
        Check(!File.Exists(Path.Combine(root, Obsolete)), "Kept a removed file");
        Check(File.ReadAllText(Path.Combine(root, "renderer.txt")) == "WebGL" &&
            File.ReadAllText(Path.Combine(root, "dist/extra.txt")) == "local", "Lost a local file");
        requests.Clear();
        Apply();
        Check(requests.Count == 0, "Downloaded files after a successful update");
    }

    private string[] Snapshot()
    {
        return Directory.GetFiles(root, "*", SearchOption.AllDirectories).OrderBy(x => x)
            .Select(path => path + "\0" + File.ReadAllText(path)).ToArray();
    }

    private void MustFail()
    {
        var original = Snapshot();
        bool failed = false;
        try { Apply(); }
        catch (IOException) { failed = true; }
        catch (InvalidDataException) { failed = true; }
        catch (UnauthorizedAccessException) { failed = true; }
        catch (AggregateException error) {
            if (!(error.GetBaseException() is InvalidDataException)) throw;
            failed = true;
        }
        Check(failed && original.SequenceEqual(Snapshot()), "Expected clean failure for " + root);
    }

    public static int Main(string[] args)
    {
        try {
            if (args[0] == "--player") {
                System.Threading.Thread.Sleep(400);
                return int.Parse(args[1]);
            }
            // A separately launched player must shut down successfully first.
            foreach (int code in new[] { 0, 1 }) {
                using (var player = Process.Start(new ProcessStartInfo(typeof(UpdateTest).Assembly.Location,
                    "--player " + code) { UseShellExecute = false, CreateNoWindow = true })) {
                    bool failed = false;
                    try { Updater.WaitForPlayer(player.Id); }
                    catch (IOException) { failed = true; }
                    Check(player.HasExited && failed == (code != 0), "Ignored the player exit status");
                }
            }
            string work = args[0];
            new UpdateTest(work, "restamp").Success(false);
            var large = new UpdateTest(work, "new title");
            for (int i = 0; i < 301; ++i) large.after.Add("dist/voices/" + i + ".ogg", "voice " + i);
            large.Success(true);
            new UpdateTest(work, "interrupted").Success(false, true);
            new UpdateTest(work, "link").MustFail();
            new UpdateTest(work, "same size corruption") { corrupt = true }.MustFail();
            var locked = new UpdateTest(work, "locked title");
            using (File.Open(Path.Combine(locked.root, Title), FileMode.Open, FileAccess.Read, FileShare.Read))
                locked.MustFail();
            Check(locked.requests.Count == 2, "Rollback test failed before the downloads completed");
            int number = 0;
            foreach (string path in new[] { Player, Added, Obsolete }) {
                var test = new UpdateTest(work, "conflict" + ++number);
                test.Write(path, "local edit");
                test.MustFail();
            }
            foreach (string path in new[] { "../outside.txt", "dist/../alias.js", "native/file:stream",
                    "native/trailing.", "native/NUL.txt", "NATIVE/new module.mjs", "renderer.txt", ".git/config" }) {
                var test = new UpdateTest(work, "invalid" + ++number);
                test.after.Add(path, "forbidden");
                test.MustFail();
            }
            Check(!File.Exists(Path.Combine(work, "outside.txt")), "Wrote outside the mod");
            Console.WriteLine("PASS incremental downloads, revision stamps, local files, rollback and invalid paths");
            return 0;
        } catch (Exception error) {
            Console.Error.WriteLine(error);
            return 1;
        }
    }
}
