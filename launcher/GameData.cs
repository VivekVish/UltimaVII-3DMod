using System;
using System.IO;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text.RegularExpressions;

internal static class GameData
{
    // Every byte of /blackgate/static comes from the selected installation.
    // exult.base contains only the resources either side of that block.
    internal static byte[] Assemble(string folder)
    {
        string root = new DirectoryInfo(folder).FullName;
        string dataDir = String.Equals(new DirectoryInfo(root).Name, "STATIC", StringComparison.OrdinalIgnoreCase)
            ? root : Path.Combine(root, "STATIC");
        if (!Directory.Exists(dataDir))
            throw new DirectoryNotFoundException("Could not find the Black Gate STATIC folder in " + root + ".");

        string engine = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "dist", "engine-3d");
        string[] layout = File.ReadAllLines(Path.Combine(engine, "static.tsv"));
        string[] head = layout[0].Split('\t');
        int offset = Int32.Parse(head[0]);
        var package = new byte[Int32.Parse(head[1])];
        using (var hash = SHA256.Create())
        using (var resources = File.OpenRead(Path.Combine(engine, "exult.base")))
        {
            ReadExactly(resources, package, 0, offset);
            var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (int i = 1; i < layout.Length; i++)
            {
                string[] row = layout[i].Split('\t');
                string name = row[0];
                if (row.Length != 3 || !Regex.IsMatch(name, @"^[a-z0-9_][a-z0-9_.-]*$") || !names.Add(name))
                    throw new InvalidDataException("The mod's file list is damaged. Please extract a fresh copy.");
                int size = Int32.Parse(row[1]);
                string path = Path.Combine(dataDir, name);
                if (!File.Exists(path))
                    throw new FileNotFoundException("Missing game file " + path + ".");
                using (var file = File.OpenRead(path))
                {
                    if (file.Length != size) throw WrongEdition(path);
                    ReadExactly(file, package, offset, size);
                }
                if (!Matches(hash, package, offset, size, row[2])) throw WrongEdition(path);
                offset += size;
            }
            if (!names.IsSupersetOf(new [] { "usecode", "u7map", "u7chunks", "shapes.vga", "initgame.dat" }) ||
                resources.Length - resources.Position != package.Length - offset)
                throw new InvalidDataException("The mod resources do not match the file list. Extract the complete mod again.");
            ReadExactly(resources, package, offset, package.Length - offset);
            if (!Matches(hash, package, 0, package.Length, head[2]))
                throw new InvalidDataException("The mod's resource package is damaged. Extract the complete mod again.");
        }
        return package;
    }

    private static void ReadExactly(Stream source, byte[] target, int offset, int count)
    {
        while (count > 0)
        {
            int read = source.Read(target, offset, count);
            if (read == 0) throw new EndOfStreamException("An installation file ended unexpectedly.");
            offset += read;
            count -= read;
        }
    }

    private static bool Matches(HashAlgorithm hash, byte[] package, int offset, int size, string expected)
    {
        return String.Equals(BitConverter.ToString(hash.ComputeHash(package, offset, size)).Replace("-", ""),
                             expected, StringComparison.OrdinalIgnoreCase);
    }

    private static Exception WrongEdition(string path)
    {
        return new InvalidDataException("This file does not match the supported game version.\n" + path +
            "\n\nSelect an unmodified English Black Gate installation with Forge of Virtue. The GOG edition is supported.");
    }
}
