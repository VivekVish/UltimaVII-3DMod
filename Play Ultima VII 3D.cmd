@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0native\run.ps1" -DefaultRenderer WebGL %*
if errorlevel 1 (
  pause
  exit /b 1
)
