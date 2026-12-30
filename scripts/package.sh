#!/usr/bin/env bash
# Packs a ready-made Inkipite for people who only want to use it, not build it:
#   dist/Inkipite-windows-<version>.zip    the jar, the Windows installer and a short guide
#   dist/Inkipite-linux-<version>.tar.gz   the jar, the Linux installer and a short guide
# Users then need only Java 21; nothing is built on their computer.
# The jar is the one install.sh built last, so run ./scripts/install.sh first.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
JARS="$(ls "$ROOT"/backend/target/*.jar 2>/dev/null | grep -v -- '-plain' || true)"
if [ "$(printf '%s' "$JARS" | grep -c .)" -gt 1 ]; then
  echo "U backend/target ima više jarova. Pokreni ./scripts/install.sh ponovo (on ih počisti)."
  exit 1
fi
JAR="$JARS"
BUILT="$ROOT/backend/src/main/resources/static/index.html"
if [ -z "$JAR" ] || [ ! -f "$BUILT" ]; then
  echo "Nema gotovog jara. Prvo pokreni ./scripts/install.sh"
  exit 1
fi
# Maven gives the jar a fixed date (reproducible builds), so the age of the build is read from
# the frontend files install.sh copies in just before making the jar
if [ -n "$(find "$ROOT/frontend/src" "$ROOT/backend/src/main/java" "$ROOT/backend/src/main/resources/db" \
          -newer "$BUILT" -type f -print -quit)" ]; then
  echo "Upozorenje: kod je menjan posle poslednje izgradnje. Za najnoviju verziju prvo pokreni ./scripts/install.sh"
fi

VERSION="$(git -C "$ROOT" describe --tags --always --dirty 2>/dev/null || date +%Y-%m-%d)"
OUT="$ROOT/dist"
mkdir -p "$OUT"
# only the packages of this run stay, so the right two are easy to find
rm -f "$OUT"/Inkipite-windows-*.zip "$OUT"/Inkipite-linux-*.tar.gz

# Windows
WIN="Inkipite-windows-$VERSION"
rm -rf "$OUT/$WIN" "$OUT/$WIN.zip"
mkdir -p "$OUT/$WIN"
cp "$JAR" "$OUT/$WIN/inkipite.jar"
cp "$ROOT/frontend/public/favicon.ico" "$OUT/$WIN/inkipite.ico"
cp "$ROOT/scripts/windows/inkipite.ps1" "$ROOT/scripts/windows/inkipite-stop.ps1" \
   "$ROOT/scripts/windows/install-app.ps1" "$ROOT/scripts/windows/UPUTSTVO.txt" "$OUT/$WIN/"
cp "$ROOT/scripts/windows/install-app.cmd" "$OUT/$WIN/Instaliraj Inkipite.cmd"
(cd "$OUT" && python3 -m zipfile -c "$WIN.zip" "$WIN")
rm -rf "$OUT/$WIN"

# Linux (tar keeps the scripts executable)
LIN="Inkipite-linux-$VERSION"
rm -rf "$OUT/$LIN" "$OUT/$LIN.tar.gz"
mkdir -p "$OUT/$LIN"
cp "$JAR" "$OUT/$LIN/inkipite.jar"
cp "$ROOT/scripts/inkipite.sh" "$ROOT/scripts/inkipite-stop.sh" "$ROOT/scripts/inkipite.png" \
   "$ROOT/scripts/inkipite.desktop" "$ROOT/scripts/install-app.sh" "$ROOT/scripts/UPUTSTVO.txt" "$OUT/$LIN/"
chmod +x "$OUT/$LIN/inkipite.sh" "$OUT/$LIN/inkipite-stop.sh" "$OUT/$LIN/install-app.sh"
tar -czf "$OUT/$LIN.tar.gz" -C "$OUT" "$LIN"
rm -rf "$OUT/$LIN"

echo "Gotovo:"
echo "  $OUT/$WIN.zip"
echo "  $OUT/$LIN.tar.gz"
echo "Zakači ih uz release na GitHubu, ili ih prebaci na računar gde treba Inkipite."
