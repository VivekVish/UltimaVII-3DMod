using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

internal static class Updater
{
    private const string Title = "Ultima VII 3D Mod Update";
    private const string Player = "Play Ultima VII 3D Mod.exe";

    [STAThread]
    private static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        try
        {
            var folder = new DirectoryInfo(AppDomain.CurrentDomain.BaseDirectory);
            bool worker = args.Length > 0 && args[0] == "--apply" && folder.Name == "build";
            if (worker) args = args.Skip(1).ToArray();
            int pid = 0;
            if (args.Length != 0 && (args.Length != 2 || !GitHub.Valid(args[0]) ||
                !int.TryParse(args[1], out pid) || pid <= 0)) throw new ArgumentException("Invalid update request.");
            string root = worker ? folder.Parent.FullName : folder.FullName;
            if (!File.Exists(Path.Combine(root, Player)) || !File.Exists(Path.Combine(root, "dist", "3d.html")))
                throw new IOException("Place the updater next to " + Player + " in your extracted mod folder.");
            if (!worker)
            {
                if (pid == 0 && MessageBox.Show("Close the game before continuing.\n\nCheck GitHub for changes, install them and start the mod?",
                    Title, MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return 0;
                StartWorker(root, args);
                return 0;
            }

            bool first;
            using (var instance = new Mutex(true, @"Local\UltimaVII_3DMod_Update", out first))
            {
                if (!first) throw new IOException("An update is already in progress.");
                Update(root, args.FirstOrDefault(), pid);
            }
            Process.Start(new ProcessStartInfo(Path.Combine(root, Player)) { WorkingDirectory = root, UseShellExecute = false });
            return 0;
        }
        catch (Exception error)
        {
            if (error is AggregateException) error = ((AggregateException)error).Flatten().InnerExceptions[0];
            string message = error is WebException
                ? "Could not download the update from GitHub. Check your connection and try again later."
                : error.Message;
            MessageBox.Show(message, Title, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return 1;
        }
    }

    // Keep the installed updater and player replaceable, even on Windows.
    // Cache this build of the worker alongside the native player's build cache.
    private static void StartWorker(string root, string[] args)
    {
        string relative = "build/update-" + typeof(Updater).Module.ModuleVersionId.ToString("N") + ".exe";
        ZipUpdate.CheckPath(root, relative);
        string worker = Path.Combine(root, relative);
        Directory.CreateDirectory(Path.GetDirectoryName(worker));
        if (!File.Exists(worker)) File.Copy(Application.ExecutablePath, worker);
        if (!File.ReadAllBytes(worker).SequenceEqual(File.ReadAllBytes(Application.ExecutablePath)))
            throw new IOException("The cached updater is damaged. Remove " + worker + " and try again.");
        Process.Start(new ProcessStartInfo(worker, "--apply " + string.Join(" ", args))
            { WorkingDirectory = root, UseShellExecute = false });
    }

    internal static void WaitForPlayer(int pid)
    {
        if (pid == 0) return;
        Process player;
        try { player = Process.GetProcessById(pid); }
        catch (ArgumentException) { return; } // Already closed.
        using (player)
        {
            // Keep an open handle so ExitCode is available even if the player
            // was started by a different process and vanishes during the wait.
            try { var handle = player.Handle; }
            catch (InvalidOperationException) { if (player.HasExited) return; throw; }
            if (!player.WaitForExit(30000) || player.ExitCode != 0)
                throw new IOException("The game did not close cleanly. Close it before updating.");
        }
    }

    private static void Update(string root, string requested, int pid)
    {
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        ServicePointManager.DefaultConnectionLimit = 4;
        using (var form = new Form { Text = Title, ClientSize = new Size(440, 108),
            FormBorderStyle = FormBorderStyle.FixedDialog, ControlBox = false, StartPosition = FormStartPosition.CenterScreen,
            BackColor = Color.FromArgb(10, 19, 22), ForeColor = Color.FromArgb(235, 199, 131) })
        {
            var status = new Label { Text = "Waiting for the game to close...", TextAlign = ContentAlignment.MiddleCenter,
                Font = new Font("Segoe UI", 11), Bounds = new Rectangle(10, 10, 420, 48) };
            form.Controls.Add(status);
            form.Controls.Add(new ProgressBar { Style = ProgressBarStyle.Marquee, Bounds = new Rectangle(20, 68, 400, 12) });
            Exception failure = null;
            bool finished = false;
            form.FormClosing += (sender, e) => { if (!finished && e.CloseReason == CloseReason.UserClosing) e.Cancel = true; };
            form.Shown += async delegate
            {
                Action<string> report = text => form.BeginInvoke(new Action(() => status.Text = text));
                try
                {
                    await Task.Run(() =>
                    {
                        WaitForPlayer(pid);
                        report("Checking the latest version on GitHub...");
                        var target = GitHub.Latest();
                        if (requested != null && requested != target)
                            throw new IOException("A newer version was just published. Check for updates again.");
                        string git = Path.Combine(root, ".git");
                        if (Directory.Exists(git) || File.Exists(git)) CheckoutUpdate.Apply(root, target, report);
                        else ZipUpdate.Apply(root, target, GitHub.Tree, GitHub.Download, report);
                        report("Starting the game...");
                    });
                }
                catch (Exception error) { failure = error; }
                finished = true;
                form.Close();
            };
            Application.Run(form);
            if (failure != null) throw failure;
            if (!finished) throw new IOException("The update was interrupted. Run the updater again before playing.");
        }
    }
}
