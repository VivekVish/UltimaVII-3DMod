using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

internal sealed class Blob
{
    public string sha { get; set; }
    public long size { get; set; }
    public string path { get; set; }
    public string mode { get; set; }
    public string type { get; set; }
}

internal static class GitHub
{
    private const string Api = "https://api.github.com/repos/VivekVish/UltimaVII-3DMod/git/";
    private const string Raw = "https://raw.githubusercontent.com/VivekVish/UltimaVII-3DMod/";
    internal static bool Valid(string sha) { return sha != null && Regex.IsMatch(sha, @"\A[a-f0-9]{40}\z"); }

    private static WebResponse Open(string url)
    {
        var request = (HttpWebRequest)WebRequest.Create(url);
        request.CachePolicy = new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
        request.UserAgent = "UltimaVII-3DMod-Updater";
        request.AllowAutoRedirect = false;
        request.AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate;
        request.Timeout = request.ReadWriteTimeout = 30000;
        var response = (HttpWebResponse)request.GetResponse();
        if (response.StatusCode == HttpStatusCode.OK) return response;
        throw new WebException("Unexpected response from GitHub.", null, WebExceptionStatus.ProtocolError, response);
    }

    private static bool Transient(WebExceptionStatus status, int code, out string reason)
    {
        if (code != 0)
        {
            reason = "HTTP " + code;
            return code == 408 || code == 500 || code == 502 || code == 503 || code == 504;
        }
        switch (status)
        {
            case WebExceptionStatus.Timeout: reason = "request timed out"; return true;
            case WebExceptionStatus.NameResolutionFailure: reason = "could not find the server"; return true;
            case WebExceptionStatus.ConnectFailure: reason = "could not connect"; return true;
            case WebExceptionStatus.ConnectionClosed:
            case WebExceptionStatus.KeepAliveFailure:
            case WebExceptionStatus.SendFailure:
            case WebExceptionStatus.ReceiveFailure: reason = "connection interrupted"; return true;
            default: reason = status.ToString(); return false;
        }
    }

    private static int RetryDelay(WebException error, string item, int attempt)
    {
        using (var response = error.Response as HttpWebResponse)
        {
            int code = response == null ? 0 : (int)response.StatusCode;
            string wait = response == null ? null : response.Headers["Retry-After"];
            string reason;
            int seconds = 0;
            // Respect server delays without blocking the update window for a long wait.
            if (Transient(error.Status, code, out reason) && attempt < 3 &&
                (wait == null || (int.TryParse(wait, out seconds) && seconds >= 0 && seconds <= 5)))
                return Math.Max(attempt, seconds);

            bool limited = code == 429 || (code == 403 &&
                (wait != null || response.Headers["X-RateLimit-Remaining"] == "0"));
            string advice = limited ? "GitHub's request limit was reached. Please wait before trying again."
                : "To try again later, run Update Ultima VII 3D Mod.exe in your mod folder.";
            throw new IOException("Could not download " + item + " from GitHub (" + reason + ").\n\n" + advice, error);
        }
    }

    private static void Copy(WebResponse response, Stream output)
    {
        using (var input = response.GetResponseStream())
        {
            byte[] buffer = new byte[81920];
            while (true)
            {
                int count;
                try { count = input.Read(buffer, 0, buffer.Length); }
                catch (IOException error)
                {
                    throw new WebException("Interrupted download.", error, WebExceptionStatus.ReceiveFailure, null);
                }
                if (count == 0) break;
                output.Write(buffer, 0, count); // Let local disk errors propagate immediately.
            }
            if (response.ContentLength >= 0 && output.Length != response.ContentLength)
                throw new WebException("Incomplete download.", WebExceptionStatus.ReceiveFailure);
        }
    }

    // Each GET owns one new staging file or JSON buffer. Restart only that GET
    // if the connection drops, even if it drops after the headers arrived.
    internal static void Fetch(string url, string item, Stream output)
    {
        for (int attempt = 1; ; ++attempt)
        {
            try
            {
                using (var response = Open(url)) Copy(response, output);
                return;
            }
            catch (WebException error)
            {
                int delay = RetryDelay(error, item, attempt);
                output.SetLength(0);
                Thread.Sleep(TimeSpan.FromSeconds(delay));
            }
        }
    }

    private static T Json<T>(string path, string item)
    {
        using (var data = new MemoryStream())
        {
            Fetch(Api + path, item, data);
            data.Position = 0;
            using (var input = new StreamReader(data))
                return new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 }.Deserialize<T>(input.ReadToEnd());
        }
    }

    private sealed class Head { public Blob @object { get; set; } }
    internal static string Latest()
    {
        var head = Json<Head>("ref/heads/main", "the latest mod version").@object;
        if (head == null || !Valid(head.sha) || head.type != "commit")
            throw new InvalidDataException("Could not identify the latest version on GitHub.");
        return head.sha;
    }

    private sealed class Listing
    {
        public bool? truncated { get; set; }
        public Blob[] tree { get; set; }
    }

    // A comparison response can omit files on large updates. Compare two complete
    // snapshots instead, including when the player skipped several releases.
    internal static Dictionary<string, Blob> Tree(string revision)
    {
        if (!Valid(revision)) throw new InvalidDataException("Invalid mod revision.");
        var listing = Json<Listing>("trees/" + revision + "?recursive=1", "the file list for " + revision.Substring(0, 8));
        if (listing.truncated != false || listing.tree == null)
            throw new InvalidDataException("GitHub returned an incomplete file list. Please use the full mod ZIP.");
        var files = new Dictionary<string, Blob>(StringComparer.Ordinal);
        foreach (var item in listing.tree)
        {
            if (item.type == "tree") continue;
            if (item.type != "blob" || (item.mode != "100644" && item.mode != "100755"))
                throw new InvalidDataException("Unsupported file in the mod.");
            files.Add(item.path, item);
        }
        return files;
    }

    internal static void Download(string revision, string path, string destination)
    {
        string encoded = string.Join("/", Array.ConvertAll(path.Split('/'), Uri.EscapeDataString));
        using (var output = new FileStream(destination, FileMode.CreateNew, FileAccess.Write))
            Fetch(Raw + revision + "/" + encoded, path, output);
    }
}
