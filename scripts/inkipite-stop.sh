#!/usr/bin/env bash
# Stops Inkipite running in the background.
pkill -f "$HOME/inkipite/app/inkipite.jar" && echo "Inkipite je ugašen." || echo "Inkipite nije bio pokrenut."
