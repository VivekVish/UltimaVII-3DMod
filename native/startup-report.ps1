# Keep the startup report available even when DirectX cannot draw a frame.
function Get-UltimaReportText([string]$Title, [string]$Detail) {
    # Include the stage and error but keep paths and URLs out of the clipboard.
    return ($Title + [Environment]::NewLine + $Detail) -replace '(?i)(?:\b[a-z]+:[/\\]|\\\\)[^\r\n]*','[path]'
}

function New-UltimaStartupReport([string]$Title, [string]$Detail, [string]$Stage) {
    Add-Type -AssemblyName PresentationFramework
    $dialog = [Windows.Markup.XamlReader]::Parse(@'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        WindowStartupLocation="CenterScreen" Width="530" SizeToContent="Height" ResizeMode="NoResize"
        Background="#10191D" Foreground="#FFF2D4" FontFamily="Segoe UI" FontSize="15">
  <StackPanel Margin="22">
    <TextBox Name="Report" IsReadOnly="True" Background="Transparent" BorderThickness="0"
             Foreground="#FFF2D4" TextWrapping="Wrap" VerticalScrollBarVisibility="Auto"/>
    <StackPanel Orientation="Horizontal" HorizontalAlignment="Right" Margin="0,20,0,0">
      <Button Name="Copy" Padding="15,6" Margin="0,0,10,0">Copy report</Button>
      <Button Padding="15,6" IsCancel="True" IsDefault="True">Close</Button>
    </StackPanel>
  </StackPanel>
</Window>
'@)
    $dialog.Title = $Title
    $dialog.MaxWidth = [Windows.SystemParameters]::WorkArea.Width
    $box = $dialog.FindName('Report')
    $box.MaxHeight = [Windows.SystemParameters]::WorkArea.Height * 0.62
    if ($Stage) { $Detail += [Environment]::NewLine + [Environment]::NewLine + "Last step - $Stage" }
    $box.Text = $Detail
    $report = Get-UltimaReportText $Title $Detail
    $copy = $dialog.FindName('Copy')
    $copy.Add_Click({
        try {
            [Windows.Clipboard]::SetText($report)
            $copy.Content = 'Report copied'
        } catch {
            $box.Text = $report
            $box.Focus() | Out-Null
            $box.SelectAll()
            $copy.Content = 'Press Ctrl+C to copy'
        }
    }.GetNewClosure())
    return $dialog
}

# Run only during desktop startup. The game's own event loop can be blocked
# by shader preparation or a driver, so watch for milestones from outside it.
function Start-UltimaStartupWatch([string]$Title) {
    $watch = [hashtable]::Synchronized(@{ Stage='Starting DirectX 12'; Done=$false })
    $space = [runspacefactory]::CreateRunspace()
    $space.ApartmentState = 'STA'
    $space.Open()
    $task = [powershell]::Create()
    $task.Runspace = $space
    $task.AddScript({
        param($ScriptPath,$Title,$Watch)
        . $ScriptPath
        $last = ''
        while (!$Watch.Done) {
            if ($last -ne $Watch.Stage) {
                $last = $Watch.Stage
                $clock = [Diagnostics.Stopwatch]::StartNew()
            }
            if ($last -and $clock.IsRunning -and $clock.Elapsed.TotalSeconds -ge 30) {
                $clock.Stop()
                $dialog = New-UltimaStartupReport $Title 'Loading is taking longer than usual. You can keep waiting. Closing this report leaves the game running.' $last
                $dialog.ShowActivated = $false
                $timer = [Windows.Threading.DispatcherTimer]::new()
                $timer.Interval = [TimeSpan]::FromMilliseconds(250)
                $timer.Add_Tick({ if ($Watch.Done -or $last -ne $Watch.Stage) { $dialog.Close() } })
                $timer.Start()
                try { $dialog.ShowDialog() | Out-Null } finally { $timer.Stop() }
            }
            Start-Sleep -Milliseconds 250
        }
    }).AddArgument($PSCommandPath).AddArgument($Title).AddArgument($watch) | Out-Null
    $watch.Pending = $task.BeginInvoke()
    $watch.Task = $task
    return $watch
}

function Stop-UltimaStartupWatch($Watch) {
    $Watch.Done = $true
    $task = $Watch.Task
    try { $task.EndInvoke($Watch.Pending) | Out-Null }
    catch { Write-Verbose $_.Exception.Message }
    finally { $task.Runspace.Dispose(); $task.Dispose() }
}
