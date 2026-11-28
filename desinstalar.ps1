$dst = Join-Path $env:LOCALAPPDATA "AENZORIA"
Write-Host ""
Write-Host "=== Desinstalar AENZORIA ===" -ForegroundColor Magenta
Get-Process pythonw -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$dst*" } | Stop-Process -Force
Remove-Item (Join-Path ([Environment]::GetFolderPath("Desktop")) "AENZORIA.lnk") -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path ([Environment]::GetFolderPath("Programs")) "AENZORIA.lnk") -Force -ErrorAction SilentlyContinue
Remove-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Name "AENZORIA" -ErrorAction SilentlyContinue
Start-Sleep -Seconds 1
Remove-Item $dst -Recurse -Force -ErrorAction SilentlyContinue
$r = Read-Host "Borrar tambien tus ajustes, claves, tokens, tareas y datos guardados? (s/n)"
if ($r -match "^[sS]") { Remove-Item (Join-Path $env:USERPROFILE ".aenzoria") -Recurse -Force -ErrorAction SilentlyContinue }
Write-Host "AENZORIA fue desinstalada." -ForegroundColor Green
Read-Host "Presiona Enter para cerrar" | Out-Null
