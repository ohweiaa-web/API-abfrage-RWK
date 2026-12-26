@echo off
rem Richtet den Autostart des Outlook-Helfers ein bzw. entfernt ihn wieder.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0outlook-helfer.ps1" -Autostart
echo.
pause
