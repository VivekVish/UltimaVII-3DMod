using System;
using System.Threading;

// Drive the actual voice worker with synthetic samples. No audio devices are opened.
internal static class MultiplayerVoiceTest
{
    private static void Require(bool condition, string message)
    {
        if (!condition) throw new Exception(message);
    }

    private sealed class Device : MultiplayerVoice.IAudio
    {
        internal AutoResetEvent Ready;
        internal readonly short[] Microphone = new short[MultiplayerVoice.PacketSize];
        internal bool Closed;
        private bool captured;
        private volatile bool writable;
        private readonly AutoResetEvent played = new AutoResetEvent(false);
        private short[] samples;

        public bool Read(short[] pcm)
        {
            if (captured) return false;
            captured = true;
            Microphone.CopyTo(pcm, 0);
            return true;
        }

        public bool Writable { get { return writable; } }
        public void Write(short[] pcm)
        {
            samples = (short[])pcm.Clone();
            writable = false;
            played.Set();
        }

        internal short[] Next()
        {
            writable = true;
            Ready.Set();
            Require(played.WaitOne(2000), "No voice playback");
            return samples;
        }

        public void Dispose() { Closed = true; played.Dispose(); }
    }

    public static void Main()
    {
        var device = new Device();
        for (int i = 0; i < device.Microphone.Length; i++)
            device.Microphone[i] = (short)(12000 * Math.Sin(i * 0.15));
        device.Microphone[1] = short.MaxValue;
        device.Microphone[2] = short.MinValue;
        int sent = 0;
        byte[] frame = null;
        string failure = null;
        using (var captured = new AutoResetEvent(false))
        using (var voice = new MultiplayerVoice(packet => { frame = packet; sent++; captured.Set(); },
            message => failure = message, signal => { device.Ready = signal; return device; }))
        {
            Require(captured.WaitOne(2000), "No voice capture");
            Require(frame.Length == 320 && frame[0] == 255 && frame[1] == 128 && frame[2] == 0, "Packet format");
            voice.Receive(-1, frame);
            voice.Receive(4, frame);
            voice.Receive(0, null);
            voice.Receive(1, new byte[319]);
            voice.Receive(2, new byte[321]);
            Require(Array.TrueForAll(device.Next(), x => x == 0), "Local or malformed audio was played");

            voice.Receive(0, frame);
            var pcm = device.Next();
            for (int i = 0; i < pcm.Length; i++)
                Require(Math.Abs(pcm[i] - device.Microphone[i]) <= 644, "Voice round-trip distortion");

            for (int slot = 1; slot <= 3; slot++) voice.Receive(slot, frame);
            var mixed = device.Next();
            Require(mixed[1] == short.MaxValue && mixed[2] == short.MinValue, "Mix overflow");
            Require(mixed[3] == pcm[3] * 3, "Missed a speaker");
            Require(Array.TrueForAll(device.Next(), x => x == 0), "Replayed a packet during silence");

            for (int i = 0; i < 10; i++)
            {
                frame[0] = (byte)(255 - i);
                voice.Receive(1, frame);
            }
            for (int i = 4; i < 10; i++) Require(device.Next()[0] == 8 * i, "Stale or reordered audio");
            voice.Dispose();
            voice.Receive(1, frame);
            Require(device.Closed && failure == null && sent == 1, "Voice did not stop cleanly");
        }

        using (var warning = new AutoResetEvent(false))
        using (var voice = new MultiplayerVoice(packet => sent++, message => { failure = message; warning.Set(); },
            signal => { throw new InvalidOperationException(); }))
        {
            Require(warning.WaitOne(2000) && failure.Contains("microphone") && sent == 1, "Missing-device handling");
        }
        Console.WriteLine("Voice capture, mixing, queue limits, teardown and device failure checks passed.");
    }
}
