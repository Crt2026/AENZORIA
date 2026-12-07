import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function runStep(cmd, args, label, allowFail = false) {
  console.log(`\n▶ ${label}...`);
  const res = spawnSync(cmd, args, {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(cmd),
  });
  if (res.error) {
    if (allowFail) return false;
    throw res.error;
  }
  if (res.status !== 0) {
    if (allowFail) return false;
    throw new Error(`${label} falló con código ${res.status}`);
  }
  return true;
}

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function ensureDependencies() {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const viteCli = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  const builderCli = path.join(
    ROOT_DIR,
    'node_modules',
    'electron-builder',
    'cli.js'
  );

  if (!fs.existsSync(viteCli) || !fs.existsSync(builderCli)) {
    const ok = runStep(
      npmCmd,
      ['install', '--no-audit', '--no-fund'],
      'Instalando dependencias faltantes (npm install)',
      true
    );
    if (!ok) {
      runStep(
        npmCmd,
        ['install', '--legacy-peer-deps', '--no-audit', '--no-fund'],
        'Reinstalando dependencias (--legacy-peer-deps)'
      );
    }
  }

  // Ensure Electron binary was downloaded even if npm allowScripts skipped postinstall
  if (process.platform === 'win32') {
    delete process.env.ELECTRON_SKIP_BINARY_DOWNLOAD;
    delete process.env.ELECTRON_OVERRIDE_DIST_PATH;
    const electronExe = path.join(
      ROOT_DIR,
      'node_modules',
      'electron',
      'dist',
      'electron.exe'
    );
    const electronInstall = path.join(
      ROOT_DIR,
      'node_modules',
      'electron',
      'install.js'
    );
    if (!fs.existsSync(electronExe) && fs.existsSync(electronInstall)) {
      runStep(
        process.execPath,
        [electronInstall],
        'Descargando binario de Electron para Windows',
        true
      );
      if (!fs.existsSync(electronExe)) {
        runStep(
          'powershell.exe',
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-Command',
            "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $pkg=Get-Content 'node_modules\\electron\\package.json' -Raw | ConvertFrom-Json; $v=$pkg.version; $arch=if([Environment]::Is64BitOperatingSystem){'win32-x64'}else{'win32-ia32'}; $url=\"https://github.com/electron/electron/releases/download/v$v/electron-v$v-$arch.zip\"; $zip=Join-Path $env:TEMP \"electron-v$v-$arch.zip\"; Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing; $dest='node_modules\\electron\\dist'; New-Item -ItemType Directory -Force -Path $dest | Out-Null; Expand-Archive -Path $zip -DestinationPath $dest -Force; Set-Content -Path 'node_modules\\electron\\path.txt' -Value 'electron.exe' -NoNewline -Encoding ASCII; Remove-Item $zip -Force -ErrorAction SilentlyContinue",
          ],
          'Descarga directa de Electron via PowerShell'
        );
      }
    }
  }
}

async function main() {
  const pkgPath = path.join(ROOT_DIR, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
  const version = String(pkg.version || '1.5.2');

  const releaseDir = path.join(ROOT_DIR, 'release');
  const installerName = `AENZORIA-Setup-${version}.exe`;
  const installerPath = path.join(releaseDir, installerName);
  const zipName = `AENZORIA-${version}-win.zip`;
  const zipPath = path.join(releaseDir, zipName);
  const shaTxtPath = path.join(releaseDir, 'SHA256.txt');
  const releaseMetaPath = path.join(releaseDir, 'release-info.json');

  ensureDependencies();

  // Remove legacy .js files if extracted over an older folder
  for (const legacy of ['main.js', 'preload.js']) {
    const legacyPath = path.join(ROOT_DIR, 'electron', legacy);
    if (fs.existsSync(legacyPath)) {
      fs.unlinkSync(legacyPath);
    }
  }

  // Clean previous installer artifacts so a fresh build is always generated
  if (fs.existsSync(releaseDir)) {
    for (const entry of [
      'win-unpacked',
      installerName,
      zipName,
      'SHA256.txt',
      'release-info.json',
    ]) {
      const target = path.join(releaseDir, entry);
      if (fs.existsSync(target)) {
        fs.rmSync(target, { recursive: true, force: true });
      }
    }
  }

  const viteCli = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  const builderCli = path.join(
    ROOT_DIR,
    'node_modules',
    'electron-builder',
    'cli.js'
  );

  // Close running AENZORIA instances before packaging on Windows
  if (process.platform === 'win32') {
    process.env.CSC_IDENTITY_AUTO_DISCOVERY = 'false';
    runStep(
      'powershell.exe',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        "Get-Process AENZORIA,electron -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -eq 'AENZORIA' -or $_.Path -like '*AENZORIA*' } | Stop-Process -Force -ErrorAction SilentlyContinue",
      ],
      'Cerrando instancias previas de AENZORIA',
      true
    );
  }

  // 1. Build frontend & package Windows NSIS installer (release/AENZORIA-Setup-<version>.exe)
  console.log(`\n▶ Entrypoint Electron: ${pkg.main}`);
  runStep(
    process.execPath,
    [viteCli, 'build'],
    'Compilando aplicación web (Vite)'
  );
  runStep(
    process.execPath,
    [builderCli, '--win', 'nsis', '--x64', '--publish', 'never'],
    `Generando instalador de Windows (${installerName})`
  );

  if (!fs.existsSync(installerPath)) {
    throw new Error(
      `No se encontró el instalador esperado en: ${installerPath}`
    );
  }

  // 2. Compute exact SHA-256 of AENZORIASetup.exe (the executable inside the ZIP)
  console.log(`\n▶ Calculando SHA-256 de ${installerName}...`);
  const sha256 = await sha256File(installerPath);
  const installerStats = fs.statSync(installerPath);

  // 3. Compress AENZORIASetup.exe into release/AENZORIA-<version>-win.zip
  console.log(`▶ Comprimiendo ${installerName} -> release/${zipName}...`);
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }

  if (process.platform === 'win32') {
    const escapedSrc = installerPath.replace(/'/g, "''");
    const escapedDst = zipPath.replace(/'/g, "''");
    execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `Compress-Archive -LiteralPath '${escapedSrc}' -DestinationPath '${escapedDst}' -CompressionLevel Optimal -Force`,
      ],
      { cwd: ROOT_DIR, stdio: 'inherit' }
    );
  } else {
    execFileSync('zip', ['-j', '-9', zipPath, installerPath], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });
  }

  const zipStats = fs.statSync(zipPath);
  const builtAt = new Date().toISOString();

  // 4. Write release/SHA256.txt & release/release-info.json
  const shaBanner = `SHA-256 de ${installerName} — AENZORIA ${version} (dentro del archivo ZIP):\n${sha256}\n\nArchivo ZIP: ${zipName}\nTamaño instalador: ${(
    installerStats.size /
    (1024 * 1024)
  ).toFixed(2)} MB\nTamaño ZIP: ${(zipStats.size / (1024 * 1024)).toFixed(
    2
  )} MB\nFecha: ${builtAt}\n`;

  fs.writeFileSync(shaTxtPath, shaBanner, 'utf-8');
  fs.writeFileSync(
    releaseMetaPath,
    JSON.stringify(
      {
        app: 'AENZORIA',
        version,
        installerName,
        zipName,
        sha256,
        installerBytes: installerStats.size,
        zipBytes: zipStats.size,
        builtAt,
      },
      null,
      2
    ),
    'utf-8'
  );

  console.log('\n============================================================');
  console.log(`AENZORIA ${version} — Release Windows generado correctamente`);
  console.log(`Instalador : release/${installerName}`);
  console.log(`Paquete ZIP: release/${zipName}`);
  console.log(`Hash TXT   : release/SHA256.txt`);
  console.log('------------------------------------------------------------');
  console.log(
    `SHA-256 de ${installerName} — AENZORIA ${version} (dentro del archivo ZIP):`
  );
  console.log(sha256);
  console.log('============================================================\n');
}

main().catch((err) => {
  console.error('\n✖ Error generando release Windows:', err.message || err);
  process.exit(1);
});
