$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut("$([Environment]::GetFolderPath('Desktop'))\AENZORIA.lnk")
$exe = Join-Path $dir "dist\AENZORIA.exe"
if (Test-Path $exe) { $lnk.TargetPath = $exe }
else { $lnk.TargetPath = (Get-Command pythonw).Source; $lnk.Arguments = '"' + (Join-Path $dir "aenzoria.py") + '"' }
$lnk.WorkingDirectory = $dir
$lnk.IconLocation = (Join-Path $dir "aenzoria.ico")
$lnk.Description = "AENZORIA - asistente de IA"
$lnk.Save()
Write-Host "Acceso directo creado en el escritorio."
