#!/usr/bin/env bash
# Starts InkLite in the background (if it is not running yet) and opens it in the browser.
APP_DIR="$HOME/inklite/app"
LOG_DIR="$HOME/inklite/logs"
URL="http://localhost:8765"

mkdir -p "$LOG_DIR"

# true only if the program answering on the port is really InkLite
running() {
  curl -sf --max-time 1 "$URL/api/v1/ping" 2>/dev/null | grep -q inklite
}

port_taken() {
  curl -s -o /dev/null --max-time 1 "$URL"
}

if ! running && port_taken; then
  notify-send "InkLite" "Port 8765 već koristi neki drugi program." 2>/dev/null || true
  exit 1
fi

if ! running; then
  nohup java -jar "$APP_DIR/inklite.jar" >> "$LOG_DIR/inklite.log" 2>&1 &
  # wait up to 30 seconds for Spring Boot to wake up
  for _ in $(seq 1 60); do
    running && break
    sleep 0.5
  done
fi

# Firefox first; the system default (xdg-open) only if Firefox isn't there.
# Set INKLITE_BROWSER (e.g. "chromium") to use something else.
open_book() {
  if [ -n "${INKLITE_BROWSER:-}" ]; then
    "$INKLITE_BROWSER" "$URL" >/dev/null 2>&1 &
  elif command -v firefox >/dev/null 2>&1; then
    firefox "$URL" >/dev/null 2>&1 &
  elif flatpak info org.mozilla.firefox >/dev/null 2>&1; then
    flatpak run org.mozilla.firefox "$URL" >/dev/null 2>&1 &
  else
    xdg-open "$URL" >/dev/null 2>&1 &
  fi
}

if running; then
  open_book
else
  notify-send "InkLite" "Nije uspelo pokretanje. Pogledaj $LOG_DIR/inklite.log" 2>/dev/null || true
  exit 1
fi
