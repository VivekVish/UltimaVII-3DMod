using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

// Only matches a Transit pairing line and splices sockets. The real
// production TLS/authentication, voice and game protocol run over them.
internal sealed class TransitTestRelay : IDisposable
{
    private sealed class Waiting
    {
        internal bool Hosting;
        internal TcpClient Client;
    }

    private readonly object gate = new object();
    private readonly Dictionary<string, Waiting> waiting = new Dictionary<string, Waiting>();
    private readonly TcpListener listener = new TcpListener(IPAddress.Loopback, 0);
    private bool stopped;
    private Exception failure;
    private string hostToken;
    internal readonly IPEndPoint Endpoint;
    internal int DropGuests;

    internal TransitTestRelay()
    {
        listener.Start();
        Endpoint = (IPEndPoint)listener.LocalEndpoint;
        new Thread(Serve) { IsBackground = true }.Start();
    }

    private void Serve()
    {
        try
        {
            while (true)
            {
                var client = listener.AcceptTcpClient();
                client.NoDelay = true;
                var stream = client.GetStream();
                var line = new StringBuilder();
                int b;
                while ((b = stream.ReadByte()) != '\n')
                {
                    if (b < 0 || line.Length > 103) throw new InvalidDataException("Truncated relay request");
                    line.Append((char)b);
                }
                var match = Regex.Match(line.ToString(), @"\Aplease relay ([0-9a-f]{64}) for side 000000000000000([12])\z");
                if (!match.Success) throw new InvalidDataException("Invalid relay request");
                var token = match.Groups[1].Value;
                bool hosting = match.Groups[2].Value == "1";
                lock (gate)
                {
                    if (stopped) { client.Close(); return; }
                    if (hosting) hostToken = token;
                    else if (DropGuests > 0) { --DropGuests; client.Close(); continue; }
                    Waiting old;
                    if (!waiting.TryGetValue(token, out old))
                    {
                        waiting.Add(token, new Waiting { Hosting = hosting, Client = client });
                        continue;
                    }
                    if (old.Hosting == hosting)
                    {
                        // The spare request from this side must retry.
                        client.Close();
                        continue;
                    }
                    waiting.Remove(token);
                    var peer = old.Client;
                    var ack = Encoding.ASCII.GetBytes("ok\n");
                    stream.Write(ack, 0, ack.Length);
                    peer.GetStream().Write(ack, 0, ack.Length);
                    Pipe(client, peer);
                    Pipe(peer, client);
                }
            }
        }
        catch (Exception e)
        {
            lock (gate) if (!stopped) failure = e;
        }
    }

    private static void Pipe(TcpClient from, TcpClient to)
    {
        new Thread(() =>
        {
            try { from.GetStream().CopyTo(to.GetStream()); }
            catch (IOException) { }
            catch (InvalidOperationException) { }
            finally { from.Close(); to.Close(); }
        }) { IsBackground = true }.Start();
    }

    internal void WaitForInvitation()
    {
        if (!SpinWait.SpinUntil(() =>
        {
            lock (gate) return hostToken != null && waiting.ContainsKey(hostToken);
        }, 5000)) throw new Exception("Host invitation was not replenished", failure);
    }

    internal void InterruptInvitation()
    {
        WaitForInvitation();
        lock (gate)
        {
            waiting[hostToken].Client.Close();
            waiting.Remove(hostToken);
        }
    }

    internal void CheckCancel(Action leave, bool hosting)
    {
        TcpClient socket = null;
        if (!SpinWait.SpinUntil(() =>
        {
            lock (gate)
                foreach (var item in waiting.Values) if (item.Hosting == hosting)
                {
                    socket = item.Client;
                    return true;
                }
            return false;
        }, 3000)) throw new Exception("Expected a pending invitation", failure);
        leave();
        if (!socket.Client.Poll(2000000, SelectMode.SelectRead) || socket.Available != 0)
            throw new Exception("Leave did not cancel an unpaired invitation");
    }

    public void Dispose()
    {
        lock (gate)
        {
            stopped = true;
            listener.Stop();
            foreach (var item in waiting.Values) item.Client.Close();
            if (failure != null) throw new Exception("Test relay failed", failure);
        }
    }
}
