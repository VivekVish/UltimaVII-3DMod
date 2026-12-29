# The renderer and the choice between pre-existing adventures are independent.
function Get-PlayerPreference([string]$Path, [string]$Fallback = '') {
    # The first line selects the mode. Skipping the menu is a separate opt-in.
    if (Test-Path -LiteralPath $Path -PathType Leaf) {
        $lines = [IO.File]::ReadAllText($Path).Trim() -split '\r?\n'
        $always = $lines.Count -eq 2 -and $lines[1].Trim() -eq 'Always'
        if ($lines.Count -eq 1 -or $always) {
            $name = $lines[0] -replace '\s', ''
            foreach ($player in 'DirectX12','WebGL') {
                if ($name -eq $player) { return [pscustomobject]@{ Name=$player; AlwaysUse=$always } }
            }
        }
    }
    return [pscustomobject]@{ Name=$Fallback; AlwaysUse=$false }
}

function Set-PreferredPlayer([string]$Path, [ValidateSet('DirectX12','WebGL')][string]$Name, [switch]$AlwaysUse) {
    $lines = @($Name)
    if ($AlwaysUse) { $lines += 'Always' }
    [IO.File]::WriteAllLines($Path, $lines)
}

function Get-UltimaPendingStartup([string]$Root) {
    $build = Join-Path $Root 'build'
    if ([IO.Directory]::Exists($build)) {
        [IO.Directory]::GetFiles($build, 'renderer-*.pending') |
            Where-Object { [IO.Path]::GetFileName($_) -cmatch '^renderer-[0-9a-f]{32}\.pending$' }
    }
}

function Start-UltimaRendererStartup([string]$Root) {
    # Only the player that owns this attempt can clear it. An older window
    # finishing startup late must not clear a newer player's crash marker.
    $previous = Get-UltimaPendingStartup $Root
    $id = [guid]::NewGuid().ToString('N')
    $build = [IO.Directory]::CreateDirectory((Join-Path $Root 'build'))
    [IO.File]::WriteAllText((Join-Path $build.FullName "renderer-$id.pending"), '')
    foreach ($file in $previous) { [IO.File]::Delete($file) }
    return $id
}

function Get-AdventureLabel([string]$Root, [string]$CampaignHome, [string]$Key, [int]$Number) {
    $heading = "Adventure $Number"
    $details = 'Save details unavailable'
    try {
        if ($CampaignHome) {
            # Use the launcher's read-only SQLite query. No game or Node
            # process is required, even on the first start after upgrading.
            if (!$script:AdventureCatalog) {
                $binary = Join-Path $Root 'Play Ultima VII 3D Mod.exe'
                $assembly = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($binary))
                $script:AdventureCatalog = $assembly.GetType('AdventureSummary', $true)
            }
            $type = $script:AdventureCatalog
            $data = $type::Read((Join-Path $CampaignHome $Key))
            $dot = " $([char]183) "
            $facts = @(
                if ($data.Location) { $data.Location }
                if ($data.Level -gt 0) { "Level $($data.Level)" }
                if ($data.Day -gt 0) { "Day $($data.Day)" }
            )
            if ($facts.Count) { $heading = $facts -join $dot }
            $details = @(
                if ($data.Count -eq 1) { '1 save' } else { "$($data.Count) saves" }
                if ($data.Named) { "$($data.Named) named" }
                if ($data.LastSaved -gt 0) {
                    [DateTimeOffset]::FromUnixTimeMilliseconds($data.LastSaved).LocalDateTime.ToString('MMM d, yyyy h:mm tt')
                }
            ) -join $dot
        }
    } catch {
        # An already-open player owns the writer lock. Do not wait for it,
        # create a missing file or change the selected adventure on error.
        if ($_.Exception.Message -match 'already open') { $details = 'Open in another window' }
        Write-Verbose $_.Exception.Message
    }
    [pscustomobject]@{Name=$heading; Details=$details}
}

function Initialize-AdventurePanel($Window, [string]$Root, [string]$CampaignHome, [string]$Campaign) {
    $Window.FindName('Frame').Height = 542
    $Window.FindName('Campaigns').Visibility = 'Visible'
    $labels = @{
        WebGL = Get-AdventureLabel $Root $CampaignHome 'WebGL' 1
        DirectX12 = Get-AdventureLabel $Root $CampaignHome 'DirectX12' 2
    }
    $showSelection = {
        param([string]$Key)
        $Window.FindName('Campaigns').Tag = $Key
        $Window.FindName('CurrentName').Text = $labels[$Key].Name
        $Window.FindName('CurrentDetails').Text = $labels[$Key].Details
        $Window.FindName('Adventures').Visibility = 'Collapsed'
        $Window.FindName('Launch').Visibility = 'Visible'
        $Window.FindName('Play').IsDefault = $true
    }.GetNewClosure()
    & $showSelection $Campaign
    foreach ($key in 'WebGL','DirectX12') {
        $prefix = if ($key -eq 'WebGL') { 'First' } else { 'Second' }
        $button = $Window.FindName($prefix+'Adventure')
        $button.Tag = $key
        $Window.FindName($prefix+'Name').Text = $labels[$key].Name
        $Window.FindName($prefix+'Details').Text = $labels[$key].Details
        $button.Add_Click({
            param($sender,$eventArgs)
            & $showSelection $sender.Tag
            $Window.FindName('Play').Focus() | Out-Null
        }.GetNewClosure())
    }
    $Window.FindName('ChangeAdventure').Add_Click({
        $first = $Window.FindName('Campaigns').Tag -eq 'WebGL'
        $Window.FindName('FirstStatus').Text = if ($first) { 'Adventure 1  (selected)' } else { 'Adventure 1' }
        $Window.FindName('SecondStatus').Text = if ($first) { 'Adventure 2' } else { 'Adventure 2  (selected)' }
        $Window.FindName('Play').IsDefault = $false
        $Window.FindName('Launch').Visibility = 'Collapsed'
        $Window.FindName('Adventures').Visibility = 'Visible'
        $focus = if ($first) { 'FirstAdventure' } else { 'SecondAdventure' }
        $Window.FindName($focus).Focus() | Out-Null
    }.GetNewClosure())
    $back = {
        & $showSelection $Window.FindName('Campaigns').Tag
        $Window.FindName('ChangeAdventure').Focus() | Out-Null
    }.GetNewClosure()
    $Window.FindName('Back').Add_Click($back)
    $Window.Add_PreviewKeyDown({
        param($sender,$eventArgs)
        if ($eventArgs.Key -eq 'Escape' -and $Window.FindName('Adventures').Visibility -eq 'Visible') {
            $eventArgs.Handled = $true
            & $back
        }
    }.GetNewClosure())
}

function New-UltimaPlayerChoice([string]$Root, [string]$Selected, [switch]$FirstRun, [string]$Campaign, [string]$CampaignHome, [switch]$AlwaysUse, [switch]$Recovery) {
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
    if ($Recovery) {
        $window.FindName('Prompt').Text = 'Startup did not finish. Choose a mode.'
    } elseif ($FirstRun) {
        $window.FindName('Prompt').Text = 'Which graphics mode do you prefer?'
    }
    if ($Campaign) { Initialize-AdventurePanel $window $Root $CampaignHome $Campaign }
    $window.FindName('HowToChange').ToolTip = (Join-Path $Root 'renderer.txt') +
        [Environment]::NewLine + 'Keep only WebGL or DirectX12 on one line to show this menu again.'
    $window.FindName('AlwaysUse').IsChecked = $AlwaysUse.IsPresent
    $window.FindName($Selected).IsChecked = $true
    $window.Add_Loaded({ $window.FindName($Selected).Focus() | Out-Null }.GetNewClosure())
    $window.FindName('Play').Add_Click({ $window.DialogResult = $true }.GetNewClosure())
    return $window
}

function Get-UltimaLaunchPlan {
    param([string]$Root, [string]$Renderer, [string]$DefaultRenderer='DirectX12',
          [switch]$Test, [switch]$InstallShortcut, [switch]$DryRun, [string]$CampaignHome, [switch]$Desktop)
    $path = Join-Path $Root 'renderer.txt'
    $campaign = ''
    if ($CampaignHome) {
        $marker = Join-Path $CampaignHome 'campaigns-v1'
        if ((Test-Path -LiteralPath $marker) -and [IO.File]::ReadAllText($marker).Trim() -eq 'both') {
            $campaignFile = Join-Path $CampaignHome 'campaign.txt'
            $campaign = (Get-PlayerPreference $campaignFile 'WebGL').Name
        }
    }
    $choose = $false
    $first = $false
    # A dedicated desktop shortcut can specify a mode too. Give it a way
    # out of a crash loop while preserving explicit command-line overrides.
    $explicit = $Renderer -in 'WebGL','DirectX12'
    $recovery = !$Test -and !$InstallShortcut -and (!$explicit -or $Desktop) -and [bool](Get-UltimaPendingStartup $Root)
    if ($Test -or $InstallShortcut) {
        $choice = 'DirectX12'
    } elseif ($explicit -and !$recovery) {
        $choice = $Renderer
    } else {
        $preference = Get-PlayerPreference $path
        $first = !$preference.Name
        $choice = if ($explicit) { $Renderer } elseif ($first) { $DefaultRenderer } else { $preference.Name }
        $choose = $first -or $recovery -or $Renderer -eq 'Choose' -or
            (!$preference.AlwaysUse -and $Renderer -ne 'Saved')
        if ($choose -and !$DryRun) {
            $window = New-UltimaPlayerChoice $Root $choice -FirstRun:$first -AlwaysUse:$preference.AlwaysUse `
                -Campaign $campaign -CampaignHome $CampaignHome -Recovery:$recovery
            if (!$window.ShowDialog()) { return }
            $choice = if ($window.FindName('WebGL').IsChecked) { 'WebGL' } else { 'DirectX12' }
            Set-PreferredPlayer $path $choice -AlwaysUse:($window.FindName('AlwaysUse').IsChecked)
            if ($campaign) {
                $campaign = $window.FindName('Campaigns').Tag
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
    [pscustomobject]@{ Renderer=$choice; Chooser=$choose; FirstRun=$first; Recovery=$recovery; Entry=(Join-Path $Root $entry); Preference=$path; Campaign=$campaign }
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
