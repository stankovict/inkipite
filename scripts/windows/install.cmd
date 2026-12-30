@echo off
rem Double-click to build and install Inkipite (runs install.ps1 next to this file).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1"
echo.
pause
