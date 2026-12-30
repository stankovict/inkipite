#!/usr/bin/env bash
# Builds Inkipite into one jar and installs it with a launcher icon (install-app.sh).
# For developers: it needs Node.js and a JDK. To only use Inkipite, take the ready-made Linux package instead.
# Run it again after every change you want in the installed app.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STATIC="$ROOT/backend/src/main/resources/static"

# true if java is 21 or newer (the version is read the same way on every JDK, old ones included)
java_ok() {
  local major
  major="$(java -XshowSettings:properties -version 2>&1 |
    awk -F'= ' '/java.specification.version/ { v = $2; sub(/^1\./, "", v); split(v, p, "."); print p[1] }')"
  case "$major" in ''|*[!0-9]*) return 1 ;; esac
  [ "$major" -ge 21 ]
}

if ! command -v java >/dev/null 2>&1 || ! java_ok; then
  echo "Inkipite traži Javu 21 ili noviju. Proveri sa: java -version"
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
# clean: a jar from an older version must not stay next to the new one
(cd "$ROOT/backend" && ./mvnw -q -DskipTests clean package)
JAR="$(ls "$ROOT"/backend/target/*.jar | grep -v -- '-plain' | head -n 1)"

echo "4/4  Instaliram..."
# the same installer as in the ready-made Linux package, given the jar just built
"$ROOT/scripts/install-app.sh" "$JAR"
