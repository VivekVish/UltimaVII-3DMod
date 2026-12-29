# The renderer and the choice between pre-existing adventures are independent.
function Get-PreferredPlayer([string]$Path, [string]$Fallback) {
    if (Test-Path -LiteralPath $Path -PathType Leaf) {
        switch (([IO.File]::ReadAllText($Path).Trim() -replace '\s', '')) {
            'WebGL' { return 'WebGL' }
            'DirectX12' { return 'DirectX12' }
        }
    }
    return $Fallback
}

function Set-PreferredPlayer([string]$Path, [ValidateSet('DirectX12','WebGL')][string]$Name) {
    [IO.File]::WriteAllText($Path, $Name + [Environment]::NewLine)
}

function New-UltimaPlayerChoice([string]$Root, [string]$Selected, [switch]$FirstRun, [string]$Campaign) {
    Add-Type -AssemblyName PresentationFramework
    $window = [Windows.Markup.XamlReader]::Parse(
        [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'renderer-choice.xaml')))
    $area = [Windows.SystemParameters]::WorkArea
    $window.MaxWidth = $area.Width
    $window.MaxHeight = $area.Height
    $icon = Join-Path $Root 'engine\exult\win32\exult.ico'
    if (Test-Path -LiteralPath $icon) { $window.Icon = [Windows.Media.Imaging.BitmapFrame]::Create([uri]$icon) }
    $art = Join-Path $Root 'dist\first-person\britannia.png'
    if (Test-Path -LiteralPath $art) {
        $image = [Windows.Media.Imaging.BitmapImage]::new()
        $image.BeginInit()
        $image.UriSource = [uri]$art
        $image.CacheOption = 'OnLoad'
        $image.EndInit()
        $window.FindName('Britannia').Source = $image
    }
    if ($FirstRun) {
        $window.FindName('Prompt').Text = 'Which version would you prefer?'
    }
    if ($Campaign) {
        $window.FindName('Frame').Height = 564
        $window.FindName('Campaigns').Visibility = 'Visible'
        $window.FindName("From$Campaign").IsChecked = $true
        $window.FindName('Campaigns').ToolTip = 'Both adventures were preserved. You can play either one with either version.'
    }
    $window.FindName('HowToChange').ToolTip = (Join-Path $Root 'renderer.txt') +
        [Environment]::NewLine + 'Use one line containing WebGL or DirectX12.'
    $window.FindName($Selected).IsChecked = $true
    $window.Add_Loaded({ $window.FindName($Selected).Focus() | Out-Null }.GetNewClosure())
    $window.FindName('Play').Add_Click({ $window.DialogResult = $true }.GetNewClosure())
    return $window
}

function Get-UltimaLaunchPlan {
    param([string]$Root, [string]$Renderer, [string]$DefaultRenderer,
          [switch]$Test, [switch]$InstallShortcut, [switch]$DryRun, [string]$CampaignHome)
    $path = Join-Path $Root 'renderer.txt'
    $campaign = ''
    if ($CampaignHome) {
        $marker = Join-Path $CampaignHome 'campaigns-v1'
        if ((Test-Path -LiteralPath $marker) -and [IO.File]::ReadAllText($marker).Trim() -eq 'both') {
            $campaignFile = Join-Path $CampaignHome 'campaign.txt'
            $campaign = Get-PreferredPlayer $campaignFile 'WebGL'
        }
    }
    $choose = $false
    $first = $false
    if ($Test -or $InstallShortcut) {
        $choice = 'DirectX12'
    } elseif ($Renderer -eq 'WebGL' -or $Renderer -eq 'DirectX12') {
        $choice = $Renderer
    } else {
        $choice = Get-PreferredPlayer $path ''
        $first = !$choice
        if ($first) { $choice = $DefaultRenderer }
        $choose = $first -or $Renderer -ne 'Saved'
        if ($choose -and !$DryRun) {
            $window = New-UltimaPlayerChoice $Root $choice -FirstRun:$first -Campaign $campaign
            if (!$window.ShowDialog()) { return }
            $choice = if ($window.FindName('WebGL').IsChecked) { 'WebGL' } else { 'DirectX12' }
            Set-PreferredPlayer $path $choice
            if ($campaign) {
                $campaign = if ($window.FindName('FromWebGL').IsChecked) { 'WebGL' } else { 'DirectX12' }
                Set-PreferredPlayer $campaignFile $campaign
            }
        }
    }
    $entry = 'native\main.mjs'
    if ($choice -eq 'WebGL') {
        $entry = if (Test-Path -LiteralPath (Join-Path $Root 'scripts\launch-3d.mjs')) {
            'scripts\launch-3d.mjs'
        } else { 'Play Ultima VII 3D Mod.exe' }
    }
    [pscustomobject]@{ Renderer=$choice; Chooser=$choose; FirstRun=$first; Entry=(Join-Path $Root $entry); Preference=$path; Campaign=$campaign }
}

function Get-UltimaStartupFailure([string]$Path) {
    $detail = ''
    if (Test-Path -LiteralPath $Path) {
        $lines = Get-Content -LiteralPath $Path -Tail 100
        # Windows PowerShell can wrap the missing file path onto a new line.
        $flat = $lines -join ' '
        if ($flat -match "Cannot find (?:module|package)\s+'([^']+)'") {
            $detail = "The game could not find " + $Matches[1]
        } else {
            $line = $lines | Where-Object { $_ -match '(?:Error|Exception)(?: \[\w+\])?: .+' } | Select-Object -First 1
            if ($line) { $detail = $line -replace '^node.exe : ','' }
        }
    }
    return ("The DirectX 12 player stopped." + [Environment]::NewLine + $detail +
            [Environment]::NewLine + [Environment]::NewLine +
            "Close the other player before switching versions. Both desktop players share your saves." +
            [Environment]::NewLine + [Environment]::NewLine + "See " + $Path)
}
