import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Monitor,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

interface ReleaseInfo {
  app: string;
  version: string;
  installerName: string;
  zipName: string;
  downloadUrl: string;
  available: boolean;
  sha256: string | null;
  installerBytes: number | null;
  zipBytes: number | null;
  builtAt: string | null;
}

function detectWindows64(): { isWindows: boolean; is64Bit: boolean; label: string } {
  if (typeof navigator === 'undefined') {
    return { isWindows: true, is64Bit: true, label: 'Windows 10/11 (64-bit)' };
  }
  const ua = navigator.userAgent || '';
  const navUad = (
    navigator as Navigator & {
      userAgentData?: { platform?: string };
    }
  ).userAgentData;
  const platformStr = navUad?.platform || navigator.platform || ua;
  const isWindows = /Win/i.test(platformStr) || /Windows/i.test(ua);
  const is64Bit = /Win64|x64|WOW64|x86_64/i.test(ua) || isWindows;

  if (isWindows && is64Bit) {
    return {
      isWindows: true,
      is64Bit: true,
      label: 'Detectado: Windows 10/11 64-bit compatible',
    };
  }
  if (isWindows) {
    return {
      isWindows: true,
      is64Bit: false,
      label: 'Windows detectado · Requiere 64-bit',
    };
  }
  return {
    isWindows: false,
    is64Bit: false,
    label: 'Paquete oficial para Windows 10/11 (64-bit)',
  };
}

export const DownloadSection: React.FC<{ accent?: string }> = ({
  accent = '#7c5cff',
}) => {
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [copied, setCopied] = useState(false);
  const [buildHint, setBuildHint] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const osInfo = detectWindows64();

  useEffect(() => {
    let active = true;
    fetch('/api/release')
      .then((r) => r.json())
      .then((data: ReleaseInfo) => {
        if (active) setRelease(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const version = release?.version || '1.5.2';
  const sha256 = release?.sha256 || '';
  const zipMb =
    release?.zipBytes && release.zipBytes > 0
      ? `${(release.zipBytes / (1024 * 1024)).toFixed(1)} MB`
      : null;

  const handleCopyHash = () => {
    if (!sha256) return;
    navigator.clipboard
      ?.writeText(sha256)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  const triggerBlobDownload = async (url: string, filename: string) => {
    setDownloadingZip(true);
    setDownloadError(null);
    try {
      const resp = await fetch(url);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
    } catch {
      setDownloadError('No se pudo iniciar la descarga del archivo .zip.');
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <section
      id="download-official"
      className="rounded-2xl bg-[#0e0f17] border border-white/10 p-6 space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src="assets/aenzoria_icono.png"
            alt="AENZORIA"
            className="w-12 h-12 rounded-xl object-contain shrink-0 drop-shadow-[0_4px_14px_rgba(56,189,248,0.35)]"
          />
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg font-display font-bold text-white">
                Descarga Oficial · AENZORIA {version}
              </h2>
              <span className="text-[11px] font-mono-tabular px-2 py-0.5 rounded-md bg-white/8 text-zinc-300">
                AENZORIASetup.exe
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Instalador oficial para escritorio Windows con accesos directos,
              actualización limpia e icono de mascota neón.
            </p>
          </div>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border self-start md:self-auto ${
            osInfo.isWindows && osInfo.is64Bit
              ? 'bg-sky-500/10 border-sky-400/30 text-sky-300'
              : 'bg-white/6 border-white/10 text-zinc-300'
          }`}
        >
          <Monitor className="w-3.5 h-3.5 shrink-0" />
          <span>{osInfo.label}</span>
        </div>
      </div>

      {/* Primary Download CTA + Real Project ZIP Download */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={downloadingZip}
          onClick={() => {
            if (release?.available) {
              triggerBlobDownload(
                release.downloadUrl || '/download/AENZORIA-1.5.2-win.zip',
                `AENZORIA-${version}-win.zip`
              );
              return;
            }
            setBuildHint(true);
            triggerBlobDownload(
              '/download/AENZORIA-1.5.2-proyecto.zip',
              `AENZORIA-${version}-proyecto.zip`
            );
          }}
          className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl text-sm font-display font-bold text-white shadow-lg transition-all hover:brightness-110 active:scale-[0.97] cursor-pointer disabled:opacity-60 whitespace-nowrap"
          style={{
            background: `linear-gradient(135deg, #38bdf8 0%, ${accent} 100%)`,
          }}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>
            {downloadingZip
              ? 'Preparando descarga para PC…'
              : release?.available
              ? `Descargar AENZORIA ${version} (.zip)`
              : `Descargar AENZORIA ${version} para PC (.zip)`}
          </span>
        </button>

        {!release?.available && (
          <a
            href="/download/AENZORIA-1.5.2-proyecto.zip"
            download="AENZORIA-1.5.2-proyecto.zip"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/16 border border-white/12 text-white transition-colors whitespace-nowrap"
          >
            <FolderArchive className="w-4 h-4 text-sky-300 shrink-0" />
            <span>Descarga directa (.zip)</span>
          </a>
        )}

        <a
          href="/download"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium bg-white/6 hover:bg-white/12 text-zinc-200 transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Página /download</span>
        </a>

        <span className="text-xs text-zinc-400">
          {zipMb
            ? `AENZORIA-${version}-win.zip (${zipMb}) · Contiene AENZORIASetup.exe`
            : 'Paquete completo Windows 10/11 (64-bit) con ABRIR_AENZORIA.bat y COMPILAR_AENZORIA.bat'}
        </span>
      </div>

      {downloadError && (
        <div className="rounded-xl bg-red-500/10 border border-red-400/30 px-4 py-2.5 text-xs text-red-200">
          {downloadError}
        </div>
      )}

      {(buildHint || !release?.available) && (
        <div className="rounded-xl bg-sky-500/10 border border-sky-400/30 px-4 py-3 text-xs text-sky-100 space-y-1.5">
          <div className="font-semibold">
            Cómo instalar o abrir AENZORIA en tu PC Windows (10 / 11):
          </div>
          <ol className="list-decimal list-inside space-y-1 text-sky-200/90 leading-relaxed">
            <li>
              Descomprime el archivo{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/40 text-sky-300">
                AENZORIA-{version}-proyecto.zip
              </code>{' '}
              en tu computador (requiere Node.js instalado).
            </li>
            <li>
              Haz doble clic en{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/40 text-sky-300">
                COMPILAR_AENZORIA.bat
              </code>{' '}
              para generar tu instalador oficial{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/40 text-sky-300">
                release\AENZORIASetup.exe
              </code>{' '}
              y{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/40 text-sky-300">
                release\SHA256.txt
              </code>
              .
            </li>
            <li>
              O abre{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/40 text-sky-300">
                ABRIR_AENZORIA.bat
              </code>{' '}
              para ejecutar el notch flotante al instante sincronizado con tu PC.
            </li>
          </ol>
        </div>
      )}

      {/* Highlighted Security Notice */}
      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs font-semibold">
        <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
        <span>Descarga AENZORIA únicamente desde esta página.</span>
      </div>

      {/* Technical SHA-256 Verification Card */}
      <div className="rounded-xl bg-[#090a10] border border-white/8 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              SHA-256 de AENZORIASetup.exe — AENZORIA {version} (dentro del
              archivo ZIP):
            </span>
          </div>

          <button
            type="button"
            disabled={!sha256}
            onClick={handleCopyHash}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/8 hover:bg-white/14 disabled:opacity-45 text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar hash</span>
              </>
            )}
          </button>
        </div>

        <div className="font-mono-tabular text-xs text-sky-300 break-all bg-black/35 border border-white/6 rounded-lg px-3 py-2 select-all">
          {sha256 ||
            'Pendiente de compilación — ejecuta COMPILAR_AENZORIA.bat (o npm run release:win) en Windows para calcular el SHA-256 de AENZORIASetup.exe.'}
        </div>
      </div>
    </section>
  );
};
