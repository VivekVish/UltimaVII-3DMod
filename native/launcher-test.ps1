# No game, server, visible window, player settings or saves are needed.
param([string]$Preview)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\renderer-choice.ps1"
$root = Split-Path $PSScriptRoot -Parent
function Assert-Launcher($Condition, $Message) {
    if (!$Condition) { throw $Message }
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
    Assert-Launcher ((Get-UltimaStartupFailure $file.FullName) -match 'avatar-portraits.js') 'Missing path in startup error'
    Assert-Launcher ((Get-PreferredPlayer $file.FullName 'WebGL') -eq 'WebGL') 'Broken setting was not ignored'
} finally {
    Remove-Item -LiteralPath $file.FullName
}

$window = New-UltimaPlayerChoice $root 'WebGL'
try {
    $panel = $window.Content
    $panel.Measure([Windows.Size]::new(760,424))
    $panel.Arrange([Windows.Rect]::new(0,0,760,424))
    $panel.UpdateLayout()
    $web = $window.FindName('WebGL')
    $native = $window.FindName('DirectX12')
    Assert-Launcher ($web.IsChecked -and !$native.IsChecked) 'Incorrect initial selection'
    $native.IsChecked = $true
    $panel.UpdateLayout()
    Assert-Launcher (!$web.IsChecked -and $native.IsChecked) 'Choices must be mutually exclusive'
    Assert-Launcher ($window.FindName('Play').IsDefault) 'Enter must accept the selected version'
    if ($Preview) {
        $bitmap = [Windows.Media.Imaging.RenderTargetBitmap]::new(760,424,96,96,[Windows.Media.PixelFormats]::Pbgra32)
        $bitmap.Render($panel)
        $encoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
        $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
        $out = [IO.File]::Create($Preview)
        try { $encoder.Save($out) } finally { $out.Dispose() }
    }
} finally {
    $window.Close()
}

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
Assert-Launcher (!$saved.Chooser -and $saved.Renderer -eq $plan.Renderer) 'Saved and preselected renderer differ'
Write-Host 'Launcher checks passed'
