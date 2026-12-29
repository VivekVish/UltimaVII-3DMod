// Hidden WebView2 harness for campaign-bridge-test.mjs. Both test profiles
// and the synthetic site are next to this temporary executable.
using System;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

internal static class CampaignTest
{
    private const string Host = "campaign-test.example";
    private const string Url = "https://" + Host + "/test.html";

    private static async Task Run(IntPtr parent)
    {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(root, "WebView"),
            new CoreWebView2EnvironmentOptions("--mute-audio --disable-background-networking"));
        var stopped = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        environment.BrowserProcessExited += (s, e) => stopped.TrySetResult(true);
        var controller = await environment.CreateCoreWebView2ControllerAsync(parent);
        try
        {
            controller.IsVisible = false;
            var web = controller.CoreWebView2;
            web.SetVirtualHostNameToFolderMapping(Host, Path.Combine(root, "site"),
                CoreWebView2HostResourceAccessKind.Deny);
            var done = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
            using (var bridge = new CampaignBridge(Path.Combine(root, "campaign")))
            {
                web.NavigationStarting += (s, e) => e.Cancel = e.Uri != Url;
                web.WebMessageReceived += (s, e) =>
                {
                    if (e.Source != Url) return;
                    string message = e.TryGetWebMessageAsString();
                    if (!bridge.Handle(web, Url, message)) done.TrySetResult(message);
                };
                await web.AddScriptToExecuteOnDocumentCreatedAsync(bridge.Script(Url));
                web.Navigate(Url);
                if (await Task.WhenAny(done.Task, Task.Delay(20000)) != done.Task)
                    throw new TimeoutException("The campaign test page did not respond.");
                if (done.Task.Result != "PASS") throw new IOException(done.Task.Result);
            }
        }
        finally { controller.Close(); }
        // The browser briefly retains file handles after the last controller
        // closes. Let it release the disposable profile before the test exits.
        await Task.WhenAny(stopped.Task, Task.Delay(6000));
    }

    [STAThread]
    private static int Main()
    {
        int result = 1;
        using (var parent = new Form())
        {
            // Create a message pump and a parent HWND without showing a window.
            IntPtr handle = parent.Handle;
            parent.BeginInvoke(new Action(async () =>
            {
                try { await Run(handle); result = 0; }
                catch (Exception error) { Console.Error.WriteLine(error); }
                finally { Application.ExitThread(); }
            }));
            Application.Run();
        }
        return result;
    }
}
