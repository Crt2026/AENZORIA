$ErrorActionPreference = 'SilentlyContinue'

# 1. Cerrar procesos activos de AENZORIA y Electron asociados
Get-Process AENZORIA -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Get-Process electron -ErrorAction SilentlyContinue |
  Where-Object { $_.Path -like '*AENZORIA*' } |
  Stop-Process -Force -ErrorAction SilentlyContinue

Start-Sleep -Milliseconds 400

# 2. Eliminar inicio automatico del Registro y carpeta Startup
$runKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
foreach ($val in @('electron.app.aenzoria', 'electron.app.AENZORIA', 'AENZORIA', 'com.crt2026.aenzoria')) {
  Remove-ItemProperty -Path $runKey -Name $val -Force -ErrorAction SilentlyContinue
}

$startupDir = [Environment]::GetFolderPath('Startup')
if ($startupDir) {
  Remove-Item (Join-Path $startupDir 'AENZORIA.lnk') -Force -ErrorAction SilentlyContinue
}

# 3. Eliminar accesos directos del Escritorio y Menu Inicio
$desk = [Environment]::GetFolderPath('Desktop')
$startMenu = [Environment]::GetFolderPath('Programs')
$publicDesk = [Environment]::GetFolderPath('CommonDesktopDirectory')
$publicStart = [Environment]::GetFolderPath('CommonPrograms')

foreach ($d in @($desk, $publicDesk, $startMenu, $publicStart)) {
  if ([string]::IsNullOrWhiteSpace($d)) { continue }
  Remove-Item (Join-Path $d 'AENZORIA.lnk') -Force -ErrorAction SilentlyContinue
  Remove-Item (Join-Path $d 'Desinstalar AENZORIA.lnk') -Force -ErrorAction SilentlyContinue
  $sub = Join-Path $d 'AENZORIA'
  if (Test-Path $sub) { Remove-Item $sub -Recurse -Force -ErrorAction SilentlyContinue }
}

# 4. Eliminar entradas de Aplicaciones Instaladas del Registro
foreach ($reg in @(
  'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\AENZORIA',
  'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\com.crt2026.aenzoria'
)) {
  if (Test-Path $reg) { Remove-Item $reg -Recurse -Force -ErrorAction SilentlyContinue }
}

# 5. Eliminar carpetas de datos de usuario, cache y actualizador
foreach ($dir in @(
  (Join-Path $env:APPDATA 'aenzoria'),
  (Join-Path $env:APPDATA 'AENZORIA'),
  (Join-Path $env:LOCALAPPDATA 'aenzoria-updater'),
  (Join-Path $env:LOCALAPPDATA 'Programs\AENZORIA')
)) {
  if ($dir -and (Test-Path $dir)) {
    Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
  }
}

$pfDir = Join-Path $env:ProgramFiles 'AENZORIA'
if ($pfDir -and (Test-Path $pfDir)) {
  Remove-Item $pfDir -Recurse -Force -ErrorAction SilentlyContinue
}
