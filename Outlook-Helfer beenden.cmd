@echo off
rem Beendet den lokalen Outlook-Helfer.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0outlook-helfer.ps1" -Beenden
echo.
pause
