// The PowerShell driver starts this program twice against the same extracted ZIP.
// Load the shipped updater outside the fixture so the updater itself can be replaced.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Text;

internal static class HistoryUpdateTest
{
    private const string Title = "dist/3d.html";
    private const string Outage = "Simulated interrupted download";
    private const BindingFlags Methods = BindingFlags.NonPublic | BindingFlags.Static;

    private static Process Git(string command, bool input = false)
    {
        return Process.Start(new ProcessStartInfo("git.exe", command) {
            UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = input,
            RedirectStandardOutput = true, StandardOutputEncoding = Encoding.UTF8
        });
    }

    private static string ReadGit(string command)
    {
        using (var git = Git(command)) {
            string output = git.StandardOutput.ReadToEnd();
            git.WaitForExit();
            if (git.ExitCode != 0) throw new IOException("Failed git " + command);
            return output;
        }
    }

    // T is the updater's internal Blob type. Supply the same path, size and
    // content ID as GitHub without giving the production EXE a test mode.
    private static Dictionary<string, string> Snapshot<T>(string revision, out Dictionary<string, T> tree) where T : new()
    {
        var sha = typeof(T).GetProperty("sha");
        var size = typeof(T).GetProperty("size");
        var ids = new Dictionary<string, string>();
        tree = new Dictionary<string, T>();
        foreach (string line in ReadGit("ls-tree -rlz " + revision).Split('\0')) {
            if (line.Length == 0) continue;
            int tab = line.IndexOf('\t');
            string path = line.Substring(tab + 1);
            var fields = line.Substring(0, tab).Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
            if (fields[1] != "blob" || (fields[0] != "100644" && fields[0] != "100755"))
                throw new InvalidDataException("Unsupported history entry " + path);
            var item = new T();
            sha.SetValue(item, fields[2]);
            size.SetValue(item, long.Parse(fields[3]));
            tree.Add(path, item);
            ids.Add(path, fields[2]);
        }
        return ids;
    }

    private static void Verify(string root, string revision, Dictionary<string, string> expected)
    {
        string page = ReadGit("cat-file blob " + expected[Title]);
        if (!page.Contains("data-revision=\"$Format:%H$\"") ||
            !File.ReadAllBytes(Path.Combine(root, Title)).SequenceEqual(Encoding.UTF8.GetBytes(page.Replace("$Format:%H$", revision))))
            throw new IOException("Wrong title page or version stamp");
        if (File.ReadAllText(Path.Combine(root, "renderer.txt")) != "WebGL" ||
            File.ReadAllText(Path.Combine(root, "test.sav")) != "local save")
            throw new IOException("Overwrote a local file");

        // Verify the whole installation independently with Git, including files
        // the updater should have left alone. Drain stdout while feeding paths.
        var paths = expected.Keys.Where(p => p != Title).ToArray();
        using (var git = Git("hash-object --no-filters --stdin-paths", true)) {
            var hashes = git.StandardOutput.ReadToEndAsync();
            using (var input = new StreamWriter(git.StandardInput.BaseStream, new UTF8Encoding(false)))
                foreach (var path in paths) input.WriteLine(Path.Combine(root, path));
            git.WaitForExit();
            string[] actual = hashes.Result.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
            if (git.ExitCode != 0 || actual.Length != paths.Length) throw new IOException("Could not hash installation");
            for (int i = 0; i < paths.Length; ++i) {
                string path = paths[i];
                if (actual[i] == expected[path]) continue;
                // Git exports some Exult project files with eol=crlf. Require
                // the exact exported bytes for any file unlike its raw blob.
                using (var filtered = Git("--attr-source=" + revision + " -c core.autocrlf=false -c core.eol=lf " +
                    "cat-file --filters --path=\"" + path + "\" " + expected[path]))
                using (var bytes = new MemoryStream()) {
                    filtered.StandardOutput.BaseStream.CopyTo(bytes);
                    filtered.WaitForExit();
                    if (filtered.ExitCode != 0 || !File.ReadAllBytes(Path.Combine(root, path)).SequenceEqual(bytes.ToArray()))
                        throw new IOException("Wrong contents for " + path);
                }
            }
        }
        Console.WriteLine("PASS {0} files match {1}, including the stamped title page", expected.Count, revision);
    }

    private static void Run<T>(Assembly updater, string[] args) where T : new()
    {
        string root = args[1], previous = args[2], target = args[3];
        bool live = args[4] == "github", interrupt = args[5] == "interrupt";
        Dictionary<string, T> before, after;
        var old = Snapshot(previous, out before);
        var next = Snapshot(target, out after);
        var needed = new HashSet<string>(next.Where(p => !old.ContainsKey(p.Key) || old[p.Key] != p.Value)
            .Select(p => p.Value));
        if (needed.Count < 2) throw new IOException("Choose an older -From revision with at least two changed files.");
        int limit = Math.Min(3, needed.Count - 1);
        string cache = Path.Combine(root, "build", "update-cache");
        var saved = interrupt ? new string[0] : Directory.GetFiles(cache).Select(Path.GetFileNameWithoutExtension).ToArray();
        if (!interrupt && (saved.Length != limit || !needed.IsSupersetOf(saved))) throw new IOException("Unexpected cache");
        needed.ExceptWith(saved);

        Func<string, Dictionary<string, T>> tree = rev => rev == previous ? before : after;
        Action<string, string, string> fetch = (rev, path, file) => {
            using (var git = Git("cat-file blob " + next[path])) {
                using (var output = new FileStream(file, FileMode.CreateNew)) git.StandardOutput.BaseStream.CopyTo(output);
                git.WaitForExit();
                if (git.ExitCode != 0) throw new IOException("Could not read " + path);
            }
        };
        if (live) {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
            var github = updater.GetType("GitHub");
            tree = (Func<string, Dictionary<string, T>>)github.GetMethod("Tree", Methods).CreateDelegate(tree.GetType());
            fetch = (Action<string, string, string>)github.GetMethod("Download", Methods).CreateDelegate(fetch.GetType());
        }

        var requested = new HashSet<string>();
        Action<string, string, string> download = (rev, path, file) => {
            lock (requested) {
                if (rev != target || !needed.Contains(next[path]) || requested.Contains(next[path]))
                    throw new IOException("Unexpected or repeated download " + path);
                if (interrupt && requested.Count >= limit) {
                    File.WriteAllText(file, "partial");
                    throw new IOException(Outage);
                }
                requested.Add(next[path]);
            }
            fetch(rev, path, file);
        };
        var apply = updater.GetType("ZipUpdate").GetMethod("Apply", Methods);
        Action<string> progress = message => {};
        try {
            apply.Invoke(null, new object[] { root, target, tree, download, progress });
            if (interrupt) throw new IOException("The first run did not stop");
        } catch (TargetInvocationException error) {
            if (!interrupt || !error.InnerException.Message.StartsWith(Outage)) throw;
        }

        var expected = interrupt ? old : next;
        Verify(root, interrupt ? previous : target, expected);
        foreach (string path in (interrupt ? next : old).Keys.Except(expected.Keys))
            if (File.Exists(Path.Combine(root, path))) throw new IOException("Unexpected file " + path);
        if (Directory.GetDirectories(root, ".update-*").Length != 0) throw new IOException("Staging files remain");
        if (interrupt) {
            if (requested.Count != limit || !requested.SetEquals(Directory.GetFiles(cache).Select(Path.GetFileNameWithoutExtension)))
                throw new IOException("Incomplete or unexpected cached downloads");
            Console.WriteLine("PASS interrupted after {0} of {1} downloads from {2}", limit, needed.Count, args[4]);
        } else {
            if (!requested.SetEquals(needed) || Directory.Exists(cache)) throw new IOException("Resume or cleanup failed");
            Console.WriteLine("PASS new process reused {0} files and fetched only {1} from {2}", saved.Length, needed.Count, args[4]);
        }
    }

    public static int Main(string[] args)
    {
        try {
            var updater = Assembly.LoadFrom(args[0]);
            typeof(HistoryUpdateTest).GetMethod("Run", Methods).MakeGenericMethod(updater.GetType("Blob"))
                .Invoke(null, new object[] { updater, args });
            return 0;
        } catch (Exception error) {
            Console.Error.WriteLine(error);
            return 1;
        }
    }
}
