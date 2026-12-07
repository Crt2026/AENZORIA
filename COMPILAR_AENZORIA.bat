@echo off
setlocal EnableExtensions
title AENZORIA 1.5.2 - Compilador Instalador NSIS Windows 11

set "APP_DIR=%~dp0"
if "%APP_DIR:~-1%"=="\" set "APP_DIR=%APP_DIR:~0,-1%"
cd /d "%APP_DIR%"

set "ELECTRON_SKIP_BINARY_DOWNLOAD="
set "ELECTRON_OVERRIDE_DIST_PATH="
set "npm_config_ignore_scripts="
set "NODE_ENV="
set "npm_config_production="
set "npm_config_omit="
set "CSC_IDENTITY_AUTO_DISCOVERY=false"

echo ============================================================
echo   AENZORIA 1.5.2 - Generador de AENZORIA-Setup-1.5.2.exe
echo ============================================================
echo Carpeta del proyecto: %CD%
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado. Descargalo desde https://nodejs.org/
  pause
  exit /b 1
)

echo [1/3] Cerrando instancias previas de AENZORIA...
taskkill /F /IM "AENZORIA.exe" /T >nul 2>nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*AENZORIA*' } | Stop-Process -Force -ErrorAction SilentlyContinue"

set "NEED_INSTALL=0"
if not exist "node_modules\.aenzoria_1_5_2_ready" set "NEED_INSTALL=1"
if not exist "node_modules\vite\bin\vite.js" set "NEED_INSTALL=1"
if not exist "node_modules\electron-builder\cli.js" set "NEED_INSTALL=1"
if not exist "node_modules\electron-updater\package.json" set "NEED_INSTALL=1"
if not exist "node_modules\archiver\package.json" set "NEED_INSTALL=1"
if not exist "node_modules\@firebase\auth\dist\esm\index.js" set "NEED_INSTALL=1"

if "%NEED_INSTALL%"=="1" (
  echo [2/3] Instalando dependencias completas...
  if not exist "node_modules\@firebase\auth\dist\esm\index.js" (
    if exist "node_modules\firebase" rmdir /s /q "node_modules\firebase" 2>nul
    if exist "node_modules\@firebase" rmdir /s /q "node_modules\@firebase" 2>nul
  )
  call npm install --include=dev --bin-links=true --no-audit --no-fund
  if errorlevel 1 (
    echo Reintentando instalacion con --legacy-peer-deps...
    call npm install --include=dev --bin-links=true --legacy-peer-deps --no-audit --no-fund
    if errorlevel 1 (
      echo [ERROR] Fallo npm install.
      pause
      exit /b 1
    )
  )
) else (
  echo [2/3] Dependencias verificadas en node_modules.
)

if exist "node_modules\@firebase\auth\dist\esm\index.js" (
  echo ok>"node_modules\.aenzoria_1_5_2_ready"
)

echo.
echo [3/3] Compilando interfaz, AENZORIA-Setup-1.5.2.exe, ZIP y SHA-256...
call node "scripts\package-release.js"
if errorlevel 1 (
  echo [ERROR] Fallo al generar el instalador.
  pause
  exit /b 1
)

echo.
echo ============================================================
echo   LISTO! Archivos generados en "release\":
echo   - release\AENZORIA-Setup-1.5.2.exe
echo   - release\AENZORIA-1.5.2-win.zip
echo   - release\SHA256.txt
echo ============================================================
explorer "%CD%\release"
pause
exit /b 0
