using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading;

// Optional per-user setup. Only the inference process receives a name.
internal static class SpokenNameWorker
{
    // Windows venv launchers can start a second python.exe. Stop the whole
    // group on cancellation so a child cannot continue writing deleted work.
    [DllImport("kernel32.dll")] private static extern IntPtr CreateJobObject(IntPtr security, string name);
    [DllImport("kernel32.dll")] private static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll")] private static extern bool TerminateJobObject(IntPtr job, uint exitCode);
    [DllImport("kernel32.dll")] private static extern bool CloseHandle(IntPtr handle);
    internal sealed class Failure : Exception { internal Failure(string text) : base(text) {} }
    private const string Wheel = "https://files.pythonhosted.org/packages/29/6b/da441bf335f5e1c0c100b7dfb9702b6fed367ba703e543037bf1e70bf8c3/uv-0.9.21-py3-none-win_amd64.whl";
    private const string WheelHash = "64A7BB0E4E6A4C2D98C2D55F42AEAD7C2DF0CEB17D5911D1A42B76228CAB4525";
    private const string UvHash = "C526C46AF4E584F0A3FC9DDE57F548A50489E17A673349486530CD8C36A8E16B";

    private static string Digest(string path)
    {
        using (var hash = SHA256.Create())
        using (var file = File.OpenRead(path))
            return BitConverter.ToString(hash.ComputeHash(file)).Replace("-", "");
    }

    private static string Bootstrap(string dir, CancellationToken token)
    {
        string uv = Path.Combine(dir, "uv.exe");
        if (File.Exists(uv) && Digest(uv) == UvHash) return uv;
        string archive = Path.Combine(dir, "uv.whl");
        try
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            using (var client = new WebClient())
            using (token.Register(client.CancelAsync))
                client.DownloadFileTaskAsync(new Uri(Wheel), archive).GetAwaiter().GetResult();
            if (Digest(archive) != WheelHash) throw new InvalidDataException();
            using (var zip = ZipFile.OpenRead(archive))
                zip.GetEntry("uv-0.9.21.data/scripts/uv.exe").ExtractToFile(uv, true);
            if (Digest(uv) != UvHash) throw new InvalidDataException();
            return uv;
        }
        finally { File.Delete(archive); }
    }

    private static ProcessStartInfo Start(string exe, string args, string dir)
    {
        return new ProcessStartInfo(exe, args) {
            WorkingDirectory = dir, UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardOutput = true, RedirectStandardError = true
        };
    }

    private static void Execute(ProcessStartInfo info, CancellationToken token, Action<string> report)
    {
        token.ThrowIfCancellationRequested();
        using (var p = new Process { StartInfo = info })
        {
            p.OutputDataReceived += (s, e) => { if (report != null && e.Data != null) report(e.Data); };
            p.ErrorDataReceived += (s, e) => { }; // Keep scripts and player names out of logs.
            var group = CreateJobObject(IntPtr.Zero, null);
            if (group == IntPtr.Zero) throw new InvalidOperationException();
            try
            {
                p.Start();
                if (!AssignProcessToJobObject(group, p.Handle) && !p.HasExited)
                {
                    p.Kill();
                    throw new InvalidOperationException();
                }
                using (token.Register(() => TerminateJobObject(group, 1)))
                {
                    p.BeginOutputReadLine();
                    p.BeginErrorReadLine();
                    p.WaitForExit();
                    token.ThrowIfCancellationRequested();
                    if (p.ExitCode != 0) throw new InvalidOperationException();
                }
            }
            finally { CloseHandle(group); }
        }
    }

    private static string TorchWheel(string package, string backend)
    {
        return " https://download.pytorch.org/whl/" + backend + "/" + package +
            "-2.9.1%2B" + backend + "-cp312-cp312-win_amd64.whl";
    }

    internal static string Setup(string dir, string requirements, string backend, CancellationToken token, Action<string> stage)
    {
        string python = Path.Combine(dir, "env", "Scripts", "python.exe");
        string stamp = Path.Combine(dir, "installed");
        string version = Digest(requirements) + "-2.9.1-" + backend;
        if (File.Exists(python) && File.Exists(stamp) && File.ReadAllText(stamp) == version) return python;
        if (new DriveInfo(Path.GetPathRoot(dir)).AvailableFreeSpace < 20L * 1024 * 1024 * 1024)
            throw new Failure("First setup needs 20 GB of free space.");
        Directory.CreateDirectory(dir);
        stage("Downloading local speech tools");
        string uv = Bootstrap(dir, token);
        Action<string> install = arguments => {
            var start = Start(uv, "--no-config --no-progress " + arguments, dir);
            start.EnvironmentVariables["UV_PYTHON_INSTALL_DIR"] = Path.Combine(dir, "python");
            start.EnvironmentVariables["UV_CACHE_DIR"] = Path.Combine(dir, "cache");
            start.EnvironmentVariables["UV_HTTP_TIMEOUT"] = "300";
            Execute(start, token, null);
        };
        if (!File.Exists(python)) install("venv --managed-python --python 3.12 env");
        stage("Installing voice dependencies");
        install("pip install --no-build --python env\\Scripts\\python.exe -r \"" + requirements + "\"" +
            TorchWheel("torch", backend) + TorchWheel("torchaudio", backend));
        File.WriteAllText(stamp, version);
        return python;
    }

    internal static void Run(string home, string game, string name, string output, CancellationToken token,
        Action<string> stage, Action<int> progress)
    {
        if (String.IsNullOrEmpty(game)) throw new Failure("Select your installed game first.");
        var folder = new DirectoryInfo(game);
        string data = folder.Name.Equals("STATIC", StringComparison.OrdinalIgnoreCase) ?
            folder.FullName : Path.Combine(folder.FullName, "STATIC");
        string source = Path.Combine(data, "USECODE");
        if (!File.Exists(source) || Digest(source) != "49A3FCAF8A763972D0A6006571E8D8EEF11EB1602F88898808B520523D0A8576")
            throw new Failure("Select the supported Black Gate installation.");
        string scripts = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "scripts", "spoken-name");
        string python;
        string backend = File.Exists(Path.Combine(Environment.SystemDirectory, "nvcuda.dll")) ? "cu128" : "cpu";
        try { python = Setup(Path.Combine(home, "tools-v1"), Path.Combine(scripts, "requirements.txt"), backend, token, stage); }
        catch (Failure) { throw; }
        catch (Exception) { throw new Failure("Voice setup failed. Check your connection and free space."); }
        var run = Start(python, "-EBu render.py", scripts);
        run.EnvironmentVariables["U7_SPOKEN_NAME"] = name;
        run.EnvironmentVariables["U7_SPOKEN_OUTPUT"] = output;
        run.EnvironmentVariables["U7_USECODE"] = source;
        run.EnvironmentVariables["HF_HOME"] = Path.Combine(home, "model");
        run.EnvironmentVariables["HF_HUB_CACHE"] = Path.Combine(home, "model", "hub");
        string message = "Unable to start the voice model.";
        stage("Starting voice model");
        try
        {
            Execute(run, token, line => {
                if (Regex.IsMatch(line, @"\ADONE [0-9]{1,3}\z")) progress(Int32.Parse(line.Substring(5)));
                if (!Regex.IsMatch(line, @"\ASTATUS [A-Za-z -]{1,64}\z")) return;
                string status = line.Substring(7);
                stage(status);
                if (status.StartsWith("Downloading")) message = "Model download failed. Check your connection.";
                else message = "Could not generate all dialogue. Free memory and retry.";
            });
        }
        catch (Exception) { throw new Failure(message); }
    }
}
