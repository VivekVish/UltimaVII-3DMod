# Integration checks use the shipped executable and do not modify installed game files.
param([Parameter(Mandatory=$true)][string]$GamePath, [switch]$Launch, [switch]$StartupFailures)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root 'Play Ultima VII 3D Mod.exe'
$game = (Get-Item -LiteralPath $GamePath).FullName
$static = if ((Split-Path -Leaf $game) -eq 'STATIC') { $game } else { Join-Path $game 'STATIC' }
$work = Join-Path $root ('build\install-test-' + [guid]::NewGuid().ToString('N'))
$copy = Join-Path $work 'Game Copy\STATIC'
if (Test-Path -LiteralPath (Join-Path $root 'dist\engine-3d\exult.data')) {
    throw 'The mod must not contain exult.data.'
}
function Test-Installation([string]$Path, [int]$Expected, [string]$Label) {
    $p = Start-Process -FilePath $exe -ArgumentList ('--check "' + $Path + '"') -WindowStyle Hidden -PassThru -Wait
    if ($p.ExitCode -ne $Expected) { throw "$Label failed with exit code $($p.ExitCode)" }
    Write-Host "PASS $Label"
}
function Test-StartupFailure([string]$Player, [string]$Name, [string]$Expected) {
    $report = Join-Path $work "$Name.txt"
    $argsLine = '--smoke "' + $game + '" "' + $report + '"'
    $p = Start-Process -FilePath $Player -ArgumentList $argsLine -WindowStyle Hidden -PassThru -Wait
    $result = Get-Content -LiteralPath $report -Raw -Encoding UTF8
    if ($p.ExitCode -ne 2 -or $result -notlike 'FAIL *' -or $result -match 'timed out|timeout' -or
        $result -notmatch $Expected) { throw "$Name returned $($p.ExitCode) with $result" }
    $log = Get-Content -LiteralPath "$report.log" -Raw -Encoding UTF8
    if (-not $log -or $log -notmatch $Expected -or $log -notmatch 'fail|error') {
        throw "$Name did not log the expected failure. Log contents follow. $log"
    }
    Write-Host "PASS $Name reported and logged"
}
New-Item -ItemType Directory -Path $copy -Force | Out-Null
try {
    Test-Installation $game 0 'Installed game'
    Test-Installation $static 0 'Direct STATIC selection'
    Test-Installation (Join-Path $work 'Missing') 1 'Missing game blocked'
    Test-Installation $copy 1 'Empty folder blocked'
    $layout = Get-Content -LiteralPath (Join-Path $root 'dist\engine-3d\static.tsv')
    foreach ($line in $layout[1..($layout.Count-1)]) {
        $file = $line.Split([char]9)[0]
        if ($file -notmatch '^[a-z0-9_][a-z0-9_.-]*$') { throw "Invalid entry $file" }
        if ($file -ne 'usecode') { Copy-Item -LiteralPath (Join-Path $static $file) -Destination $copy }
    }
    Test-Installation $copy 1 'Missing USECODE blocked'
    $scriptBytes = [IO.File]::ReadAllBytes((Join-Path $static 'usecode'))
    $scriptBytes[17] = $scriptBytes[17] -bxor 1
    $copyScript = Join-Path $copy 'usecode'
    [IO.File]::WriteAllBytes($copyScript, $scriptBytes)
    Test-Installation $copy 1 'Single-byte edit blocked'
    $scriptBytes[17] = $scriptBytes[17] -bxor 1
    [IO.File]::WriteAllBytes($copyScript, $scriptBytes)
    Test-Installation (Split-Path -Parent $copy) 0 'Restored copy accepted'
    if ($Launch) {
        $report = Join-Path $work 'launch.txt'
        $argsLine = '--smoke "' + $game + '" "' + $report + '"'
        $p = Start-Process -FilePath $exe -ArgumentList $argsLine -WindowStyle Hidden -PassThru -Wait
        $result = Get-Content -LiteralPath $report -Raw
        if ($p.ExitCode -ne 0 -or $result -notlike 'PASS *') { throw $result }
        $log = Get-Content -LiteralPath "$report.log" -Raw -Encoding UTF8
        if ($log -notmatch 'ready Title screen ready' -or $log -notmatch 'done First frame drawn' -or
            $log -match ' ms  error ' -or $log.Contains($game)) { throw "Unexpected launch log. $log" }
        Write-Host $result
    }
    if ($StartupFailures) {
        # A small test copy includes the startup scripts and their two voice indexes.
        $fixture = Join-Path $work 'Player Copy'
        $dist = Join-Path $fixture 'dist'
        $engine = Join-Path $dist 'engine-3d'
        $view = Join-Path $dist 'first-person'
        New-Item -ItemType Directory -Path $engine,$view -Force | Out-Null
        Copy-Item -LiteralPath $exe -Destination $fixture
        $player = Join-Path $fixture (Split-Path -Leaf $exe)
        foreach ($dll in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll') {
            Copy-Item -LiteralPath (Join-Path $root $dll) -Destination $fixture
        }
        foreach ($file in '3d.html','save-sync.js','first-person\britannia.png',
                          'engine-3d\exult.base','engine-3d\exult.js','engine-3d\exult.wasm','engine-3d\static.tsv') {
            Copy-Item -LiteralPath (Join-Path $root "dist\$file") -Destination (Join-Path $dist $file)
        }
        $source = Join-Path $root 'dist\first-person'
        Get-ChildItem -LiteralPath $source -Filter '*.css' -File | Copy-Item -Destination $view
        foreach ($file in Get-ChildItem -LiteralPath $source -Filter '*.js' -File -Recurse) {
            $relative = $file.FullName.Substring($source.Length + 1)
            if ($relative -eq 'field-effects.js') { continue }
            $target = Join-Path $view $relative
            if ($file.DirectoryName -ne $source) {
                New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
            }
            Copy-Item -LiteralPath $file.FullName -Destination $target
        }
        Test-StartupFailure $player 'Missing-module' 'field-effects\.js'
        Copy-Item -LiteralPath (Join-Path $source 'field-effects.js') -Destination $view

        $boot = Join-Path $view 'boot.js'
        $script = [IO.File]::ReadAllText($boot)
        $url = 'https://data.u7mod.invalid/exult.data'
        if (-not $script.Contains($url)) { throw 'Could not find the game data URL in boot.js.' }
        [IO.File]::WriteAllText($boot, $script.Replace($url, 'missing-package.data'))
        Test-StartupFailure $player 'Missing-data' 'game data|exult\.data'
        [IO.File]::WriteAllText($boot, $script)

        $previous = $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
        try {
            $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "$previous --disable-webgl"
            Test-StartupFailure $player 'WebGL-disabled' 'WebGL 2'
        } finally {
            $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $previous
        }
    }
} finally {
    $actual = (Resolve-Path -LiteralPath $work).Path
    if ($actual -eq $work -and (Split-Path -Parent $actual) -eq (Join-Path $root 'build') -and
        (Split-Path -Leaf $actual) -match '^install-test-[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $actual -Force -Recurse
    }
}

