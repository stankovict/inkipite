# Stops InkLite running in the background.
param([switch]$Quiet)

$jar = Join-Path $env:USERPROFILE 'inklite\app\inklite.jar'
$found = Get-CimInstance Win32_Process -Filter "Name = 'java.exe' OR Name = 'javaw.exe'" |
    Where-Object { $_.CommandLine -and $_.CommandLine.Contains($jar) }

foreach ($process in $found) {
    Stop-Process -Id $process.ProcessId -Force
}
if ($found) { Start-Sleep -Seconds 1 }

if (-not $Quiet) {
    Add-Type -AssemblyName System.Windows.Forms
    $text = if ($found) { 'InkLite je ugašen.' } else { 'InkLite nije bio pokrenut.' }
    [System.Windows.Forms.MessageBox]::Show($text, 'InkLite') | Out-Null
}
