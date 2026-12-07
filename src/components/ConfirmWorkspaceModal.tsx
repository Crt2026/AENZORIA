import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface PendingWorkspaceAction {
  title: string;
  subtitle?: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface ConfirmWorkspaceModalProps {
  action: PendingWorkspaceAction | null;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmWorkspaceModal: React.FC<ConfirmWorkspaceModalProps> = ({
  action,
  busy = false,
  onCancel,
  onConfirm,
}) => {
  if (!action) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <div
        className="aenzoria-interactive w-full max-w-md rounded-2xl bg-[#0e0e14]/98 border border-white/16 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                action.danger
                  ? 'bg-red-500/15 text-red-400'
                  : 'bg-amber-500/15 text-amber-400'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-display font-bold text-white">
                {action.title}
              </h3>
              <p className="text-[11px] text-zinc-400">
                {action.subtitle || 'Confirmación de Google Workspace'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-line bg-[#0d0e14] border border-white/8 rounded-xl p-3">
          {action.description}
        </p>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/14 text-zinc-200 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60 ${
              action.danger
                ? 'bg-red-600 hover:bg-red-500'
                : 'bg-[#7c5cff] hover:bg-[#6d4de8]'
            }`}
          >
            {busy ? 'Procesando' : action.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
