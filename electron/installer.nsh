!macro customInstall
  ; Cerrar instancias previas limpiamente antes de sobrescribir archivos
  nsExec::ExecToLog 'taskkill /F /IM "AENZORIA.exe" /T'
!macroend

!macro customUnInstall
  ; 1. Cerrar procesos activos de AENZORIA / Electron asociados
  nsExec::ExecToLog 'taskkill /F /IM "AENZORIA.exe" /T'
  nsExec::ExecToLog 'powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -like ''*AENZORIA*'' } | Stop-Process -Force -ErrorAction SilentlyContinue"'

  ; 2. Eliminar claves de inicio automatico y acceso directo en Startup
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.aenzoria"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "AENZORIA"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.crt2026.aenzoria"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.AENZORIA"
  Delete "$SMSTARTUP\AENZORIA.lnk"

  ; 3. Eliminar accesos directos del Escritorio y Menu Inicio
  Delete "$DESKTOP\AENZORIA.lnk"
  Delete "$SMPROGRAMS\AENZORIA.lnk"
  Delete "$SMPROGRAMS\Desinstalar AENZORIA.lnk"
  RMDir /r "$SMPROGRAMS\AENZORIA"

  ; 4. Eliminar entradas de registro de aplicaciones instaladas
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AENZORIA"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\com.crt2026.aenzoria"

  ; 5. Eliminar carpetas de instalacion, datos locales, cache y actualizador
  RMDir /r "$APPDATA\AENZORIA"
  RMDir /r "$APPDATA\aenzoria"
  RMDir /r "$LOCALAPPDATA\aenzoria-updater"
  RMDir /r "$LOCALAPPDATA\AENZORIA"
  RMDir /r "$INSTDIR"
!macroend
