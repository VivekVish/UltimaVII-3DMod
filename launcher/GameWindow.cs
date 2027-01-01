using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// The HTML, renderer and workers use one stable HTTPS origin. Only the
// validated data package uses a second, intercepted origin.
internal sealed class GameWindow : Form
{
    private readonly WebView2 view = new WebView2();
    private readonly StartupTrace startup;
    private const string Host = "u7mod.example";
    private const string Origin = "https://" + Host;
    internal const string Url = Origin + "/3d.html";
    private const string UpdateUrl = "https://github.com/VivekVish/UltimaVII-3DMod/archive/refs/heads/main.zip";
    private static readonly string Updater = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Update Ultima VII 3D Mod.exe");
    private string updateRevision;
    private const string PackageUrl = "https://data.u7mod.invalid/exult.data";
    private readonly byte[] package;
    private readonly string profile;
    private readonly bool smoke;
    private string smokeResult;
    private bool servedPackage;
    private Rectangle restoreBounds;
    private bool fullscreen, closing, allowClose;
    private TaskCompletionSource<bool> flushed;

    [DllImport("user32.dll")] private static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] private static extern bool ShowWindowAsync(IntPtr window, int command);

    internal static void Play(byte[] data)
    {
        bool first;
        using (var instance = new Mutex(true, @"Local\UltimaVII_3DMod_Player", out first))
        {
            if (!first)
            {
                using (var current = Process.GetCurrentProcess())
                foreach (var player in Process.GetProcessesByName(current.ProcessName))
                using (player)
                {
                    var handle = player.MainWindowHandle;
                    if (player.Id == current.Id || handle == IntPtr.Zero) continue;
                    if (IsIconic(handle)) ShowWindowAsync(handle, 9); // SW_RESTORE
                    SetForegroundWindow(handle);
                    break;
                }
                StartupTrace.CompleteStartup(); // Switched to the existing window.
                return;
            }
            try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } // Per-monitor DPI v2
            catch (EntryPointNotFoundException) { }
            Application.EnableVisualStyles();
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "UltimaVII-3DMod", "Player");
            using (var window = new GameWindow(data, profile)) Application.Run(window);
        }
    }

    // Use the same executable and rendering path without joining an existing
    // game, opening the player's save profile or activating a visible window.
    internal static bool Smoke(byte[] data, string report)
    {
        string profile = Path.Combine(Path.GetTempPath(), "UltimaVII-3DMod-" + Guid.NewGuid().ToString("N"));
        string result = "FAIL Player stopped before the world loaded.";
        try
        {
            Application.EnableVisualStyles();
            using (var window = new GameWindow(data, profile, report))
            {
                Application.Run(window);
                if (window.smokeResult != null) result = window.smokeResult;
            }
        }
        catch (Exception error) { result = "FAIL " + error; }
        finally
        {
            // Wait briefly for WebView2 to release the unique temporary profile.
            for (int tries = 0; tries < 12 && Directory.Exists(profile); ++tries)
            {
                try { Directory.Delete(profile, true); break; }
                catch (IOException) { Thread.Sleep(180); }
                catch (UnauthorizedAccessException) { Thread.Sleep(180); }
            }
        }
        File.WriteAllText(report, result + Environment.NewLine);
        return result.StartsWith("PASS", StringComparison.Ordinal);
    }

    protected override bool ShowWithoutActivation { get { return smoke; } }
    protected override CreateParams CreateParams
    {
        get
        {
            var parameters = base.CreateParams;
            if (smoke) parameters.ExStyle |= 0x08000000; // WS_EX_NOACTIVATE
            return parameters;
        }
    }

    private GameWindow(byte[] data, string saveProfile, string report = null)
    {
        package = data;
        profile = saveProfile;
        smoke = report != null;
        startup = new StartupTrace(this, "UltimaVII-3DMod", report);
        startup.Log("Verified game data (" + package.Length + " bytes)");
        Text = "Ultima VII - The Black Gate in 3D";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(8, 13, 18);
        StartPosition = FormStartPosition.Manual;
        if (smoke)
        {
            ShowInTaskbar = false;
            FormBorderStyle = FormBorderStyle.None;
            var desktop = SystemInformation.VirtualScreen;
            Bounds = new Rectangle(desktop.Left - 1500, desktop.Top - 900, 1280, 720);
        }
        else
        {
            var area = Screen.FromPoint(Cursor.Position).WorkingArea;
            int width = Math.Min(1440, area.Width * 4 / 5);
            int height = Math.Min(width * 9 / 16, area.Height * 4 / 5);
            Bounds = new Rectangle(area.X + (area.Width - width) / 2, area.Y + (area.Height - height) / 2, width, height);
            ToggleFullscreen();
        }
        view.DefaultBackgroundColor = BackColor;
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        Shown += StartPlayer;
        FormClosing += CheckExit;
    }

    private void ToggleFullscreen()
    {
        var screen = Screen.FromControl(this);
        if (!fullscreen)
        {
            restoreBounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = screen.Bounds;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = restoreBounds;
        }
        fullscreen = !fullscreen;
    }

    // WebView zoom changes the layout without resizing the physical window.
    // Use the page's actual pixel ratio, which can differ from WinForms DPI.
    private void ApplyUiScale(string message)
    {
        if (view.IsDisposed || view.ClientSize.IsEmpty || WindowState == FormWindowState.Minimized) return;
        string[] parts = message.Split(':');
        double dpi, scale;
        if (parts.Length != 3 || !double.TryParse(parts[2], NumberStyles.AllowDecimalPoint,
            CultureInfo.InvariantCulture, out dpi) || !(dpi >= 0.5 && dpi <= 8)) return;
        switch (parts[1])
        {
            case "0.8": scale = 0.8; break;
            case "1": scale = 1; break;
            case "1.15": scale = 1.15; break;
            case "1.25": scale = 1.25; break;
            case "1.5": scale = 1.5; break;
            default: return;
        }
        double fit = Math.Min(view.ClientSize.Width / 800.0, view.ClientSize.Height / 450.0);
        double zoom = Math.Min(scale, Math.Max(1, fit / dpi));
        if (Math.Abs(view.ZoomFactor - zoom) < .0001) return;
        view.CoreWebView2.PostWebMessageAsJson("{\"uiZoom\":" + zoom.ToString(CultureInfo.InvariantCulture) + "}");
        view.ZoomFactor = zoom;
    }

    // innerWidth and innerHeight are rounded CSS pixels. Give the game
    // exact window dimensions at fractional Windows DPI and interface zoom.
    private void ReportOutputSize()
    {
        var size = view.ClientSize;
        if (view.IsDisposed || size.Width <= 0 || size.Height <= 0 || WindowState == FormWindowState.Minimized) return;
        view.CoreWebView2.PostWebMessageAsJson("{\"outputSize\":{\"width\":" + size.Width +
            ",\"height\":" + size.Height + "}}");
    }

    // Git checkouts lack the revision stamp added to exported ZIPs.
    private static string CheckoutRevision(string git)
    {
        try
        {
            string revision = File.ReadAllText(Path.Combine(git, "HEAD")).Trim();
            if (revision == "ref: refs/heads/main")
            {
                string branch = Path.Combine(git, "refs", "heads", "main");
                if (File.Exists(branch)) revision = File.ReadAllText(branch).Trim();
                else
                {
                    foreach (string line in File.ReadLines(Path.Combine(git, "packed-refs")))
                    {
                        if (!Regex.IsMatch(line, @"\A[0-9a-f]{40} refs/heads/main\z")) continue;
                        revision = line.Substring(0, 40);
                        break;
                    }
                }
            }
            if (Regex.IsMatch(revision, @"\A[0-9a-f]{40}\z")) return revision;
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        return null;
    }

    private async void StartPlayer(object sender, EventArgs args)
    {
        try
        {
            CoreWebView2EnvironmentOptions options = null;
            if (smoke)
            {
                StartTimeout();
                options = new CoreWebView2EnvironmentOptions();
                options.AdditionalBrowserArguments = "--mute-audio --disable-background-timer-throttling " +
                    "--disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion";
            }
            startup.Step("Starting WebView2");
            var environment = await CoreWebView2Environment.CreateAsync(null, profile, options);
            if (IsDisposed) return;
            startup.Step("Initializing WebView2 " + environment.BrowserVersionString);
            await view.EnsureCoreWebView2Async(environment);
            if (IsDisposed) return;
            var web = view.CoreWebView2;
            startup.Observe(web);
            web.SetVirtualHostNameToFolderMapping(Host, Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "dist"),
                CoreWebView2HostResourceAccessKind.Deny);
            web.AddWebResourceRequestedFilter(PackageUrl, CoreWebView2WebResourceContext.All,
                CoreWebView2WebResourceRequestSourceKinds.All);
            web.WebResourceRequested += (s, e) =>
            {
                if (e.Request.Uri != PackageUrl || e.Request.Method != "GET")
                {
                    e.Response = environment.CreateWebResourceResponse(Stream.Null, 403, "Forbidden", "");
                    return;
                }
                // WebView2 reads this stream asynchronously after the callback returns.
                e.Response = environment.CreateWebResourceResponse(new MemoryStream(package, false), 200, "OK",
                    "Content-Type: application/octet-stream\r\nContent-Length: " + package.Length +
                    "\r\nAccess-Control-Allow-Origin: " + Origin + "\r\nCache-Control: no-store\r\n");
                servedPackage = true;
                startup.Log("Received data request and supplied the verified package");
            };
            var settings = web.Settings;
            if (smoke)
            {
                web.IsMuted = true;
                settings.AreDefaultScriptDialogsEnabled = false;
            }
            settings.AreBrowserAcceleratorKeysEnabled = false;
            settings.AreDefaultContextMenusEnabled = false;
            settings.IsZoomControlEnabled = false;
            settings.IsPinchZoomEnabled = false;
            settings.IsSwipeNavigationEnabled = false;
            settings.IsStatusBarEnabled = false;
            MultiplayerBridge multiplayer = null;
            Action disconnect = () =>
            {
                if (multiplayer != null) multiplayer.Dispose();
                multiplayer = null;
            };
            Disposed += delegate { disconnect(); };
            // A crashed game page can no longer turn off the microphone.
            web.ProcessFailed += (s, e) =>
            {
                if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited ||
                    e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) disconnect();
            };
            web.NavigationStarting += (s, e) =>
            {
                e.Cancel = e.Uri != Url;
                if (!e.Cancel) disconnect();
                if (!e.Cancel) startup.Step("Opening title page");
            };
            web.NewWindowRequested += (s, e) =>
            {
                e.Handled = true;
                if (smoke || !e.IsUserInitiated || web.Source != Url || e.Uri != UpdateUrl) return;
                try { Process.Start(UpdateUrl); }
                catch (System.ComponentModel.Win32Exception)
                {
                    BeginInvoke(new Action(() => MessageBox.Show(this,
                        "Could not open the default browser. Download the mod from\n" + UpdateUrl,
                        Text, MessageBoxButtons.OK, MessageBoxIcon.Warning)));
                }
            };
            var directory = smoke ? Path.Combine(profile, "SmokeCampaign") :
                CampaignBridge.DirectoryFor(Path.GetDirectoryName(profile));
            var campaign = new CampaignBridge(directory);
            Disposed += delegate { campaign.Dispose(); };
            {
                string home = smoke ? profile : Path.GetDirectoryName(profile);
                var voices = new SpokenNames(home, Program.VerifiedInstallation);
                Disposed += delegate { voices.Dispose(); };
                web.WebMessageReceived += async (s, e) =>
                {
                    if (e.Source != Url || web.Source != Url) return;
                    try
                    {
                        string request = e.TryGetWebMessageAsString();
                        if (!request.StartsWith("spoken|", StringComparison.Ordinal)) return;
                        string reply = await Task.Run(() => voices.Reply(request));
                        if (!IsDisposed && web.Source == Url) web.PostWebMessageAsJson(reply);
                    }
                    catch (ArgumentException) { }
                    catch (InvalidOperationException) { }
                    catch (COMException) { }
                };
            }
            await web.AddScriptToExecuteOnDocumentCreatedAsync(campaign.Script(Url));
            var mouse = new RelativeMouse(this, view);
            view.SizeChanged += delegate { ReportOutputSize(); };
            web.WebMessageReceived += (s, e) =>
            {
                if (e.Source != Url) return;
                string message;
                try { message = e.TryGetWebMessageAsString(); }
                catch (ArgumentException) { return; }
                if (message.StartsWith("multiplayer|", StringComparison.Ordinal) && web.Source == Url)
                {
                    if (multiplayer == null)
                    {
                        MultiplayerBridge bridge = null;
                        bridge = new MultiplayerBridge(reply =>
                        {
                            try
                            {
                                BeginInvoke(new Action(() =>
                                {
                                    if (!IsDisposed && multiplayer == bridge && web.Source == Url)
                                        web.PostWebMessageAsJson("{\"multiplayer\":" + reply + "}");
                                }));
                            }
                            catch (InvalidOperationException) { } // Window closed.
                        });
                        multiplayer = bridge;
                    }
                    if (!multiplayer.Send(message.Substring("multiplayer|".Length)))
                    {
                        disconnect();
                        web.PostWebMessageAsJson("{\"multiplayer\":{\"type\":\"closed\",\"message\":\"The multiplayer connection stalled.\"}}");
                    }
                    return;
                }
                if (campaign.Handle(web, Url, message)) return;
                if (message == "output-size") { ReportOutputSize(); return; }
                if (message.StartsWith("ui-scale:", StringComparison.Ordinal))
                {
                    ApplyUiScale(message);
                    return;
                }
                if (startup.HandleMessage(message) || mouse.HandleMessage(message) || smoke) return;
                if (Regex.IsMatch(message, @"\Aupdate:[0-9a-f]{40}\z") && !closing && updateRevision == null)
                {
                    updateRevision = message.Substring(7);
                    BeginInvoke(new Action(Close));
                    return;
                }
                switch (message)
                {
                    case "fullscreen": ToggleFullscreen(); break;
                    case "quit": BeginInvoke(new Action(Close)); break;
                    case "flushed": if (flushed != null) flushed.TrySetResult(true); break;
                    case "flush-failed": if (flushed != null) flushed.TrySetResult(false); break;
                }
            };
            string revision = CheckoutRevision(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, ".git"));
            string stamp = revision == null ? "" : "window.ultimaCheckoutRevision = '" + revision + "';";
            stamp += "if (window === top) window.ultimaLocalSpeech = true;";
            stamp += "if (window === top) window.ultimaMultiplayer = true;";
            // Returning to the title reloads the page in the same window.
            stamp += @"if (window === top) {
                const host = chrome.webview;
                let zoom = Number(sessionStorage.getItem('u7.webgl.zoom')) || 1;
                window.ultimaFullscreen = (sessionStorage.getItem('u7.webgl.fullscreen') ?? '" + (fullscreen ? "true" : "false") + @"') === 'true';
                window.addEventListener('pagehide', () => sessionStorage.setItem('u7.webgl.fullscreen', window.ultimaFullscreen));
                Object.defineProperty(window, 'ultimaDisplayRatio', {get: () => window.devicePixelRatio / zoom});
                let requested = 1;
                const apply = () => host.postMessage('ui-scale:' + requested + ':' + window.ultimaDisplayRatio);
                window.ultimaSetUIScale = scale => { requested = scale; apply(); };
                window.addEventListener('resize', () => { if (requested > 1) apply(); });
                host.addEventListener('message', ({data}) => {
                    if (data?.uiZoom) {
                        zoom = data.uiZoom;
                        sessionStorage.setItem('u7.webgl.zoom', zoom);
                    }
                    if (data?.outputSize) {
                        const prev = window.ultimaOutputSize;
                        const {width, height} = data.outputSize;
                        if (width === prev?.width && height === prev?.height) return;
                        window.ultimaOutputSize = data.outputSize;
                        window.dispatchEvent(new Event('resize'));
                    }
                });
                host.postMessage('output-size');
            }";
            if (!smoke && File.Exists(Updater))
                stamp += @"if (window === top) window.ultimaInstallUpdate = sha => new Promise((resolve, reject) => {
                    if (!navigator.userActivation.isActive || !/^[a-f0-9]{40}$/.test(sha)) return reject();
                    const host = chrome.webview;
                    const failed = event => {
                        if (event.data !== 'update-failed') return;
                        host.removeEventListener('message', failed);
                        reject();
                    };
                    host.addEventListener('message', failed);
                    host.postMessage('update:' + sha);
                });";
            await web.AddScriptToExecuteOnDocumentCreatedAsync("window.ultimaPlayer = true; window.ultimaRelativeMouse = true; window.ultimaSharedSaves = true;" + stamp + startup.Script);
            web.Navigate(Url);
            if (smoke) await TestPlayer(web);
            else view.Focus();
        }
        catch (Exception error)
        {
            if (IsDisposed) return;
            startup.Log("WebView2 failed: " + error.GetType().Name + " " + error.HResult.ToString("X8"));
            if (smoke) { EndSmoke("FAIL " + error); return; }
            MessageBox.Show(this, "Could not start the 3D player.\n\n" +
                error.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            allowClose = true;
            Close();
        }
    }

    private async void StartTimeout()
    {
        await Task.Delay(150000);
        EndSmoke("FAIL Startup timed out. Data served: " + servedPackage);
    }

    private void EndSmoke(string result)
    {
        if (IsDisposed || smokeResult != null) return;
        startup.Log(result.StartsWith("PASS", StringComparison.Ordinal) ? "Test passed" : "Test failed");
        smokeResult = result;
        allowClose = true;
        BeginInvoke(new Action(Close));
    }

    private async Task TestPlayer(CoreWebView2 web)
    {
        // canvas.dataset.view is assigned after view.render() in the 3D frame loop.
        // Require two completed samples to catch startup failures just after Enter.
        const string test = @"(() => {
            const el = id => document.getElementById(id);
            if (!el('failure')) return 'loading';
            if (!el('failure').hidden) return 'FAIL ' + el('failure').textContent;
            if (!window.Module?.play || !el('start')) return 'loading';
            if (!el('title').hidden) {
                if (typeof window.ultimaSpokenName !== 'function') return 'loading';
                if (!window.speechCheck) {
                    window.speechCheck = 'pending';
                    window.ultimaSpokenName('status','Test').then(r => window.speechCheck = r.state);
                }
                if (window.speechCheck === 'pending') return 'checking voice control';
                if (window.speechCheck !== 'missing') return 'FAIL Local voice control unavailable';
                if (!el('start').disabled) el('start').click();
                return 'entering';
            }
            const canvas = el('world');
            if (el('hud').hidden || !canvas.dataset.view || !canvas.width || !canvas.height) return 'drawing';
            const state = JSON.parse(Module.ccall('u7_fp_state', 'string', ['number'], [0]));
            if (!state.ready || !(state.hp > 0)) return 'starting';
            return 'PASS ' + canvas.dataset.view + ' ' + canvas.width + 'x' + canvas.height +
                ' position ' + state.x + ',' + state.y + ' HP ' + state.hp;
        })()";
        int samples = 0;
        while (!IsDisposed && smokeResult == null)
        {
            await Task.Delay(300);
            if (IsDisposed || smokeResult != null) return;
            string value = (await web.ExecuteScriptAsync(test)).Trim('"');
            if (value.StartsWith("FAIL", StringComparison.Ordinal)) { EndSmoke(value); return; }
            if (value.StartsWith("PASS", StringComparison.Ordinal))
            {
                if (++samples == 2) EndSmoke(servedPackage ? value : "FAIL Package was not served by the player.");
            }
            else samples = 0;
        }
    }

    // Even asking the page whether the title is visible can stall if the
    // renderer is hung. Keep the existing confirmation before abandoning it.
    private static async Task<string> ExitScript(CoreWebView2 web, string script)
    {
        var response = web.ExecuteScriptAsync(script);
        if (await Task.WhenAny(response, Task.Delay(6000)) != response)
            throw new IOException("The game did not respond. Unsaved progress may be lost.");
        return await response;
    }

    private async void CheckExit(object sender, FormClosingEventArgs args)
    {
        if (smoke || allowClose || args.CloseReason == CloseReason.WindowsShutDown || view.CoreWebView2 == null) return;
        args.Cancel = true;
        if (closing) return;
        closing = true;
        try
        {
            // Finish pending disk writes without replacing the player's
            // quicksave. Closing the title screen needs no confirmation.
            var web = view.CoreWebView2;
            if (updateRevision != null)
            {
                if (await ExitScript(web, "document.getElementById('title')?.hidden === false && document.getElementById('updates')?.open") != "true")
                    throw new IOException("Update from the title screen only.");
            }
            else if (await ExitScript(web, "!!document.getElementById('title')?.hidden") == "true"
                && MessageBox.Show(this, "Quit to the desktop? Progress since your last save will be lost.", Text,
                    MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
            flushed = new TaskCompletionSource<bool>();
            await ExitScript(web, @"if (window.Module?.flush && Module.play) {
                Module.flush().then(() => chrome.webview.postMessage('flushed'),
                    () => chrome.webview.postMessage('flush-failed'));
            } else chrome.webview.postMessage('flushed');");
            if (await Task.WhenAny(flushed.Task, Task.Delay(6000)) != flushed.Task || !flushed.Task.Result)
                throw new IOException("Could not confirm the last save finished writing.");
            if (updateRevision != null)
            {
                using (var player = Process.GetCurrentProcess())
                    Process.Start(new ProcessStartInfo(Updater, updateRevision + " " + player.Id) {
                        WorkingDirectory = AppDomain.CurrentDomain.BaseDirectory, UseShellExecute = false });
            }
            startup.CleanExit();
        }
        catch (Exception error)
        {
            if (updateRevision != null)
            {
                updateRevision = null;
                if (!IsDisposed) view.CoreWebView2.PostWebMessageAsString("update-failed");
                return;
            }
            if (MessageBox.Show(this, error.Message + "\n\nQuit anyway?", Text, MessageBoxButtons.YesNo,
                MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
        }
        finally { closing = false; }
        allowClose = true;
        BeginInvoke(new Action(Close));
    }
}
