@echo off
rem Startet den lokalen Outlook-Helfer fuer den RWK-Pressebericht (bericht.html).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0outlook-helfer.ps1" -Starten
echo.
pause
