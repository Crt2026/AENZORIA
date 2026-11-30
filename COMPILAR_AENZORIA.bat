@echo off
cd /d "%~dp0"
title AENZORIA 1.5.2 - Compilador Windows

echo ============================================================
echo   AENZORIA 1.5.2 - Generador de AENZORIASetup.exe
echo ============================================================
echo Carpeta del proyecto: %CD%
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado. Descargalo desde https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
  echo [1/2] Instalando dependencias...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo Reintentando instalacion con --legacy-peer-deps...
    call npm install --legacy-peer-deps --no-audit --no-fund
    if errorlevel 1 (
      echo [ERROR] Fallo npm install.
      pause
      exit /b 1
    )
  )
) else (
  echo [1/2] Dependencias verificadas en node_modules.
)

echo.
echo [2/2] Compilando AENZORIASetup.exe, ZIP y SHA-256...
call npm run release:win
if errorlevel 1 (
  echo [ERROR] Fallo al generar el instalador.
  pause
  exit /b 1
)

echo.
echo ============================================================
echo   LISTO! Archivos generados en "release\":
echo   - release\AENZORIASetup.exe
echo   - release\AENZORIA-1.5.2-win.zip
echo   - release\SHA256.txt
echo ============================================================
explorer "%CD%\release"
pause
