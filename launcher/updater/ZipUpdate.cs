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
    private const string Cache = "build/update-cache";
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

    private static bool Verified(string file, Blob blob)
    {
        return new FileInfo(file).Length == blob.size && FileHash(file) == blob.sha;
    }

    // A Git blob ID identifies the bytes even when the path or release changes.
    private static string CacheFile(string root, Blob blob)
    {
        string relative = Cache + "/" + blob.sha + ".blob";
        CheckPath(root, relative);
        return Path.Combine(root, relative);
    }

    private static void StageDownloads(string root, string target, List<Change> downloads,
        Action<string, string, string> download, Action<string> progress)
    {
        if (downloads.Count == 0) return;
        CheckPath(root, Cache);
        Directory.CreateDirectory(Path.Combine(root, Cache));

        int done = 0, reused = 0;
        progress("Checking and downloading " + downloads.Count + " changed files...");
        try
        {
            // One writer per blob. Keep partial transfers in this run's stage
            // and publish each verified file immediately with a same-volume move.
            var groups = downloads.GroupBy(c => c.After.sha);
            Parallel.ForEach(groups, new ParallelOptions { MaxDegreeOfParallelism = 4 }, group =>
            {
                var first = group.First();
                string saved = CacheFile(root, first.After);
                bool cached = File.Exists(saved) && Verified(saved, first.After);
                if (!cached)
                {
                    if (File.Exists(saved)) File.Delete(saved);
                    download(target, first.Path, first.Staged);
                    if (!Verified(first.Staged, first.After))
                        throw new InvalidDataException("The download failed verification. Please try again.\n\n" + first.Path);
                    File.Move(first.Staged, CacheFile(root, first.After));
                }
                lock (downloads)
                {
                    done += group.Count();
                    if (cached) reused += group.Count();
                    progress("Verified " + done + " of " + downloads.Count + " files" +
                        (reused > 0 ? " (" + reused + " reused)" : ""));
                }
            });
        }
        catch (AggregateException error)
        {
            if (done == 0) throw;
            var cause = error.Flatten().InnerExceptions[0];
            throw new IOException(cause.Message + "\n\nThe updater will reuse verified downloads on the next run.", cause);
        }

        // Only stage installation copies once all transfers have succeeded.
        // Verify the actual bytes to install, never stamping or consuming the
        // cached originals, so a rollback is also resumable.
        progress("Preparing files for installation...");
        foreach (var change in downloads)
        {
            using (var input = File.OpenRead(CacheFile(root, change.After)))
            using (var output = new FileStream(change.Staged, FileMode.CreateNew, FileAccess.Write))
                input.CopyTo(output);
            if (!Verified(change.Staged, change.After))
                throw new InvalidDataException("A saved download changed. Please try again.\n\n" + change.Path);
        }
    }

    private static void ClearCache(string root)
    {
        // Cleanup cannot invalidate a completed install. Leave unrelated
        // files, subdirectories and links alone, including in the build folder.
        try
        {
            CheckPath(root, Cache);
            string folder = Path.Combine(root, Cache);
            if (!Directory.Exists(folder)) return;
            foreach (string file in Directory.GetFiles(folder, "*.blob"))
            {
                if (Path.GetExtension(file) == ".blob" && GitHub.Valid(Path.GetFileNameWithoutExtension(file)) &&
                    (File.GetAttributes(file) & FileAttributes.ReparsePoint) == 0)
                    File.Delete(file);
            }
            Directory.Delete(folder);
        }
        catch (InvalidDataException) { }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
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
        if (installed == target)
        {
            ClearCache(root);
            return;
        }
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
            StageDownloads(root, target, downloads, download, progress);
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
            ClearCache(root);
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
