# Stops Inkipite running in the background.
# First it asks Inkipite to close itself, so the database is closed properly;
# only if that does not work within 15 seconds is the process stopped by force.
param([switch]$Quiet)

$jar = Join-Path $env:USERPROFILE 'inkipite\app\inkipite.jar'
$found = @(Get-CimInstance Win32_Process -Filter "Name = 'java.exe' OR Name = 'javaw.exe'" |
    Where-Object { $_.CommandLine -and $_.CommandLine.Contains($jar) })
$ids = @($found | ForEach-Object { $_.ProcessId })

function StillRunning {
    return @(Get-Process -Id $ids -ErrorAction SilentlyContinue).Count -gt 0
}

if ($ids.Count -gt 0) {
    try {
        Invoke-WebRequest 'http://127.0.0.1:8765/api/v1/shutdown' -Method Post -UseBasicParsing -TimeoutSec 3 | Out-Null
    } catch {
        # an older Inkipite without this address, or one that does not answer: the wait below decides
    }
    for ($i = 0; $i -lt 30; $i++) {
        if (-not (StillRunning)) { break }
        Start-Sleep -Milliseconds 500
    }
    if (StillRunning) {
        Get-Process -Id $ids -ErrorAction SilentlyContinue | Stop-Process -Force
        Start-Sleep -Seconds 1
    }
}

if (-not $Quiet) {
    Add-Type -AssemblyName System.Windows.Forms
    $text = if ($ids.Count -gt 0) { 'Inkipite je ugašen.' } else { 'Inkipite nije bio pokrenut.' }
    [System.Windows.Forms.MessageBox]::Show($text, 'Inkipite') | Out-Null
}
