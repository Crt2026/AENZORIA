@echo off
setlocal EnableExtensions
title AENZORIA 1.5.2 - Instalador Oficial de Windows

set "SRC_DIR=%~dp0"
if "%SRC_DIR:~-1%"=="\" set "SRC_DIR=%SRC_DIR:~0,-1%"
cd /d "%SRC_DIR%"

set "ELECTRON_SKIP_BINARY_DOWNLOAD="
set "ELECTRON_OVERRIDE_DIST_PATH="
set "npm_config_ignore_scripts="
set "NODE_ENV="
set "npm_config_production="
set "npm_config_omit="
set "CSC_IDENTITY_AUTO_DISCOVERY=false"
set "INSTALL_DIR=%LOCALAPPDATA%\AENZORIA"

echo ============================================================
echo   AENZORIA 1.5.2 - Instalador Oficial para Windows 11
echo ============================================================
echo.

if not exist "%SRC_DIR%\package.json" (
  echo [ERROR] No se encontro package.json en esta carpeta.
  echo Si abriste el .bat dentro del archivo .zip sin descomprimirlo,
  echo primero extrae toda la carpeta del .zip y vuelve a ejecutarlo.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado. Descargalo desde https://nodejs.org/
  pause
  exit /b 1
)

echo [1/5] Cerrando instancias previas de AENZORIA...
taskkill /F /IM "AENZORIA.exe" /T >nul 2>nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*AENZORIA*' } | Stop-Process -Force -ErrorAction SilentlyContinue"

echo [2/5] Copiando archivos en "%INSTALL_DIR%"...
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"
if /i not "%SRC_DIR%"=="%INSTALL_DIR%" (
  robocopy "%SRC_DIR%" "%INSTALL_DIR%" /E /R:1 /W:1 /XD node_modules dist release .git .aistudio /NFL /NDL /NJH /NJS /NC /NS /NP >nul
  if errorlevel 8 (
    echo [ERROR] No se pudieron copiar los archivos a "%INSTALL_DIR%".
    pause
    exit /b 1
  )
)

cd /d "%INSTALL_DIR%"
if not exist "package.json" (
  echo [ERROR] Faltan archivos del proyecto en "%INSTALL_DIR%".
  pause
  exit /b 1
)

echo [3/5] Instalando dependencias y motor Electron...
set "NEED_NPM_INSTALL=0"
if not exist "node_modules\.aenzoria_1_5_2_ready" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\electron\cli.js" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\electron-updater\package.json" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\vite\bin\vite.js" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\.bin\vite.cmd" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\archiver\package.json" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\@tailwindcss\vite\package.json" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\firebase\auth\dist\esm\index.esm.js" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\@firebase\auth\dist\esm\index.js" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\@firebase\app\package.json" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\@google\genai\package.json" set "NEED_NPM_INSTALL=1"
if not exist "node_modules\msedge-tts\package.json" set "NEED_NPM_INSTALL=1"

if "%NEED_NPM_INSTALL%"=="1" (
  if not exist "node_modules\@firebase\auth\dist\esm\index.js" (
    if exist "node_modules\firebase" rmdir /s /q "node_modules\firebase" 2>nul
    if exist "node_modules\@firebase" rmdir /s /q "node_modules\@firebase" 2>nul
  )
  call npm install --include=dev --bin-links=true --no-audit --no-fund
  if errorlevel 1 (
    call npm install --include=dev --bin-links=true --legacy-peer-deps --no-audit --no-fund
    if errorlevel 1 (
      echo [ERROR] Fallo la instalacion de dependencias.
      pause
      exit /b 1
    )
  )
)

if not exist "node_modules\@firebase\auth\dist\esm\index.js" (
  echo Reparando paquetes de Firebase y Vite...
  if exist "node_modules\firebase" rmdir /s /q "node_modules\firebase" 2>nul
  if exist "node_modules\@firebase" rmdir /s /q "node_modules\@firebase" 2>nul
  call npm install --include=dev --bin-links=true --force --no-audit --no-fund
)

if not exist "node_modules\vite\bin\vite.js" (
  echo Reinstalando Vite y dependencias necesarias...
  call npm install --include=dev --bin-links=true --legacy-peer-deps --no-audit --no-fund
)

if not exist "node_modules\electron\dist\electron.exe" (
  if exist "node_modules\electron\install.js" (
    call node "node_modules\electron\install.js"
  )
)

if not exist "node_modules\electron\dist\electron.exe" (
  echo Descargando motor Electron para Windows...
  if exist "scripts\windows-download-electron.ps1" (
    powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\windows-download-electron.ps1" -ProjectDir "%INSTALL_DIR%"
  )
)

if not exist "node_modules\electron\dist\electron.exe" (
  echo [ERROR] No se encontro node_modules\electron\dist\electron.exe.
  echo Revisa tu conexion a internet o Windows Defender.
  pause
  exit /b 1
)

echo [4/5] Compilando interfaz de AENZORIA...
call node "node_modules\vite\bin\vite.js" build
if errorlevel 1 (
  echo.
  echo Detectado modulo incompleto en node_modules. Reinstalando dependencias limpias...
  if exist "node_modules" rmdir /s /q "node_modules" 2>nul
  call npm install --include=dev --bin-links=true --no-audit --no-fund
  if errorlevel 1 (
    call npm install --include=dev --bin-links=true --legacy-peer-deps --no-audit --no-fund
  )
  if not exist "node_modules\electron\dist\electron.exe" (
    if exist "node_modules\electron\install.js" call node "node_modules\electron\install.js"
    if not exist "node_modules\electron\dist\electron.exe" (
      if exist "scripts\windows-download-electron.ps1" (
        powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\windows-download-electron.ps1" -ProjectDir "%INSTALL_DIR%"
      )
    )
  )
  call node "node_modules\vite\bin\vite.js" build
  if errorlevel 1 (
    echo [ERROR] No se pudo compilar la interfaz.
    pause
    exit /b 1
  )
)

if exist "node_modules\@firebase\auth\dist\esm\index.js" (
  echo ok>"node_modules\.aenzoria_1_5_2_ready"
)

echo [5/5] Creando accesos directos y registro de Windows 11...
if exist "scripts\windows-install-shortcuts.ps1" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\windows-install-shortcuts.ps1" -InstallDir "%INSTALL_DIR%"
)

if /i "%~1"=="--exe" (
  echo Generando instalador AENZORIA-Setup-1.5.2.exe...
  call node "scripts\package-release.js"
  if exist "release\AENZORIA-Setup-1.5.2.exe" (
    start "" "release\AENZORIA-Setup-1.5.2.exe"
    exit /b 0
  )
)

echo.
echo ============================================================
echo   AENZORIA 1.5.2 instalado correctamente!
echo   - Acceso directo creado en Escritorio y Menu Inicio
echo   - Registrado en Configuracion ^> Aplicaciones instaladas
echo   - Desinstalador: Configuracion de Windows o DESINSTALAR_AENZORIA.bat
echo   - Si deseas compilar AENZORIA-Setup-1.5.2.exe: ejecuta COMPILAR_AENZORIA.bat
echo ============================================================
echo.
start "" "%INSTALL_DIR%\node_modules\electron\dist\electron.exe" "."
pause
exit /b 0
