#!/usr/bin/env bash
# Builds InkLite into one jar and installs it with a launcher icon.
# Run it again after every change you want in the installed app.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="$HOME/inklite/app"
STATIC="$ROOT/backend/src/main/resources/static"
DESKTOP_DIR="$HOME/.local/share/applications"

# true if java is 21 or newer (the version is read the same way on every JDK, old ones included)
java_ok() {
  local major
  major="$(java -XshowSettings:properties -version 2>&1 |
    awk -F'= ' '/java.specification.version/ { v = $2; sub(/^1\./, "", v); split(v, p, "."); print p[1] }')"
  case "$major" in ''|*[!0-9]*) return 1 ;; esac
  [ "$major" -ge 21 ]
}

if ! command -v java >/dev/null 2>&1 || ! java_ok; then
  echo "InkLite traži Javu 21 ili noviju. Proveri sa: java -version"
  exit 1
fi

echo "1/4  Pravim frontend..."
(cd "$ROOT/frontend" && npx ng build)
# only a warning: a missing English text shows the Serbian one, nothing breaks
(cd "$ROOT/frontend" && node scripts/check-i18n.mjs) || echo "Upozorenje: neki tekstovi nemaju engleski prevod (spisak je iznad)."

echo "2/4  Ubacujem frontend u backend..."
rm -rf "$STATIC"
mkdir -p "$STATIC"
cp -r "$ROOT/frontend/dist/frontend/browser/." "$STATIC/"

echo "3/4  Pravim jar..."
(cd "$ROOT/backend" && ./mvnw -q -DskipTests package)
JAR="$(ls "$ROOT"/backend/target/*.jar | grep -v -- '-plain' | head -n 1)"

echo "4/4  Instaliram u $APP_DIR..."
mkdir -p "$APP_DIR" "$DESKTOP_DIR"
# an older version may be running; stop it before replacing the jar
pkill -f "$APP_DIR/inklite.jar" 2>/dev/null && sleep 1 || true
cp "$JAR" "$APP_DIR/inklite.jar"
cp "$ROOT/scripts/inklite.sh" "$ROOT/scripts/inklite-stop.sh" "$ROOT/scripts/inklite.png" "$APP_DIR/"
chmod +x "$APP_DIR/inklite.sh" "$APP_DIR/inklite-stop.sh"
sed "s|@APP_DIR@|$APP_DIR|g" "$ROOT/scripts/inklite.desktop" > "$DESKTOP_DIR/inklite.desktop"
update-desktop-database "$DESKTOP_DIR" 2>/dev/null || true

echo
echo "Gotovo. InkLite je u meniju aplikacija (Super taster, pa ukucaj InkLite)."
echo "Desni klik na ikonicu ima i 'Ugasi InkLite'."
