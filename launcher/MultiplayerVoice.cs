using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;

// Both renderers use the Windows communications devices. Only the worker
// touches WinMM. Network threads hand it bounded queues, one per speaker.
internal sealed class MultiplayerVoice : IDisposable
{
    internal const int PacketSize = 320; // 20 ms of 16 kHz mono, one mu-law byte per sample
    private readonly Queue<byte[]>[] speakers = new Queue<byte[]>[4];
    private readonly AutoResetEvent ready = new AutoResetEvent(false);
    private readonly Thread worker;
    private volatile bool stopped;

    internal MultiplayerVoice(Action<byte[]> send, Action<string> reportError)
        : this(send, reportError, signal => new WindowsAudio(signal)) { }

    internal MultiplayerVoice(Action<byte[]> send, Action<string> reportError, Func<AutoResetEvent, IAudio> open)
    {
        for (int i = 0; i < speakers.Length; i++) speakers[i] = new Queue<byte[]>();
        worker = new Thread(() => Run(open, send, reportError)) { IsBackground = true, Name = "Party voice" };
        worker.Start();
    }

    internal void Receive(int sourceSlot, byte[] packet)
    {
        if (sourceSlot < 0 || sourceSlot >= speakers.Length || packet == null || packet.Length != PacketSize) return;
        lock (speakers)
        {
            if (stopped) return;
            var queue = speakers[sourceSlot];
            if (queue.Count >= 6) queue.Dequeue(); // No more than 120 ms of speech waiting behind a slow link.
            queue.Enqueue((byte[])packet.Clone());
        }
    }

    private void Run(Func<AutoResetEvent, IAudio> open, Action<byte[]> send, Action<string> reportError)
    {
        try
        {
            if (stopped) return;
            using (var audio = open(ready))
            {
                var pcm = new short[PacketSize];
                var mix = new int[PacketSize];
                int recorded = Environment.TickCount, played = recorded;
                while (!stopped)
                {
                    while (!stopped && audio.Read(pcm))
                    {
                        recorded = Environment.TickCount;
                        var packet = new byte[PacketSize];
                        for (int i = 0; i < PacketSize; i++) packet[i] = Encode(pcm[i]);
                        if (!stopped) send(packet);
                    }
                    while (!stopped && audio.Writable)
                    {
                        played = Environment.TickCount;
                        Array.Clear(mix, 0, mix.Length);
                        lock (speakers)
                        {
                            foreach (var queue in speakers)
                            {
                                if (queue.Count == 0) continue;
                                var packet = queue.Dequeue();
                                for (int i = 0; i < PacketSize; i++) mix[i] += Decode(packet[i]);
                            }
                        }
                        for (int i = 0; i < PacketSize; i++)
                            pcm[i] = (short)Math.Max(short.MinValue, Math.Min(short.MaxValue, mix[i]));
                        if (!stopped) audio.Write(pcm);
                    }
                    // A disconnected device may simply stop returning buffers.
                    int now = Environment.TickCount;
                    if (now - recorded > 3000 || now - played > 3000) throw new InvalidOperationException();
                    ready.WaitOne(250);
                }
            }
        }
        catch (Exception)
        {
            if (!stopped) reportError("Voice unavailable. Check Windows microphone access and audio devices.");
        }
        finally
        {
            lock (speakers) stopped = true;
            ready.Dispose();
        }
    }

    public void Dispose()
    {
        lock (speakers)
        {
            if (!stopped)
            {
                stopped = true;
                ready.Set();
            }
        }
        if (Thread.CurrentThread != worker) worker.Join(1000);
    }

    // G.711 mu-law companding. Each packet is independent of earlier frames.
    private static byte Encode(short sample)
    {
        int value = Math.Min(32635, Math.Abs((int)sample)) + 132;
        int exponent = 0;
        while (value >= 256) { value >>= 1; exponent++; }
        int code = (exponent << 4) | ((value >> 3) & 15);
        return (byte)(code ^ (sample < 0 ? 127 : 255));
    }

    private static int Decode(byte code)
    {
        int data = ~code;
        int value = ((132 + ((data & 15) << 3)) << ((data >> 4) & 7)) - 132;
        return (data & 128) == 0 ? value : -value;
    }

    internal interface IAudio : IDisposable
    {
        bool Read(short[] pcm);
        bool Writable { get; }
        void Write(short[] pcm);
    }

    private sealed class WindowsAudio : IAudio
    {
        // WAVE_MAPPER with CALLBACK_EVENT and WAVE_MAPPED_DEFAULT_COMMUNICATION_DEVICE.
        private const uint Default = uint.MaxValue, Flags = 0x50000 | 0x10;
        private const int Done = 1, InQueue = 16, Bytes = PacketSize * 2;
        private static readonly int Size = Marshal.SizeOf(typeof(Header));
        private static readonly int Status = (int)Marshal.OffsetOf(typeof(Header), "Flags");
        private static readonly int Recorded = (int)Marshal.OffsetOf(typeof(Header), "Recorded");
        private readonly IntPtr[] capture = new IntPtr[4], playback = new IntPtr[2];
        private IntPtr input, output;
        private int read, write;

        [StructLayout(LayoutKind.Sequential, Pack = 2)]
        private struct Format
        {
            internal ushort Tag, Channels;
            internal int Rate, BytesPerSecond;
            internal ushort Align, Bits, Extra;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct Header
        {
            internal IntPtr Data;
            internal int Length, Recorded;
            internal IntPtr User;
            internal int Flags, Loops;
            internal IntPtr Next, Reserved;
        }

        internal WindowsAudio(AutoResetEvent signal)
        {
            var format = new Format { Tag = 1, Channels = 1, Rate = 16000, BytesPerSecond = 32000, Align = 2, Bits = 16 };
            var handle = signal.SafeWaitHandle.DangerousGetHandle();
            try
            {
                Check(waveOutOpen(out output, Default, ref format, handle, IntPtr.Zero, Flags));
                Check(waveInOpen(out input, Default, ref format, handle, IntPtr.Zero, Flags));
                for (int i = 0; i < playback.Length; i++)
                {
                    playback[i] = Allocate();
                    Check(waveOutPrepareHeader(output, playback[i], Size));
                }
                for (int i = 0; i < capture.Length; i++)
                {
                    capture[i] = Allocate();
                    Check(waveInPrepareHeader(input, capture[i], Size));
                    Check(waveInAddBuffer(input, capture[i], Size));
                }
                Check(waveInStart(input));
            }
            catch { Dispose(); throw; }
        }

        private static void Check(int result)
        {
            if (result != 0) throw new InvalidOperationException();
        }

        // Header and samples must stay at a stable address through reset and unprepare.
        private static IntPtr Allocate()
        {
            var block = Marshal.AllocHGlobal(Size + Bytes);
            Marshal.StructureToPtr(new Header { Data = block + Size, Length = Bytes }, block, false);
            return block;
        }

        public bool Read(short[] pcm)
        {
            var block = capture[read];
            if ((Marshal.ReadInt32(block, Status) & Done) == 0) return false;
            if (Marshal.ReadInt32(block, Recorded) != Bytes) throw new InvalidOperationException();
            Marshal.Copy(block + Size, pcm, 0, PacketSize);
            Check(waveInAddBuffer(input, block, Size));
            read = (read + 1) % capture.Length;
            return true;
        }

        public bool Writable { get { return (Marshal.ReadInt32(playback[write], Status) & InQueue) == 0; } }

        public void Write(short[] pcm)
        {
            var block = playback[write];
            Marshal.Copy(pcm, 0, block + Size, PacketSize);
            Check(waveOutWrite(output, block, Size));
            write = (write + 1) % playback.Length;
        }

        public void Dispose()
        {
            if (input != IntPtr.Zero)
            {
                waveInReset(input);
                foreach (var block in capture)
                    if (block != IntPtr.Zero && waveInUnprepareHeader(input, block, Size) == 0) Marshal.FreeHGlobal(block);
                waveInClose(input);
            }
            if (output != IntPtr.Zero)
            {
                waveOutReset(output);
                foreach (var block in playback)
                    if (block != IntPtr.Zero && waveOutUnprepareHeader(output, block, Size) == 0) Marshal.FreeHGlobal(block);
                waveOutClose(output);
            }
        }

        [DllImport("winmm.dll")] private static extern int waveInOpen(out IntPtr h, uint id, ref Format f, IntPtr signal, IntPtr data, uint flags);
        [DllImport("winmm.dll")] private static extern int waveInPrepareHeader(IntPtr h, IntPtr buffer, int size);
        [DllImport("winmm.dll")] private static extern int waveInAddBuffer(IntPtr h, IntPtr buffer, int size);
        [DllImport("winmm.dll")] private static extern int waveInStart(IntPtr h);
        [DllImport("winmm.dll")] private static extern int waveInReset(IntPtr h);
        [DllImport("winmm.dll")] private static extern int waveInUnprepareHeader(IntPtr h, IntPtr buffer, int size);
        [DllImport("winmm.dll")] private static extern int waveInClose(IntPtr h);
        [DllImport("winmm.dll")] private static extern int waveOutOpen(out IntPtr h, uint id, ref Format f, IntPtr signal, IntPtr data, uint flags);
        [DllImport("winmm.dll")] private static extern int waveOutPrepareHeader(IntPtr h, IntPtr buffer, int size);
        [DllImport("winmm.dll")] private static extern int waveOutWrite(IntPtr h, IntPtr buffer, int size);
        [DllImport("winmm.dll")] private static extern int waveOutReset(IntPtr h);
        [DllImport("winmm.dll")] private static extern int waveOutUnprepareHeader(IntPtr h, IntPtr buffer, int size);
        [DllImport("winmm.dll")] private static extern int waveOutClose(IntPtr h);
    }
}
