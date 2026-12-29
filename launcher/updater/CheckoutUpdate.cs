using System;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;

// Leave the index and working tree to Git. Never apply ZIP files over a checkout.
internal static class CheckoutUpdate
{
    private const string Repository = "https://github.com/VivekVish/UltimaVII-3DMod.git";

    internal static void Apply(string root, string target, Action<string> progress)
    {
        if (!Regex.IsMatch(target, @"\A[a-f0-9]{40}\z"))
            throw new InvalidDataException("Invalid update revision.");

        progress("Checking the Git checkout...");
        string origin = Git(root, "remote get-url origin").TrimEnd('/');
        if (!origin.EndsWith(".git", StringComparison.OrdinalIgnoreCase)) origin += ".git";
        if (!String.Equals(origin, Repository, StringComparison.OrdinalIgnoreCase) ||
            Git(root, "ls-remote --get-url " + Repository) != Repository)
            throw new IOException("This checkout does not use the public mod repository. Update it manually with Git.");

        RequireCleanMain(root);
        progress("Downloading changes from GitHub...");
        Git(root, "fetch --quiet --no-tags --no-prune --no-recurse-submodules " +
            Repository + " refs/heads/main:refs/remotes/origin/main",
            "Git could not download the update. Check your connection and try again.");
        if (Git(root, "rev-parse --verify FETCH_HEAD") != target)
            throw new IOException("The version on GitHub changed. Check for updates again.");

        // The download may have taken a while. Recheck before touching any files.
        RequireCleanMain(root);
        Git(root, "merge-base --is-ancestor HEAD " + target,
            "This checkout has local commits. Update it manually with Git.");
        progress("Installing the update...");
        Git(root, "merge --quiet --ff-only --no-autostash --no-overwrite-ignore " + target,
            "Git could not fast-forward safely. Check for locked or conflicting files and update manually.");
        if (Git(root, "rev-parse HEAD") != target)
            throw new IOException("Git could not confirm the new version. Check your checkout before playing.");
    }

    private static void RequireCleanMain(string root)
    {
        if (Git(root, "rev-parse --abbrev-ref HEAD") != "main" ||
            Git(root, "status --porcelain --untracked-files=normal").Length != 0)
            throw new IOException("Updates require a clean main branch. Commit or stash local changes and untracked files first.");
    }

    private static string Git(string root, string args, string failure = "Could not read the mod's Git checkout.")
    {
        var start = new ProcessStartInfo(GitPath(), "--git-dir=.git --work-tree=. --no-replace-objects " +
            "-c core.hooksPath=NUL -c submodule.recurse=false -c credential.helper= -c core.askPass= " +
            "-c http.extraHeader= -c http.followRedirects=false -c http.lowSpeedLimit=1024 -c http.lowSpeedTime=45 " + args);
        start.WorkingDirectory = root;
        start.UseShellExecute = false;
        start.CreateNoWindow = true;
        start.RedirectStandardOutput = start.RedirectStandardError = true;
        start.EnvironmentVariables["GIT_TERMINAL_PROMPT"] = "0";
        start.EnvironmentVariables.Remove("GIT_ASKPASS");
        start.EnvironmentVariables.Remove("GIT_INDEX_FILE");
        start.EnvironmentVariables.Remove("GIT_COMMON_DIR");
        start.EnvironmentVariables.Remove("GIT_OBJECT_DIRECTORY");
        using (var process = Process.Start(start))
        {
            // Drain both pipes without forwarding repository details or credentials to the UI.
            process.BeginErrorReadLine();
            string output = process.StandardOutput.ReadToEnd();
            process.WaitForExit();
            if (process.ExitCode != 0) throw new IOException(failure);
            return output.Trim();
        }
    }

    private static string GitPath()
    {
        // Do not let Windows search the game directory for an executable.
        foreach (string entry in Environment.GetEnvironmentVariable("PATH").Split(';'))
        {
            string folder = entry.Trim('"');
            if (!Path.IsPathRooted(folder)) continue;
            string path = Path.Combine(folder, "git.exe");
            if (File.Exists(path)) return path;
        }
        throw new FileNotFoundException("Install Git for Windows to update a Git checkout.");
    }
}
