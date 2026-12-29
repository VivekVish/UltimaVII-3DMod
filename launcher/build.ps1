# Rebuild the portable player on x64 Windows. The WebView2 runtime is supplied by Windows.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$compiler = @('Framework64', 'Framework') |
    ForEach-Object { Join-Path $env:WINDIR "Microsoft.NET\$_\v4.0.30319\csc.exe" } |
    Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
if (-not $compiler) { throw 'Could not find the .NET Framework 4 C# compiler (csc.exe).' }

$version = '1.0.4402.50'
$build = Join-Path $root 'build'
$sdk = Join-Path $build "webview2-$version"
$archive = "$sdk.zip"
New-Item -ItemType Directory -Force -Path $build | Out-Null
if (-not (Test-Path -LiteralPath $archive -PathType Leaf)) {
    Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $archive
}
if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B') {
    throw "The downloaded WebView2 SDK failed verification. Remove $archive and try again."
}
Expand-Archive -LiteralPath $archive -DestinationPath $sdk -Force
$core = Join-Path $sdk 'lib\net462\Microsoft.Web.WebView2.Core.dll'
$forms = Join-Path $sdk 'lib\net462\Microsoft.Web.WebView2.WinForms.dll'
$loader = Join-Path $sdk 'runtimes\win-x64\native\WebView2Loader.dll'
$exe = Join-Path $root 'Play Ultima VII 3D Mod.exe'
$icon = Join-Path $root 'engine\exult\win32\exult.ico'
$options = @('/nologo', '/target:winexe', '/platform:x64', '/optimize+', "/out:$exe",
    '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll',
    '/reference:System.Web.Extensions.dll',
    "/resource:$PSScriptRoot\Campaign.js,Campaign.js",
    "/resource:$PSScriptRoot\LegacyCampaign.js,LegacyCampaign.js",
    '/reference:System.IO.Compression.dll', '/reference:System.IO.Compression.FileSystem.dll',
    "/reference:$core", "/reference:$forms")
if (Test-Path -LiteralPath $icon -PathType Leaf) { $options += "/win32icon:$icon" }
$sources = @(Get-ChildItem -LiteralPath $PSScriptRoot -File -Filter '*.cs' | ForEach-Object { $_.FullName })
& $compiler @options @sources
if ($LASTEXITCODE -ne 0) { throw 'The 3D mod launcher did not compile.' }
Copy-Item -LiteralPath $core,$forms,$loader -Destination $root -Force
$credits = Join-Path $PSScriptRoot 'third-party'
New-Item -ItemType Directory -Force -Path $credits | Out-Null
foreach ($file in @('LICENSE.txt', 'NOTICE.txt')) {
    Copy-Item -LiteralPath (Join-Path $sdk $file) -Destination (Join-Path $credits "WebView2-$file") -Force
}
Write-Host "Built $exe"

$updater = Join-Path $root 'Update Ultima VII 3D Mod.exe'
$sources = (Get-ChildItem -LiteralPath "$PSScriptRoot\updater" -File -Filter '*.cs').FullName
& $compiler /nologo /target:winexe /platform:x64 /optimize+ "/out:$updater" "/win32icon:$icon" `
    /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll @sources
if ($LASTEXITCODE -ne 0) { throw 'The mod updater did not compile.' }
Write-Host "Built $updater"
