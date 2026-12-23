# Integration checks use the shipped executable and do not modify installed game files.
param([Parameter(Mandatory=$true)][string]$GamePath, [switch]$Launch)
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
        Write-Host $result
    }
} finally {
    $actual = (Resolve-Path -LiteralPath $work).Path
    if ($actual -eq $work -and (Split-Path -Parent $actual) -eq (Join-Path $root 'build') -and
        (Split-Path -Leaf $actual) -match '^install-test-[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $actual -Force -Recurse
    }
}

