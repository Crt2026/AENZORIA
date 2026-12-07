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
  const [downloadProgress, setDownloadProgress] = useState<{
    percent: number | null;
    loadedMb: string;
    totalMb: string | null;
    completed: boolean;
  } | null>(null);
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

  const triggerNativeDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const triggerZipDownload = async (url: string, filename: string) => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    setDownloadProgress({
      percent: 0,
      loadedMb: '0.0',
      totalMb: null,
      completed: false,
    });

    try {
      const resp = await fetch(url, { cache: 'no-store' });
      if (!resp.ok) {
        triggerNativeDownload(url, filename);
        setDownloadProgress({
          percent: 100,
          loadedMb: '',
          totalMb: null,
          completed: true,
        });
        return;
      }

      const contentLengthHeader = resp.headers.get('Content-Length');
      const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;
      const totalMb =
        totalBytes > 0 ? (totalBytes / (1024 * 1024)).toFixed(1) : null;

      if (resp.body && typeof resp.body.getReader === 'function') {
        const reader = resp.body.getReader();
        const chunks: BlobPart[] = [];
        let receivedBytes = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            receivedBytes += value.byteLength;
            const loadedMb = (receivedBytes / (1024 * 1024)).toFixed(1);
            const percent =
              totalBytes > 0
                ? Math.min(99, Math.round((receivedBytes / totalBytes) * 100))
                : null;
            setDownloadProgress({
              percent,
              loadedMb,
              totalMb,
              completed: false,
            });
          }
        }

        const blob = new Blob(chunks, { type: 'application/zip' });
        const objUrl = URL.createObjectURL(blob);
        triggerNativeDownload(objUrl, filename);
        window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
        const finalMb = (blob.size / (1024 * 1024)).toFixed(1);
        setDownloadProgress({
          percent: 100,
          loadedMb: finalMb,
          totalMb: finalMb,
          completed: true,
        });
      } else {
        const blob = await resp.blob();
        const objUrl = URL.createObjectURL(blob);
        triggerNativeDownload(objUrl, filename);
        window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
        const finalMb = (blob.size / (1024 * 1024)).toFixed(1);
        setDownloadProgress({
          percent: 100,
          loadedMb: finalMb,
          totalMb: finalMb,
          completed: true,
        });
      }
    } catch {
      // Seamless direct browser fallback without raising a blocking error banner
      triggerNativeDownload(url, filename);
      setDownloadProgress({
        percent: 100,
        loadedMb: '',
        totalMb: null,
        completed: true,
      });
    } finally {
      setDownloadingZip(false);
    }
  };

  const targetZipUrl = release?.available
    ? release.downloadUrl || '/download/AENZORIA-1.5.2-win.zip'
    : '/api/download-zip';
  const targetZipName = `AENZORIA-${version}-win.zip`;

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
                AENZORIA-Setup-1.5.2.exe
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
            if (!release?.available) {
              setBuildHint(true);
            }
            void triggerZipDownload(targetZipUrl, targetZipName);
          }}
          className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl text-sm font-display font-bold text-white shadow-lg transition-all hover:brightness-110 active:scale-[0.97] cursor-pointer disabled:opacity-60 whitespace-nowrap"
          style={{
            background: `linear-gradient(135deg, #38bdf8 0%, ${accent} 100%)`,
          }}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>
            {downloadingZip
              ? downloadProgress?.percent !== null &&
                downloadProgress?.percent !== undefined
                ? `Descargando (${downloadProgress.percent}%)`
                : 'Preparando descarga para PC…'
              : release?.available
              ? `Descargar AENZORIA ${version} (.zip)`
              : `Descargar AENZORIA ${version} para PC (.zip)`}
          </span>
        </button>

        {!release?.available && (
          <a
            href="/api/download-zip"
            download={targetZipName}
            onClick={(e) => {
              e.preventDefault();
              setBuildHint(true);
              void triggerZipDownload('/api/download-zip', targetZipName);
            }}
            className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/16 border border-white/12 text-white transition-colors whitespace-nowrap ${
              downloadingZip ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            <FolderArchive className="w-4 h-4 text-sky-300 shrink-0" />
            <span>
              {downloadingZip ? 'Empaquetando .zip…' : 'Descarga directa (.zip)'}
            </span>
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
            ? `AENZORIA-${version}-win.zip (${zipMb}) · Contiene AENZORIA-Setup-1.5.2.exe`
            : 'Paquete completo Windows 10/11 (64-bit) con INSTALAR_AENZORIA.bat, DESINSTALAR_AENZORIA.bat y ABRIR_AENZORIA.bat'}
        </span>
      </div>

      {downloadProgress && (
        <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 px-4 py-2.5 text-xs text-sky-100 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium flex items-center gap-1.5">
              {downloadProgress.completed ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>
                    Descarga iniciada: {targetZipName}
                    {downloadProgress.loadedMb
                      ? ` (${downloadProgress.loadedMb} MB)`
                      : ''}
                  </span>
                </>
              ) : (
                <span>
                  Empaquetando y descargando {targetZipName}
                  {downloadProgress.loadedMb
                    ? ` · ${downloadProgress.loadedMb}${
                        downloadProgress.totalMb
                          ? ` / ${downloadProgress.totalMb}`
                          : ''
                      } MB`
                    : '…'}
                </span>
              )}
            </span>
            {downloadProgress.percent !== null && (
              <span className="font-mono-tabular text-sky-300">
                {downloadProgress.percent}%
              </span>
            )}
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${downloadProgress.percent ?? 45}%`,
                background: downloadProgress.completed
                  ? '#34d399'
                  : `linear-gradient(90deg, #38bdf8, ${accent})`,
              }}
            />
          </div>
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
                {targetZipName}
              </code>{' '}
              en tu computador (requiere Node.js instalado).
            </li>
            <li>
              Haz doble clic en{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/40 text-sky-300">
                INSTALAR_AENZORIA.bat
              </code>{' '}
              para instalarlo de verdad con acceso directo en Escritorio, Menú Inicio y desinstalador en Aplicaciones de Windows (o usa{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/40 text-sky-300">
                COMPILAR_AENZORIA.bat
              </code>{' '}
              para generar{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/40 text-sky-300">
                AENZORIA-Setup-1.5.2.exe
              </code>
              ).
            </li>
            <li>
              Para desinstalarlo por completo en cualquier momento, abre{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/40 text-sky-300">
                DESINSTALAR_AENZORIA.bat
              </code>{' '}
              o quítalo desde Configuración de Windows &gt; Aplicaciones.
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
              SHA-256 de AENZORIA-Setup-1.5.2.exe — AENZORIA {version} (dentro del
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
            'Pendiente de compilación — ejecuta COMPILAR_AENZORIA.bat (o npm run release:win) en Windows para calcular el SHA-256 de AENZORIA-Setup-1.5.2.exe.'}
        </div>
      </div>
    </section>
  );
};
