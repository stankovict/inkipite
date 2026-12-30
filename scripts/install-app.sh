#!/usr/bin/env bash
# Installs a ready-made Inkipite for the current user: copies inkipite.jar (next to this script,
# or the one given as the first argument) into ~/inkipite/app and adds Inkipite to the application menu.
# Nothing is built here, so the computer needs only Java 21 or newer.
# install.sh builds the jar first and then calls this script too.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
JAR="${1:-$HERE/inkipite.jar}"
APP_DIR="$HOME/inkipite/app"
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
  echo "Inkipite traži Javu 21 ili noviju. Instaliraj je iz svog menadžera paketa"
  echo "(npr. paket openjdk 21 ili noviji), pa pokreni instalaciju ponovo. Proveri sa: java -version"
  exit 1
fi

echo "Instaliram Inkipite u $APP_DIR..."
# up to 1.2 the app was called InkLite: its program and menu entry go, its books move by themselves
# on the first start (see OldFolder in the backend)
if [ -d "$HOME/inklite/app" ]; then
  pkill -f "$HOME/inklite/app/inklite.jar" 2>/dev/null && sleep 1 || true
  rm -rf "$HOME/inklite/app"
  rm -f "$DESKTOP_DIR/inklite.desktop"
fi
mkdir -p "$APP_DIR" "$DESKTOP_DIR"
# an older version may be running; stop it before replacing the jar
pkill -f "$APP_DIR/inkipite.jar" 2>/dev/null && sleep 1 || true
cp "$JAR" "$APP_DIR/inkipite.jar"
cp "$HERE/inkipite.sh" "$HERE/inkipite-stop.sh" "$HERE/inkipite.png" "$APP_DIR/"
chmod +x "$APP_DIR/inkipite.sh" "$APP_DIR/inkipite-stop.sh"
sed "s|@APP_DIR@|$APP_DIR|g" "$HERE/inkipite.desktop" > "$DESKTOP_DIR/inkipite.desktop"
update-desktop-database "$DESKTOP_DIR" 2>/dev/null || true

echo
echo "Gotovo. Inkipite je u meniju aplikacija (Super taster, pa ukucaj Inkipite)."
echo "Desni klik na ikonicu ima i 'Ugasi Inkipite'. Tvoje knjige se čuvaju u $HOME/inkipite."
