# Builds InkLite into one jar and installs it with shortcuts on the desktop and in the Start menu.
# Run it again after every change you want in the installed app.
# Easiest start: double-click install.cmd next to this file.
$ErrorActionPreference = 'Stop'

$Root    = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Home_   = $env:USERPROFILE
$AppDir  = Join-Path $Home_ 'inklite\app'
$Static  = Join-Path $Root 'backend\src\main\resources\static'
$Front   = Join-Path $Root 'frontend'
$Back    = Join-Path $Root 'backend'

function Need($command, $hint) {
    if (-not (Get-Command $command -ErrorAction SilentlyContinue)) {
        Write-Host "Nedostaje $command. $hint" -ForegroundColor Red
        exit 1
    }
}
Need 'java' 'Instaliraj Javu 21 ili noviju (npr. Eclipse Temurin, adoptium.net).'
Need 'npm'  'Instaliraj Node.js LTS (nodejs.org).'

Write-Host '1/4  Pravim frontend...'
Push-Location $Front
try {
    if (-not (Test-Path 'node_modules')) {
        npm install
        if ($LASTEXITCODE -ne 0) { throw 'npm install nije uspeo' }
    }
    npx ng build
    if ($LASTEXITCODE -ne 0) { throw 'ng build nije uspeo' }
} finally { Pop-Location }

Write-Host '2/4  Ubacujem frontend u backend...'
if (Test-Path $Static) { Remove-Item $Static -Recurse -Force }
New-Item -ItemType Directory -Path $Static | Out-Null
Copy-Item (Join-Path $Front 'dist\frontend\browser\*') $Static -Recurse

Write-Host '3/4  Pravim jar...'
Push-Location $Back
try {
    & .\mvnw.cmd -q -DskipTests package
    if ($LASTEXITCODE -ne 0) { throw 'Maven nije uspeo' }
} finally { Pop-Location }
$Jar = Get-ChildItem (Join-Path $Back 'target\*.jar') | Where-Object { $_.Name -notlike '*-plain*' } | Select-Object -First 1

Write-Host "4/4  Instaliram u $AppDir..."
New-Item -ItemType Directory -Path $AppDir -Force | Out-Null
# an older version may be running; stop it before replacing the jar
& (Join-Path $PSScriptRoot 'inklite-stop.ps1') -Quiet
Copy-Item $Jar.FullName (Join-Path $AppDir 'inklite.jar') -Force
Copy-Item (Join-Path $PSScriptRoot 'inklite.ps1'), (Join-Path $PSScriptRoot 'inklite-stop.ps1') $AppDir -Force
Copy-Item (Join-Path $Front 'public\favicon.ico') (Join-Path $AppDir 'inklite.ico') -Force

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
Write-Host "U Start meniju je i 'Ugasi InkLite'."
