# Only -Launch requires an installed game. It uses a hidden window and a fresh profile.
param([string]$Preview, [string]$CampaignPreview, [string]$AdventurePreview, [string]$SampleHome, [switch]$Launch)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\renderer-choice.ps1"
. "$PSScriptRoot\startup-report.ps1"
$root = Split-Path $PSScriptRoot -Parent
function Assert-Launcher($Condition, $Message) {
    if (!$Condition) { throw $Message }
}

function Save-Preview([string]$Path, [int]$Height) {
    $bitmap = [Windows.Media.Imaging.RenderTargetBitmap]::new(760,$Height,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $bitmap.Render($panel)
    $encoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
    $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
    $out = [IO.File]::Create($Path)
    try { $encoder.Save($out) } finally { $out.Dispose() }
}

$file = New-TemporaryFile
try {
    Set-PreferredPlayer $file.FullName 'WebGL'
    Assert-Launcher ((Get-PlayerPreference $file.FullName 'DirectX12').Name -eq 'WebGL') 'Did not remember WebGL'
    Set-PreferredPlayer $file.FullName 'DirectX12'
    Assert-Launcher ((Get-PlayerPreference $file.FullName 'WebGL').Name -eq 'DirectX12') 'Did not remember DirectX'
    Set-Content -LiteralPath $file.FullName -Value ' directx 12  '
    Assert-Launcher ((Get-PlayerPreference $file.FullName 'WebGL').Name -eq 'DirectX12') 'Manual edit ignored'
    Set-Content -LiteralPath $file.FullName -Value 'bun.exe : error: Cannot find module ',"'avatar-portraits.js' imported from save-store.js"
    $failure = Get-UltimaStartupFailure $file.FullName
    Assert-Launcher ($failure -match 'avatar-portraits.js') 'Missing path in startup error'
    $report = New-UltimaStartupReport 'Ultima VII' $failure 'Loading the interface'
    try {
        $report.Content.Measure([Windows.Size]::new(512,400))
        $report.Content.Arrange([Windows.Rect]::new(0,0,512,310))
        $report.Content.UpdateLayout()
        $button = $report.FindName('Copy')
        Assert-Launcher ($button.ActualWidth -gt 80 -and $button.Content -eq 'Copy report') 'Missing Copy report'
        $text = Get-UltimaReportText $report.Title $report.FindName('Report').Text
        Assert-Launcher ($text -match 'Loading the interface' -and $text -match 'avatar-portraits.js') 'Report missed the last step or cause'
        Assert-Launcher (!$text.Contains($file.FullName)) 'Report exposed a local path'
    } finally { $report.Close() }
    $watch = Start-UltimaStartupWatch 'Ultima VII'
    try {
        $watch.Stage = ''
        $watch.Stage = 'Drawing the first frame'
        $watch.Done = $true
        Assert-Launcher ($watch.Pending.AsyncWaitHandle.WaitOne(3000)) 'Watchdog did not stop after startup'
        Assert-Launcher (!$watch.Task.HadErrors) 'Watchdog could not initialize'
    } finally { Stop-UltimaStartupWatch $watch }
    Assert-Launcher ((Get-PlayerPreference $file.FullName 'WebGL').Name -eq 'WebGL') 'Broken setting was not ignored'
} finally {
    Remove-Item -LiteralPath $file.FullName
}

$scratch = New-Item -Type Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString()))
try {
    $initial = Get-UltimaLaunchPlan -Root $scratch.FullName -DryRun
    Assert-Launcher ($initial.FirstRun -and $initial.Chooser -and $initial.Renderer -eq 'DirectX12') 'First launch must offer DirectX 12'
    Assert-Launcher (Get-UltimaLaunchPlan -Root $scratch.FullName -Renderer Saved -DryRun).Chooser 'Must ask before first play'
    Set-Content -LiteralPath $initial.Preference -Value 'WebGL' -Encoding Ascii
    $again = Get-UltimaLaunchPlan -Root $scratch.FullName -DryRun
    Assert-Launcher (!$again.FirstRun -and $again.Chooser -and $again.Renderer -eq 'WebGL') 'A one-line setting must preselect the last mode'
    $last = Get-UltimaLaunchPlan -Root $scratch.FullName -Renderer Saved -DryRun
    Assert-Launcher (!$last.Chooser -and $last.Renderer -eq 'WebGL') 'Saved must still use the last selection'
    foreach ($mode in 'WebGL','DirectX12') {
        Set-PreferredPlayer $initial.Preference $mode -AlwaysUse
        $automatic = Get-UltimaLaunchPlan -Root $scratch.FullName -DryRun
        Assert-Launcher (!$automatic.Chooser -and $automatic.Renderer -eq $mode) "Did not start $mode automatically"
        $reopened = Get-UltimaLaunchPlan -Root $scratch.FullName -Renderer Choose -DryRun
        Assert-Launcher ($reopened.Chooser -and $reopened.Renderer -eq $mode) "Could not reopen menu for $mode"
        $attempt = Start-UltimaRendererStartup $scratch.FullName
        $pending = Join-Path $scratch.FullName "build\renderer-$attempt.pending"
        foreach ($renderer in '','Saved','Choose') {
            $retry = Get-UltimaLaunchPlan -Root $scratch.FullName -Renderer $renderer -DryRun
            Assert-Launcher ($retry.Chooser -and $retry.Recovery -and $retry.Renderer -eq $mode) "Failed startup did not reopen the menu for $mode"
        }
        $shortcut = Get-UltimaLaunchPlan -Root $scratch.FullName -Desktop -Renderer DirectX12 -DryRun
        Assert-Launcher ($shortcut.Chooser -and $shortcut.Recovery -and $shortcut.Renderer -eq 'DirectX12') 'Dedicated shortcut skipped recovery'
        $override = Get-UltimaLaunchPlan -Root $scratch.FullName -Renderer $mode -DryRun
        Assert-Launcher (!$override.Chooser -and $override.Renderer -eq $mode) 'Explicit command-line override ignored'
        Assert-Launcher ((Test-Path -LiteralPath $pending) -and (Get-PlayerPreference $initial.Preference).AlwaysUse) 'Checking recovery consumed the retry or changed the checkbox'
        $next = Start-UltimaRendererStartup $scratch.FullName
        $current = Join-Path $scratch.FullName "build\renderer-$next.pending"
        Assert-Launcher ($attempt -ne $next -and !(Test-Path -LiteralPath $pending) -and (Test-Path -LiteralPath $current)) 'Retry did not replace the previous attempt'
        [IO.File]::Delete($pending)
        Assert-Launcher (Get-UltimaLaunchPlan -Root $scratch.FullName -DryRun).Recovery 'An older launch cleared a newer retry'
        [IO.File]::Delete($current)
        $success = Get-UltimaLaunchPlan -Root $scratch.FullName -DryRun
        Assert-Launcher (!$success.Recovery -and !$success.Chooser -and $success.Renderer -eq $mode) 'Successful retry did not restore automatic launch'
        Set-PreferredPlayer $initial.Preference $mode
        $normal = Get-UltimaLaunchPlan -Root $scratch.FullName -DryRun
        Assert-Launcher ($normal.Chooser -and $normal.Renderer -eq $mode) 'Clearing Always use this must keep the selected mode'
        $direct = Get-UltimaLaunchPlan -Root $scratch.FullName -Desktop -Renderer DirectX12 -DryRun
        Assert-Launcher (!$direct.Chooser -and $direct.Renderer -eq 'DirectX12') 'Healthy dedicated shortcut lost its override'
    }
    Set-Content -LiteralPath $initial.Preference -Value 'Unknown','Always' -Encoding Ascii
    $invalid = Get-UltimaLaunchPlan -Root $scratch.FullName -DryRun
    Assert-Launcher ($invalid.FirstRun -and $invalid.Chooser -and $invalid.Renderer -eq 'DirectX12') 'Invalid mode bypassed menu'
    Set-Content -LiteralPath $again.Preference -Value 'DirectX12' -Encoding Ascii
    $edited = Get-UltimaLaunchPlan -Root $scratch.FullName -DefaultRenderer WebGL -Renderer Saved -DryRun
    Assert-Launcher (!$edited.FirstRun -and !$edited.Chooser -and $edited.Renderer -eq 'DirectX12') 'Manual change ignored'
    $marker = Join-Path $scratch.FullName 'campaigns-v1'
    $campaignFile = Join-Path $scratch.FullName 'campaign.txt'
    [IO.File]::WriteAllText($marker, 'both')
    Set-PreferredPlayer $initial.Preference 'DirectX12' -AlwaysUse
    $both = Get-UltimaLaunchPlan -Root $scratch.FullName -CampaignHome $scratch.FullName -DryRun
    Assert-Launcher (!$both.Chooser -and $both.Renderer -eq 'DirectX12' -and $both.Campaign -eq 'WebGL') 'Campaign followed the renderer'
    Set-PreferredPlayer $campaignFile 'DirectX12'
    $other = Get-UltimaLaunchPlan -Root $scratch.FullName -CampaignHome $scratch.FullName -Renderer WebGL -DryRun
    Assert-Launcher ($other.Renderer -eq 'WebGL' -and $other.Campaign -eq 'DirectX12') 'Changing renderer lost the selected campaign'
    Assert-Launcher ((Get-PlayerPreference $initial.Preference).Name -eq 'DirectX12') 'One-time override changed the saved renderer'
    [IO.File]::WriteAllText($marker, 'single')
    $single = Get-UltimaLaunchPlan -Root $scratch.FullName -CampaignHome $scratch.FullName -DryRun
    Assert-Launcher (!$single.Campaign) 'Offered a second adventure when only one exists'
} finally {
    foreach ($file in (Get-UltimaPendingStartup $scratch.FullName)) { [IO.File]::Delete($file) }
    Remove-Item -LiteralPath (Join-Path $scratch.FullName 'build') -ErrorAction SilentlyContinue
    foreach ($name in 'campaigns-v1','campaign.txt') {
        Remove-Item -LiteralPath (Join-Path $scratch.FullName $name) -ErrorAction SilentlyContinue
    }
    Remove-Item -LiteralPath (Join-Path $scratch.FullName 'renderer.txt') -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $scratch.FullName
}
$window = New-UltimaPlayerChoice $root 'DirectX12' -FirstRun
try {
    $panel = $window.Content
    $panel.Measure([Windows.Size]::new(760,424))
    $panel.Arrange([Windows.Rect]::new(0,0,760,424))
    $panel.UpdateLayout()
    $web = $window.FindName('WebGL')
    $native = $window.FindName('DirectX12')
    Assert-Launcher ($window.FindName('Prompt').Text.Contains('prefer')) 'Missing first-run question'
    $how = $window.FindName('HowToChange').Text
    Assert-Launcher ($how.Contains('share your saves') -and $window.FindName('Campaigns').Visibility -eq 'Collapsed') 'Incorrect save information'
    Assert-Launcher ($how.Contains('Ctrl') -and $how.Contains('reopen')) 'Missing switching instructions'
    $always = $window.FindName('AlwaysUse')
    Assert-Launcher ($always.Content -eq 'Always use this' -and !$always.IsChecked -and $always.ActualHeight -gt 0) 'Automatic launch must be opt-in'
    Assert-Launcher ($native.IsChecked -and !$web.IsChecked) 'Incorrect initial selection'
    Assert-Launcher ($window.FindName('Play').IsDefault) 'Enter must accept the selected version'
    if ($Preview) { Save-Preview $Preview 424 }
    $web.IsChecked = $true
    $panel.UpdateLayout()
    Assert-Launcher ($web.IsChecked -and !$native.IsChecked -and !$always.IsChecked) 'Switching mode must not enable automatic launch'
} finally {
    $window.Close()
}

$window = New-UltimaPlayerChoice $root 'WebGL' -Recovery -AlwaysUse
try {
    $prompt = $window.FindName('Prompt')
    $prompt.Measure([Windows.Size]::new([double]::PositiveInfinity,424))
    Assert-Launcher ($prompt.Text.Contains('did not finish') -and $prompt.DesiredSize.Width -le 310) 'Recovery message missing or clipped'
    Assert-Launcher ($window.FindName('WebGL').IsChecked -and $window.FindName('AlwaysUse').IsChecked) 'Recovery lost the saved mode or checkbox'
} finally { $window.Close() }

function Invoke-TestButton([string]$Name) {
    $window.FindName($Name).RaiseEvent([Windows.RoutedEventArgs]::new([Windows.Controls.Button]::ClickEvent))
    $panel.UpdateLayout()
}
$window = New-UltimaPlayerChoice $root 'DirectX12' -AlwaysUse -Campaign WebGL -CampaignHome $SampleHome
try {
    $panel = $window.Content
    $panel.Measure([Windows.Size]::new(760,542))
    $panel.Arrange([Windows.Rect]::new(0,0,760,542))
    $panel.UpdateLayout()
    Assert-Launcher ($window.FindName('Campaigns').Tag -eq 'WebGL' -and $window.FindName('DirectX12').IsChecked) 'Cannot resume the first adventure in DirectX'
    Assert-Launcher ($window.FindName('Adventures').Visibility -eq 'Collapsed') 'Second question is still visible'
    Assert-Launcher (!$window.FindName('FromWebGL') -and !$window.FindName('FromDirectX12')) 'Renderer names are still offered twice'
    Assert-Launcher ($window.FindName('CurrentName').Text -and $window.FindName('CurrentDetails').Text) 'Missing save details'
    Assert-Launcher ($window.FindName('AlwaysUse').IsChecked) 'Reopened menu must show the saved checkbox'
    if ($CampaignPreview) {
        Save-Preview $CampaignPreview 542
    }
    $window.FindName('WebGL').IsChecked = $true
    Invoke-TestButton 'ChangeAdventure'
    Assert-Launcher ($window.FindName('Launch').Visibility -eq 'Collapsed' -and $window.FindName('Adventures').Visibility -eq 'Visible') 'Adventures did not open separately'
    if ($AdventurePreview) { Save-Preview $AdventurePreview 542 }
    Invoke-TestButton 'Back'
    Assert-Launcher ($window.FindName('Campaigns').Tag -eq 'WebGL') 'Back changed the selection'
    Invoke-TestButton 'ChangeAdventure'
    Invoke-TestButton 'SecondAdventure'
    Assert-Launcher ($window.FindName('WebGL').IsChecked -and $window.FindName('Campaigns').Tag -eq 'DirectX12') 'Changing saves altered graphics mode'
    Assert-Launcher ($window.FindName('AlwaysUse').IsChecked) 'Changing saves cleared automatic launch'
    Assert-Launcher ($window.FindName('Play').IsDefault -and $window.FindName('Adventures').Visibility -eq 'Collapsed') 'Play did not return'
    $window.FindName('DirectX12').IsChecked = $true
    Assert-Launcher ($window.FindName('Campaigns').Tag -eq 'DirectX12') 'Graphics changed the adventure'
    Invoke-TestButton 'ChangeAdventure'
    Invoke-TestButton 'FirstAdventure'
    Assert-Launcher ($window.FindName('DirectX12').IsChecked -and $window.FindName('Campaigns').Tag -eq 'WebGL') 'Could not reselect first campaign'
} finally { $window.Close() }

$original = 'Play Ultima VII 3D Mod.exe'
$expected = Get-UltimaLaunchPlan -Root $root -DryRun
foreach ($entry in 'Play Ultima VII 3D.cmd','Play Ultima VII DirectX 12.cmd') {
    $cmd = Join-Path $root $entry
    $plan = & $cmd -DryRun | ConvertFrom-Json
    Assert-Launcher ($plan.Chooser -eq $expected.Chooser -and $plan.Renderer -eq $expected.Renderer) "$entry ignored the launch preference"
    $plan = & $cmd -Renderer Choose -DryRun | ConvertFrom-Json
    Assert-Launcher $plan.Chooser "$entry cannot reopen the menu"
    $plan = & $cmd -Renderer WebGL -DryRun | ConvertFrom-Json
    Assert-Launcher (!$plan.Chooser -and $plan.Entry.EndsWith($original)) "$entry WebGL routing"
    $plan = & $cmd -Renderer WebGL -Test -DryRun | ConvertFrom-Json
    Assert-Launcher (!$plan.Chooser -and $plan.Entry.EndsWith('native\main.mjs')) "$entry test bypass"
}
$plan = & "$PSScriptRoot\run.ps1" -Desktop -Fullscreen -DryRun | ConvertFrom-Json
Assert-Launcher ($plan.Chooser -eq $expected.Chooser -and $plan.Renderer -eq $expected.Renderer) 'Desktop launch ignored the preference'
$direct = & "$PSScriptRoot\run.ps1" -Renderer DirectX12 -DryRun | ConvertFrom-Json
Assert-Launcher (!$direct.Chooser -and $direct.Entry.EndsWith('native\main.mjs')) 'DirectX bypass'
$saved = & "$PSScriptRoot\run.ps1" -Renderer Saved -DryRun | ConvertFrom-Json
Assert-Launcher ($saved.Chooser -eq ($plan.FirstRun -or $plan.Recovery) -and $saved.Renderer -eq (Get-PlayerPreference $plan.Preference 'DirectX12').Name) 'Saved launch ignored the last choice'
if ($Launch) {
    # Exercise the same setup and game entry as a player without developer tools.
    $previousPath = $env:Path
    try {
        $env:Path = "$env:SystemRoot\System32;$env:SystemRoot;$env:SystemRoot\System32\WindowsPowerShell\v1.0"
        Assert-Launcher (!(Get-Command node.exe,npm.cmd -ErrorAction SilentlyContinue)) 'Node or npm still on PATH'
        & "$PSScriptRoot\run.ps1" -Test
        Assert-Launcher ($LASTEXITCODE -eq 0) 'DirectX player failed without Node.js'
    } finally { $env:Path = $previousPath }
}
Write-Host 'Launcher checks passed'
