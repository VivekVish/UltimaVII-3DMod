# Exercise the real ZIP updater against fake GitHub trees in a disposable mod folder.
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$work = Join-Path ([IO.Path]::GetTempPath()) ('u7-update-' + [guid]::NewGuid().ToString('N'))
$junctions = @("$work\link\native", "$work\cache link\build\update-cache")
New-Item -ItemType Directory -Path $work | Out-Null
try {
    $exe = Join-Path $work 'UpdateTest.exe'
    $sources = (Get-ChildItem -LiteralPath "$PSScriptRoot\updater" -Filter '*.cs' -File).FullName
    & $compiler /nologo /platform:x64 /main:UpdateTest "/out:$exe" /reference:System.Web.Extensions.dll /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "$PSScriptRoot\tests\UpdateTest.cs" @sources
    if ($LASTEXITCODE) { throw 'Could not compile the updater tests.' }
    New-Item -ItemType Directory -Path "$work\link","$work\cache link\build","$work\elsewhere" | Out-Null
    foreach ($junction in $junctions) {
        New-Item -ItemType Junction -Path $junction -Target "$work\elsewhere" | Out-Null
    }
    & $exe $work
    if ($LASTEXITCODE) { throw 'The updater tests failed.' }
} finally {
    if ((Resolve-Path -LiteralPath $work).Path -eq $work -and (Split-Path -Leaf $work) -match '^u7-update-[0-9a-f]{32}$') {
        foreach ($junction in $junctions) {
            if (Test-Path -LiteralPath $junction) { [IO.Directory]::Delete($junction) }
        }
        Remove-Item -LiteralPath $work -Recurse -Force
    }
}
