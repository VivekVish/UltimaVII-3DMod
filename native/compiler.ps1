# Build only the SPIRV-Cross front end and HLSL writer. Cache its object
# files separately from the small Node adapter to keep rebuilds fast.
param([Parameter(Mandatory)][string]$Compiler, [Parameter(Mandatory)][string]$Headers,
      [Parameter(Mandatory)][string]$ToolRoot, [Parameter(Mandatory)][string]$Build)
$ErrorActionPreference = 'Stop'
$tag = 'vulkan-sdk-1.4.328.1'
$package = "SPIRV-Cross-$tag"
$src = Join-Path $ToolRoot $package
$archive = "$src.tar.gz"
$sha = '5B1149927E40A67396B440711543A3B1F9D004C844CA7293582A72C01CB69756'
if (!(Test-Path -LiteralPath "$src\spirv_hlsl.cpp")) {
    if (!(Test-Path -LiteralPath $archive) -or (Get-FileHash -LiteralPath $archive).Hash -ne $sha) {
        & curl.exe -fLsS --retry 2 "https://codeload.github.com/KhronosGroup/SPIRV-Cross/tar.gz/refs/tags/$tag" -o $archive
        if ($LASTEXITCODE -or (Get-FileHash -LiteralPath $archive).Hash -ne $sha) { throw 'SPIRV-Cross download or checksum failed' }
    }
    & tar.exe -xf $archive -C $ToolRoot
    if ($LASTEXITCODE) { throw 'Cannot extract SPIRV-Cross' }
}
$cache = Join-Path (Split-Path $Build -Parent) "$package-$(Split-Path (Split-Path (Split-Path $Compiler -Parent) -Parent) -Leaf)"
New-Item -ItemType Directory -Force -Path $cache | Out-Null
$flags = @('-std=c++17','-O2','-DNDEBUG','-DNOMINMAX','-DNAPI_VERSION=9',"-I$src","-I$Headers\include\node")
$objects = @()
foreach ($unit in 'spirv_cross','spirv_cross_parsed_ir','spirv_cross_util','spirv_cfg','spirv_parser','spirv_glsl','spirv_hlsl') {
    $object = "$cache\$unit.o"
    if (!(Test-Path -LiteralPath $object)) {
        & $Compiler @flags -c "$src\$unit.cpp" -o $object
        if ($LASTEXITCODE) { throw "Cannot compile $unit" }
    }
    $objects += $object
}
& $Compiler @flags -shared -static -s "$PSScriptRoot\compiler.cpp" @objects "$Headers\x64\node.lib" -ld3dcompiler_47 -o "$Build\compiler.node"
if ($LASTEXITCODE) { throw 'Cannot link the native shader compiler' }
Copy-Item -LiteralPath "$src\LICENSE" -Destination "$Build\LICENSE-SPIRV-Cross"
