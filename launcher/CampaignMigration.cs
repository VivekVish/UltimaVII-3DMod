using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// The old desktop player and DirectX used different stores for exactly the
// same virtual volume. Import the old WebGL copy once, leaving it intact.
internal static class CampaignMigration
{
    internal static void Prepare(string home, string url)
    {
        string marker = Path.Combine(home, "campaigns-v1");
        if (File.Exists(marker)) return;
        Directory.CreateDirectory(home);
        FileStream gate;
        try { gate = File.Open(marker + ".lock", FileMode.OpenOrCreate, FileAccess.Write, FileShare.None); }
        catch (IOException error)
        {
            throw new IOException("Could not lock the campaign folder. If another launcher is preparing saves, wait for it to finish.", error);
        }
        using (gate)
        {
            if (File.Exists(marker)) return;
            bool both = Import(home, url);
            WriteNew(marker, both ? "both" : "single");
        }
    }

    private static void WriteNew(string path, string data)
    {
        string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var file = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                byte[] bytes = Encoding.UTF8.GetBytes(data);
                file.Write(bytes, 0, bytes.Length);
                file.Flush(true);
            }
            File.Move(temp, path);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }

    private static bool HasProgress(Dictionary<string, CampaignStore.Entry> files)
    {
        // The launcher can create exult.cfg even before starting a game.
        // Treat an unrecognized save file conservatively as player progress.
        foreach (string path in files.Keys)
            if (path != "/first-person/exult.cfg") return true;
        return false;
    }

    private static bool HasBrowserData(string original)
    {
        string profile = Path.Combine(original, "EBWebView", "Default");
        // Chromium may also place storage buckets in WebStorage. That
        // directory's quota accounting files alone do not imply a database.
        foreach (string name in new[] { "IndexedDB", "WebStorage" })
        {
            try
            {
                foreach (string folder in Directory.EnumerateDirectories(Path.Combine(profile, name)))
                    return true;
            }
            catch (DirectoryNotFoundException) { }
        }
        return false;
    }

    private static bool Import(string home, string url)
    {
        string original = Path.Combine(home, "Player");
        string current = Path.Combine(home, "DirectX12");
        string separate = Path.Combine(home, "WebGL");
        bool hasSeparate = File.Exists(Path.Combine(separate, "campaign.sqlite"));
        bool hasBrowserData = HasBrowserData(original);
        if (!hasBrowserData && !hasSeparate) return false;
        using (var shared = new CampaignStore(current))
        {
            // If the process stopped between the SQLite commit and the
            // outer marker, the transaction's own marker is authoritative.
            if (shared.Imported) return false;
            if (hasSeparate)
            {
                using (var legacy = new CampaignStore(separate))
                {
                    if (legacy.Imported) return true;
                    if (HasProgress(legacy.Read()))
                        throw new IOException("The WebGL campaign folder already contains another game. Its saves have been left intact.");
                }
            }
            if (!hasBrowserData) return false;
            bool both = false;
            var reader = new LegacyReader();
            reader.Read(original, url, () =>
            {
                if (!HasProgress(reader.Files)) return;
                both = HasProgress(shared.Read());
                if (!both) reader.Save(current, shared);
                else
                {
                    using (var legacy = new CampaignStore(separate))
                    {
                        if (HasProgress(legacy.Read()))
                            throw new IOException("The other campaign changed while importing. Please try again.");
                        reader.Save(separate, legacy);
                    }
                }
            });
            return both;
        }
    }

    private sealed class LegacyReader
    {
        internal readonly Dictionary<string, CampaignStore.Entry> Files =
            new Dictionary<string, CampaignStore.Entry>(StringComparer.Ordinal);
        private string settings;

        internal void Save(string directory, CampaignStore store)
        {
            string controls = Path.Combine(directory, "controls.json");
            if (settings != "{}" && !File.Exists(controls)) WriteNew(controls, settings);
            store.Apply(Files, new string[0], true);
        }

        private bool Receive(string message)
        {
            string[] fields = message.Split(new[] { '\n' }, 4);
            if (fields[0] == "error") throw new IOException(message.Substring(6));
            if (fields[0] == "file" && fields.Length == 4)
            {
                Files.Add(fields[1], new CampaignStore.Entry(long.Parse(fields[2], CultureInfo.InvariantCulture),
                    Convert.FromBase64String(fields[3])));
                return false;
            }
            if (fields[0] != "done" || fields.Length != 3 ||
                fields[1] != Files.Count.ToString(CultureInfo.InvariantCulture))
                throw new InvalidDataException("The WebGL campaign transfer was incomplete.");
            settings = fields[2];
            return true;
        }

        private static byte[] Document()
        {
            using (var stream = typeof(CampaignMigration).Assembly.GetManifestResourceStream("LegacyCampaign.js"))
            {
                if (stream == null) throw new IOException("The WebGL import script is missing from the launcher.");
                using (var reader = new StreamReader(stream))
                    return Encoding.UTF8.GetBytes("<!doctype html><meta charset=utf-8><script>" +
                        reader.ReadToEnd() + "</script>");
            }
        }

        // A message loop services WebView2 callbacks. Neither the parent
        // nor its child view is ever shown, focused or activated.
        internal void Read(string profile, string url, Action commit)
        {
            byte[] page = Document();
            using (var host = new Form { ShowInTaskbar = false })
            using (var view = new WebView2())
            using (var loop = new ApplicationContext())
            using (var timeout = new Timer { Interval = 90000 })
            {
                host.Controls.Add(view);
                IntPtr parent = host.Handle;
                IntPtr child = view.Handle;
                Exception failure = null;
                bool finished = false;
                Action<Exception> finish = error =>
                {
                    if (finished) return;
                    finished = true;
                    failure = error;
                    // Unwind WebView2's callback before disposing the view.
                    host.BeginInvoke(new Action(loop.ExitThread));
                };
                timeout.Tick += (s, e) => finish(new IOException("Reading the old WebGL campaign timed out."));
                host.BeginInvoke(new Action(async () =>
                {
                    try
                    {
                        var environment = await CoreWebView2Environment.CreateAsync(null, profile);
                        if (finished) return;
                        await view.EnsureCoreWebView2Async(environment);
                        if (finished) return;
                        var web = view.CoreWebView2;
                        web.Settings.AreDefaultScriptDialogsEnabled = false;
                        web.NewWindowRequested += (s, e) => e.Handled = true;
                        web.NavigationStarting += (s, e) => e.Cancel = e.Uri != url;
                        web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All,
                            CoreWebView2WebResourceRequestSourceKinds.All);
                        web.WebResourceRequested += (s, e) =>
                        {
                            bool document = e.Request.Uri == url &&
                                e.ResourceContext == CoreWebView2WebResourceContext.Document;
                            e.Response = document ? environment.CreateWebResourceResponse(
                                new MemoryStream(page, false), 200, "OK",
                                "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\n" +
                                "Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'") :
                                environment.CreateWebResourceResponse(null, 403, "Blocked", "");
                        };
                        web.NavigationCompleted += (s, e) =>
                        {
                            if (!e.IsSuccess) finish(new IOException("Could not open the local WebGL import page. " + e.WebErrorStatus));
                        };
                        web.WebMessageReceived += (s, e) =>
                        {
                            if (finished || e.Source != url) return;
                            try
                            {
                                if (!Receive(e.TryGetWebMessageAsString())) return;
                                commit();
                                finish(null);
                            }
                            catch (Exception error) { finish(error); }
                        };
                        web.Navigate(url);
                    }
                    catch (Exception error) { finish(error); }
                }));
                timeout.Start();
                Application.Run(loop);
                if (!finished) throw new IOException("The WebGL campaign transfer was interrupted.");
                if (failure != null)
                    throw new IOException("Could not import the old WebGL campaign. " + failure.Message, failure);
            }
        }
    }
}
