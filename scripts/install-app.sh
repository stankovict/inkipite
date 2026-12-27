#!/usr/bin/env bash
# Installs a ready-made InkLite for the current user: copies inklite.jar (next to this script,
# or the one given as the first argument) into ~/inklite/app and adds InkLite to the application menu.
# Nothing is built here, so the computer needs only Java 21 or newer.
# install.sh builds the jar first and then calls this script too.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
JAR="${1:-$HERE/inklite.jar}"
APP_DIR="$HOME/inklite/app"
DESKTOP_DIR="$HOME/.local/share/applications"

# true if java is 21 or newer (the version is read the same way on every JDK, old ones included)
java_ok() {
  local major
  major="$(java -XshowSettings:properties -version 2>&1 |
    awk -F'= ' '/java.specification.version/ { v = $2; sub(/^1\./, "", v); split(v, p, "."); print p[1] }')"
  case "$major" in ''|*[!0-9]*) return 1 ;; esac
  [ "$major" -ge 21 ]
}

if [ ! -f "$JAR" ]; then
  echo "Nije pronađen $JAR. Raspakuj ceo paket i pokreni instalaciju iz raspakovanog foldera."
  exit 1
fi
if ! command -v java >/dev/null 2>&1 || ! java_ok; then
  echo "InkLite traži Javu 21 ili noviju. Instaliraj je iz svog menadžera paketa"
  echo "(npr. paket openjdk 21 ili noviji), pa pokreni instalaciju ponovo. Proveri sa: java -version"
  exit 1
fi

echo "Instaliram InkLite u $APP_DIR..."
mkdir -p "$APP_DIR" "$DESKTOP_DIR"
# an older version may be running; stop it before replacing the jar
pkill -f "$APP_DIR/inklite.jar" 2>/dev/null && sleep 1 || true
cp "$JAR" "$APP_DIR/inklite.jar"
cp "$HERE/inklite.sh" "$HERE/inklite-stop.sh" "$HERE/inklite.png" "$APP_DIR/"
chmod +x "$APP_DIR/inklite.sh" "$APP_DIR/inklite-stop.sh"
sed "s|@APP_DIR@|$APP_DIR|g" "$HERE/inklite.desktop" > "$DESKTOP_DIR/inklite.desktop"
update-desktop-database "$DESKTOP_DIR" 2>/dev/null || true

echo
echo "Gotovo. InkLite je u meniju aplikacija (Super taster, pa ukucaj InkLite)."
echo "Desni klik na ikonicu ima i 'Ugasi InkLite'. Tvoje knjige se čuvaju u $HOME/inklite."
