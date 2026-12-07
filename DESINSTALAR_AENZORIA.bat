@echo off
setlocal EnableExtensions
title AENZORIA 1.5.2 - Desinstalador Limpio de Windows 11

set "INSTALL_DIR=%LOCALAPPDATA%\AENZORIA"
set "SCRIPT_DIR=%~dp0"
if "%SCRIPT_DIR:~-1%"=="\" set "SCRIPT_DIR=%SCRIPT_DIR:~0,-1%"

echo ============================================================
echo   AENZORIA 1.5.2 - Desinstalacion Completa de Windows 11
echo ============================================================
echo.

echo [1/4] Cerrando AENZORIA y procesos asociados...
taskkill /F /IM "AENZORIA.exe" /T >nul 2>nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*AENZORIA*' } | Stop-Process -Force -ErrorAction SilentlyContinue"

echo [2/4] Eliminando inicio automatico, accesos directos y registro...
set "TEMP_UNINST=%TEMP%\aenzoria_uninstall_%RANDOM%.ps1"
if exist "%SCRIPT_DIR%\scripts\windows-uninstall.ps1" (
  copy /y "%SCRIPT_DIR%\scripts\windows-uninstall.ps1" "%TEMP_UNINST%" >nul 2>nul
) else if exist "%INSTALL_DIR%\scripts\windows-uninstall.ps1" (
  copy /y "%INSTALL_DIR%\scripts\windows-uninstall.ps1" "%TEMP_UNINST%" >nul 2>nul
)

cd /d "%TEMP%"

if exist "%TEMP_UNINST%" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP_UNINST%"
  del /f /q "%TEMP_UNINST%" >nul 2>nul
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Process AENZORIA,electron -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -eq 'AENZORIA' -or $_.Path -like '*AENZORIA*' } | Stop-Process -Force -ErrorAction SilentlyContinue"
  reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\AENZORIA" /f >nul 2>nul
  reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\com.crt2026.aenzoria" /f >nul 2>nul
  reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "electron.app.aenzoria" /f >nul 2>nul
  reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "electron.app.AENZORIA" /f >nul 2>nul
  reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "AENZORIA" /f >nul 2>nul
  reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "com.crt2026.aenzoria" /f >nul 2>nul
)

echo [3/4] Eliminando datos residuales, cache y actualizador...
if exist "%APPDATA%\aenzoria" rmdir /s /q "%APPDATA%\aenzoria" 2>nul
if exist "%APPDATA%\AENZORIA" rmdir /s /q "%APPDATA%\AENZORIA" 2>nul
if exist "%LOCALAPPDATA%\aenzoria-updater" rmdir /s /q "%LOCALAPPDATA%\aenzoria-updater" 2>nul
if exist "%LOCALAPPDATA%\Programs\AENZORIA" rmdir /s /q "%LOCALAPPDATA%\Programs\AENZORIA" 2>nul

echo [4/4] Limpiando carpeta de instalacion "%INSTALL_DIR%"...
if exist "%INSTALL_DIR%" (
  start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & rmdir /s /q "%INSTALL_DIR%" 2>nul & rmdir /s /q "%ProgramFiles%\AENZORIA" 2>nul"
) else if exist "%ProgramFiles%\AENZORIA" (
  start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & rmdir /s /q "%ProgramFiles%\AENZORIA" 2>nul"
)

echo.
echo ============================================================
echo   AENZORIA 1.5.2 ha sido desinstalado completamente sin residuos.
echo ============================================================
echo.
if /i not "%~1"=="--silent" pause
exit /b 0
