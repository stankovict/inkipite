# Installs a ready-made InkLite for the current user: copies inklite.jar (next to this script)
# into %USERPROFILE%\inklite\app and makes shortcuts on the desktop and in the Start menu.
# Nothing is built here, so the computer needs only Java 21 or newer.
# The developer install (install.ps1) builds the jar first and then calls this script too.
param(
    [string]$Jar = (Join-Path $PSScriptRoot 'inklite.jar'),
    [string]$Icon = (Join-Path $PSScriptRoot 'inklite.ico')
)
$ErrorActionPreference = 'Stop'
$AppDir = Join-Path $env:USERPROFILE 'inklite\app'

function Fail($text) {
    Write-Host $text -ForegroundColor Red
    exit 1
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

if (-not (Test-Path $Jar)) {
    Fail "Nije pronađen $Jar. Raspakuj ceo zip i pokreni instalaciju iz raspakovanog foldera."
}
$java = Get-Command java -ErrorAction SilentlyContinue
if (-not $java) {
    Fail 'Nije pronađena Java. Instaliraj Javu 21 ili noviju (Eclipse Temurin, adoptium.net), pa pokreni instalaciju ponovo.'
}
if ((JavaMajor $java.Source) -lt 21) {
    Fail "InkLite traži Javu 21 ili noviju, a $($java.Source) je starija. Instaliraj noviju (Eclipse Temurin, adoptium.net)."
}

Write-Host "Instaliram InkLite u $AppDir..."
New-Item -ItemType Directory -Path $AppDir -Force | Out-Null
# an older version may be running; stop it before replacing the jar
& (Join-Path $PSScriptRoot 'inklite-stop.ps1') -Quiet
Copy-Item $Jar (Join-Path $AppDir 'inklite.jar') -Force
Copy-Item (Join-Path $PSScriptRoot 'inklite.ps1'), (Join-Path $PSScriptRoot 'inklite-stop.ps1') $AppDir -Force
if (Test-Path $Icon) { Copy-Item $Icon (Join-Path $AppDir 'inklite.ico') -Force }

# shortcuts run PowerShell without a window
$shell = New-Object -ComObject WScript.Shell
function Shortcut($path, $script, $description) {
    $link = $shell.CreateShortcut($path)
    $link.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $link.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$(Join-Path $AppDir $script)`""
    $link.WorkingDirectory = $AppDir
    $link.IconLocation = Join-Path $AppDir 'inklite.ico'
    $link.Description = $description
    $link.Save()
}
$StartMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\InkLite'
New-Item -ItemType Directory -Path $StartMenu -Force | Out-Null
$Desktop = [Environment]::GetFolderPath('Desktop')
Shortcut (Join-Path $Desktop 'InkLite.lnk') 'inklite.ps1' 'Otvori InkLite'
Shortcut (Join-Path $StartMenu 'InkLite.lnk') 'inklite.ps1' 'Otvori InkLite'
Shortcut (Join-Path $StartMenu 'Ugasi InkLite.lnk') 'inklite-stop.ps1' 'Ugasi InkLite'

Write-Host ''
Write-Host 'Gotovo. InkLite je na radnoj površini i u Start meniju.' -ForegroundColor Green
Write-Host "U Start meniju je i 'Ugasi InkLite'. Tvoje knjige se čuvaju u $env:USERPROFILE\inklite."
