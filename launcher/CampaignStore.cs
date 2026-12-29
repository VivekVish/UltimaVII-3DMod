using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;

// Windows ships SQLite. Keep the same schema and lifetime writer lock as
// native/engine-profile.mjs, including while the title screen is visible.
internal sealed partial class CampaignStore : IDisposable
{
    public sealed class Entry
    {
        public readonly long Modified;
        public readonly byte[] Bytes;

        public Entry(long modified, byte[] bytes)
        {
            if (bytes == null || modified < 0 || modified > 8640000000000000L)
                throw new InvalidDataException("Invalid campaign entry.");
            Modified = modified;
            Bytes = bytes;
        }
    }

    private readonly object gate = new object();
    private IntPtr db;

    public CampaignStore(string directory)
    {
        Directory.CreateDirectory(directory);
        try
        {
            Check(sqlite3_open16(Path.Combine(directory, "campaign.sqlite"), out db));
            Execute(@"PRAGMA locking_mode=EXCLUSIVE;
                BEGIN EXCLUSIVE;
                CREATE TABLE IF NOT EXISTS saves(path TEXT PRIMARY KEY, modified INTEGER, bytes BLOB NOT NULL);
                CREATE TABLE IF NOT EXISTS campaign_meta(key TEXT PRIMARY KEY);
                COMMIT;");
        }
        catch { Dispose(); throw; }
    }

    public void Dispose()
    {
        lock (gate)
        {
            if (db == IntPtr.Zero) return;
            sqlite3_close_v2(db);
            db = IntPtr.Zero;
        }
    }

    private void Check(int code)
    {
        if (code == 0) return;
        if ((code & 255) == 5 || (code & 255) == 6)
            throw new IOException("This campaign is already open. Close the other game before switching versions.");
        string reason = db == IntPtr.Zero ? "Could not open the database." :
            Marshal.PtrToStringUni(sqlite3_errmsg16(db));
        throw new IOException("Could not access the shared campaign. " + reason);
    }

    // All SQL is constant. Names from the game are virtual paths only, never
    // host filenames, and are bound as data even for deletions.
    private static string Validate(string path)
    {
        const string root = "/first-person/";
        if (path == null || !path.StartsWith(root, StringComparison.Ordinal))
            throw new InvalidDataException("Invalid campaign path.");
        foreach (string part in path.Substring(root.Length).Split('/'))
            if (part == "." || part == ".." || !Regex.IsMatch(part, @"\A[A-Za-z0-9_.-]+\z"))
                throw new InvalidDataException("Invalid campaign path.");
        return path;
    }

    private void Execute(string sql)
    {
        if (db == IntPtr.Zero) throw new ObjectDisposedException("CampaignStore");
        Check(sqlite3_exec(db, sql, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero));
    }

    private void Statement(string sql, Action<IntPtr> use)
    {
        if (db == IntPtr.Zero) throw new ObjectDisposedException("CampaignStore");
        IntPtr statement;
        Check(sqlite3_prepare16_v2(db, sql, -1, out statement, IntPtr.Zero));
        try { use(statement); }
        finally { sqlite3_finalize(statement); }
    }

    private bool Next(IntPtr statement)
    {
        int result = sqlite3_step(statement);
        if (result == 100) return true; // SQLITE_ROW
        if (result != 101) Check(result); // SQLITE_DONE
        return false;
    }

    public bool Imported
    {
        get
        {
            bool imported = false;
            lock (gate)
                Statement("SELECT 1 FROM campaign_meta WHERE key='webgl-imported'", s => imported = Next(s));
            return imported;
        }
    }

    public Dictionary<string, Entry> Read()
    {
        var files = new Dictionary<string, Entry>(StringComparer.Ordinal);
        lock (gate)
        {
            Statement("SELECT path, modified, bytes FROM saves", s =>
            {
                while (Next(s))
                {
                    if (sqlite3_column_type(s, 0) != 3 || sqlite3_column_type(s, 1) != 1 ||
                        sqlite3_column_type(s, 2) != 4)
                        throw new InvalidDataException("Invalid campaign record.");
                    IntPtr text = sqlite3_column_text16(s, 0);
                    string path = Validate(Marshal.PtrToStringUni(text, sqlite3_column_bytes16(s, 0) / 2));
                    int size = sqlite3_column_bytes(s, 2);
                    var bytes = new byte[size];
                    if (size != 0) Marshal.Copy(sqlite3_column_blob(s, 2), bytes, 0, size);
                    files.Add(path, new Entry(sqlite3_column_int64(s, 1), bytes));
                }
            });
        }
        return files;
    }

    // One commit covers the world, previews, archives and migration marker.
    // A partial batch never removes any unmentioned keys.
    public void Apply(Dictionary<string, Entry> changes, IEnumerable<string> removed, bool markImported = false)
    {
        lock (gate)
        {
            Execute("BEGIN");
            try
            {
                Statement("DELETE FROM saves WHERE path=?", s =>
                {
                    foreach (var path in removed)
                    {
                        Check(sqlite3_bind_text16(s, 1, Validate(path), -1, Transient));
                        Next(s);
                        Check(sqlite3_reset(s));
                    }
                });
                Statement("INSERT OR REPLACE INTO saves(path,modified,bytes) VALUES(?,?,?)", s =>
                {
                    foreach (var pair in changes)
                    {
                        Check(sqlite3_bind_text16(s, 1, Validate(pair.Key), -1, Transient));
                        Check(sqlite3_bind_int64(s, 2, pair.Value.Modified));
                        byte[] bytes = pair.Value.Bytes;
                        // A null pointer bound through sqlite3_bind_blob is SQL NULL.
                        Check(bytes.Length == 0 ? sqlite3_bind_zeroblob(s, 3, 0) :
                              sqlite3_bind_blob(s, 3, bytes, bytes.Length, Transient));
                        Next(s);
                        Check(sqlite3_reset(s));
                    }
                });
                if (markImported) Execute("INSERT OR IGNORE INTO campaign_meta VALUES('webgl-imported')");
                Execute("COMMIT");
            }
            catch
            {
                // Some I/O errors automatically roll back the transaction.
                if (sqlite3_get_autocommit(db) == 0) Execute("ROLLBACK");
                throw;
            }
        }
    }

    private const string Library = "winsqlite3.dll";
    private static readonly IntPtr Transient = new IntPtr(-1); // SQLite copies managed inputs before returning.
    [DllImport(Library, CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern int sqlite3_open16(string path, out IntPtr db);
    [DllImport(Library)] private static extern int sqlite3_close_v2(IntPtr db);
    [DllImport(Library)] private static extern IntPtr sqlite3_errmsg16(IntPtr db);
    [DllImport(Library)] private static extern int sqlite3_get_autocommit(IntPtr db);
    [DllImport(Library)] private static extern int sqlite3_exec(IntPtr db, string sql, IntPtr callback, IntPtr arg, IntPtr err);
    [DllImport(Library, CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern int sqlite3_prepare16_v2(IntPtr db, string sql, int length, out IntPtr s, IntPtr tail);
    [DllImport(Library)] private static extern int sqlite3_step(IntPtr s);
    [DllImport(Library)] private static extern int sqlite3_reset(IntPtr s);
    [DllImport(Library)] private static extern int sqlite3_finalize(IntPtr s);
    [DllImport(Library, CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern int sqlite3_bind_text16(IntPtr s, int i, string value, int length, IntPtr destructor);
    [DllImport(Library)] private static extern int sqlite3_bind_int64(IntPtr s, int i, long value);
    [DllImport(Library)] private static extern int sqlite3_bind_blob(IntPtr s, int i, byte[] value, int length, IntPtr destructor);
    [DllImport(Library)] private static extern int sqlite3_bind_zeroblob(IntPtr s, int i, int length);
    [DllImport(Library)] private static extern int sqlite3_column_type(IntPtr s, int i);
    [DllImport(Library)] private static extern IntPtr sqlite3_column_text16(IntPtr s, int i);
    [DllImport(Library)] private static extern int sqlite3_column_bytes16(IntPtr s, int i);
    [DllImport(Library)] private static extern long sqlite3_column_int64(IntPtr s, int i);
    [DllImport(Library)] private static extern IntPtr sqlite3_column_blob(IntPtr s, int i);
    [DllImport(Library)] private static extern int sqlite3_column_bytes(IntPtr s, int i);
}
