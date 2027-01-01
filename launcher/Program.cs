using System;
using System.Collections.Generic;
using System.IO;
using System.Windows.Forms;
using Microsoft.Win32;

internal static class Program
{
    internal static string VerifiedInstallation { get; private set; }
    private const string Title = "Ultima VII 3D Mod";
    private static readonly string Settings = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "UltimaVII-3DMod", "installation.txt");

    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Length == 1 && (args[0] == "--multiplayer" || args[0] == "--multiplayer-test"))
        {
            try { return MultiplayerBridge.Serve(args[0] == "--multiplayer-test"); }
            catch (IOException) { return 1; }
        }
        if (args.Length == 1 && args[0] == "--spoken-names")
        {
            try { return SpokenNames.Serve(); }
            catch (IOException) { return 1; } // The native player closed its pipe.
        }
        // Verification uses only the given path and never opens the player's save profile.
        bool check = args.Length == 2 && args[0] == "--check";
        bool smoke = args.Length == 3 && args[0] == "--smoke";
        try
        {
            if (check || smoke)
            {
                byte[] verified = GameData.Assemble(args[1]);
                if (check) return 0;
                return GameWindow.Smoke(verified, args[2]) ? 0 : 2;
            }
            string missing = MissingModFile();
            if (missing != null)
                throw new FileNotFoundException("Missing mod file " + missing +
                    ".\nExtract the complete mod archive to a new folder before launching.");
            // The portable EXE is the normal first-run entry. When the
            // chooser starts this EXE for WebGL it supplies --webgl, so the
            // game and its installation checks run exactly once. Shift,
            // explicit paths and the verification commands stay independent.
            string root = AppDomain.CurrentDomain.BaseDirectory;
            if (args.Length == 1 && args[0] == "--prepare-campaign")
            {
                CampaignMigration.Prepare(Path.GetDirectoryName(Settings), GameWindow.Url);
                return 0;
            }
            string startup = Path.Combine(root, "native", "run.ps1");
            Keys modifiers = Control.ModifierKeys;
            if (args.Length == 0 && (modifiers & Keys.Shift) == 0 && File.Exists(startup))
            {
                string powershell = Path.Combine(Environment.SystemDirectory, "WindowsPowerShell", "v1.0", "powershell.exe");
                var start = new System.Diagnostics.ProcessStartInfo(powershell,
                    "-NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File \"" + startup +
                    "\" -Desktop -Fullscreen" + ((modifiers & Keys.Control) != 0 ? " -Renderer Choose" : ""));
                start.WorkingDirectory = root;
                start.UseShellExecute = false;
                start.CreateNoWindow = true;
                System.Diagnostics.Process.Start(start);
                return 0;
            }
            bool choose = (modifiers & Keys.Shift) != 0 || (args.Length == 1 && args[0] == "--choose");
            string initial = !choose && args.Length == 1 && args[0] != "--webgl" ? args[0] : null;
            byte[] data = FindGame(choose, initial);
            if (data == null)
            {
                StartupTrace.CompleteStartup(); // Cancelled the installation picker.
                return 1;
            }
            CampaignMigration.Prepare(Path.GetDirectoryName(Settings), GameWindow.Url);
            GameWindow.Play(data);
            return 0;
        }
        catch (Exception ex)
        {
            if (check) return 1;
            if (smoke)
            {
                File.WriteAllText(args[2], "FAIL " + ex);
                return 2;
            }
            MessageBox.Show(ex.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    private static string MissingModFile()
    {
        foreach (string relative in new[] { "dist/3d.html", "dist/first-person/startup.js", "dist/first-person/game.js",
            "dist/engine-3d/exult.wasm", "dist/engine-3d/exult.js", "dist/engine-3d/exult.base",
            "dist/engine-3d/static.tsv", "Microsoft.Web.WebView2.Core.dll",
            "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll" })
        {
            if (!File.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, relative))) return relative;
        }
        return null;
    }

    private static IEnumerable<string> Candidates()
    {
        if (File.Exists(Settings)) yield return File.ReadAllText(Settings).Trim();
        foreach (RegistryView view in new[] { RegistryView.Registry32, RegistryView.Registry64 })
        {
            string path = null;
            try
            {
                using (var hive = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, view))
                using (var key = hive.OpenSubKey(@"SOFTWARE\GOG.com\Games\1207662623"))
                    if (key != null) path = key.GetValue("path") as string;
            }
            catch (System.Security.SecurityException) { }
            catch (UnauthorizedAccessException) { }
            if (path != null) yield return path;
        }
        foreach (var dir in new[] { Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.ProgramFilesX86 })
            yield return Path.Combine(Environment.GetFolderPath(dir), @"GOG Galaxy\Games\Ultima 7");
        yield return Path.Combine(Path.GetPathRoot(Environment.SystemDirectory), @"GOG Games\Ultima 7");
    }

    private static byte[] FindGame(bool choose, string initial)
    {
        string error = null;
        if (!choose)
        {
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var path in initial == null ? Candidates() : new[] { initial })
            {
                if (!seen.Add(path) || (initial == null && !Directory.Exists(path))) continue;
                try { return OpenGame(path); }
                catch (IOException ex) { error = ex.Message; }
                catch (InvalidDataException ex) { error = ex.Message; }
                catch (UnauthorizedAccessException ex) { error = ex.Message; }
            }
        }
        using (var picker = new FolderBrowserDialog())
        {
            picker.ShowNewFolderButton = false;
            picker.Description = "Select your English Ultima VII — The Black Gate folder or its STATIC folder. " +
                "The Forge of Virtue expansion is required.";
            for (;;)
            {
                if (error != null && MessageBox.Show(error + "\n\nChoose another installation?", Title,
                    MessageBoxButtons.OKCancel, MessageBoxIcon.Warning) != DialogResult.OK) return null;
                if (picker.ShowDialog() != DialogResult.OK) return null;
                try { return OpenGame(picker.SelectedPath); }
                catch (IOException ex) { error = ex.Message; }
                catch (InvalidDataException ex) { error = ex.Message; }
                catch (UnauthorizedAccessException ex) { error = ex.Message; }
            }
        }
    }

    private static byte[] OpenGame(string folder)
    {
        byte[] data = GameData.Assemble(folder);
        Directory.CreateDirectory(Path.GetDirectoryName(Settings));
        VerifiedInstallation = Path.GetFullPath(folder);
        File.WriteAllText(Settings, VerifiedInstallation);
        return data;
    }
}
