@echo off
setlocal EnableExtensions
title AENZORIA 1.5.2 - Iniciar en Windows

set "APP_DIR=%~dp0"
if "%APP_DIR:~-1%"=="\" set "APP_DIR=%APP_DIR:~0,-1%"
cd /d "%APP_DIR%"

set "ELECTRON_SKIP_BINARY_DOWNLOAD="
set "ELECTRON_OVERRIDE_DIST_PATH="
set "npm_config_ignore_scripts="
set "NODE_ENV="
set "npm_config_production="
set "npm_config_omit="

echo ============================================================
echo   AENZORIA 1.5.2 - Iniciando Asistente de Escritorio
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado. Descargalo desde https://nodejs.org/
  pause
  exit /b 1
)

set "NEED_INSTALL=0"
if not exist "node_modules\.aenzoria_1_5_2_ready" set "NEED_INSTALL=1"
if not exist "node_modules\electron\cli.js" set "NEED_INSTALL=1"
if not exist "node_modules\vite\bin\vite.js" set "NEED_INSTALL=1"
if not exist "node_modules\.bin\vite.cmd" set "NEED_INSTALL=1"
if not exist "node_modules\archiver\package.json" set "NEED_INSTALL=1"
if not exist "node_modules\@firebase\auth\dist\esm\index.js" set "NEED_INSTALL=1"

if "%NEED_INSTALL%"=="1" (
  echo [1/3] Instalando dependencias...
  if not exist "node_modules\@firebase\auth\dist\esm\index.js" (
    if exist "node_modules\firebase" rmdir /s /q "node_modules\firebase" 2>nul
    if exist "node_modules\@firebase" rmdir /s /q "node_modules\@firebase" 2>nul
  )
  call npm install --include=dev --bin-links=true --no-audit --no-fund
  if errorlevel 1 (
    call npm install --include=dev --bin-links=true --legacy-peer-deps --no-audit --no-fund
    if errorlevel 1 (
      echo [ERROR] No se pudieron instalar las dependencias.
      pause
      exit /b 1
    )
  )
)

if not exist "node_modules\electron\dist\electron.exe" (
  if exist "node_modules\electron\install.js" (
    echo [2/3] Descargando motor de escritorio Electron...
    call node "node_modules\electron\install.js"
  )
)

if not exist "node_modules\electron\dist\electron.exe" (
  if exist "scripts\windows-download-electron.ps1" (
    echo [2/3] Descarga directa de Electron via PowerShell...
    powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\windows-download-electron.ps1" -ProjectDir "%APP_DIR%"
  )
)

if not exist "node_modules\electron\dist\electron.exe" (
  echo.
  echo [ERROR] No se encontro node_modules\electron\dist\electron.exe.
  echo Causas comunes:
  echo  1. Sin conexion a github.com / objects.githubusercontent.com.
  echo  2. Windows Defender / Control de carpetas bloqueando archivos .exe en esta ruta.
  pause
  exit /b 1
)

echo [3/3] Preparando interfaz y abriendo AENZORIA...
call node "node_modules\vite\bin\vite.js" build
if errorlevel 1 (
  echo Reparando dependencias para compilar la interfaz...
  if exist "node_modules" rmdir /s /q "node_modules" 2>nul
  call npm install --include=dev --bin-links=true --no-audit --no-fund
  if not exist "node_modules\electron\dist\electron.exe" (
    if exist "scripts\windows-download-electron.ps1" (
      powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\windows-download-electron.ps1" -ProjectDir "%APP_DIR%"
    )
  )
  call node "node_modules\vite\bin\vite.js" build
  if errorlevel 1 (
    echo [ERROR] Fallo al compilar la interfaz.
    pause
    exit /b 1
  )
)

if exist "node_modules\@firebase\auth\dist\esm\index.js" (
  echo ok>"node_modules\.aenzoria_1_5_2_ready"
)

start "" "node_modules\electron\dist\electron.exe" "."
exit /b 0
