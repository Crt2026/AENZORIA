import React, { useRef, useState } from 'react';
import {
  Clipboard,
  Download,
  FileArchive,
  FileAudio,
  FileCode,
  FileImage,
  FileText,
  FileVideo,
  GripVertical,
  Inbox,
  Plus,
  Trash2,
} from 'lucide-react';
import { ShelfItem } from '../../types/aenzoria';

interface ShelfPageProps {
  items: ShelfItem[];
  clipboardHistory: string[];
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveItem: (id: string) => void;
  onClearItems: () => void;
  onAddClip: (text: string) => void;
  onCopyClip: (text: string) => void;
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function renderFileVisual(item: ShelfItem) {
  const isImage =
    item.type.startsWith('image/') ||
    /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(item.name);

  if (isImage && (item.previewUrl || item.url)) {
    return (
      <img
        src={item.previewUrl || item.url}
        alt={item.name}
        draggable={false}
        className="w-7 h-7 rounded-md object-cover border border-white/10 shrink-0 bg-black/40"
      />
    );
  }

  let Icon = FileText;
  let tint = '#f5a623';
  if (isImage) {
    Icon = FileImage;
    tint = '#38BDF8';
  } else if (
    item.type.startsWith('audio/') ||
    /\.(mp3|wav|ogg|m4a|flac)$/i.test(item.name)
  ) {
    Icon = FileAudio;
    tint = '#FF4D6D';
  } else if (
    item.type.startsWith('video/') ||
    /\.(mp4|mov|webm|mkv|avi)$/i.test(item.name)
  ) {
    Icon = FileVideo;
    tint = '#A855F7';
  } else if (
    /\.(ts|tsx|js|jsx|py|json|html|css|md|yml|yaml|rs|go)$/i.test(item.name)
  ) {
    Icon = FileCode;
    tint = '#22C55E';
  } else if (/\.(zip|rar|7z|tar|gz)$/i.test(item.name)) {
    Icon = FileArchive;
    tint = '#FF9F1C';
  }

  return (
    <div
      className="w-7 h-7 rounded-md flex items-center justify-center border border-white/10 shrink-0"
      style={{ backgroundColor: `${tint}18`, color: tint }}
    >
      <Icon className="w-3.5 h-3.5" />
    </div>
  );
}

export const ShelfPage: React.FC<ShelfPageProps> = ({
  items,
  clipboardHistory,
  onAddFiles,
  onRemoveItem,
  onClearItems,
  onAddClip,
  onCopyClip,
}) => {
  const [tab, setTab] = useState<'files' | 'clip'>('files');
  const [clipInput, setClipInput] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleAddClip = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = clipInput.trim();
    if (!clean) return;
    onAddClip(clean);
    setClipInput('');
  };

  const handleDragOutStart = (e: React.DragEvent, item: ShelfItem) => {
    if (item.filePath && window.aenzoriaElectron?.startDragFile) {
      e.preventDefault();
      window.aenzoriaElectron.startDragFile(
        item.filePath,
        item.previewUrl || item.url
      );
      return;
    }
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData(
      'DownloadURL',
      `${item.type || 'application/octet-stream'}:${item.name}:${item.url}`
    );
    e.dataTransfer.setData('text/uri-list', item.url);
    e.dataTransfer.setData('text/plain', item.name);
  };

  return (
    <div className="flex flex-col h-full gap-1.5 px-1 py-0.5">
      <div className="flex items-center justify-between gap-2">
        <div className="ios27-glass-pill flex items-center gap-0.5 p-0.5 rounded-full">
          <button
            type="button"
            onClick={() => setTab('files')}
            className={`min-h-[24px] px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
              tab === 'files'
                ? 'bg-[#BF5AF2] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_10px_rgba(191,90,242,0.45)]'
                : 'text-white/60 hover:text-white'
            }`}
          >
            Archivos ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('clip')}
            className={`min-h-[24px] px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
              tab === 'clip'
                ? 'bg-[#BF5AF2] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_10px_rgba(191,90,242,0.45)]'
                : 'text-white/60 hover:text-white'
            }`}
          >
            Portapapeles ({clipboardHistory.length})
          </button>
        </div>

        {tab === 'files' && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="ios27-glass-control min-h-[24px] inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3 h-3" />
              Agregar
            </button>
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearItems}
                className="min-h-[24px] inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FF3B30]/22 hover:bg-[#FF3B30]/35 text-[#FF9F9A] hover:text-white border border-[#FF3B30]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                Vaciar
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) onAddFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
        )}
      </div>

      {tab === 'files' ? (
        <div className="ios27-glass-card ios-scroll-area flex-1 min-h-0 overflow-y-auto rounded-[16px] p-1.5">
          {items.length === 0 ? (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full h-full rounded-[12px] border border-dashed border-white/[0.2] hover:border-[#BF5AF2]/75 hover:bg-[#BF5AF2]/[0.08] transition-colors flex flex-col items-center justify-center text-center px-3 cursor-pointer"
            >
              <Inbox className="w-5 h-5 text-[#BF5AF2] mb-1" />
              <p className="text-[11.5px] text-white font-semibold">
                Suelta archivos aquí
              </p>
              <p className="text-[10px] text-white/50 mt-0.5">
                Arrastra lo que quieras o haz clic para agregar
              </p>
            </button>
          ) : (
            <ul className="divide-y divide-white/[0.07]">
              {items.map((item) => (
                <li
                  key={item.id}
                  draggable
                  onDragStart={(e) => handleDragOutStart(e, item)}
                  title="Arrastra hacia otra app o haz clic en descargar"
                  className="flex items-center justify-between gap-2 py-1 px-1.5 hover:bg-white/[0.07] rounded-xl cursor-grab active:cursor-grabbing transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <GripVertical className="w-3 h-3 text-white/30 shrink-0" />
                    {renderFileVisual(item)}
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-medium text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-[10px] text-white/45 tabular-nums">
                        {fmtSize(item.size)} · {item.addedAt}
                        {item.filePath ? ' · Arrastrable' : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <a
                      href={item.url}
                      download={item.name}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/12 transition-colors"
                      title="Descargar"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-white/60 hover:text-[#FF3B30] hover:bg-[#FF3B30]/14 transition-colors cursor-pointer"
                      title="Quitar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-1.5">
          <form onSubmit={handleAddClip} className="flex items-center gap-1.5">
            <input
              type="text"
              value={clipInput}
              onChange={(e) => setClipInput(e.target.value)}
              onFocus={(e) => {
                const el = e.currentTarget;
                window.setTimeout(() => {
                  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                }, 90);
              }}
              placeholder="Guardar nota o texto rápido..."
              className="ios27-glass-input flex-1 min-h-[28px] rounded-full px-3 py-1 text-[11px] text-white placeholder:text-white/40 focus:outline-none focus:border-[#BF5AF2]"
            />
            <button
              type="submit"
              className="ios27-specular-btn min-h-[28px] inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#BF5AF2] text-white text-[11px] font-semibold cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              Guardar
            </button>
          </form>

          <div className="ios27-glass-card ios-scroll-area flex-1 min-h-0 overflow-y-auto rounded-[16px] p-1.5">
            {clipboardHistory.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-3">
                <Clipboard className="w-5 h-5 text-white/35 mb-1" />
                <p className="text-[11px] text-white/50">
                  El portapapeles reciente aparece aquí para copiarlo con un clic.
                </p>
              </div>
            ) : (
              <ul className="space-y-1">
                {clipboardHistory.map((clip, idx) => (
                  <li key={`${idx}-${clip.slice(0, 12)}`}>
                    <button
                      type="button"
                      onClick={() => onCopyClip(clip)}
                      className="w-full min-h-[28px] text-left px-2.5 py-1 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.06] text-[11px] text-white truncate transition-colors cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{clip}</span>
                      <span className="text-[10px] font-semibold text-[#BF5AF2] shrink-0">
                        Copiar
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
