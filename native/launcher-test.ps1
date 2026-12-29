# No game, server, visible window, player settings or saves are needed.
param([string]$Preview, [string]$CampaignPreview, [string]$AdventurePreview, [string]$SampleHome)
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
    Assert-Launcher ((Get-PreferredPlayer $file.FullName 'DirectX12') -eq 'WebGL') 'Did not remember WebGL'
    Set-PreferredPlayer $file.FullName 'DirectX12'
    Assert-Launcher ((Get-PreferredPlayer $file.FullName 'WebGL') -eq 'DirectX12') 'Did not remember DirectX'
    Set-Content -LiteralPath $file.FullName -Value ' directx 12  '
    Assert-Launcher ((Get-PreferredPlayer $file.FullName 'WebGL') -eq 'DirectX12') 'Manual edit ignored'
    Set-Content -LiteralPath $file.FullName -Value 'node.exe : Error [ERR_MODULE_NOT_FOUND]: Cannot find module ',"'avatar-portraits.js' imported from save-store.js"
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
    Assert-Launcher ((Get-PreferredPlayer $file.FullName 'WebGL') -eq 'WebGL') 'Broken setting was not ignored'
} finally {
    Remove-Item -LiteralPath $file.FullName
}

$scratch = New-Item -Type Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString()))
try {
    $uncertain = Get-UltimaLaunchPlan -Root $scratch.FullName -DefaultRenderer DirectX12 -Renderer Saved -DryRun
    Assert-Launcher ($uncertain.FirstRun -and $uncertain.Chooser) 'Must ask before first play'
    Set-PreferredPlayer $uncertain.Preference 'WebGL'
    $again = Get-UltimaLaunchPlan -Root $scratch.FullName -DefaultRenderer DirectX12 -DryRun
    Assert-Launcher (!$again.FirstRun -and $again.Chooser -and $again.Renderer -eq 'WebGL') 'Startup menu forgot choice'
    Set-Content -LiteralPath $again.Preference -Value 'DirectX12' -Encoding Ascii
    $edited = Get-UltimaLaunchPlan -Root $scratch.FullName -DefaultRenderer WebGL -Renderer Saved -DryRun
    Assert-Launcher (!$edited.FirstRun -and !$edited.Chooser -and $edited.Renderer -eq 'DirectX12') 'Manual change ignored'
    $marker = Join-Path $scratch.FullName 'campaigns-v1'
    $campaignFile = Join-Path $scratch.FullName 'campaign.txt'
    [IO.File]::WriteAllText($marker, 'both')
    $both = Get-UltimaLaunchPlan -Root $scratch.FullName -CampaignHome $scratch.FullName -DryRun
    Assert-Launcher ($both.Renderer -eq 'DirectX12' -and $both.Campaign -eq 'WebGL') 'Campaign followed the renderer'
    Set-PreferredPlayer $campaignFile 'DirectX12'
    $other = Get-UltimaLaunchPlan -Root $scratch.FullName -CampaignHome $scratch.FullName -Renderer WebGL -DryRun
    Assert-Launcher ($other.Campaign -eq 'DirectX12') 'Changing renderer lost the selected campaign'
    [IO.File]::WriteAllText($marker, 'single')
    $single = Get-UltimaLaunchPlan -Root $scratch.FullName -CampaignHome $scratch.FullName -DryRun
    Assert-Launcher (!$single.Campaign) 'Offered a second adventure when only one exists'
} finally {
    foreach ($name in 'campaigns-v1','campaign.txt') {
        Remove-Item -LiteralPath (Join-Path $scratch.FullName $name) -ErrorAction SilentlyContinue
    }
    Remove-Item -LiteralPath (Join-Path $scratch.FullName 'renderer.txt') -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $scratch.FullName
}
$window = New-UltimaPlayerChoice $root 'WebGL' -FirstRun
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
    Assert-Launcher ($how.Contains('startup menu') -and $how.Contains('renderer.txt')) 'Missing switching instructions'
    Assert-Launcher ($web.IsChecked -and !$native.IsChecked) 'Incorrect initial selection'
    $native.IsChecked = $true
    $panel.UpdateLayout()
    Assert-Launcher (!$web.IsChecked -and $native.IsChecked) 'Choices must be mutually exclusive'
    Assert-Launcher ($window.FindName('Play').IsDefault) 'Enter must accept the selected version'
    if ($Preview) { Save-Preview $Preview 424 }
} finally {
    $window.Close()
}

function Invoke-TestButton([string]$Name) {
    $window.FindName($Name).RaiseEvent([Windows.RoutedEventArgs]::new([Windows.Controls.Button]::ClickEvent))
    $panel.UpdateLayout()
}
$window = New-UltimaPlayerChoice $root 'DirectX12' -Campaign WebGL -CampaignHome $SampleHome
try {
    $panel = $window.Content
    $panel.Measure([Windows.Size]::new(760,542))
    $panel.Arrange([Windows.Rect]::new(0,0,760,542))
    $panel.UpdateLayout()
    Assert-Launcher ($window.FindName('Campaigns').Tag -eq 'WebGL' -and $window.FindName('DirectX12').IsChecked) 'Cannot resume the first adventure in DirectX'
    Assert-Launcher ($window.FindName('Adventures').Visibility -eq 'Collapsed') 'Second question is still visible'
    Assert-Launcher (!$window.FindName('FromWebGL') -and !$window.FindName('FromDirectX12')) 'Renderer names are still offered twice'
    Assert-Launcher ($window.FindName('CurrentName').Text -and $window.FindName('CurrentDetails').Text) 'Missing save details'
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
    Assert-Launcher ($window.FindName('Play').IsDefault -and $window.FindName('Adventures').Visibility -eq 'Collapsed') 'Play did not return'
    $window.FindName('DirectX12').IsChecked = $true
    Assert-Launcher ($window.FindName('Campaigns').Tag -eq 'DirectX12') 'Graphics changed the adventure'
    Invoke-TestButton 'ChangeAdventure'
    Invoke-TestButton 'FirstAdventure'
    Assert-Launcher ($window.FindName('DirectX12').IsChecked -and $window.FindName('Campaigns').Tag -eq 'WebGL') 'Could not reselect first campaign'
} finally { $window.Close() }

$original = if (Test-Path -LiteralPath "$root\dist\engine-3d\static.tsv") { 'Play Ultima VII 3D Mod.exe' } else { 'scripts\launch-3d.mjs' }
foreach ($entry in 'Play Ultima VII 3D.cmd','Play Ultima VII DirectX 12.cmd') {
    $cmd = Join-Path $root $entry
    $plan = & $cmd -DryRun | ConvertFrom-Json
    Assert-Launcher $plan.Chooser "$entry skipped the chooser"
    $plan = & $cmd -Renderer WebGL -DryRun | ConvertFrom-Json
    Assert-Launcher (!$plan.Chooser -and $plan.Entry.EndsWith($original)) "$entry WebGL routing"
    $plan = & $cmd -Renderer WebGL -Test -DryRun | ConvertFrom-Json
    Assert-Launcher (!$plan.Chooser -and $plan.Entry.EndsWith('native\main.mjs')) "$entry test bypass"
}
$plan = & "$PSScriptRoot\run.ps1" -Desktop -Fullscreen -DryRun | ConvertFrom-Json
Assert-Launcher $plan.Chooser 'Existing desktop shortcut must reach the chooser'
$direct = & "$PSScriptRoot\run.ps1" -Renderer DirectX12 -DryRun | ConvertFrom-Json
Assert-Launcher (!$direct.Chooser -and $direct.Entry.EndsWith('native\main.mjs')) 'DirectX bypass'
$saved = & "$PSScriptRoot\run.ps1" -Renderer Saved -DryRun | ConvertFrom-Json
Assert-Launcher ($saved.Chooser -eq $plan.FirstRun -and $saved.Renderer -eq $plan.Renderer) 'Saved and preselected renderer differ'
Write-Host 'Launcher checks passed'
