# Run the voice worker on synthetic samples without opening the microphone.
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$exe = Join-Path ([IO.Path]::GetTempPath()) ('u7-voice-' + [guid]::NewGuid().ToString('N') + '.exe')
try {
    & $compiler /nologo /platform:x64 "/out:$exe" "$PSScriptRoot\MultiplayerVoice.cs" "$PSScriptRoot\tests\MultiplayerVoiceTest.cs"
    if ($LASTEXITCODE) { throw 'Could not compile the voice tests.' }
    & $exe
    if ($LASTEXITCODE) { throw 'Voice tests failed.' }
} finally {
    if (Test-Path -LiteralPath $exe) { Remove-Item -LiteralPath $exe }
}
