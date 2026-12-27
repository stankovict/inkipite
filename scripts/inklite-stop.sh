#!/usr/bin/env bash
# Stops InkLite running in the background.
pkill -f "$HOME/inklite/app/inklite.jar" && echo "InkLite je ugašen." || echo "InkLite nije bio pokrenut."
