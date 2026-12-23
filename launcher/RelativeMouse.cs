using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

// WebView2 can deny pointer lock after Escape dismisses a dialog. Measure
// movement in the foreground game window independently of browser lock.
// Never clip the system pointer or install a global input hook.
internal sealed class RelativeMouse
{
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();

    private readonly Form window;
    private readonly WebView2 view;
    private readonly Timer timer = new Timer { Interval = 8 };
    private Point? center;
    private int session;

    internal RelativeMouse(Form window, WebView2 view)
    {
        this.window = window;
        this.view = view;
        timer.Tick += Sample;
        window.Deactivate += delegate { center = null; };
        window.FormClosed += delegate { timer.Dispose(); };
        view.CoreWebView2.NavigationStarting += delegate { SetSession(0); };
        view.CoreWebView2.ProcessFailed += delegate { SetSession(0); };
    }

    internal bool HandleMessage(string message)
    {
        const string prefix = "look:";
        if (!message.StartsWith(prefix, StringComparison.Ordinal)) return false;
        int id;
        if (int.TryParse(message.Substring(prefix.Length), out id) && id >= 0) SetSession(id);
        return true;
    }

    private void SetSession(int id)
    {
        session = id;
        center = null;
        timer.Enabled = id != 0;
        if (id != 0) Sample(null, EventArgs.Empty);
    }

    private void Sample(object sender, EventArgs args)
    {
        if (session == 0 || window.IsDisposed || !view.Visible ||
            window.WindowState == FormWindowState.Minimized || GetForegroundWindow() != window.Handle)
        {
            center = null;
            return;
        }

        Point target = view.PointToScreen(new Point(view.ClientSize.Width / 2, view.ClientSize.Height / 2));
        // Ignore the initial warp, tabbing back in, and fullscreen changes.
        if (center != target)
        {
            Cursor.Position = target;
            center = target;
            return;
        }
        Point position = Cursor.Position;
        if (position == target) return;
        Cursor.Position = target;
        int dx = position.X - target.X, dy = position.Y - target.Y;
        view.CoreWebView2.PostWebMessageAsJson(
            "{\"look\":" + session + ",\"dx\":" + dx + ",\"dy\":" + dy + "}");
    }
}
