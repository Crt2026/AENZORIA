import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Camera,
  Check,
  Copy,
  Crop,
  Download,
  MessageSquare,
  ScanText,
  Upload,
  X,
} from 'lucide-react';

interface OcrCaptureModalProps {
  open: boolean;
  assistantName: string;
  monitorIndex?: number;
  initialDataUrl?: string | null;
  onClose: () => void;
  onExtracted: (text: string) => void;
  onAskAboutText?: (text: string) => void;
}

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const OcrCaptureModal: React.FC<OcrCaptureModalProps> = ({
  open,
  assistantName,
  monitorIndex = 0,
  initialDataUrl,
  onClose,
  onExtracted,
  onAskAboutText,
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(initialDataUrl || null);
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [dragging, setDragging] = useState(false);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setCopied(false);
    if (initialDataUrl) {
      setImageUrl(initialDataUrl);
      setCropRect(null);
      setResult('');
    }
  }, [open, initialDataUrl]);

  const handleCaptureScreen = useCallback(async () => {
    setErrorMsg('');
    setCropRect(null);
    setResult('');
    try {
      if (window.aenzoriaElectron?.captureScreen) {
        const shot = await window.aenzoriaElectron.captureScreen(monitorIndex);
        if (shot) {
          setImageUrl(shot);
          return;
        }
      }
      if (navigator.mediaDevices?.getDisplayMedia) {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
        });
        const video = document.createElement('video');
        video.srcObject = stream;
        await video.play();
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          setImageUrl(canvas.toDataURL('image/png'));
        }
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      setErrorMsg('Captura de pantalla no disponible; sube o pega una imagen.');
    } catch {
      setErrorMsg('No se pudo capturar la pantalla (puedes subir o pegar una imagen).');
    }
  }, [monitorIndex]);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setImageUrl(String(reader.result || ''));
      setCropRect(null);
      setResult('');
      setErrorMsg('');
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile();
          if (f) handleFile(f);
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [open]);

  const runOcr = useCallback(
    async (overrideRect?: CropRect | null) => {
      if (!imageUrl || !imgRef.current) return;
      const rectToUse = overrideRect !== undefined ? overrideRect : cropRect;
      setLoading(true);
      setErrorMsg('');
      setResult('');
      try {
        const img = imgRef.current;
        const dispW = img.clientWidth || 1;
        const dispH = img.clientHeight || 1;
        const natW = img.naturalWidth || dispW;
        const natH = img.naturalHeight || dispH;

        let sx = 0;
        let sy = 0;
        let sw = natW;
        let sh = natH;

        if (rectToUse && rectToUse.w > 12 && rectToUse.h > 12) {
          const scaleX = natW / dispW;
          const scaleY = natH / dispH;
          sx = Math.max(0, Math.round(rectToUse.x * scaleX));
          sy = Math.max(0, Math.round(rectToUse.y * scaleY));
          sw = Math.min(natW - sx, Math.round(rectToUse.w * scaleX));
          sh = Math.min(natH - sy, Math.round(rectToUse.h * scaleY));
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, sw);
        canvas.height = Math.max(1, sh);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas no disponible');
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

        const croppedDataUrl = canvas.toDataURL('image/png');
        const base64 = croppedDataUrl.split(',')[1] || '';

        const ocrPayload = {
          message:
            'Extrae exactamente todo el texto visible de esta imagen sin añadir comentarios ni formato markdown innecesario.',
          tone: 'Directa',
          name: assistantName,
          attachment: {
            filename: 'screen-crop.png',
            mimeType: 'image/png',
            imageData: base64,
          },
        };
        const isFileProtocol =
          typeof window !== 'undefined' && window.location.protocol === 'file:';
        let data: { reply?: string; error?: string } = {};
        if (isFileProtocol && window.aenzoriaElectron?.aiChat) {
          data = await window.aenzoriaElectron.aiChat(ocrPayload);
          if (data.error || !data.reply) {
            throw new Error(data.error || 'Error al procesar OCR');
          }
        } else {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(ocrPayload),
          });
          data = (await res.json()) as { reply?: string; error?: string };
          if (!res.ok || data.error) {
            throw new Error(data.error || 'Error al procesar OCR');
          }
        }
        const extracted = data.reply || '';
        setResult(extracted);
        if (extracted) {
          navigator.clipboard?.writeText(extracted).catch(() => {});
          onExtracted(extracted);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'No se pudo extraer texto.'
        );
      } finally {
        setLoading(false);
      }
    },
    [assistantName, cropRect, imageUrl, onExtracted]
  );

  const getRelCoords = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageUrl || loading) return;
    const pt = getRelCoords(e);
    startPtRef.current = pt;
    setDragging(true);
    setCropRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !startPtRef.current) return;
    const pt = getRelCoords(e);
    const sx = startPtRef.current.x;
    const sy = startPtRef.current.y;
    setCropRect({
      x: Math.min(sx, pt.x),
      y: Math.min(sy, pt.y),
      w: Math.abs(pt.x - sx),
      h: Math.abs(pt.y - sy),
    });
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    startPtRef.current = null;
    if (cropRect && cropRect.w > 18 && cropRect.h > 18) {
      runOcr(cropRect);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="aenzoria-interactive w-full max-w-2xl rounded-2xl bg-[#0e0e14]/98 border border-white/16 p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
            <ScanText className="w-4 h-4 text-[#f5a623]" />
            OCR en Pantalla (Ctrl + Alt + T)
            {loading && (
              <span className="ml-2 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f5a623]/20 text-[#f5a623] animate-pulse">
                Leyendo texto
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar OCR"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-zinc-400">
            Arrastra para seleccionar cualquier región de la pantalla: el escaneo OCR comenzará automáticamente al soltar.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCaptureScreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f5a623] text-[#1a1204] text-xs font-semibold cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Capturar PC
            </button>
            {imageUrl && (
              <a
                href={imageUrl}
                download={`captura-pc-${Date.now()}.png`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 text-xs text-zinc-100 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Guardar PNG
              </a>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 text-xs text-zinc-100 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Subir imagen
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {imageUrl && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Crop className="w-3.5 h-3.5 text-[#f5a623]" />
                {cropRect && cropRect.w > 12
                  ? 'Región seleccionada'
                  : 'Arrastra sobre cualquier texto para leerlo al instante'}
              </span>
              {cropRect && cropRect.w > 12 && (
                <button
                  type="button"
                  onClick={() => setCropRect(null)}
                  className="text-zinc-300 hover:text-white underline cursor-pointer"
                >
                  Limpiar selección
                </button>
              )}
            </div>

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="relative inline-block max-w-full max-h-[320px] overflow-hidden rounded-xl border border-white/10 bg-black select-none cursor-crosshair"
            >
              <img
                ref={imgRef}
                src={imageUrl}
                alt="Captura para OCR"
                draggable={false}
                className="max-h-[320px] w-auto block pointer-events-none"
              />
              {cropRect && cropRect.w > 4 && cropRect.h > 4 && (
                <div
                  className="absolute border-2 border-[#f5a623] bg-[#f5a623]/15 pointer-events-none overflow-hidden"
                  style={{
                    left: cropRect.x,
                    top: cropRect.y,
                    width: cropRect.w,
                    height: cropRect.h,
                  }}
                >
                  {loading && (
                    <motion.div
                      initial={{ y: 0 }}
                      animate={{ y: cropRect.h }}
                      transition={{
                        repeat: Infinity,
                        repeatType: 'reverse',
                        duration: 0.9,
                        ease: 'easeInOut',
                      }}
                      className="w-full h-0.5 bg-[#f5a623] shadow-[0_0_12px_#f5a623]"
                    />
                  )}
                </div>
              )}

              {loading && (!cropRect || cropRect.w <= 4) && (
                <motion.div
                  initial={{ top: '0%' }}
                  animate={{ top: '98%' }}
                  transition={{
                    repeat: Infinity,
                    repeatType: 'reverse',
                    duration: 1.0,
                    ease: 'easeInOut',
                  }}
                  className="absolute left-0 right-0 h-0.5 bg-[#f5a623] shadow-[0_0_14px_#f5a623] pointer-events-none"
                />
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={loading}
                onClick={() => runOcr()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7c5cff] hover:opacity-90 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                <ScanText className="w-3.5 h-3.5" />
                {loading ? 'Leyendo texto' : 'Extraer texto'}
              </button>
            </div>
          </div>
        )}

        {errorMsg && <div className="text-xs text-red-400">{errorMsg}</div>}

        {result && (
          <div className="space-y-2">
            <textarea
              rows={5}
              readOnly
              value={result}
              className="w-full bg-[#0c0d12] border border-white/10 rounded-xl p-2.5 text-xs text-zinc-100"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(result).catch(() => {});
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#34c759]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copied ? 'Copiado al portapapeles' : 'Copiar resultado'}
              </button>
              {onAskAboutText && (
                <button
                  type="button"
                  onClick={() => {
                    onAskAboutText(result);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7c5cff] hover:opacity-90 text-xs font-semibold text-white cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Preguntar a {assistantName}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
