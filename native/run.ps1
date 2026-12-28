# The native player owns its own process, rendering device and campaign.
# It never starts a server or contacts an existing game session.
param(
    [string]$GameDir,
    [switch]$Fullscreen,
    [switch]$Test,
    [switch]$InstallShortcut,
    [switch]$Desktop
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$build = Join-Path $root 'build\dx12'
$tools = Join-Path $root '.tools'
$mod = Test-Path -LiteralPath (Join-Path $root 'dist\engine-3d\static.tsv')
$title = if ($mod) { 'Play Ultima VII 3D Mod DirectX 12' } else { 'Play Ultima VII DirectX 12' }
$log = Join-Path $build "player-$PID.log"

function Get-PlayerRuntime {
    $local = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($local -and (& $local.Source -p "Number(process.versions.node.split('.')[0])>=24 && process.arch==='x64'") -eq 'true') {
        return $local.Source
    }
    $package = 'node-v24.24.0-win-x64'
    $runtime = Join-Path $tools "$package\node.exe"
    if (!(Test-Path -LiteralPath $runtime)) {
        Write-Host 'Preparing a project-local copy of Node.js for the game...'
        New-Item -ItemType Directory -Force -Path $tools | Out-Null
        $zip = Join-Path $tools "$package.zip"
        & curl.exe -fLsS --retry 2 "https://nodejs.org/dist/v24.24.0/$package.zip" -o $zip
        if ($LASTEXITCODE -or (Get-FileHash -LiteralPath $zip).Hash -ne '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc') {
            throw 'Node.js download or checksum failed.'
        }
        & tar.exe -xf $zip -C $tools
        if ($LASTEXITCODE) { throw 'Cannot extract the game runtime.' }
    }
    return $runtime
}

try {
    Set-Location -LiteralPath $root
    $node = Get-PlayerRuntime
    $env:Path = (Split-Path -Parent $node) + ';' + $env:Path
    $binary = Join-Path $build 'player.node'
    $installed = Join-Path $PSScriptRoot 'node_modules\.package-lock.json'
    $deps = !(Test-Path -LiteralPath $installed) -or
        (Get-Item "$PSScriptRoot\package-lock.json").LastWriteTimeUtc -gt (Get-Item $installed).LastWriteTimeUtc
    $compile = !(Test-Path -LiteralPath $binary) -or !(Test-Path -LiteralPath "$build\compiler.node")
    if (!$compile) {
        $stamp = (Get-Item $binary).LastWriteTimeUtc
        $compile = @(Get-ChildItem -LiteralPath $PSScriptRoot -File | Where-Object {
            $_.Extension -in @('.cpp','.h') -and $_.LastWriteTimeUtc -gt $stamp
        }).Count -gt 0
    }
    if ($compile) {
        Write-Host 'Building the DirectX 12 player. The first build downloads the compiler and runtime dependencies.'
        & "$PSScriptRoot\build.ps1" -SkipInstall:(!$deps)
    } elseif ($deps) {
        & npm.cmd ci --prefix $PSScriptRoot --no-audit --no-fund
        if ($LASTEXITCODE) { throw 'Cannot install the game dependencies.' }
    }
    if ($InstallShortcut) {
        $path = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) "$title.lnk"
        $shell = New-Object -ComObject WScript.Shell
        $link = $shell.CreateShortcut($path)
        if ((Test-Path -LiteralPath $path) -and !$link.Arguments.Contains($PSCommandPath)) {
            throw "A different shortcut already exists at $path"
        }
        $link.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
        $link.Arguments = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $PSCommandPath + '" -Desktop -Fullscreen'
        $link.WorkingDirectory = $root
        $link.IconLocation = (Join-Path $root 'engine\exult\win32\exult.ico') + ',0'
        $link.Description = 'Play The Black Gate using Direct3D 12'
        $link.Save()
        Write-Host "Installed $path"
        return
    }
    $launch = @((Join-Path $PSScriptRoot 'main.mjs'))
    if ($Test) { $launch += '--test' }
    if ($GameDir) { $launch += @('--game-dir',$GameDir) }
    if ($Fullscreen) { $launch += '--fullscreen' }
    if ($Desktop) {
        $ErrorActionPreference = 'Continue'
        & $node @launch *> $log
        $ErrorActionPreference = 'Stop'
        if ($LASTEXITCODE) { throw "The DirectX 12 player stopped. See $log" }
    } else {
        & $node @launch
        if ($LASTEXITCODE) { throw 'The DirectX 12 player stopped.' }
    }
} catch {
    if ($Desktop -and !$Test) {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show($_.Exception.Message,$title) | Out-Null
        exit 1
    }
    throw
}
