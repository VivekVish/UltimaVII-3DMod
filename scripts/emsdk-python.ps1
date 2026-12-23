# Finds the Python that runs the project's Emscripten SDK, as tests/emsdk.mjs
# does: U7_EMSDK_PYTHON if set, else the interpreter emsdk installed (newest
# version first, whatever version emsdk shipped), else Python 3.8 or later on
# PATH. Dot-source this file, then call Get-EmsdkPython.
function Get-EmsdkPython {
  param([Parameter(Mandatory = $true)][string]$ProjectRoot)
  if ($env:U7_EMSDK_PYTHON) { return $env:U7_EMSDK_PYTHON }
  $bundled = Join-Path $ProjectRoot '.tools/emsdk/python'
  if (Test-Path -LiteralPath $bundled) {
    $versions = Get-ChildItem -LiteralPath $bundled -Directory |
      Sort-Object -Descending { try { [version]($_.Name -replace '_.*$', '') } catch { [version]'0.0' } }
    foreach ($version in $versions) {
      foreach ($relative in @('python.exe', 'bin/python3', 'bin/python')) {
        $candidate = Join-Path $version.FullName $relative
        if (Test-Path -LiteralPath $candidate) { return $candidate }
      }
    }
  }
  foreach ($name in @('python', 'py', 'python3')) {
    $command = Get-Command $name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $command) { continue }
    & $command.Source -c 'import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)' 2>$null
    if ($LASTEXITCODE -eq 0) { return $command.Source }
  }
  throw 'No Python for the Emscripten SDK was found. Install Emscripten 4.0.15 locally as described in README.md, or set U7_EMSDK_PYTHON.'
}
