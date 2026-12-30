# DirectX uses a private, pinned Bun runtime. Never select a system runtime
# from PATH or require a global package manager. The baseline build also
# supports older x64 CPUs without AVX2.
function Get-PlayerRuntime {
    $tools = Join-Path (Split-Path $PSScriptRoot -Parent) '.tools'
    $version = '1.5.0'
    $dir = Join-Path $tools "bun-$version"
    $runtime = Join-Path $dir 'bun.exe'
    $exeHash = '19C7F6A954E07AF88D7BD7DBDBEF6FC8F77A361A2DBD0D11D96F45CB45D0734E'
    if ((Test-Path -LiteralPath $runtime -PathType Leaf) -and
        (Get-FileHash -LiteralPath $runtime -Algorithm SHA256).Hash -eq $exeHash) {
        return $runtime
    }
    Write-Host 'Preparing Bun for the DirectX 12 player...'
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $archive = Join-Path $dir "bun-$PID.zip"
    $temp = Join-Path $dir "bun-$PID.tmp"
    try {
        $url = "https://github.com/oven-sh/bun/releases/download/bun-v$version/bun-windows-x64-baseline.zip"
        & curl.exe -fLsS --retry 2 $url -o $archive
        if ($LASTEXITCODE -or (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne 'B6F2774AC46A886ADFC51882B1246FB2BC7EA54EDA23DE045877C09C65990238') {
            throw 'Bun download or checksum failed.'
        }
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $zip = [IO.Compression.ZipFile]::OpenRead($archive)
        try {
            $entry = $zip.GetEntry('bun-windows-x64-baseline/bun.exe')
            [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $temp, $true)
        } finally { $zip.Dispose() }
        if ((Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash -ne $exeHash) {
            throw 'Unexpected Bun executable. Please retry setup.'
        }
        Move-Item -LiteralPath $temp -Destination $runtime -Force
    } finally {
        Remove-Item -LiteralPath $archive,$temp -Force -ErrorAction SilentlyContinue
    }
    return $runtime
}

function Test-PlayerPackages {
    $marker = Join-Path $PSScriptRoot 'node_modules\.u7-bun-lock'
    $lock = Join-Path $PSScriptRoot 'bun.lock'
    return (Test-Path -LiteralPath $marker -PathType Leaf) -and
        [IO.File]::ReadAllText($marker) -eq (Get-FileHash -LiteralPath $lock -Algorithm SHA256).Hash
}

function Install-PlayerPackages([string]$Runtime) {
    $marker = Join-Path $PSScriptRoot 'node_modules\.u7-bun-lock'
    $lock = Join-Path $PSScriptRoot 'bun.lock'
    $hash = (Get-FileHash -LiteralPath $lock -Algorithm SHA256).Hash
    & $Runtime install --cwd $PSScriptRoot --frozen-lockfile --ignore-scripts
    if ($LASTEXITCODE) { throw 'Could not install the DirectX 12 player packages.' }
    [IO.File]::WriteAllText($marker, $hash)
}
