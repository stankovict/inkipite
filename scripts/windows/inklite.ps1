# Starts InkLite in the background (if it is not running yet) and opens it in the browser.
$AppDir = Join-Path $env:USERPROFILE 'inklite\app'
$LogDir = Join-Path $env:USERPROFILE 'inklite\logs'
$Url    = 'http://localhost:8765'
# the check goes straight to 127.0.0.1: "localhost" can try IPv6 first and miss the one-second timeout
$Ping   = 'http://127.0.0.1:8765/api/v1/ping'

New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
Add-Type -AssemblyName System.Windows.Forms

function Say($text) {
    [System.Windows.Forms.MessageBox]::Show($text, 'InkLite') | Out-Null
}

# true only if the program answering on the port is really InkLite
function Running {
    try {
        $answer = Invoke-WebRequest $Ping -UseBasicParsing -TimeoutSec 1
        return $answer.Content -like '*inklite*'
    } catch { return $false }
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
    Start-Process -FilePath $java -ArgumentList '-jar', "`"$AppDir\inklite.jar`"" -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogDir 'inklite.log') `
        -RedirectStandardError (Join-Path $LogDir 'inklite-greske.log')
    # wait up to 30 seconds for Spring Boot to wake up
    for ($i = 0; $i -lt 60; $i++) {
        if (Running) { break }
        Start-Sleep -Milliseconds 500
    }
}

if (-not (Running)) {
    Say "Nije uspelo pokretanje. Pogledaj $LogDir\inklite.log"
    exit 1
}

# Firefox first, then the default browser. Set INKLITE_BROWSER to a program path to use something else.
$firefox = @(
    $env:INKLITE_BROWSER,
    (Get-Command firefox -ErrorAction SilentlyContinue).Source,
    "$env:ProgramFiles\Mozilla Firefox\firefox.exe",
    "${env:ProgramFiles(x86)}\Mozilla Firefox\firefox.exe"
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if ($firefox) {
    Start-Process -FilePath $firefox -ArgumentList $Url
} else {
    Start-Process $Url
}
