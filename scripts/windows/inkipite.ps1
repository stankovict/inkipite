# Starts Inkipite in the background (if it is not running yet) and opens it in its own window.
$AppDir = Join-Path $env:USERPROFILE 'inkipite\app'
$LogDir = Join-Path $env:USERPROFILE 'inkipite\logs'
# 127.0.0.1, not "localhost": that name can try IPv6 first and miss the one-second timeout
$Url    = 'http://127.0.0.1:8765'
$Ping   = "$Url/api/v1/ping"
# the window keeps its own browser profile here, apart from your everyday browser
$WindowDir = Join-Path $env:USERPROFILE 'inkipite\window'

New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
Add-Type -AssemblyName System.Windows.Forms

function Say($text) {
    [System.Windows.Forms.MessageBox]::Show($text, 'Inkipite') | Out-Null
}

# true only if the program answering on the port is really Inkipite
function Running {
    try {
        $answer = Invoke-WebRequest $Ping -UseBasicParsing -TimeoutSec 1
        return $answer.Content -like '*inkipite*'
    } catch { return $false }
}

# the main version (8, 17, 21...) of the given java.exe, or 0 if it cannot be read
function JavaMajor($java) {
    # java prints these settings to stderr; in Windows PowerShell 5.1 that must not count as an error
    $ErrorActionPreference = 'Continue'
    $out = & $java -XshowSettings:properties -version 2>&1 | ForEach-Object { "$_" }
    $found = $out | Select-String 'java\.specification\.version = (\S+)' | Select-Object -First 1
    if (-not $found) { return 0 }
    $version = $found.Matches[0].Groups[1].Value -replace '^1\.', ''
    return [int]($version.Split('.')[0])
}

function PortTaken {
    $client = New-Object System.Net.Sockets.TcpClient
    try { $client.Connect('127.0.0.1', 8765); return $true } catch { return $false } finally { $client.Close() }
}

if (-not (Running) -and (PortTaken)) {
    Say 'Port 8765 već koristi neki drugi program.'
    exit 1
}

if (-not (Running)) {
    $java = (Get-Command java -ErrorAction SilentlyContinue).Source
    if (-not $java) {
        Say 'Nije pronađena Java. Instaliraj Javu 21 ili noviju.'
        exit 1
    }
    if ((JavaMajor $java) -lt 21) {
        Say "Inkipite traži Javu 21 ili noviju, a $java je starija."
        exit 1
    }
    # the server keeps its own log (inkipite.log, which rotates); these two files only catch what happens
    # before that log starts, and are written anew at every start
    Start-Process -FilePath $java -ArgumentList '-jar', "`"$AppDir\inkipite.jar`"" -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogDir 'inkipite-console.log') `
        -RedirectStandardError (Join-Path $LogDir 'inkipite-console-greske.log')
    # wait up to 30 seconds for Spring Boot to wake up
    for ($i = 0; $i -lt 60; $i++) {
        if (Running) { break }
        Start-Sleep -Milliseconds 500
    }
}

if (-not (Running)) {
    Say "Nije uspelo pokretanje. Pogledaj inkipite.log i inkipite-console.log u $LogDir"
    exit 1
}

# the first program on the list that exists, or $null
function FirstFound($paths) {
    return $paths | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
}

# Edge is on every Windows 10 and 11; Chrome only if Edge is somehow missing
$appBrowser = FirstFound @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
# INKIPITE_BROWSER (a full path to the program) picks another browser
if ($env:INKIPITE_BROWSER -and (Test-Path $env:INKIPITE_BROWSER)) {
    $leaf = Split-Path $env:INKIPITE_BROWSER -Leaf
    $appBrowser = if ($leaf -match '^(msedge|chrome|brave)\.exe$') { $env:INKIPITE_BROWSER } else { $null }
    $tabBrowser = $env:INKIPITE_BROWSER
}

if ($appBrowser) {
    # a new profile starts without the translation offer (the browser takes the Serbian pages
    # for a foreign language); "Local State" stops it from staying in the background once the
    # window is closed. Each file is written only once, never overwritten.
    # ASCII, because Windows PowerShell's UTF8 adds a BOM the browser would not read.
    $prefs = Join-Path $WindowDir 'Default\Preferences'
    if (-not (Test-Path $prefs)) {
        New-Item -ItemType Directory -Path (Split-Path $prefs) -Force | Out-Null
        Set-Content -Path $prefs -Value '{"translate":{"enabled":false}}' -Encoding ASCII
    }
    $state = Join-Path $WindowDir 'Local State'
    if (-not (Test-Path $state)) {
        Set-Content -Path $state -Value '{"background_mode":{"enabled":false}}' -Encoding ASCII
    }
    # while any of its windows is open, the browser keeps "lockfile" in the profile open
    $lock = Join-Path $WindowDir 'lockfile'
    function ProfileInUse {
        if (-not (Test-Path $lock)) { return $false }
        try { [IO.File]::Open($lock, 'Open', 'ReadWrite', 'None').Close(); return $false } catch { return $true }
    }
    # pages kept from an older version would show it again after an update; the window needs no
    # cache between runs, so it starts without one (only when no Inkipite window is open)
    if (-not (ProfileInUse)) {
        Remove-Item -Recurse -Force -ErrorAction SilentlyContinue `
            (Join-Path $WindowDir 'Default\Cache'), (Join-Path $WindowDir 'Default\Code Cache')
    }
    # a window without tabs or address bar, with its own profile, over the whole screen (title bar kept)
    Start-Process -FilePath $appBrowser -ArgumentList "--app=$Url",
        "`"--user-data-dir=$WindowDir`"", '--start-maximized', '--no-first-run', '--no-default-browser-check'
    # Closing the last window stops Inkipite too. The lock, not the process started above, says when
    # they are all closed: Edge can end that process at once and go on in one of its own.
    $seen = $false
    for ($i = 0; $i -lt 120; $i++) {
        if (ProfileInUse) { $seen = $true; break }
        Start-Sleep -Milliseconds 250
    }
    # if the lock never shows up, the server is left running rather than stopped too early
    if ($seen) {
        while (ProfileInUse) { Start-Sleep -Seconds 1 }
        try {
            Invoke-WebRequest "$Url/api/v1/shutdown" -Method Post -UseBasicParsing -TimeoutSec 3 | Out-Null
        } catch {
            # already stopped, e.g. with the "ugasi Inkipite" button
        }
    }
} elseif ($tabBrowser) {
    Start-Process -FilePath $tabBrowser -ArgumentList 'http://localhost:8765'
} else {
    # as before: an ordinary tab of the default browser, at "localhost" so its saved language stays
    Start-Process 'http://localhost:8765'
}
