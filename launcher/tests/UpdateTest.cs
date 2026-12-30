using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;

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
    private string target = Next;
    private int failAt;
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

    private static byte[] Reply(string status, string body = "", int? length = null)
    {
        return Encoding.ASCII.GetBytes("HTTP/1.1 " + status + "\r\nConnection: close\r\nContent-Length: " +
            (length ?? body.Length) + "\r\n\r\n" + body);
    }

    // Exercise the real HTTP reader, including a connection closed partway through a file.
    private static void Fetch(string work, string expectedError, params byte[][] replies)
    {
        var server = new TcpListener(IPAddress.Loopback, 0);
        server.Start();
        try {
            string url = "http://" + server.LocalEndpoint + "/file";
            string path = Path.Combine(work, Path.GetRandomFileName());
            var fetch = Task.Run(() => {
                using (var file = new FileStream(path, FileMode.CreateNew, FileAccess.Write)) {
                    try { GitHub.Fetch(url, Added, file); }
                    catch (IOException error) { return error.Message; }
                    return null;
                }
            });
            var timer = Stopwatch.StartNew();
            int requests = 0;
            while (!fetch.IsCompleted) {
                Check(timer.ElapsedMilliseconds < 15000, "Timed out waiting for " + url);
                if (!server.Pending()) { System.Threading.Thread.Sleep(10); continue; }
                Check(requests < replies.Length, "Unexpected retry for " + expectedError);
                using (var client = server.AcceptTcpClient()) {
                    client.ReceiveTimeout = client.SendTimeout = 3000;
                    var stream = client.GetStream();
                    using (var reader = new StreamReader(stream)) {
                        Check(reader.ReadLine().StartsWith("GET /file "), "Unexpected HTTP request");
                        while (!string.IsNullOrEmpty(reader.ReadLine())) { }
                        byte[] response = replies[requests++];
                        stream.Write(response, 0, response.Length);
                    }
                }
            }
            string failure = fetch.GetAwaiter().GetResult();
            Check(requests == replies.Length, "Wrong attempt count for " + (failure ?? url));
            if (expectedError == null) {
                Check(failure == null, failure);
                Check(File.ReadAllText(path) == "done", "Retry left partial data in the staged file");
            } else {
                Check(failure != null && failure.Contains(Added) && failure.Contains(expectedError),
                    "Expected file name and HTTP " + expectedError + " in error: " + failure);
                if (expectedError == "403" || expectedError == "429")
                    Check(failure.Contains("request limit"), "Missing rate limit advice");
            }
        } finally { server.Stop(); }
    }

    private void Apply()
    {
        ZipUpdate.Apply(root, target, revision => {
            Check(revision == Previous || revision == target, "Unexpected tree");
            return (revision == target ? after : before).ToDictionary(x => x.Key, x => GitBlob(x.Value));
        }, (revision, path, file) => {
            Check(revision == target, "Download used the wrong commit");
            lock (requests) {
                requests.Add(path);
                if (requests.Count == failAt) {
                    File.WriteAllText(file, "part");
                    throw new EndOfStreamException("Interrupted transfer");
                }
            }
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
        VerifyInstalled("local version of unchanged asset");
        requests.Clear();
        Apply();
        Check(requests.Count == 0, "Downloaded files after a successful update");
    }

    private string CacheFile(string value)
    {
        return Path.Combine(root, "build", "update-cache", GitBlob(value).sha + ".blob");
    }

    private void VerifyInstalled(string voice = "large asset")
    {
        foreach (var file in after) {
            string value = file.Key == Voice ? voice : file.Value.Replace(Stamp, target);
            Check(File.ReadAllText(Path.Combine(root, file.Key)) == value, "Wrong contents for " + file.Key);
        }
        Check(!File.Exists(Path.Combine(root, Obsolete)), "Kept a removed file");
        Check(File.ReadAllText(Path.Combine(root, "renderer.txt")) == "WebGL" &&
            File.ReadAllText(Path.Combine(root, "dist/extra.txt")) == "local", "Lost a local file");
        string cache = Path.Combine(root, "build", "update-cache");
        Check(!Directory.Exists(cache) || !Directory.GetFiles(cache).Any(p => Path.GetFileName(p) != "local.txt"),
            "Left cached downloads after a successful update");
    }

    private string[] Snapshot()
    {
        // A failed update may retain only complete, correctly named downloads.
        var allowed = new HashSet<string>(after.Values.Select(value => CacheFile(value) + "\0" + value));
        return Directory.GetFiles(root, "*", SearchOption.AllDirectories).OrderBy(x => x)
            .Select(path => path + "\0" + File.ReadAllText(path)).Where(file => !allowed.Contains(file)).ToArray();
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
            var cause = error.GetBaseException();
            if (!(cause is InvalidDataException) && !(cause is EndOfStreamException)) throw;
            failed = true;
        }
        Check(failed && original.SequenceEqual(Snapshot()), "Expected clean failure for " + root);
    }

    private void Retry(params string[] missing)
    {
        requests.Clear();
        failAt = 0;
        Apply();
        Check(requests.OrderBy(x => x).SequenceEqual(missing.OrderBy(x => x)), "Wrong downloads on retry for " + root);
        VerifyInstalled();
    }

    private static void ResumeTests(string work)
    {
        // Either parallel transfer can run first. Fail the second one.
        var outage = new UpdateTest(work, "outage") { failAt = 2 };
        outage.MustFail();
        Check(outage.requests.Count == 2 && File.Exists(outage.CacheFile(outage.after[outage.requests[0]])),
            "Did not retain the completed file");
        outage.Retry(outage.requests[1]);

        var copies = new UpdateTest(work, "identical files");
        copies.after.Add("dist/copy.mjs", copies.after[Added]);
        copies.Apply();
        Check(copies.requests.Count == 2, "Downloaded identical content twice");
        copies.VerifyInstalled();

        foreach (bool newer in new[] { false, true }) {
            var locked = new UpdateTest(work, newer ? "new revision" : "locked title");
            locked.after[Title] += "<p>Updated</p>";
            const string extra = "build/update-cache/local.txt";
            locked.Write(extra, "keep me");
            using (File.Open(Path.Combine(locked.root, Title), FileMode.Open, FileAccess.Read, FileShare.Read))
                locked.MustFail();
            Check(locked.requests.Count == 3, "Rollback test failed before the downloads completed");
            if (newer) {
                // Only the original, unstamped title still matches the new release.
                locked.target = new string('c', 40);
                locked.after[Player] = "newer binary";
                File.WriteAllText(locked.CacheFile(locked.after[Added]), "bad module");
                locked.Retry(Player, Added);
            } else locked.Retry();
            Check(File.ReadAllText(Path.Combine(locked.root, extra)) == "keep me", "Removed an unrelated cache file");
        }
        Console.WriteLine("PASS resumed downloads, shared blobs, cache verification, new revisions and rollback retries");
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
            WebRequest.DefaultWebProxy = null;
            Fetch(work, null, Reply("503 Unavailable"), Reply("200 OK", "partial body", 20), Reply("200 OK", "done"));
            var gateway = Reply("502 Bad Gateway");
            Fetch(work, "502", gateway, gateway, gateway);
            Fetch(work, "404", Reply("404 Not Found"));
            Fetch(work, "403", Reply("403 Forbidden\r\nX-RateLimit-Remaining: 0"));
            Fetch(work, "429", Reply("429 Too Many Requests"));
            Fetch(work, "503", Reply("503 Unavailable\r\nRetry-After: 120"));
            Console.WriteLine("PASS transient HTTP retries, interrupted transfers, retry limits and diagnostics");
            new UpdateTest(work, "restamp").Success(false);
            var large = new UpdateTest(work, "new title");
            for (int i = 0; i < 301; ++i) large.after.Add("dist/voices/" + i + ".ogg", "voice " + i);
            large.Success(true);
            new UpdateTest(work, "interrupted").Success(false, true);
            new UpdateTest(work, "link").MustFail();
            new UpdateTest(work, "same size corruption") { corrupt = true }.MustFail();
            ResumeTests(work);
            var cacheLink = new UpdateTest(work, "cache link");
            cacheLink.MustFail();
            Check(cacheLink.requests.Count == 0 && !Directory.GetFiles(Path.Combine(work, "elsewhere")).Any(),
                "Used a linked download cache");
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
