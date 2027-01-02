#!/usr/bin/env bash
# Starts Inkipite in the background (if it is not running yet) and opens it in its own window.
APP_DIR="$HOME/inkipite/app"
LOG_DIR="$HOME/inkipite/logs"
# the check goes straight to 127.0.0.1: "localhost" can try IPv6 first, and the server listens only on IPv4
URL="http://127.0.0.1:8765"
# the window keeps its own browser profile here, apart from your everyday browser
WINDOW_DIR="$HOME/inkipite/window"

mkdir -p "$LOG_DIR"

# true only if the program answering on the port is really Inkipite
running() {
  curl -sf --max-time 1 "$URL/api/v1/ping" 2>/dev/null | grep -q inkipite
}

# true if java is 21 or newer
java_ok() {
  local major
  major="$(java -XshowSettings:properties -version 2>&1 |
    awk -F'= ' '/java.specification.version/ { v = $2; sub(/^1\./, "", v); split(v, p, "."); print p[1] }')"
  case "$major" in ''|*[!0-9]*) return 1 ;; esac
  [ "$major" -ge 21 ]
}

port_taken() {
  curl -s -o /dev/null --max-time 1 "$URL"
}

if ! running && port_taken; then
  notify-send "Inkipite" "Port 8765 već koristi neki drugi program." 2>/dev/null || true
  exit 1
fi

if ! running && ! java_ok; then
  notify-send "Inkipite" "Inkipite traži Javu 21 ili noviju." 2>/dev/null || true
  exit 1
fi

if ! running; then
  # the server keeps its own log (inkipite.log, which rotates); this file only catches what happens
  # before that log starts, and is written anew at every start
  nohup java -jar "$APP_DIR/inkipite.jar" > "$LOG_DIR/inkipite-console.log" 2>&1 &
  # wait up to 30 seconds for Spring Boot to wake up
  for _ in $(seq 1 60); do
    running && break
    sleep 0.5
  done
fi

# browsers that can open a page as a window of its own (--app), best first
APP_BROWSERS="chromium-browser chromium google-chrome-stable google-chrome brave-browser microsoft-edge-stable"

# Chrome and its relatives: a window without tabs or address bar, with its own profile.
# Closing the last window stops Inkipite too, the same way the "ugasi Inkipite" button does.
open_window() {
  # a new profile starts with the system title bar and without the translation offer (the browser
  # takes the Serbian pages for a foreign language); "Local State" stops it from staying in the
  # background once the window is closed. Each file is written only once, never overwritten.
  mkdir -p "$WINDOW_DIR/Default"
  [ -e "$WINDOW_DIR/Default/Preferences" ] ||
    printf '%s\n' '{"translate":{"enabled":false},"browser":{"custom_chrome_frame":false}}' > "$WINDOW_DIR/Default/Preferences"
  [ -e "$WINDOW_DIR/Local State" ] ||
    printf '%s\n' '{"background_mode":{"enabled":false}}' > "$WINDOW_DIR/Local State"
  # pages kept from an older version would show it again after an update; the window needs no cache
  # between runs, so it starts without one (only when no Inkipite window is open)
  [ -L "$WINDOW_DIR/SingletonLock" ] || rm -rf "$WINDOW_DIR/Default/Cache" "$WINDOW_DIR/Default/Code Cache"
  # --class names the window under X11; on Wayland it is named after the address (see inkipite.desktop).
  # --start-maximized: over the whole screen, with its title bar and close button kept
  "$1" --app="$URL" --user-data-dir="$WINDOW_DIR" --class=Inkipite --start-maximized \
    --no-first-run --no-default-browser-check >/dev/null 2>&1 &
  # The browser holds SingletonLock while any window of this profile is open, so the lock, not the
  # process started above, says when they are all closed (a second click only hands its window to
  # the browser already open). If the lock never shows up, the server is left running.
  for _ in $(seq 1 120); do
    [ -L "$WINDOW_DIR/SingletonLock" ] && break
    sleep 0.25
  done
  [ -L "$WINDOW_DIR/SingletonLock" ] || return 0
  while [ -L "$WINDOW_DIR/SingletonLock" ]; do sleep 1; done
  curl -s -o /dev/null --max-time 3 -X POST "$URL/api/v1/shutdown" || true
}

# an ordinary tab, as before; "localhost" here, so the language you picked in that browser stays
open_tab() {
  "$@" "http://localhost:8765" >/dev/null 2>&1 &
}

# INKIPITE_BROWSER (e.g. "firefox" or "chromium") picks the browser; else a Chrome relative,
# then Firefox, then the system default. Firefox has no window-only mode, so it opens a tab.
open_book() {
  local b
  if [ -n "${INKIPITE_BROWSER:-}" ]; then
    case "$(basename "$INKIPITE_BROWSER")" in
      *chrom*|brave*|microsoft-edge*) open_window "$INKIPITE_BROWSER" ;;
      *) open_tab "$INKIPITE_BROWSER" ;;
    esac
    return
  fi
  for b in $APP_BROWSERS; do
    if command -v "$b" >/dev/null 2>&1; then
      open_window "$b"
      return
    fi
  done
  if command -v firefox >/dev/null 2>&1; then
    open_tab firefox
  elif flatpak info org.mozilla.firefox >/dev/null 2>&1; then
    open_tab flatpak run org.mozilla.firefox
  else
    open_tab xdg-open
  fi
}

if running; then
  open_book
else
  notify-send "Inkipite" "Nije uspelo pokretanje. Pogledaj inkipite.log i inkipite-console.log u $LOG_DIR" 2>/dev/null || true
  exit 1
fi
