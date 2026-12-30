#!/usr/bin/env bash
# Makes an Inkipite installer with its own Java inside, so users need nothing else:
#   ./packaging/build-installer.sh rpm        Fedora and relatives   (needs rpm-build)
#   ./packaging/build-installer.sh deb        Ubuntu, Debian         (needs dpkg-deb, fakeroot)
#   ./packaging/build-installer.sh msi        Windows                (needs WiX 3, only on Windows)
#   ./packaging/build-installer.sh app-image  a folder to try out, no installation
# A second argument sets the version (1.2.0); without it, the newest git tag is used.
#
# jpackage makes packages only for the system it runs on, so the Windows one is made on
# GitHub (.github/workflows/release.yml). On Fedora you can make and try the rpm yourself.
# It needs the jar that ./scripts/install.sh builds, and a JDK 21+ with jlink and jpackage
# (Fedora: sudo dnf install java-21-openjdk-jmods rpm-build).
set -euo pipefail

TYPE="${1:-}"
case "$TYPE" in rpm|deb|msi|exe|app-image) ;; *)
  sed -n '2,7p' "$0"
  exit 1 ;;
esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PKG="$ROOT/packaging"
BUILD="$ROOT/build/installer"
OUT="$ROOT/dist"
WINDOWS=false
case "$(uname -s)" in MINGW*|MSYS*|CYGWIN*) WINDOWS=true ;; esac

# Windows (Git Bash): the JDK tools want C:/... paths, so they get them, and nothing else is converted
if $WINDOWS; then
  export MSYS2_ARG_CONV_EXCL='*'
  np() { cygpath -m "$1"; }
else
  np() { printf '%s' "$1"; }
fi

# JDK tools from JAVA_HOME if it is set, else from PATH
JDK_HOME="${JAVA_HOME:-}"
$WINDOWS && [ -n "$JDK_HOME" ] && JDK_HOME="$(cygpath -u "$JDK_HOME")"
tool() {
  if [ -n "$JDK_HOME" ]; then echo "$JDK_HOME/bin/$1"; else command -v "$1" || echo "$1"; fi
}
JAVAC="$(tool javac)"; JAR_TOOL="$(tool jar)"
JLINK="$(tool jlink)"; JDEPS="$(tool jdeps)"; JPACKAGE="$(tool jpackage)"
for t in "$JAVAC" "$JLINK" "$JPACKAGE"; do
  if [ ! -x "$t" ] && [ ! -x "$t.exe" ]; then
    echo "Nema $(basename "$t"). Treba JDK 21 ili noviji (na Fedori: java-21-openjdk-devel i java-21-openjdk-jmods)."
    exit 1
  fi
done

# the version: numbers only, because msi and rpm accept nothing else (v1.2.0-3-gabc -> 1.2.0)
# git gets the folder through np: on Windows it is a native program and no longer converts /d/a/... itself
VERSION="${2:-$(git -C "$(np "$ROOT")" describe --tags --abbrev=0 2>/dev/null || true)}"
VERSION="${VERSION#v}"
VERSION="${VERSION%%-*}"
if ! [[ "$VERSION" =~ ^[0-9]+(\.[0-9]+){0,2}$ ]]; then
  echo "Ne znam verziju (dobila sam '$VERSION'). Daj je kao drugi argument, npr. 1.0.1"
  exit 1
fi

# the jar install.sh built; CI gives its own with INKIPITE_JAR
JAR="${INKIPITE_JAR:-$(ls "$ROOT"/backend/target/*.jar 2>/dev/null | grep -v -- '-plain' | head -n 1 || true)}"
if [ -z "$JAR" ] || [ ! -f "$JAR" ]; then
  echo "Nema gotovog jara. Prvo pokreni ./scripts/install.sh"
  exit 1
fi

echo "Inkipite $VERSION, $TYPE, iz $JAR"
rm -rf "$BUILD"
mkdir -p "$BUILD/input" "$BUILD/classes" "$OUT"

echo "1/4  Pravim pokretač..."
# --release 21: it runs on the Java 21 runtime below even if a newer JDK compiles it
"$JAVAC" --release 21 -d "$(np "$BUILD/classes")" "$(np "$PKG/launcher/InkipiteLauncher.java")"
"$JAR_TOOL" --create --file "$(np "$BUILD/input/inkipite-launcher.jar")" --main-class InkipiteLauncher \
  -C "$(np "$BUILD/classes")" .
cp "$JAR" "$BUILD/input/inkipite.jar"

echo "2/4  Biram delove Jave..."
# Spring, Hibernate, Tomcat and H2 reach some modules only by reflection, which jdeps cannot see,
# so this list is kept by hand; jdeps only adds what the list may have missed
MODULES="java.base,java.compiler,java.desktop,java.instrument,java.logging,java.management,java.naming"
MODULES+=",java.net.http,java.prefs,java.rmi,java.scripting,java.security.jgss,java.security.sasl,java.sql"
MODULES+=",java.transaction.xa,java.xml,jdk.charsets,jdk.crypto.ec,jdk.localedata,jdk.management"
MODULES+=",jdk.naming.dns,jdk.net,jdk.unsupported,jdk.zipfs"
mkdir -p "$BUILD/unpacked"
(cd "$BUILD/unpacked" && "$JAR_TOOL" xf "$(np "$BUILD/input/inkipite.jar")")
if [ -d "$BUILD/unpacked/BOOT-INF/classes" ]; then
  FOUND="$("$JDEPS" --ignore-missing-deps -q --multi-release 21 --print-module-deps \
            --class-path "$(np "$BUILD/unpacked/BOOT-INF/lib")/*" \
            "$(np "$BUILD/unpacked/BOOT-INF/classes")" 2>/dev/null | tail -n 1 | tr -d '\r' || true)"
  if [ -n "$FOUND" ]; then MODULES="$MODULES,$FOUND"; else echo "     (jdeps nije uspeo, ostaje spisak iz skripte)"; fi
fi
MODULES="$(printf '%s' "$MODULES" | tr ',' '\n' | sort -u | paste -sd, -)"
echo "     $MODULES"

echo "3/4  Pravim malu Javu (jlink)..."
"$JLINK" --add-modules "$MODULES" --output "$(np "$BUILD/runtime")" \
  --strip-debug --no-header-files --no-man-pages --compress=zip-6

# a quick run with that Java, on another port and in a temporary home, so a module the list
# missed shows up here and not on a user's computer. SKIP_SMOKE=1 skips it.
if [ "${SKIP_SMOKE:-}" != 1 ]; then
  echo "     Probno pokretanje..."
  SMOKE_HOME="$BUILD/smoke-home"; mkdir -p "$SMOKE_HOME"
  RJAVA="$BUILD/runtime/bin/java"; $WINDOWS && RJAVA="$RJAVA.exe"
  "$RJAVA" "-Duser.home=$(np "$SMOKE_HOME")" -jar "$(np "$BUILD/input/inkipite.jar")" \
    --server.port=18765 --inkipite.allowed-hosts=127.0.0.1:18765 > "$BUILD/smoke.log" 2>&1 &
  SMOKE_PID=$!
  ok=false
  for _ in $(seq 1 120); do
    if [[ "$(curl -sf --max-time 1 http://127.0.0.1:18765/api/v1/ping || true)" == *inkipite* ]]; then ok=true; break; fi
    kill -0 "$SMOKE_PID" 2>/dev/null || break
    sleep 0.5
  done
  # a backup touches the database, the zip writer and the files, so it checks more than ping
  if $ok && ! curl -sf --max-time 30 -X POST http://127.0.0.1:18765/api/v1/backups >/dev/null; then ok=false; fi
  curl -s --max-time 3 -X POST http://127.0.0.1:18765/api/v1/shutdown >/dev/null || true
  sleep 2; kill "$SMOKE_PID" 2>/dev/null || true
  if ! $ok; then
    echo "Probno pokretanje nije uspelo. Kraj zapisa ($BUILD/smoke.log):"
    tail -n 40 "$BUILD/smoke.log"
    exit 1
  fi
fi

echo "4/4  Pakujem ($TYPE)..."
ARGS=(--type "$TYPE" --dest "$(np "$OUT")"
  --name Inkipite --app-version "$VERSION"
  --vendor "Teodora Stankovic" --copyright "Copyright 2026 Teodora Stankovic, GPL-3.0-or-later"
  --description "Offline worldbuilding codex styled like an illuminated manuscript"
  --input "$(np "$BUILD/input")" --main-jar inkipite-launcher.jar --main-class InkipiteLauncher
  --runtime-image "$(np "$BUILD/runtime")")
[ "$TYPE" != app-image ] && ARGS+=(--license-file "$(np "$ROOT/LICENSE")" --about-url "https://github.com/stankovict/inkipite")

if $WINDOWS; then
  ARGS+=(--icon "$(np "$PKG/inkipite.ico")")
  if [ "$TYPE" != app-image ]; then
    # per-user: no administrator needed, like the data in %USERPROFILE%\inkipite.
    # The upgrade UUID must never change: it is how Windows knows a new version replaces the old one.
    ARGS+=(--win-per-user-install --win-menu --win-menu-group Inkipite --win-shortcut
      --win-upgrade-uuid 451e470d-3424-4a5a-9317-0e258ecc378a
      --add-launcher "Ugasi Inkipite=$(np "$PKG/windows/stop.properties")")
  fi
else
  ARGS+=(--icon "$(np "$ROOT/scripts/inkipite.png")")
  if [ "$TYPE" != app-image ]; then
    # packaging/linux holds the menu entry, with StartupWMClass and "Ugasi Inkipite"
    ARGS+=(--linux-package-name inkipite --linux-shortcut --linux-menu-group "Office"
      --linux-app-category office --resource-dir "$(np "$PKG/linux")")
    [ "$TYPE" = rpm ] && ARGS+=(--linux-rpm-license-type "GPL-3.0-or-later")
    [ "$TYPE" = deb ] && ARGS+=(--linux-deb-maintainer "stankovict@users.noreply.github.com")
  fi
fi

# JPACKAGE_OPTS adds options for a one-off run, e.g. JPACKAGE_OPTS=--verbose
"$JPACKAGE" "${ARGS[@]}" ${JPACKAGE_OPTS:-}
echo "Gotovo, u $OUT:"
ls -1t "$OUT" | head -n 1 | sed 's/^/  /'
