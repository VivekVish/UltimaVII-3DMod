# Exercise the real fetch/merge path against two disposable local repos only.
$ErrorActionPreference = 'Stop'
$work = Join-Path ([IO.Path]::GetTempPath()) ('u7-checkout-' + [guid]::NewGuid().ToString('N'))
$source = Join-Path $work 'upstream.git'
$copy = Join-Path $work 'player copy'
$url = ([Uri]$source).AbsoluteUri
$oldProtocol = $env:GIT_ALLOW_PROTOCOL

function Invoke-FixtureGit([string]$Folder) {
    & git.exe -C $Folder -c core.hooksPath=NUL -c core.autocrlf=false -c user.name=Tester -c user.email=test@example.invalid -c commit.gpgSign=false @args
    if ($LASTEXITCODE) { throw "Fixture command failed: git $args" }
}

function Test-Blocked([string]$Revision, [string]$Reason) {
    $before = Invoke-FixtureGit $copy rev-parse HEAD
    try {
        [CheckoutFixture]::Update($copy,$Revision)
        throw 'Expected update to stop'
    } catch {
        if ($_.Exception.GetBaseException().Message -notmatch $Reason) { throw }
    }
    if ((Invoke-FixtureGit $copy rev-parse HEAD) -ne $before) { throw 'Branch moved after a refused update.' }
    Write-Host "PASS blocked $Reason"
}

try {
    $env:GIT_ALLOW_PROTOCOL = 'file'
    $code = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'updater\CheckoutUpdate.cs'))
    $code = $code.Replace('https://github.com/VivekVish/UltimaVII-3DMod.git',$url)
    Add-Type -TypeDefinition ($code + @'
public static class CheckoutFixture {
    public static void Update(string root, string target) {
        CheckoutUpdate.Apply(root, target, delegate(string text) {});
    }
}
'@)
    New-Item -ItemType Directory -Path $source | Out-Null
    Invoke-FixtureGit $source init --quiet --initial-branch=main
    [IO.File]::WriteAllText((Join-Path $source '.gitignore'), "renderer.txt`n*.sav`n")
    [IO.File]::WriteAllText((Join-Path $source 'mod.txt'), 'v1')
    Invoke-FixtureGit $source add .
    Invoke-FixtureGit $source commit --quiet -m initial
    Invoke-FixtureGit $work clone --quiet $url $copy
    $pref = Join-Path $copy renderer.txt
    $save = Join-Path $copy game.sav
    $mod = Join-Path $copy mod.txt
    [IO.File]::WriteAllText($pref,'DirectX12')
    [IO.File]::WriteAllText($save,'adventure')

    [IO.File]::WriteAllText((Join-Path $source 'mod.txt'), 'v2')
    Invoke-FixtureGit $source commit --quiet -am changes
    $target = Invoke-FixtureGit $source rev-parse HEAD
    Test-Blocked '../main' 'Invalid update revision'
    Invoke-FixtureGit $copy remote set-url origin 'file:///other.git'
    Test-Blocked $target 'public mod repository'
    Invoke-FixtureGit $copy remote set-url origin $url
    Invoke-FixtureGit $copy switch --quiet -c local
    Test-Blocked $target 'clean main'
    Invoke-FixtureGit $copy switch --quiet main
    [IO.File]::WriteAllText($mod,'my edit')
    Test-Blocked $target 'clean main'
    if ([IO.File]::ReadAllText($mod) -ne 'my edit') { throw 'Overwrote local edits.' }
    [IO.File]::WriteAllText($mod,'v1')
    [IO.File]::WriteAllText((Join-Path $copy 'new.txt'),'work')
    Test-Blocked $target 'clean main'
    Invoke-FixtureGit $copy add new.txt
    Test-Blocked $target 'clean main'
    Invoke-FixtureGit $copy stash push --quiet
    Test-Blocked ('a' * 40) 'GitHub changed'

    [CheckoutFixture]::Update($copy,$target)
    if ((Invoke-FixtureGit $copy rev-parse HEAD) -ne $target -or [IO.File]::ReadAllText($mod) -ne 'v2' -or
        (Invoke-FixtureGit $copy status --porcelain)) { throw 'Checkout did not fast-forward cleanly.' }
    Write-Host 'PASS clean fast-forward'

    [IO.File]::WriteAllText((Join-Path $source 'renderer.txt'),'WebGL')
    Invoke-FixtureGit $source add --force renderer.txt
    Invoke-FixtureGit $source commit --quiet -m conflict
    $target = Invoke-FixtureGit $source rev-parse HEAD
    Test-Blocked $target 'fast-forward safely'
    if ([IO.File]::ReadAllText($pref) -ne 'DirectX12' -or [IO.File]::ReadAllText($save) -ne 'adventure') {
        throw 'Overwrote an ignored preference or save.'
    }
    Invoke-FixtureGit $copy commit --quiet --allow-empty -m diverged
    Test-Blocked $target 'local commits'
} finally {
    $env:GIT_ALLOW_PROTOCOL = $oldProtocol
    if (Test-Path -LiteralPath $work) {
        $path = (Resolve-Path -LiteralPath $work).Path
        if ($path -eq $work -and (Split-Path -Leaf $path) -match '^u7-checkout-[a-f0-9]{32}$') {
            Remove-Item -LiteralPath $path -Recurse -Force
        }
    }
}
