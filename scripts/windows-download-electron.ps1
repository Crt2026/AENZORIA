param(
  [string]$ProjectDir = (Get-Location).Path
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$pkgJsonPath = Join-Path $ProjectDir 'node_modules\electron\package.json'
if (-not (Test-Path $pkgJsonPath)) {
  throw "No se encontro $pkgJsonPath"
}

$pkg = Get-Content $pkgJsonPath -Raw | ConvertFrom-Json
$v = $pkg.version
$arch = if ([Environment]::Is64BitOperatingSystem) { 'win32-x64' } else { 'win32-ia32' }
$url = "https://github.com/electron/electron/releases/download/v$v/electron-v$v-$arch.zip"
$zip = Join-Path $env:TEMP "electron-v$v-$arch.zip"
$dest = Join-Path $ProjectDir 'node_modules\electron\dist'

Write-Host "Descargando Electron v$v ($arch)..."
Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Expand-Archive -Path $zip -DestinationPath $dest -Force
Set-Content -Path (Join-Path $ProjectDir 'node_modules\electron\path.txt') -Value 'electron.exe' -NoNewline -Encoding ASCII
Remove-Item $zip -Force -ErrorAction SilentlyContinue
