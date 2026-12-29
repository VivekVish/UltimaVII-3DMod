using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text.RegularExpressions;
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
        response.Dispose();
        throw new IOException("Unexpected response from GitHub.");
    }

    private static T Json<T>(string path)
    {
        using (var response = Open(Api + path))
        using (var input = new StreamReader(response.GetResponseStream()))
            return new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 }.Deserialize<T>(input.ReadToEnd());
    }

    private sealed class Head { public Blob @object { get; set; } }
    internal static string Latest()
    {
        var head = Json<Head>("ref/heads/main").@object;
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
        var listing = Json<Listing>("trees/" + revision + "?recursive=1");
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
        using (var response = Open(Raw + revision + "/" + encoded))
        using (var output = new FileStream(destination, FileMode.CreateNew, FileAccess.Write))
            response.GetResponseStream().CopyTo(output);
    }
}
