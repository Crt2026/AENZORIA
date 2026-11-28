[Setup]
AppName=AENZORIA
AppVersion=1.3.1
DefaultDirName={autopf}\AENZORIA
DefaultGroupName=AENZORIA
OutputBaseFilename=Instalar_AENZORIA
SetupIconFile=aenzoria.ico
UninstallDisplayIcon={app}\AENZORIA.exe
Compression=lzma
[Files]
Source: "dist\AENZORIA.exe"; DestDir: "{app}"
Source: "aenzoria.ico"; DestDir: "{app}"
Source: ".env.example"; DestDir: "{app}"; Flags: onlyifdoesntexist
[Icons]
Name: "{group}\AENZORIA"; Filename: "{app}\AENZORIA.exe"; IconFilename: "{app}\aenzoria.ico"
Name: "{autodesktop}\AENZORIA"; Filename: "{app}\AENZORIA.exe"; IconFilename: "{app}\aenzoria.ico"
[Run]
Filename: "{app}\AENZORIA.exe"; Description: "Abrir AENZORIA"; Flags: postinstall nowait
