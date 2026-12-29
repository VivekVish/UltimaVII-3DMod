using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

// Runs on the native window's message loop, even when the page is stuck
// inside an import, WebAssembly, or its first WebGL frame.
internal sealed class StartupTrace
{
    private readonly Form window;
    private readonly Timer watchdog = new Timer { Interval = 60000 };
    private readonly Stopwatch clock = Stopwatch.StartNew();
    private readonly string display;
    private readonly bool smoke;
    private string file, lastStep;
    private bool failed, atTitle;
    private Label banner;

    internal StartupTrace(Form owner, string folder, string report = null)
    {
        window = owner;
        smoke = report != null;
        display = smoke ? "test log" : @"%LOCALAPPDATA%\" + folder + @"\startup.log";
        try
        {
            if (smoke) file = report + ".log";
            else
            {
                var root = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                if (root.Length == 0) throw new IOException();
                file = Path.Combine(root, folder, "startup.log");
                Directory.CreateDirectory(Path.GetDirectoryName(file));
            }
            File.WriteAllText(file, DateTime.UtcNow.ToString("u") + "  " + folder + "  CLR " + Environment.Version + Environment.NewLine);
        }
        catch (Exception) { file = null; } // Diagnostics must never prevent play.
        // Without a compatibility manifest, OSVersion can report Windows 8.
        try
        {
            var version = FileVersionInfo.GetVersionInfo(Path.Combine(Environment.SystemDirectory, "kernel32.dll"));
            Log("Windows kernel32 " + version.FileVersion);
        }
        catch (Exception) { Log("Windows " + Environment.OSVersion.Version); }
        watchdog.Tick += delegate { Warn("No startup progress for 60 seconds. The game may still finish loading."); };
        window.Disposed += delegate { watchdog.Dispose(); };
    }

    internal string Script
    {
        get { return file == null ? "" : "window.ultimaStartupLog = '" + display.Replace("\\", "\\\\") + "';"; }
    }

    internal void Log(string text)
    {
        if (file == null) return;
        try { File.AppendAllText(file, clock.ElapsedMilliseconds + " ms  " + text + Environment.NewLine); }
        catch (Exception) { file = null; }
    }

    private void Warn(string reason)
    {
        watchdog.Stop();
        Log(reason + " Last step: " + lastStep);
        if (smoke || failed || window.IsDisposed) return;
        // A modeless notice lets a slow machine finish loading and recover.
        if (banner == null)
        {
            banner = new Label {
                Dock = DockStyle.Top, Height = window.Font.Height * 6, UseMnemonic = false,
                BackColor = Color.FromArgb(38, 24, 16), ForeColor = Color.White, TextAlign = ContentAlignment.MiddleCenter
            };
            window.Controls.Add(banner);
        }
        banner.Text = reason + "\nLast step: " + lastStep + (file == null ? "" : "\nLog: " + display);
        banner.Show();
        banner.BringToFront();
    }

    internal void Step(string text)
    {
        if (failed) return;
        atTitle = false;
        lastStep = text;
        Log("step " + text);
        watchdog.Stop();
        if (banner != null) banner.Hide();
        watchdog.Start();
    }

    internal static void CompleteStartup()
    {
        Guid id;
        if (!Guid.TryParseExact(Environment.GetEnvironmentVariable("U7_RENDERER_STARTUP"), "N", out id)) return;
        try
        {
            File.Delete(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "build", "renderer-" + id.ToString("N") + ".pending"));
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }

    internal void CleanExit()
    {
        if (!smoke && atTitle) CompleteStartup();
    }

    internal bool HandleMessage(string message)
    {
        if (!message.StartsWith("startup:", StringComparison.Ordinal)) return false;
        int split = message.IndexOf(' ');
        if (split < 0 || failed || message.Length > 1024) return true;
        string text = Regex.Replace(message.Substring(split + 1), @"[\x00-\x1f]", " ").Trim();
        // Keep absolute paths, URLs and arbitrary multiline diagnostics out of the log.
        text = Regex.Replace(text, @"(?i)(?:\b[a-z]+:[/\\]|\\\\).*", "[path]");
        string kind = message.Substring(8, split - 8);
        switch (kind)
        {
            case "step": Step(text); break;
            case "info": Log("info " + text); break;
            case "error":
            case "ready":
            case "done":
                failed = kind == "error";
                // WebGL context creation happens AFTER the title is ready.
                // Keep recovery armed until the world draws or the user quits at the title.
                atTitle = kind == "ready";
                if (!smoke && kind == "done") CompleteStartup();
                watchdog.Stop();
                if (banner != null) banner.Hide();
                Log(kind + " " + text);
                break;
        }
        return true;
    }

    internal void Observe(CoreWebView2 web)
    {
        web.NavigationCompleted += (s, e) =>
        {
            if (e.IsSuccess) Log("Title page navigation completed");
            else if (e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                Warn("Could not open the title screen. " + e.WebErrorStatus);
        };
        web.ProcessFailed += (s, e) =>
        {
            var kind = e.ProcessFailedKind;
            if (kind == CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                kind == CoreWebView2ProcessFailedKind.RenderProcessExited)
                Warn("The WebView2 player stopped. " + kind);
            else Log("WebView2 " + kind);
        };
    }
}
