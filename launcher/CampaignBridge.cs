using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;

// The desktop window holds the same SQLite writer lock as DirectX until
// close. No save files, HTTP endpoints or OS paths are exposed to a tab.
internal sealed class CampaignBridge : IDisposable
{
    private const string Prefix = "u7:campaign:";
    private static readonly string[] Keys = { "u7.3d.controls", "u7.3d.readingSize", "u7.3d.destination" };
    private readonly CampaignStore store;
    private readonly string file;
    private string preferences;
    private bool loaded;

    internal static string DirectoryFor(string home)
    {
        // The original DX folder remains the default so no SQLite file is
        // ever moved or replaced. Only conflicting legacy histories need two.
        string marker = Path.Combine(home, "campaigns-v1");
        string choice = Path.Combine(home, "campaign.txt");
        bool both = File.Exists(marker) && File.ReadAllText(marker).Trim() == "both";
        string name = both && (!File.Exists(choice) || File.ReadAllText(choice).Trim() == "WebGL")
            ? "WebGL" : "DirectX12";
        string directory = Path.Combine(home, name);
        if (both && !File.Exists(Path.Combine(directory, "campaign.sqlite")))
            throw new IOException("The selected campaign is missing. Restore it from backup or choose the other campaign in the startup menu.");
        return directory;
    }

    internal CampaignBridge(string directory)
    {
        file = Path.Combine(directory, "controls.json");
        store = new CampaignStore(directory);
        try
        {
            preferences = File.Exists(file) ? File.ReadAllText(file) : "{}";
            var serializer = new JavaScriptSerializer();
            var parsed = serializer.Deserialize<Dictionary<string, string>>(preferences);
            var shared = new Dictionary<string, string>();
            foreach (string key in Keys)
                if (parsed != null && parsed.ContainsKey(key)) shared.Add(key, parsed[key]);
            preferences = serializer.Serialize(shared);
        }
        catch (ArgumentException) { preferences = "{}"; }
        catch (InvalidOperationException) { preferences = "{}"; }
        catch { Dispose(); throw; }
    }

    public void Dispose() { store.Dispose(); }

    internal string Script(string url)
    {
        using (var input = new StreamReader(typeof(CampaignBridge).Assembly.GetManifestResourceStream("Campaign.js")))
            return input.ReadToEnd() + "(" + new JavaScriptSerializer().Serialize(url) + ",'" +
                Convert.ToBase64String(Encoding.UTF8.GetBytes(preferences)) + "');";
    }

    private string Request(string payload)
    {
        if (payload == "read")
        {
            loaded = false;
            var text = new StringBuilder();
            foreach (var pair in store.Read())
            {
                if (text.Length > 0) text.Append('\n');
                text.Append(pair.Key).Append('\t').Append(pair.Value.Modified.ToString(CultureInfo.InvariantCulture))
                    .Append('\t').Append(Convert.ToBase64String(pair.Value.Bytes));
            }
            loaded = true;
            return text.ToString();
        }

        string[] lines = payload.Split('\n');
        if (!loaded || lines.Length < 4 || lines[0] != "save") throw new InvalidDataException("Invalid save request.");
        var updates = new Dictionary<string, CampaignStore.Entry>();
        var removed = new List<string>();
        for (int i = 4; i < lines.Length; i++)
        {
            string[] row = lines[i].Split('\t');
            if (row.Length == 1) removed.Add(row[0]);
            else if (row.Length == 3)
                updates.Add(row[0], new CampaignStore.Entry(long.Parse(row[1], CultureInfo.InvariantCulture),
                    Convert.FromBase64String(row[2])));
            else throw new InvalidDataException("Invalid campaign entry.");
        }

        var settings = new Dictionary<string, string>();
        for (int i = 0; i < Keys.Length; ++i)
            if (lines[i + 1] != "-")
                settings.Add(Keys[i], Encoding.UTF8.GetString(Convert.FromBase64String(lines[i + 1])));
        string next = new JavaScriptSerializer().Serialize(settings);
        if (next != preferences)
        {
            string temp = file + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                File.WriteAllText(temp, next);
                if (File.Exists(file)) File.Replace(temp, file, null);
                else File.Move(temp, file);
                preferences = next;
            }
            finally { if (File.Exists(temp)) File.Delete(temp); }
        }
        if (updates.Count != 0 || removed.Count != 0) store.Apply(updates, removed);
        return "ok";
    }

    // The window checks the sender URL before dispatch. Acknowledge only
    // after the entire batch has committed, including explicit deletions.
    internal bool Handle(CoreWebView2 web, string url, string message)
    {
        if (!message.StartsWith(Prefix, StringComparison.Ordinal)) return false;
        int end = message.IndexOf('\n');
        if (web.Source != url || end < Prefix.Length + 1 || end > Prefix.Length + 10) return true;
        string reply;
        try { reply = Request(message.Substring(end + 1)); }
        catch (Exception error) { reply = "!" + error.Message; }
        web.PostWebMessageAsString(message.Substring(0, end + 1) + reply);
        return true;
    }
}
