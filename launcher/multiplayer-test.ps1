# Bind only loopback and substitute synthetic voice devices.
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$exe = Join-Path ([IO.Path]::GetTempPath()) ('u7-room-' + [guid]::NewGuid().ToString('N') + '.exe')
try {
    & $compiler /nologo /platform:x64 /optimize+ /reference:System.Web.Extensions.dll "/out:$exe" `
        "$PSScriptRoot\Multiplayer.cs" "$PSScriptRoot\MultiplayerLink.cs" "$PSScriptRoot\MultiplayerRelay.cs" `
        "$PSScriptRoot\tests\MultiplayerTest.cs" "$PSScriptRoot\tests\TransitTestRelay.cs"
    if ($LASTEXITCODE) { throw 'Could not compile the multiplayer tests.' }
    & $exe
    if ($LASTEXITCODE) { throw 'Multiplayer tests failed.' }
} finally {
    if (Test-Path -LiteralPath $exe) { Remove-Item -LiteralPath $exe }
}
