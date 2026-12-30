# Exercise an actual older ZIP with the current updater, without launching the game.
param([string]$From = 'HEAD~2', [switch]$Live)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$updater = Join-Path $root 'Update Ultima VII 3D Mod.exe'
$work = Join-Path ([IO.Path]::GetTempPath()) ('u7-history-' + [guid]::NewGuid().ToString('N'))
$zip = Join-Path $work 'older.zip'
$copy = Join-Path $work 'Older mod'
$test = Join-Path $work 'HistoryUpdateTest.exe'

function Resolve-TestRevision([string]$Revision) {
    $id = git.exe rev-parse --verify --end-of-options "$Revision^{commit}"
    if ($LASTEXITCODE -or $id -notmatch '^[a-f0-9]{40}$') { throw "Cannot resolve $Revision in local Git history." }
    return $id
}

Push-Location -LiteralPath $root
try {
    $previous = Resolve-TestRevision $From
    $target = Resolve-TestRevision HEAD
    git.exe merge-base --is-ancestor $previous $target
    if ($LASTEXITCODE -or $previous -eq $target) { throw 'Choose an older ancestor of HEAD with -From.' }
    New-Item -ItemType Directory -Path $work | Out-Null
    & $compiler /nologo /platform:x64 /optimize+ "/out:$test" "$PSScriptRoot\tests\HistoryUpdateTest.cs"
    if ($LASTEXITCODE) { throw 'Could not compile the updater history test.' }

    # Archiving the commit makes Git substitute its revision in 3d.html.
    Write-Host "Exporting $previous for an update to $target"
    git.exe -c core.autocrlf=false -c core.eol=lf archive --format=zip -0 "--output=$zip" $previous
    if ($LASTEXITCODE) { throw 'Could not export the older mod.' }
    Write-Host 'Extracting the full mod into a temporary folder...'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($zip, $copy)
    Remove-Item -LiteralPath $zip
    [IO.File]::WriteAllText((Join-Path $copy 'renderer.txt'), 'WebGL')
    [IO.File]::WriteAllText((Join-Path $copy 'test.sav'), 'local save')

    $source = if ($Live) { 'github' } else { 'local' }
    foreach ($step in 'interrupt','resume') {
        Write-Host "Running the $step test ($source) and verifying the installation..."
        & $test $updater $copy $previous $target $source $step
        if ($LASTEXITCODE) { throw "Update history test failed during $step." }
    }
} finally {
    Pop-Location
    if (Test-Path -LiteralPath $work) {
        $path = (Resolve-Path -LiteralPath $work).Path
        if ($path -eq $work -and (Split-Path -Parent $path) -eq [IO.Path]::GetTempPath().TrimEnd('\') -and
            (Split-Path -Leaf $path) -match '^u7-history-[0-9a-f]{32}$') {
            Remove-Item -LiteralPath $path -Recurse -Force
        }
    }
}
