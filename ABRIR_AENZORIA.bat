@echo off
cd /d "%~dp0"
title AENZORIA 1.5.2 - Iniciar en Windows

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

if not exist "node_modules\electron\cli.js" (
  echo [1/3] Instalando dependencias por primera vez...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    call npm install --legacy-peer-deps --no-audit --no-fund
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
    node "node_modules\electron\install.js"
  )
)

echo [3/3] Preparando interfaz y abriendo AENZORIA...
call npm run build
if errorlevel 1 (
  echo [ERROR] Fallo al compilar la interfaz.
  pause
  exit /b 1
)

start "" "node_modules\electron\dist\electron.exe" "."
exit /b 0
