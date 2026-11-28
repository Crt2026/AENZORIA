$ErrorActionPreference = "Continue"
$log = Join-Path $env:TEMP "aenzoria_instalacion.log"
try { Start-Transcript -Path $log -Force | Out-Null } catch {}

function Salir($code) {
    Write-Host ""
    Write-Host "Registro guardado en: $log" -ForegroundColor DarkGray
    try { Stop-Transcript | Out-Null } catch {}
    Read-Host "Presiona Enter para cerrar" | Out-Null
    exit $code
}
function Fallo($msg) {
    Write-Host ""
    Write-Host "ERROR: $msg" -ForegroundColor Red
    Write-Host "Si necesitas ayuda, envia una foto de esta ventana o el archivo: $log" -ForegroundColor Yellow
    Salir 1
}
function Update-Path {
    $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
}
function Test-Py($exe) {
    if (-not $exe) { return $false }
    if (-not (Test-Path $exe)) { return $false }
    $v = & $exe -c "import sys;print('%d.%d' % sys.version_info[:2])" 2>$null
    return ($LASTEXITCODE -eq 0 -and "$v" -match '^3\.(10|11|12|13)$')
}
function Get-Py {
    $c = @()
    if (Get-Command py -ErrorAction SilentlyContinue) {
        foreach ($v in "3.12", "3.13", "3.11", "3.10") {
            $p = & py "-$v" -c "import sys;print(sys.executable)" 2>$null
            if ($LASTEXITCODE -eq 0 -and $p) { $c += "$p".Trim() }
        }
    }
    foreach ($d in "Python312", "Python313", "Python311", "Python310") {
        $c += (Join-Path $env:LOCALAPPDATA "Programs\Python\$d\python.exe")
        $c += (Join-Path $env:ProgramFiles "$d\python.exe")
    }
    $g = Get-Command python -ErrorAction SilentlyContinue
    if ($g -and $g.Source -notlike "*WindowsApps*") { $c += $g.Source }
    foreach ($e in $c) { if (Test-Py $e) { return $e } }
    return $null
}

$src = Split-Path -Parent $MyInvocation.MyCommand.Path
$dst = Join-Path $env:LOCALAPPDATA "AENZORIA"

try {
    Write-Host ""
    Write-Host "=== Instalador de AENZORIA ===" -ForegroundColor Magenta
    Write-Host ""

    if (-not (Test-Path (Join-Path $src "aenzoria.py"))) {
        Fallo "No encuentro aenzoria.py junto al instalador. Extrae TODO el zip (clic derecho > Extraer todo) y vuelve a ejecutar INSTALAR.bat."
    }
    Get-ChildItem $src -File -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue

    Write-Host "[1/6] Buscando Python (version 3.10 a 3.13)..."
    $py = Get-Py
    if (-not $py) {
        if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
            Fallo "No encontre Python ni winget. Instala Python 3.12 desde https://www.python.org/downloads/ (marca 'Add python.exe to PATH') y ejecuta INSTALAR.bat otra vez."
        }
        Write-Host "      Python no esta instalado. Instalando Python 3.12 con winget (puede pedir permiso de administrador)..."
        winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements
        Update-Path
        $py = Get-Py
        if (-not $py) {
            Fallo "No pude instalar Python automaticamente. Instalalo desde https://www.python.org/downloads/ (version 3.12, marca 'Add python.exe to PATH'), cierra esta ventana y ejecuta INSTALAR.bat otra vez."
        }
    }
    Write-Host "      Usando: $py" -ForegroundColor Green

    Write-Host "[2/6] Copiando archivos a $dst ..."
    New-Item -ItemType Directory -Force -Path $dst | Out-Null
    foreach ($f in "aenzoria.py", "aenzoria.ico", "aenzoria_icono.png", "aenzoria_mascota.png", ".env.example", "requirements.txt", "requirements-opcional.txt", "DESINSTALAR.bat", "desinstalar.ps1") {
        $a = Join-Path $src $f
        $b = Join-Path $dst $f
        if ((Test-Path $a) -and ($a -ne $b)) { Copy-Item $a $b -Force }
    }

    Write-Host "[3/6] Creando entorno de Python..."
    $venvDir = Join-Path $dst "venv"
    $venvPy = Join-Path $venvDir "Scripts\python.exe"
    if (Test-Path $venvPy) {
        & $venvPy -c "import sys" 2>$null
        if ($LASTEXITCODE -ne 0) { Remove-Item $venvDir -Recurse -Force -ErrorAction SilentlyContinue }
    }
    if (-not (Test-Path $venvPy)) { & $py -m venv $venvDir }
    if (-not (Test-Path $venvPy)) { Fallo "No se pudo crear el entorno de Python en $venvDir." }

    Write-Host "[4/6] Instalando componentes (puede tardar varios minutos, no cierres la ventana)..."
    & $venvPy -m pip install --upgrade pip --disable-pip-version-check
    $lineas = @()
    $lineas += Get-Content (Join-Path $dst "requirements.txt")
    $lineas += Get-Content (Join-Path $dst "requirements-opcional.txt")
    foreach ($pkg in $lineas) {
        $pkg = "$pkg".Trim()
        if (-not $pkg) { continue }
        Write-Host "      - $pkg"
        & $venvPy -m pip install $pkg --disable-pip-version-check
        if ($LASTEXITCODE -ne 0) {
            if ($pkg -eq "PySide6") { Fallo "No se pudo instalar PySide6 (la interfaz de AENZORIA). Revisa tu internet, tu antivirus y el espacio en disco." }
            Write-Host "        (aviso) no se pudo instalar $pkg; AENZORIA funciona igual, solo sin esa funcion." -ForegroundColor Yellow
        }
    }
    & $venvPy -c "import PySide6.QtWidgets" 2>$null
    if ($LASTEXITCODE -ne 0) { Fallo "PySide6 quedo mal instalado. Borra la carpeta $dst y ejecuta INSTALAR.bat otra vez." }

    Write-Host "[5/6] Creando accesos directos con el icono del gatito..."
    $ws = New-Object -ComObject WScript.Shell
    $pyw = Join-Path $dst "venv\Scripts\pythonw.exe"
    $app = Join-Path $dst "aenzoria.py"
    $targets = @(
        (Join-Path ([Environment]::GetFolderPath("Desktop")) "AENZORIA.lnk"),
        (Join-Path ([Environment]::GetFolderPath("Programs")) "AENZORIA.lnk")
    )
    foreach ($t in $targets) {
        try {
            $l = $ws.CreateShortcut($t)
            $l.TargetPath = $pyw
            $l.Arguments = '"' + $app + '"'
            $l.WorkingDirectory = $dst
            $l.IconLocation = (Join-Path $dst "aenzoria.ico")
            $l.Description = "AENZORIA - asistente de IA"
            $l.Save()
        } catch { Write-Host "      (aviso) no pude crear el acceso directo $t" -ForegroundColor Yellow }
    }

    Write-Host "[6/6] Abriendo AENZORIA..."
    $proc = Start-Process $pyw -ArgumentList ('"' + $app + '"') -WorkingDirectory $dst -PassThru
    Start-Sleep -Seconds 6
    if ($proc.HasExited) {
        $applog = Join-Path $env:USERPROFILE ".aenzoria\aenzoria.log"
        Write-Host ""
        Write-Host "AENZORIA se cerro al iniciar. Detalle del error:" -ForegroundColor Red
        if (Test-Path $applog) { Get-Content $applog -Tail 25 }
        Fallo "La aplicacion no pudo iniciar (mira el detalle de arriba)."
    }

    Write-Host ""
    Write-Host "Listo. AENZORIA quedo instalada en $dst" -ForegroundColor Green
    Write-Host "Tienes un acceso directo en el escritorio y en el menu Inicio." -ForegroundColor Green
    Write-Host "Primer paso: abre Ajustes y pega claves en Ask AENZORIA (Gemini), General > Cuenta de Google y Music and lyrics (Spotify)." -ForegroundColor Cyan
    Write-Host "Opcional: copia .env.example a .env en $dst o en %USERPROFILE%\.aenzoria y pega tus claves." -ForegroundColor Cyan
}
catch {
    Fallo $_.Exception.Message
}
Salir 0
