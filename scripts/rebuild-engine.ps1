param(
  [Parameter(Mandatory = $true)][string]$GamePath,
  [ValidateRange(1, 128)][int]$Jobs = 8
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'emsdk-python.ps1')
$python = Get-EmsdkPython $root
$game = (Get-Item -LiteralPath $GamePath).FullName
if ((Split-Path -Leaf $game) -ne 'STATIC') { $game = Join-Path $game 'STATIC' }

Push-Location -LiteralPath $root
try {
  if (!(Test-Path -LiteralPath '.tools/emsdk/upstream/emscripten/em++.py')) {
    throw 'Install Emscripten 4.0.15 as described in scripts/REBUILD.md.'
  }
  # The DOS files may be uppercase. Stage only known, verified files with
  # lowercase names. All full preloads and intermediates stay under build/.
  $stage = 'build/mod-game/blackgate/static'
  New-Item -ItemType Directory -Path $stage -Force | Out-Null
  $layout = Get-Content -LiteralPath 'dist/engine-3d/static.tsv' -Encoding UTF8
  if ($layout.Count -ne 194) { throw 'Expected the shipped 193-file static.tsv.' }
  foreach ($line in $layout[1..193]) {
    $name, $bytes, $sha = $line.Split([char]9)
    if ($name -cnotmatch '^[a-z0-9]+(\.[a-z0-9]+)?$') { throw "Invalid STATIC entry $name." }
    $source = Get-Item -LiteralPath (Join-Path $game $name)
    if ($source.Length -ne [long]$bytes -or (Get-FileHash -Algorithm SHA256 -LiteralPath $source.FullName).Hash -ne $sha) {
      throw "The installed $name does not match the supported Black Gate release."
    }
    Copy-Item -LiteralPath $source.FullName -Destination (Join-Path $stage $name)
  }
  & $python scripts/prepare-music.py
  if ($LASTEXITCODE -ne 0) { throw 'Could not prepare the Exult music packs.' }
  & $python scripts/prepare-effects.py
  if ($LASTEXITCODE -ne 0) { throw 'Could not prepare the Exult sound effects.' }
  $prefix = $root.Replace('\', '/')
  & $python scripts/build-engine.py --source engine/exult --build build/mod-engine --emsdk .tools/emsdk `
    --output build/mod-full/exult.js --jobs $Jobs --extra-source web/browser-platform.cc --extra-source web/online-runtime.cc `
    --extra-source web/first-person.cc --extra-source web/first-person-talk.cc --extra-source web/first-person-input.cc --extra-source web/first-person-inventory.cc `
    --extra-source web/first-person-transfers.cc --extra-source web/first-person-jump.cc --extra-source web/first-person-saves.cc `
    --cflag=-include "--cflag=$prefix/web/browser-platform.h" --cflag=-DU7_FIRST_PERSON "--cflag=-ffile-prefix-map=$root=." `
    --preload "$prefix/$stage@/blackgate/static" --preload "$prefix/web/default.cfg@/default.cfg" `
    --preload "$prefix/build/music@/music" --preload "$prefix/build/audio@/audio"
  if ($LASTEXITCODE -ne 0) { throw 'Engine build failed.' }
  & $python scripts/split-package.py build/mod-full dist/engine-3d
  if ($LASTEXITCODE -ne 0) { throw 'Mod export failed.' }
} finally {
  Pop-Location
}
