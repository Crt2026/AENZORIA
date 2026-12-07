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
        className="w-9 h-9 rounded-lg object-cover border border-white/10 shrink-0 bg-black/40"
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
      className="w-9 h-9 rounded-lg flex items-center justify-center border border-white/10 shrink-0"
      style={{ backgroundColor: `${tint}18`, color: tint }}
    >
      <Icon className="w-4 h-4" />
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
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#16161f]">
          <button
            type="button"
            onClick={() => setTab('files')}
            className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
              tab === 'files'
                ? 'bg-[#A855F7] text-white font-semibold'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Archivos ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('clip')}
            className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
              tab === 'clip'
                ? 'bg-[#A855F7] text-white font-semibold'
                : 'text-zinc-400 hover:text-white'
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
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-white/8 hover:bg-white/14 text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3 h-3" />
              Agregar
            </button>
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearItems}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-red-500/20 hover:bg-red-500/35 text-red-400 hover:text-red-200 border border-red-500/35 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                Clear all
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
        <div className="flex-1 min-h-0 overflow-y-auto rounded-xl bg-[#111118] border border-white/8 p-1.5">
          {items.length === 0 ? (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full h-full rounded-lg border border-dashed border-white/16 hover:border-[#A855F7]/65 hover:bg-[#A855F7]/[0.05] transition-colors flex flex-col items-center justify-center text-center px-3 cursor-pointer"
            >
              <Inbox className="w-5 h-5 text-zinc-400 mb-1" />
              <p className="text-[11.5px] text-zinc-200 font-semibold">
                Drop files here
              </p>
              <p className="text-[10.5px] text-zinc-500 mt-0.5">
                Drag anything — click to open or copy
              </p>
            </button>
          ) : (
            <ul className="divide-y divide-white/6">
              {items.map((item) => (
                <li
                  key={item.id}
                  draggable
                  onDragStart={(e) => handleDragOutStart(e, item)}
                  title="Arrastra hacia otra app o haz clic en descargar"
                  className="flex items-center justify-between gap-3 py-2 px-2 hover:bg-white/[0.04] rounded-lg cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <GripVertical className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                    {renderFileVisual(item)}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-zinc-500 tabular-nums">
                        {fmtSize(item.size)} · {item.addedAt}
                        {item.filePath ? ' · Arrastrable' : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={item.url}
                      download={item.name}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                      title="Descargar"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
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
        <div className="flex-1 min-h-0 flex flex-col gap-2">
          <form onSubmit={handleAddClip} className="flex items-center gap-2">
            <input
              type="text"
              value={clipInput}
              onChange={(e) => setClipInput(e.target.value)}
              placeholder="Guardar nota o texto rápido en el portapapeles..."
              className="flex-1 bg-[#181822] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#A855F7]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#A855F7] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Guardar
            </button>
          </form>

          <div className="flex-1 min-h-0 overflow-y-auto rounded-xl bg-[#111118] border border-white/8 p-2">
            {clipboardHistory.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <Clipboard className="w-6 h-6 text-zinc-600 mb-1.5" />
                <p className="text-xs text-zinc-400">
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
                      className="w-full text-left px-2.5 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] text-xs text-zinc-200 truncate transition-colors cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{clip}</span>
                      <span className="text-[11px] text-[#A855F7] shrink-0">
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
