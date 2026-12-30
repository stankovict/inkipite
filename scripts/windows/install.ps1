# Builds Inkipite into one jar and installs it with shortcuts on the desktop and in the Start menu (install-app.ps1).
# For developers: it needs Node.js and a JDK. To only use Inkipite, take the ready-made Windows package instead.
# Run it again after every change you want in the installed app.
# Easiest start: double-click install.cmd next to this file.
$ErrorActionPreference = 'Stop'

$Root    = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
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
$JavaExe = (Get-Command java).Source
if ((JavaMajor $JavaExe) -lt 21) {
    Write-Host "Inkipite traži Javu 21 ili noviju, a $JavaExe je starija. Instaliraj noviju (npr. Eclipse Temurin, adoptium.net)." -ForegroundColor Red
    exit 1
}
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
    # only a warning: a missing English text shows the Serbian one, nothing breaks
    node scripts\check-i18n.mjs
    if ($LASTEXITCODE -ne 0) { Write-Host 'Upozorenje: neki tekstovi nemaju engleski prevod (spisak je iznad).' -ForegroundColor Yellow }
} finally { Pop-Location }

Write-Host '2/4  Ubacujem frontend u backend...'
if (Test-Path $Static) { Remove-Item $Static -Recurse -Force }
New-Item -ItemType Directory -Path $Static | Out-Null
Copy-Item (Join-Path $Front 'dist\frontend\browser\*') $Static -Recurse

Write-Host '3/4  Pravim jar...'
Push-Location $Back
try {
    # clean: a jar from an older version must not stay next to the new one
    & .\mvnw.cmd -q -DskipTests clean package
    if ($LASTEXITCODE -ne 0) { throw 'Maven nije uspeo' }
} finally { Pop-Location }
$Jar = Get-ChildItem (Join-Path $Back 'target\*.jar') | Where-Object { $_.Name -notlike '*-plain*' } | Select-Object -First 1

Write-Host '4/4  Instaliram...'
# the same installer as in the ready-made Windows package, given the jar just built
& (Join-Path $PSScriptRoot 'install-app.ps1') -Jar $Jar.FullName -Icon (Join-Path $Front 'public\favicon.ico')
