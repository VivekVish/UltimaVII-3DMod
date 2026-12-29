# Build a local x64 Node-API module. The compiler, import library and build
# products live outside the distributable game and its data.
param([string]$ToolRoot, [switch]$SkipInstall)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
if (-not $ToolRoot) { $ToolRoot = Join-Path $root '.tools' }
$version = (& node -p "process.versions.node").Trim()
if ($LASTEXITCODE -or [version]$version -lt [version]'24.0.0' -or (& node -p "process.arch") -ne 'x64') {
    throw 'Install the Windows x64 release of Node.js 24 or later.'
}
$revision = & node "$PSScriptRoot\binaries.mjs"
if ($LASTEXITCODE -or $revision -notmatch '^bin-[0-9a-f]{16}$') { throw 'Unable to identify the graphics build.' }
$build = Join-Path (Join-Path $root 'build\dx12') $revision
New-Item -ItemType Directory -Force -Path $ToolRoot,$build | Out-Null
function Get-CheckedDownload([string]$url,[string]$path,[string]$hash) {
    if (!(Test-Path -LiteralPath $path) -or (Get-FileHash -LiteralPath $path).Hash -ne $hash) {
        & curl.exe -fLsS --retry 2 $url -o $path
        if ($LASTEXITCODE -or (Get-FileHash -LiteralPath $path).Hash -ne $hash) {
            throw "Download or checksum failure for $url"
        }
    }
}
$kit = 'llvm-mingw-20261215-ucrt-x86_64'
$compiler = Join-Path $ToolRoot "$kit\bin\clang++.exe"
if (!(Test-Path -LiteralPath $compiler)) {
    $zip = Join-Path $ToolRoot "$kit.zip"
    Get-CheckedDownload "https://github.com/mstorsjo/llvm-mingw/releases/download/20261215/$kit.zip" $zip '3a8a99a53ba23f48e8f9c41214e3170a97aeb1b0b7d9dd2eb4e2c514669a2797'
    & tar.exe -xf $zip -C $ToolRoot
    if ($LASTEXITCODE) { throw 'Cannot extract llvm-mingw' }
}
$headers = Join-Path $env:LOCALAPPDATA "node-gyp\Cache\$version"
if (!(Test-Path "$headers\include\node\node_api.h") -or !(Test-Path "$headers\x64\node.lib")) {
    $headers = Join-Path $ToolRoot "node-v$version"
    New-Item -ItemType Directory -Force -Path "$headers\x64" | Out-Null
    $url = "https://nodejs.org/dist/v$version"
    $sums = & curl.exe -fLsS "$url/SHASUMS256.txt"
    foreach ($file in @("node-v$version-headers.tar.gz",'win-x64/node.lib')) {
        $entry = $sums | Where-Object { $_.EndsWith("  $file") }
        if (!$entry) { throw "Missing checksum for $file" }
        if ($file.EndsWith('.lib')) { $dest = "$headers\x64\node.lib" } else { $dest = Join-Path $ToolRoot $file }
        Get-CheckedDownload "$url/$file" $dest ($entry.Split(' ')[0])
        if ($file.EndsWith('.gz')) {
            & tar.exe -xf $dest -C $ToolRoot
            if ($LASTEXITCODE) { throw 'Cannot extract Node headers' }
        }
    }
}
if (!$SkipInstall) {
    & npm.cmd ci --prefix $PSScriptRoot --no-audit --no-fund
    if ($LASTEXITCODE) { throw 'Cannot install the native game runtime' }
}
& "$PSScriptRoot\compiler.ps1" -Compiler $compiler -Headers $headers -ToolRoot $ToolRoot -Build $build
& $compiler -std=c++20 -O2 -DNDEBUG -D_WIN32_WINNT=0x0A00 -DNTDDI_VERSION=0x0A000006 -DNAPI_VERSION=9 -DUNICODE -D_UNICODE -DNOMINMAX -Wall -Wextra -shared -static -s "-I$headers\include\node" "$PSScriptRoot\player.cpp" "$headers\x64\node.lib" -ld3d12 -ldxgi -ld3dcompiler_47 -ldxguid -luser32 -lgdi32 -o "$build\player.node"
if ($LASTEXITCODE) { throw 'Direct3D 12 build failed' }
Write-Host "Built $build\player.node"
