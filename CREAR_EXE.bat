@echo off

cd /d "%~dp0"

echo Instalando dependencias...

python -m pip install -r requirements.txt pyinstaller

echo Creando AENZORIA.exe con el icono del gatito...

python -m PyInstaller --noconsole --onefile --name AENZORIA --icon aenzoria.ico --add-data "aenzoria_mascota.png;." --add-data "aenzoria_icono.png;." --add-data ".env.example;." --collect-submodules pycaw --collect-submodules comtypes --collect-submodules winsdk aenzoria.py

echo.

echo Listo: dist\AENZORIA.exe

echo Para un instalador con desinstalador: abre instalador.iss con Inno Setup y presiona Compilar.

pause

