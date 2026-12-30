# Build the two x64 native modules locally. Both use the stable Node-API
# calling convention, with Bun providing the actual runtime functions.
param([string]$ToolRoot, [switch]$SkipInstall, [string]$Runtime)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
. "$PSScriptRoot\runtime.ps1"
if (-not $ToolRoot) { $ToolRoot = Join-Path $root '.tools' }
if (-not $Runtime) { $Runtime = Get-PlayerRuntime }
$revision = & $Runtime "$PSScriptRoot\binaries.mjs"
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
# Use only the API declarations and symbol list. An ordinary Windows import
# library hard-codes an executable name and fails when the host is Bun.
$package = 'node-api-headers-1.9.0'
$archive = Join-Path $ToolRoot "$package.tgz"
Get-CheckedDownload "https://registry.npmjs.org/node-api-headers/-/$package.tgz" $archive '6CBFAC49542194AE2C8F1DEE5FA2DC00D66BEC9CBF3B59E3A4E5F16D14EB0D19'
$headers = Join-Path $build 'api'
New-Item -ItemType Directory -Force -Path "$headers\include\node","$headers\x64" | Out-Null
& tar.exe -xf $archive -C $headers package/include package/def/node_api.def package/LICENSE
if ($LASTEXITCODE) { throw 'Cannot extract native API declarations' }
@('#define BUILDING_NODE_EXTENSION 1', '#include "../../package/include/node_api.h"') |
    Set-Content -LiteralPath "$headers\include\node\node_api.h" -Encoding ASCII

# Windows x64 dllimport calls use __imp_<name> slots. Bind those slots to
# the running executable once when each module loads, including in workers.
@(
    '#include <windows.h>'
    'extern "C" {'
    'static HMODULE host = GetModuleHandleW(nullptr);'
    foreach ($name in Get-Content -LiteralPath "$headers\package\def\node_api.def") {
        if ($name -match '^(napi|node_api)_\w+$') {
            'FARPROC __imp_' + $name + ' = GetProcAddress(host, "' + $name + '");'
        }
    }
    '}'
) | & $compiler -x c++ -c -O2 -o "$headers\x64\imports.o" -
if ($LASTEXITCODE) { throw 'Cannot compile the native runtime imports' }
& (Join-Path (Split-Path $compiler -Parent) 'llvm-ar.exe') rcs "$headers\x64\node.lib" "$headers\x64\imports.o"
if ($LASTEXITCODE) { throw 'Cannot build the native runtime import library' }
if (!$SkipInstall) { Install-PlayerPackages $Runtime }
& "$PSScriptRoot\compiler.ps1" -Compiler $compiler -Headers $headers -ToolRoot $ToolRoot -Build $build
# Embed the launcher's ankh in the player so it also works outside the game directory.
$windres = Join-Path (Split-Path $compiler -Parent) 'windres.exe'
'1 ICON "exult.ico"' | & $windres "-I$root\engine\exult\win32" -O coff -o "$build\icon.o" -
if ($LASTEXITCODE) { throw 'Cannot compile the DirectX player icon' }
& $compiler -std=c++20 -O2 -DNDEBUG -D_WIN32_WINNT=0x0A00 -DNTDDI_VERSION=0x0A000006 -DNAPI_VERSION=9 -DUNICODE -D_UNICODE -DNOMINMAX -Wall -Wextra -shared -static -s "-I$headers\include\node" "$PSScriptRoot\player.cpp" "$build\icon.o" "$headers\x64\node.lib" -ld3d12 -ldxgi -ld3dcompiler_47 -ldxguid -luser32 -lgdi32 -o "$build\player.node"
if ($LASTEXITCODE) { throw 'Direct3D 12 build failed' }
Write-Host "Built $build\player.node"
