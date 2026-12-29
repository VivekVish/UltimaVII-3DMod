using System;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

// The startup menu reads this from the installed launcher. It never starts
// a player, creates a profile or holds a save lock while awaiting a choice.
public sealed class AdventureSummary
{
    public int Count { get; internal set; }
    public int Named { get; internal set; }
    public long LastSaved { get; internal set; }
    public string Location { get; internal set; }
    public int Level { get; internal set; }
    public int Day { get; internal set; }

    public static AdventureSummary Read(string folder)
    {
        return CampaignStore.Inspect(Path.Combine(folder, "campaign.sqlite"));
    }
}

internal sealed partial class CampaignStore
{
    [DllImport(Library)]
    private static extern int sqlite3_open_v2(byte[] path, out IntPtr db, int flags, IntPtr vfs);

    private CampaignStore() { }

    internal static AdventureSummary Inspect(string path)
    {
        using (var store = new CampaignStore())
        {
            const int ReadOnly = 1;
            store.Check(sqlite3_open_v2(Encoding.UTF8.GetBytes(path + "\0"), out store.db, ReadOnly, IntPtr.Zero));
            store.Execute("BEGIN");
            return store.Summary();
        }
    }

    // Mirror save-store.js entries(). Read timestamps from the directory
    // and only fetch the latest preview. World data stays in the database.
    private AdventureSummary Summary()
    {
        var summary = new AdventureSummary();
        int? newest = null;
        long? npc = null;
        bool quick = false, saveInfo = false;
        Statement(@"SELECT path, modified FROM saves WHERE path GLOB '/first-person/*.sav'
                    OR path IN ('/first-person/blackgate/gamedat/npc.dat',
                                '/first-person/blackgate/gamedat/saveinfo.dat')", s =>
        {
            while (Next(s))
            {
                string path = Marshal.PtrToStringUni(sqlite3_column_text16(s, 0));
                long modified = sqlite3_column_int64(s, 1);
                int slot;
                if (path == "/first-person/blackgate/gamedat/npc.dat") { npc = modified; continue; }
                if (path == "/first-person/blackgate/gamedat/saveinfo.dat") { saveInfo = true; continue; }
                if (path == "/first-person/quick.sav") { quick = true; slot = -1; }
                else
                {
                    var auto = Regex.Match(path, @"^/first-person/checkpoints/([012])\.sav$");
                    if (auto.Success) slot = -3 - int.Parse(auto.Groups[1].Value);
                    else
                    {
                        var named = Regex.Match(path, @"^/first-person/blackgate/exult([0-9]{2}|[1-9][0-9]{2,3})bg\.sav$");
                        if (!named.Success) continue;
                        slot = int.Parse(named.Groups[1].Value);
                        ++summary.Named;
                    }
                }
                ++summary.Count;
                if (!newest.HasValue || modified > summary.LastSaved)
                {
                    summary.LastSaved = modified;
                    newest = slot;
                }
            }
        });
        if (!quick && saveInfo && npc.HasValue)
        {
            ++summary.Count;
            if (npc.Value > summary.LastSaved) { summary.LastSaved = npc.Value; newest = null; }
        }
        if (!newest.HasValue) return summary;
        Statement("SELECT bytes FROM saves WHERE path=? AND length(bytes)<=2097152", s =>
        {
            string key = "/first-person/previews/" + newest.Value.ToString(CultureInfo.InvariantCulture) + ".json";
            Check(sqlite3_bind_text16(s, 1, key, -1, Transient));
            if (!Next(s)) return;
            var data = new byte[sqlite3_column_bytes(s, 0)];
            if (data.Length == 0) return;
            Marshal.Copy(sqlite3_column_blob(s, 0), data, 0, data.Length);
            try
            {
                var preview = new JavaScriptSerializer().Deserialize<Preview>(Encoding.UTF8.GetString(data));
                if (preview == null || preview.time != summary.LastSaved) return;
                summary.Location = preview.location;
                summary.Level = preview.level;
                summary.Day = (preview.day ?? -1) + 1;
            }
            catch (ArgumentException) { } // The optional preview may predate the gallery.
            catch (InvalidOperationException) { }
        });
        return summary;
    }

    private sealed class Preview
    {
        public long time { get; set; }
        public string location { get; set; }
        public int level { get; set; }
        public int? day { get; set; }
    }
}
