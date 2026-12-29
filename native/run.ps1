# Both desktop players open the selected campaign under an exclusive lock.
# The original WebGL player keeps its existing launch and installation checks.
param(
    [string]$GameDir,
    [switch]$Fullscreen,
    [switch]$Test,
    [switch]$InstallShortcut,
    [switch]$Desktop,
    [ValidateSet('WebGL','DirectX12','Saved','Choose')][string]$Renderer,
    [ValidateSet('WebGL','DirectX12')][string]$DefaultRenderer='DirectX12',
    [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$build = Join-Path $root 'build\dx12'
$tools = Join-Path $root '.tools'
$mod = Test-Path -LiteralPath (Join-Path $root 'dist\engine-3d\static.tsv')
$title = if ($mod) { 'Play Ultima VII 3D Mod DirectX 12' } else { 'Play Ultima VII DirectX 12' }
$log = Join-Path $build "player-$PID.log"

function Get-PlayerRuntime {
    $local = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($local -and (& $local.Source -p "Number(process.versions.node.split('.')[0])>=24 && process.arch==='x64'") -eq 'true') {
        return $local.Source
    }
    $package = 'node-v24.24.0-win-x64'
    $runtime = Join-Path $tools "$package\node.exe"
    if (!(Test-Path -LiteralPath $runtime)) {
        Write-Host 'Preparing a project-local copy of Node.js for the game...'
        New-Item -ItemType Directory -Force -Path $tools | Out-Null
        $zip = Join-Path $tools "$package.zip"
        & curl.exe -fLsS --retry 2 "https://nodejs.org/dist/v24.24.0/$package.zip" -o $zip
        if ($LASTEXITCODE -or (Get-FileHash -LiteralPath $zip).Hash -ne '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc') {
            throw 'Node.js download or checksum failed.'
        }
        & tar.exe -xf $zip -C $tools
        if ($LASTEXITCODE) { throw 'Cannot extract the game runtime.' }
    }
    return $runtime
}

$previousStartup = $env:U7_RENDERER_STARTUP
try {
    Set-Location -LiteralPath $root
    . "$PSScriptRoot\renderer-choice.ps1"
    # The EXE captures Ctrl immediately. Also support launching a .cmd or this script directly.
    if (!$Renderer -and !$DryRun -and !$Test -and !$InstallShortcut) {
        Add-Type -AssemblyName System.Windows.Forms
        if ([Windows.Forms.Control]::ModifierKeys -band [Windows.Forms.Keys]::Control) { $Renderer = 'Choose' }
    }
    $campaignHome = Join-Path $env:LOCALAPPDATA 'UltimaVII-3DMod'
    $desktopPlayer = Join-Path $root 'Play Ultima VII 3D Mod.exe'
    if (!$Test -and !$InstallShortcut -and !$DryRun) {
        # A one-time read of the old WebView2 store is needed even if the
        # first choice after upgrading is DirectX. Never start a game here.
        $legacy = Test-Path -LiteralPath (Join-Path $campaignHome 'Player') -PathType Container
        if ($legacy -and !(Test-Path -LiteralPath (Join-Path $campaignHome 'campaigns-v1'))) {
            $import = Start-Process -FilePath $desktopPlayer -ArgumentList '--prepare-campaign' -WindowStyle Hidden -Wait -PassThru
            if ($import.ExitCode) { throw 'Could not prepare the existing campaigns. Your original saves have been preserved.' }
        }
    }
    $plan = Get-UltimaLaunchPlan -Root $root -CampaignHome $campaignHome -Renderer $Renderer -DefaultRenderer $DefaultRenderer `
        -Desktop:$Desktop -Test:$Test -InstallShortcut:$InstallShortcut -DryRun:$DryRun
    if ($DryRun) { $plan | ConvertTo-Json -Compress; return }
    if (!$plan) { return }
    # Arm recovery before setup, including the first DirectX build. A cancelled
    # chooser, a test or shortcut installation must leave any pending retry alone.
    if (!$Test -and !$InstallShortcut -and ($plan.Renderer -eq 'DirectX12' -or $plan.Entry.EndsWith('.exe'))) {
        $env:U7_RENDERER_STARTUP = Start-UltimaRendererStartup $root
    }
    if ($plan.Renderer -eq 'WebGL') {
        $title = 'Ultima VII 3D'
        if ($plan.Entry.EndsWith('.exe')) {
            if ($GameDir) { & $plan.Entry $GameDir } else { & $plan.Entry --webgl }
        } else {
            $node = Get-PlayerRuntime
            & $node $plan.Entry
            if ($LASTEXITCODE) { throw 'Could not start the original WebGL player.' }
        }
        return
    }
    $node = Get-PlayerRuntime
    $env:Path = (Split-Path -Parent $node) + ';' + $env:Path
    $revision = & $node "$PSScriptRoot\binaries.mjs"
    if ($LASTEXITCODE -or $revision -notmatch '^bin-[0-9a-f]{16}$') { throw 'Unable to identify the graphics build.' }
    $binaries = Join-Path $build $revision
    $installed = Join-Path $PSScriptRoot 'node_modules\.package-lock.json'
    $deps = !(Test-Path -LiteralPath $installed) -or
        (Get-Item "$PSScriptRoot\package-lock.json").LastWriteTimeUtc -gt (Get-Item $installed).LastWriteTimeUtc
    $compile = !(Test-Path -LiteralPath "$binaries\player.node") -or !(Test-Path -LiteralPath "$binaries\compiler.node")
    if ($compile) {
        Write-Host 'Building the DirectX 12 player. The first build downloads the compiler and runtime dependencies.'
        & "$PSScriptRoot\build.ps1" -SkipInstall:(!$deps)
    } elseif ($deps) {
        & npm.cmd ci --prefix $PSScriptRoot --no-audit --no-fund
        if ($LASTEXITCODE) { throw 'Cannot install the game dependencies.' }
    }
    if ($InstallShortcut) {
        $path = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) "$title.lnk"
        $shell = New-Object -ComObject WScript.Shell
        $link = $shell.CreateShortcut($path)
        if ((Test-Path -LiteralPath $path) -and !$link.Arguments.Contains($PSCommandPath)) {
            throw "A different shortcut already exists at $path"
        }
        $link.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
        $link.Arguments = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $PSCommandPath + '" -Desktop -Fullscreen'
        $link.WorkingDirectory = $root
        $link.IconLocation = (Join-Path $root 'engine\exult\win32\exult.ico') + ',0'
        $link.Description = 'Play The Black Gate using DirectX 12 or WebGL'
        $link.Save()
        Write-Host "Installed $path"
        return
    }
    $launch = @($plan.Entry)
    if ($Test) { $launch += '--test' }
    if ($GameDir) { $launch += @('--game-dir',$GameDir) }
    if ($Fullscreen) { $launch += '--fullscreen' }
    # The engine and its timers live for the lifetime of the player process.
    # A confirmed save-and-return exits with 42 after closing the database.
    if (!$Test) { $launch += '--launcher' }
    do {
        if ($Desktop -and !$Test) {
            # Missing diagnostics must not prevent the game from launching.
            $watch = $null
            try {
                . "$PSScriptRoot\startup-report.ps1"
                $watch = Start-UltimaStartupWatch $title
            } catch { Write-Verbose $_.Exception.Message }
            $ErrorActionPreference = 'Continue'
            try {
                & $node @launch 2>&1 | ForEach-Object {
                    if ($watch -and !$watch.Done) {
                        if ($_ -match '^Startup step (.+)$') { $watch.Stage = $Matches[1] }
                        if ($_ -eq 'Startup ready') { $watch.Stage = '' }
                        if ($_ -eq 'Startup done') { $watch.Done = $true }
                    }
                    $_
                } | Out-File -LiteralPath $log
            } finally {
                if ($watch) { Stop-UltimaStartupWatch $watch }
                $ErrorActionPreference = 'Stop'
            }
            if ($LASTEXITCODE -and ($Test -or $LASTEXITCODE -ne 42)) { throw (Get-UltimaStartupFailure $log) }
        } else {
            & $node @launch
            if ($LASTEXITCODE -and ($Test -or $LASTEXITCODE -ne 42)) { throw 'The DirectX 12 player stopped.' }
        }
        if (!$Test -and $LASTEXITCODE -eq 42) {
            $env:U7_RENDERER_STARTUP = Start-UltimaRendererStartup $root
        }
    } while (!$Test -and $LASTEXITCODE -eq 42)
} catch {
    if ($Desktop -and !$Test -and !$DryRun) {
        $detail = $_.Exception.Message
        try {
            . "$PSScriptRoot\startup-report.ps1"
            (New-UltimaStartupReport $title $detail $watch.Stage).ShowDialog() | Out-Null
        } catch {
            Add-Type -AssemblyName System.Windows.Forms
            [System.Windows.Forms.MessageBox]::Show($detail,$title) | Out-Null
        }
        exit 1
    }
    throw
} finally {
    $env:U7_RENDERER_STARTUP = $previousStartup
}
