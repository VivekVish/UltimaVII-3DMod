using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

internal static class ZipUpdate
{
    private const string TitlePage = "dist/3d.html";
    private const string Placeholder = "$Format:%H$";
    private static readonly Encoding Utf8 = new UTF8Encoding(false, true);
    private static readonly Regex Reserved = new Regex(
        @"(?:^|/)(?:\.git|\.tools|node_modules|build|static|gamedat|blackgate|renderer\.txt|(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.[^/]*)?)(?:/|$)|\.(?:sav|u7save)$",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    private sealed class Change
    {
        internal string Path, Local, Before, Staged, Backup;
        internal Blob After;
    }

    private static void Validate(Dictionary<string, Blob> files)
    {
        if (!files.ContainsKey(TitlePage) || !files.ContainsKey("Play Ultima VII 3D Mod.exe"))
            throw new InvalidDataException("Missing core files in the GitHub file list.");
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var pair in files)
        {
            string path = pair.Key;
            if (!seen.Add(path) || !GitHub.Valid(pair.Value.sha) || pair.Value.size < 0 ||
                path.IndexOfAny(Path.GetInvalidPathChars()) >= 0 || path.Contains('\\') || Reserved.IsMatch(path))
                throw new InvalidDataException("Unsafe or invalid file in the mod.");
            foreach (string part in path.Split('/'))
                if (part.Length == 0 || part.EndsWith(".") || part.EndsWith(" ") ||
                    part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
                    throw new InvalidDataException("Invalid file name in the mod.");
        }
    }

    // Never follow a local junction or symlink out of the installation.
    internal static void CheckPath(string root, string path)
    {
        string current = root;
        foreach (string part in path.Split('/'))
        {
            current = Path.Combine(current, part);
            try
            {
                if ((File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0)
                    throw new InvalidDataException("Cannot update through a link. Check " + path);
            }
            catch (FileNotFoundException) { break; }
            catch (DirectoryNotFoundException) { break; }
        }
    }

    // Git identifies a blob by hashing its header and uncompressed bytes.
    private static string Hash(Stream stream)
    {
        using (stream)
        using (var hash = SHA1.Create())
        {
            var header = Encoding.ASCII.GetBytes("blob " + stream.Length + "\0");
            hash.TransformBlock(header, 0, header.Length, header, 0);
            return BitConverter.ToString(hash.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
        }
    }

    private static string FileHash(string path)
    {
        return File.Exists(path) ? Hash(File.OpenRead(path)) : null;
    }

    private static string Stamp(string page, string from, string to)
    {
        string marker = "data-revision=\"" + from + "\"";
        if (!page.Contains(marker)) throw new InvalidDataException("Missing mod version in the title page.");
        return page.Replace(marker, "data-revision=\"" + to + "\"");
    }

    internal static void Apply(string root, string target, Func<string, Dictionary<string, Blob>> tree,
        Action<string, string, string> download, Action<string> progress)
    {
        if (!GitHub.Valid(target) || Directory.Exists(Path.Combine(root, ".git")) || File.Exists(Path.Combine(root, ".git")))
            throw new InvalidDataException("Expected an extracted mod ZIP.");
        CheckPath(root, TitlePage);
        string page = File.ReadAllText(Path.Combine(root, TitlePage), Utf8);
        string installed = Regex.Match(page, "data-revision=\"([a-f0-9]{40})\"").Groups[1].Value;
        if (!GitHub.Valid(installed))
            throw new InvalidDataException("This copy has no version stamp. Extract the latest mod ZIP into a clean folder.");
        if (installed == target) return;
        progress("Reading the installed version's file list...");
        var old = tree(installed);
        progress("Reading the new version's file list...");
        var next = tree(target);
        Validate(old);
        Validate(next);

        // Only inspect files changed between releases. A matching new hash also
        // makes an interrupted install safe to retry without another download.
        var paths = old.Keys.Union(next.Keys).ToList();
        if (paths.Distinct(StringComparer.OrdinalIgnoreCase).Count() != paths.Count)
            throw new InvalidDataException("This update changes file name casing. Please use a clean mod ZIP.");
        var changes = new List<Change>();
        string rawPage = Stamp(page, installed, Placeholder);
        progress("Checking for local changes...");
        foreach (string path in paths.OrderBy(p => p == TitlePage))
        {
            Blob before, after;
            old.TryGetValue(path, out before);
            next.TryGetValue(path, out after);
            if (path != TitlePage && before != null && after != null && before.sha == after.sha) continue;
            CheckPath(root, path);
            string local = Path.Combine(root, path);
            string current = FileHash(local);
            if (path != TitlePage && current == (after == null ? null : after.sha)) continue;
            string original = path == TitlePage ? Hash(new MemoryStream(Utf8.GetBytes(rawPage))) : current;
            if (Directory.Exists(local) || (original != null && (before == null || original != before.sha)))
                throw new IOException("A local file would be overwritten. Back it up and restore the original before updating.\n\n" + path);
            changes.Add(new Change { Path = path, Local = local, Before = current, After = after });
        }

        string stage = Path.Combine(root, ".update-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(stage);
        bool cleanup = true;
        try
        {
            for (int i = 0; i < changes.Count; ++i)
            {
                changes[i].Staged = Path.Combine(stage, i + ".new");
                changes[i].Backup = Path.Combine(stage, i + ".old");
            }
            var title = changes.Last();
            bool reuse = old[TitlePage].sha == next[TitlePage].sha;
            var downloads = changes.Where(c => c.After != null && (!reuse || c != title)).ToList();
            int done = 0;
            progress("Downloading " + downloads.Count + " changed files...");
            Parallel.ForEach(downloads, new ParallelOptions { MaxDegreeOfParallelism = 4 }, change =>
            {
                download(target, change.Path, change.Staged);
                if (new FileInfo(change.Staged).Length != change.After.size || FileHash(change.Staged) != change.After.sha)
                    throw new InvalidDataException("The download failed verification. Please try again.\n\n" + change.Path);
                lock (downloads) progress("Verified " + (++done) + " of " + downloads.Count + " files");
            });
            if (!reuse) rawPage = File.ReadAllText(title.Staged, Utf8);
            File.WriteAllText(title.Staged, Stamp(rawPage, Placeholder, target), Utf8);

            // Replace files on the same volume, committing the version stamp last.
            progress("Installing the update...");
            int applied = 0;
            try
            {
                foreach (var change in changes)
                {
                    CheckPath(root, change.Path);
                    if (FileHash(change.Local) != change.Before)
                        throw new IOException("A file changed during the update. Try again.\n\n" + change.Path);
                    if (change.After == null) File.Move(change.Local, change.Backup);
                    else if (change.Before == null)
                    {
                        Directory.CreateDirectory(Path.GetDirectoryName(change.Local));
                        File.Move(change.Staged, change.Local);
                    }
                    else File.Replace(change.Staged, change.Local, change.Backup);
                    ++applied;
                }
            }
            catch
            {
                // On Windows a failed replacement can already have moved the
                // original into its backup. Include that file in the rollback.
                if (applied < changes.Count && File.Exists(changes[applied].Backup)) ++applied;
                while (applied > 0)
                {
                    var change = changes[--applied];
                    try
                    {
                        if (change.Before == null) File.Delete(change.Local);
                        else if (!File.Exists(change.Local)) File.Move(change.Backup, change.Local);
                        else File.Replace(change.Backup, change.Local, null);
                    }
                    catch (Exception) { cleanup = false; }
                }
                if (!cleanup) throw new IOException("Could not restore all files. Backups are in " + stage);
                throw;
            }
        }
        finally
        {
            if (cleanup)
            {
                try { Directory.Delete(stage, true); }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        }
    }
}
