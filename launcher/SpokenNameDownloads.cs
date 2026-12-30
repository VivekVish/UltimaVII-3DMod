using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

// Only the built-in catalog can select a release asset. Neither renderer
// supplies a URL, digest, path, recording length or network credentials.
internal sealed class SpokenNameDownloads
{
    private const string CatalogHash = "ce42fb0aa0f3dd856df59918efa985270007656a3f3f9e62b0c4382e4a1af53d";
    private const string LayoutHash = "d4a99d04b8b195231ea8d18c842a49614f43670bbd266032b475c28c6b6f3ef1";
    private const string Releases = "https://github.com/VivekVish/UltimaVII-3DMod/releases/download/name-packs-v1-750/";
    private const int Count = 750;
    private static readonly Encoding Utf8 = new UTF8Encoding(false, true);
    private readonly Dictionary<string, Pack> catalog = new Dictionary<string, Pack>(StringComparer.OrdinalIgnoreCase);
    private readonly string folder;
    private readonly Fetch fetch;
    private Archive current;
    private DateTime modified;

    internal delegate byte[] Fetch(Uri url, int size, CancellationToken token, Action<int> progress);
    internal sealed class Pack
    {
        internal string Name, Sha;
        internal int Size;
        internal string FileName { get { return Sha + ".u7voice"; } }
    }

    private static string Digest(byte[] data)
    {
        using (var sha = SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(data)).Replace("-", "").ToLowerInvariant();
    }

    private static void Require(bool valid)
    {
        if (!valid) throw new InvalidDataException("Invalid name recording.");
    }

    private static string JsonFile(string name)
    {
        string path = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "dist", "first-person", "name-packs", name);
        var file = new FileInfo(path);
        Require(file.Length <= 256 * 1024 && (file.Attributes & FileAttributes.ReparsePoint) == 0);
        return File.ReadAllText(path, Utf8).Replace("\r\n", "\n");
    }

    internal SpokenNameDownloads(string home, string expected = CatalogHash, Fetch download = null)
    {
        folder = Path.Combine(home, "packs-v1");
        fetch = download ?? Download;
        try
        {
            string data = JsonFile("catalog.json");
            Require(Digest(Utf8.GetBytes(data)) == expected);
            var json = new JavaScriptSerializer();
            var names = (object[])json.DeserializeObject(JsonFile("names.json"));
            var index = (Dictionary<string, object>)json.DeserializeObject(data);
            var entries = (object[])index["packs"];
            Require((int)index["version"] == 1 && names.Length == Count && entries.Length == Count);
            var seen = new HashSet<string>();
            for (int i = 0; i < Count; i++)
            {
                var row = (object[])entries[i];
                Require(row.Length == 3);
                var pack = new Pack { Name = (string)row[0], Sha = (string)row[1], Size = (int)row[2] };
                Require(pack.Name == (string)names[i] && pack.Name.Length <= 16 &&
                    Regex.IsMatch(pack.Name, @"\A[A-Za-z]+(?:[ '-][A-Za-z]+)*\z") &&
                    Regex.IsMatch(pack.Sha, @"\A[0-9a-f]{64}\z") && seen.Add(pack.Sha) &&
                    pack.Size >= 348 * 1024 + 8 && pack.Size <= 32 * 1024 * 1024);
                catalog.Add(pack.Name, pack);
            }
        }
        catch (Exception) { catalog.Clear(); } // A missing or damaged index must not block local voices.
    }

    internal Pack Find(string name)
    {
        Pack pack;
        catalog.TryGetValue(name, out pack);
        return pack;
    }

    // U7V1 stores successive MP3s, with separate actor turns at narration
    // breaks. Pin every line ID and run count to the same schema as the mixer.
    private sealed class Archive
    {
        internal readonly Pack Entry;
        private readonly Dictionary<string, List<ArraySegment<byte>>> lines =
            new Dictionary<string, List<ArraySegment<byte>>>();

        internal Archive(Pack pack, byte[] data)
        {
            Require(data.Length == pack.Size && Digest(data) == pack.Sha && Utf8.GetString(data, 0, 4) == "U7V1");
            Entry = pack;
            int length = BitConverter.ToInt32(data, 4);
            Require(length > 0 && length <= 48 * 1024 && length <= data.Length - 8);
            var json = new JavaScriptSerializer();
            var header = (Dictionary<string, object>)json.DeserializeObject(Utf8.GetString(data, 8, length));
            var entries = (object[])header["lines"];
            Require((string)header["name"] == pack.Name && entries.Length == 336);
            int offset = 8 + length;
            var schema = new List<object[]>();
            foreach (object[] row in entries)
            {
                Require(row.Length >= 2 && row.Length <= 4);
                string id = (string)row[0];
                Require(Regex.IsMatch(id, @"\A[0-9]{1,3}-[0-9]{1,16}\z"));
                var clips = new List<ArraySegment<byte>>();
                for (int i = 1; i < row.Length; i++)
                {
                    int size = (int)row[i];
                    Require(size >= 1024 && size <= 2 * 1024 * 1024 && size <= data.Length - offset);
                    Require((size - 45) % 288 == 0 && data[offset] == 'I' && data[offset + 1] == 'D' &&
                        data[offset + 2] == '3' && data[offset + 45] == 255 && data[offset + 46] == 251);
                    clips.Add(new ArraySegment<byte>(data, offset, size));
                    offset += size;
                }
                lines.Add(id, clips);
                schema.Add(new object[] { id, clips.Count });
            }
            Require(offset == data.Length && Digest(Utf8.GetBytes(json.Serialize(schema))) == LayoutHash);
        }

        internal string[] Read(string id)
        {
            List<ArraySegment<byte>> clips;
            if (!lines.TryGetValue(id, out clips)) return null;
            return clips.ConvertAll(c => Convert.ToBase64String(c.Array, c.Offset, c.Count)).ToArray();
        }
    }

    private void CheckFolder()
    {
        if (Directory.Exists(folder)) Require((File.GetAttributes(folder) & FileAttributes.ReparsePoint) == 0);
    }

    // Keep one authenticated in-memory image for playback. Check existence,
    // size and write time on each read, without decoding or hashing 16 MB per line.
    internal bool Installed(Pack pack)
    {
        try
        {
            CheckFolder();
            var file = new FileInfo(Path.Combine(folder, pack.FileName));
            if (!file.Exists || file.Length != pack.Size || (file.Attributes & FileAttributes.ReparsePoint) != 0)
                return false;
            if (current == null || current.Entry != pack || file.LastWriteTimeUtc != modified)
            {
                using (var input = file.OpenRead())
                    current = new Archive(pack, Read(input, pack.Size, null));
                modified = file.LastWriteTimeUtc;
            }
            return true;
        }
        catch (Exception) { current = null; return false; }
    }

    internal string[] ReadLine(Pack pack, string line)
    {
        return Installed(pack) ? current.Read(line) : null;
    }

    internal void Remove(Pack pack)
    {
        CheckFolder();
        if (current != null && current.Entry == pack) current = null;
        string path = Path.Combine(folder, pack.FileName);
        if (File.Exists(path)) File.Delete(path);
    }

    internal void Install(Pack pack, CancellationToken token, Action<int> progress)
    {
        token.ThrowIfCancellationRequested();
        byte[] data = fetch(new Uri(Releases + pack.FileName), pack.Size, token, progress);
        token.ThrowIfCancellationRequested();
        new Archive(pack, data);
        Directory.CreateDirectory(folder);
        CheckFolder();
        string path = Path.Combine(folder, pack.FileName);
        string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var output = new FileStream(temp, FileMode.CreateNew, FileAccess.Write))
                output.Write(data, 0, data.Length);
            token.ThrowIfCancellationRequested();
            if (File.Exists(path)) File.Replace(temp, path, null);
            else File.Move(temp, path);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }

    private static byte[] Read(Stream input, int size, Action<int> progress)
    {
        byte[] data = new byte[size];
        for (int offset = 0; offset < size;)
        {
            int length = input.Read(data, offset, size - offset);
            Require(length > 0);
            offset += length;
            if (progress != null) progress(offset);
        }
        Require(input.ReadByte() == -1);
        return data;
    }

    internal static Uri Redirect(string location)
    {
        Uri target;
        Require(Uri.TryCreate(location, UriKind.Absolute, out target) && target.Scheme == Uri.UriSchemeHttps &&
            target.Host == "release-assets.githubusercontent.com" && target.IsDefaultPort && target.UserInfo == "");
        return target;
    }

    private static byte[] Download(Uri url, int size, CancellationToken token, Action<int> progress)
    {
        ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
        using (var deadline = CancellationTokenSource.CreateLinkedTokenSource(token))
        {
            deadline.CancelAfter(120000);
            for (int hop = 0; hop <= 1; hop++)
            {
                deadline.Token.ThrowIfCancellationRequested();
                var request = (HttpWebRequest)WebRequest.Create(url);
                request.UserAgent = "UltimaVII-3DMod-VoicePacks";
                request.AllowAutoRedirect = false;
                request.Timeout = request.ReadWriteTimeout = 60000;
                request.CachePolicy = new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
                using (deadline.Token.Register(request.Abort))
                using (var response = (HttpWebResponse)request.GetResponse())
                {
                    int status = (int)response.StatusCode;
                    if (hop == 0 && (status == 301 || status == 302 || status == 303 || status == 307 || status == 308))
                    {
                        url = Redirect(response.Headers["Location"]);
                        continue;
                    }
                    Require(status == 200 && (response.ContentLength < 0 || response.ContentLength == size));
                    using (var input = response.GetResponseStream()) return Read(input, size, progress);
                }
            }
        }
        throw new InvalidDataException("Unexpected voice download redirect.");
    }
}
