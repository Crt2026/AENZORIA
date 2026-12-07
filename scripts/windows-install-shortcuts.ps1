param(
  [Parameter(Mandatory = $true)]
  [string]$InstallDir,
  [switch]$AutoLaunch
)

$ErrorActionPreference = 'Stop'

$png = Join-Path $InstallDir 'public\assets\aenzoria_icono.png'
$ico = Join-Path $InstallDir 'aenzoria.ico'

if (Test-Path $png) {
  try {
    Add-Type -AssemblyName System.Drawing
    $src = [System.Drawing.Image]::FromFile($png)
    $bmp = New-Object System.Drawing.Bitmap(256, 256)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($src, 0, 0, 256, 256)
    $g.Dispose()
    $src.Dispose()

    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    $pngBytes = $ms.ToArray()
    $ms.Dispose()

    $fs = [System.IO.File]::Open($ico, [System.IO.FileMode]::Create)
    $bw = New-Object System.IO.BinaryWriter($fs)
    $bw.Write([uint16]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]1)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]32)
    $bw.Write([uint32]$pngBytes.Length)
    $bw.Write([uint32]22)
    $bw.Write($pngBytes)
    $bw.Close()
    $fs.Close()
  } catch {
    Write-Warning "No se pudo generar aenzoria.ico: $($_.Exception.Message)"
  }
}

$ws = New-Object -ComObject WScript.Shell
$exe = Join-Path $InstallDir 'node_modules\electron\dist\electron.exe'
$desk = [Environment]::GetFolderPath('Desktop')
$startMenu = [Environment]::GetFolderPath('Programs')
$startupDir = [Environment]::GetFolderPath('Startup')

foreach ($dir in @($desk, $startMenu)) {
  if ([string]::IsNullOrWhiteSpace($dir)) { continue }
  $sc = $ws.CreateShortcut((Join-Path $dir 'AENZORIA.lnk'))
  $sc.TargetPath = $exe
  $sc.Arguments = '.'
  $sc.WorkingDirectory = $InstallDir
  $sc.Description = 'AENZORIA 1.5.2 - Asistente flotante de escritorio'
  if (Test-Path $ico) {
    $sc.IconLocation = "$ico,0"
  } else {
    $sc.IconLocation = "$exe,0"
  }
  $sc.Save()
}

if (-not [string]::IsNullOrWhiteSpace($startMenu)) {
  $uninstSc = $ws.CreateShortcut((Join-Path $startMenu 'Desinstalar AENZORIA.lnk'))
  $uninstSc.TargetPath = Join-Path $InstallDir 'DESINSTALAR_AENZORIA.bat'
  $uninstSc.WorkingDirectory = $InstallDir
  $uninstSc.Description = 'Desinstalar AENZORIA 1.5.2 completamente de Windows'
  if (Test-Path $ico) { $uninstSc.IconLocation = "$ico,0" }
  $uninstSc.Save()
}

if ($AutoLaunch -and (Test-Path $exe)) {
  $runKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
  New-Item -Path $runKey -Force | Out-Null
  Set-ItemProperty -Path $runKey -Name 'AENZORIA' -Value ('"' + $exe + '" "' + $InstallDir + '"')
  if (-not [string]::IsNullOrWhiteSpace($startupDir)) {
    $stSc = $ws.CreateShortcut((Join-Path $startupDir 'AENZORIA.lnk'))
    $stSc.TargetPath = $exe
    $stSc.Arguments = '.'
    $stSc.WorkingDirectory = $InstallDir
    if (Test-Path $ico) { $stSc.IconLocation = "$ico,0" }
    $stSc.Save()
  }
}

$sizeKb = 280000
try {
  $bytes = (Get-ChildItem -Path $InstallDir -Recurse -File -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
  if ($bytes -gt 0) {
    $sizeKb = [int][math]::Max(1024, [math]::Round($bytes / 1024))
  }
} catch {}

$uninstBat = Join-Path $InstallDir 'DESINSTALAR_AENZORIA.bat'
$regPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\AENZORIA'
New-Item -Path $regPath -Force | Out-Null
Set-ItemProperty -Path $regPath -Name 'DisplayName' -Value 'AENZORIA 1.5.2'
Set-ItemProperty -Path $regPath -Name 'DisplayVersion' -Value '1.5.2'
Set-ItemProperty -Path $regPath -Name 'Publisher' -Value 'Crt2026'
Set-ItemProperty -Path $regPath -Name 'URLInfoAbout' -Value 'https://github.com/Crt2026/AENZORIA'
Set-ItemProperty -Path $regPath -Name 'InstallLocation' -Value $InstallDir
Set-ItemProperty -Path $regPath -Name 'UninstallString' -Value ('cmd.exe /c "' + $uninstBat + '"')
Set-ItemProperty -Path $regPath -Name 'QuietUninstallString' -Value ('cmd.exe /c "' + $uninstBat + '" --silent')
if (Test-Path $ico) {
  Set-ItemProperty -Path $regPath -Name 'DisplayIcon' -Value $ico
}
Set-ItemProperty -Path $regPath -Name 'EstimatedSize' -Value $sizeKb -Type DWord
Set-ItemProperty -Path $regPath -Name 'NoModify' -Value 1 -Type DWord
Set-ItemProperty -Path $regPath -Name 'NoRepair' -Value 1 -Type DWord
