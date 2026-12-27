#!/usr/bin/env bash
# Packs a ready-made InkLite for Windows into one zip: the jar, the installer and a short guide.
# Windows users then need only Java 21; nothing is built on their computer.
# The jar is the one install.sh built last, so run ./scripts/install.sh first.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
JAR="$(ls "$ROOT"/backend/target/*.jar 2>/dev/null | grep -v -- '-plain' | head -n 1 || true)"
if [ -z "$JAR" ]; then
  echo "Nema gotovog jara. Prvo pokreni ./scripts/install.sh"
  exit 1
fi
# a jar older than the code would pack an old version
if [ -n "$(find "$ROOT/frontend/src" "$ROOT/backend/src/main" -newer "$JAR" -type f -print -quit)" ]; then
  echo "Upozorenje: kod je menjan posle poslednje izgradnje. Za najnoviju verziju prvo pokreni ./scripts/install.sh"
fi

VERSION="$(git -C "$ROOT" describe --tags --always --dirty 2>/dev/null || date +%Y-%m-%d)"
NAME="InkLite-windows-$VERSION"
OUT="$ROOT/dist"
STAGE="$OUT/$NAME"

rm -rf "$STAGE" "$OUT/$NAME.zip"
mkdir -p "$STAGE"
cp "$JAR" "$STAGE/inklite.jar"
cp "$ROOT/frontend/public/favicon.ico" "$STAGE/inklite.ico"
cp "$ROOT/scripts/windows/inklite.ps1" "$ROOT/scripts/windows/inklite-stop.ps1" \
   "$ROOT/scripts/windows/install-app.ps1" "$ROOT/scripts/windows/UPUTSTVO.txt" "$STAGE/"
cp "$ROOT/scripts/windows/install-app.cmd" "$STAGE/Instaliraj InkLite.cmd"
(cd "$OUT" && python3 -m zipfile -c "$NAME.zip" "$NAME")
rm -rf "$STAGE"

echo "Gotovo: $OUT/$NAME.zip"
echo "Prebaci ga na Windows (ili ga zakači uz release na GitHubu), raspakuj i pokreni 'Instaliraj InkLite.cmd'."
