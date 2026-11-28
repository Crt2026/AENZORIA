@echo off
copy /y "%~dp0desinstalar.ps1" "%TEMP%\aenzoria_desinstalar.ps1" >nul
start "" powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\aenzoria_desinstalar.ps1"
exit
