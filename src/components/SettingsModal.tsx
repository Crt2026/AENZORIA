import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  GripVertical,
  Laptop,
  Lock,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AenzoriaConfig,
  BUILTIN_MASCOT_POSES,
  CustomMascotPose,
  MascotMode,
  NotchScale,
  PAGES_META,
  PageId,
  RingMode,
  TONES_INFO,
  ToneKey,
  WORLD_CITIES,
} from '../types/aenzoria';
import { processCustomMascotFile } from '../utils/imageBgRemove';
import {
  connectSpotify,
  disconnectSpotify,
  getSpotifyProfile,
  getSpotifyRedirectUri,
  isSpotifyConnected,
  isValidSpotifyClientId,
  openSpotifyApp,
  SpotifyProfile,
  subscribeSpotifyAuth,
  transferSpotifyPlayback,
} from '../services/spotify';
import { DisplayInfo } from '../types/electron';
import { AenzoriaMascot, resolveMascotPose } from './AenzoriaMascot';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PageIconSvg, SectionIconSvg } from './SectionIcons';

export type SettingsSectionKey =
  | 'general'
  | 'display'
  | 'pages'
  | 'appearance'
  | 'mascot'
  | 'music'
  | 'notifications'
  | 'widgets'
  | 'ask'
  | 'todo'
  | 'pomodoro'
  | 'water'
  | 'shelf'
  | 'hud'
  | 'about';

interface SettingsModalProps {
  config: AenzoriaConfig;
  initialSection?: SettingsSectionKey;
  activeMascotPose?: string;
  googleUser: User | null;
  googleTokenActive: boolean;
  smtcSpotifyActive?: boolean;
  spotifyDeviceName?: string | null;
  initialSpotifyNotice?: string | null;
  onGoogleLogin: () => void;
  onGoogleLogout: () => void;
  onSpotifyConnected?: () => void;
  onSyncSpotifyDevice?: (
    target: 'notch' | 'desktop'
  ) => Promise<{ ok: boolean; deviceName?: string; message: string }>;
  onUpdate: (next: AenzoriaConfig) => void;
  onClose: () => void;
  onResetWater: () => void;
  onTestHud: (text: string, value?: number, color?: string) => void;
  onOpenOcrModal: () => void;
  onPreviewMascotPose?: (poseId: string) => void;
}

const SECTIONS: Array<{
  id: SettingsSectionKey;
  label: string;
  color: string;
  gradient: string;
  glow: string;
}> = [
  {
    id: 'general',
    label: 'General',
    color: '#64748b',
    gradient: 'linear-gradient(135deg, #94a3b8 0%, #475569 100%)',
    glow: 'rgba(148,163,184,0.38)',
  },
  {
    id: 'display',
    label: 'Display',
    color: '#3b82f6',
    gradient: 'linear-gradient(135deg, #60a5fa 0%, #2563eb 100%)',
    glow: 'rgba(59,130,246,0.45)',
  },
  {
    id: 'pages',
    label: 'Pages',
    color: '#8b5cf6',
    gradient: 'linear-gradient(135deg, #a78bfa 0%, #6d28d9 100%)',
    glow: 'rgba(139,92,246,0.45)',
  },
  {
    id: 'appearance',
    label: 'Appearance',
    color: '#ec4899',
    gradient: 'linear-gradient(135deg, #f472b6 0%, #db2777 100%)',
    glow: 'rgba(236,72,153,0.45)',
  },
  {
    id: 'mascot',
    label: 'Mascota',
    color: '#a855f7',
    gradient: 'linear-gradient(135deg, #c084fc 0%, #7e22ce 100%)',
    glow: 'rgba(168,85,247,0.45)',
  },
  {
    id: 'music',
    label: 'Music and lyrics',
    color: '#ff4d6d',
    gradient: 'linear-gradient(135deg, #fb7185 0%, #e11d48 100%)',
    glow: 'rgba(255,77,109,0.45)',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    color: '#0ea5e9',
    gradient: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
    glow: 'rgba(14,165,233,0.45)',
  },
  {
    id: 'widgets',
    label: 'Widgets',
    color: '#22c55e',
    gradient: 'linear-gradient(135deg, #4ade80 0%, #16a34a 100%)',
    glow: 'rgba(34,197,94,0.45)',
  },
  {
    id: 'ask',
    label: 'Ask AENZORIA',
    color: '#7c5cff',
    gradient: 'linear-gradient(135deg, #a78bfa 0%, #5b21b6 100%)',
    glow: 'rgba(124,92,255,0.48)',
  },
  {
    id: 'todo',
    label: 'To-do',
    color: '#2fb457',
    gradient: 'linear-gradient(135deg, #34d399 0%, #059669 100%)',
    glow: 'rgba(47,180,87,0.45)',
  },
  {
    id: 'pomodoro',
    label: 'Pomodoro',
    color: '#8a6cf0',
    gradient: 'linear-gradient(135deg, #818cf8 0%, #4f46e5 100%)',
    glow: 'rgba(138,108,240,0.45)',
  },
  {
    id: 'water',
    label: 'Water',
    color: '#2f9bff',
    gradient: 'linear-gradient(135deg, #38bdf8 0%, #0369a1 100%)',
    glow: 'rgba(47,155,255,0.45)',
  },
  {
    id: 'shelf',
    label: 'Shelf',
    color: '#f5a623',
    gradient: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
    glow: 'rgba(245,166,35,0.45)',
  },
  {
    id: 'hud',
    label: 'HUD & popups',
    color: '#14b8a6',
    gradient: 'linear-gradient(135deg, #2dd4bf 0%, #0f766e 100%)',
    glow: 'rgba(20,184,166,0.45)',
  },
  {
    id: 'about',
    label: 'About',
    color: '#64748b',
    gradient: 'linear-gradient(135deg, #94a3b8 0%, #334155 100%)',
    glow: 'rgba(100,116,139,0.38)',
  },
];

const PAGE_LIST_GRADIENTS: Record<PageId, string> = {
  music: 'linear-gradient(135deg, #fb7185 0%, #e11d48 100%)',
  pomo: 'linear-gradient(135deg, #818cf8 0%, #4f46e5 100%)',
  water: 'linear-gradient(135deg, #38bdf8 0%, #0369a1 100%)',
  shelf: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
  tasks: 'linear-gradient(135deg, #34d399 0%, #059669 100%)',
  rest: 'linear-gradient(135deg, #a5b4fc 0%, #4338ca 100%)',
  today: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
  status: 'linear-gradient(135deg, #4ade80 0%, #16a34a 100%)',
  chat: 'linear-gradient(135deg, #c084fc 0%, #6d28d9 100%)',
};

const ACCENT_PRESETS = [
  '#7c5cff',
  '#ff4d6d',
  '#2f9bff',
  '#2fb457',
  '#f5a623',
  '#ec4899',
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  config,
  initialSection = 'general',
  activeMascotPose = 'idle',
  googleUser,
  googleTokenActive,
  smtcSpotifyActive = false,
  spotifyDeviceName = null,
  initialSpotifyNotice = null,
  onGoogleLogin,
  onGoogleLogout,
  onSpotifyConnected,
  onSyncSpotifyDevice,
  onUpdate,
  onClose,
  onResetWater,
  onTestHud,
  onOpenOcrModal,
  onPreviewMascotPose,
}) => {
  const [section, setSection] = useState<SettingsSectionKey>(initialSection);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [previewPoseId, setPreviewPoseId] = useState<string | null>(null);
  const [previewTalking, setPreviewTalking] = useState(false);
  const [removeBgOnUpload, setRemoveBgOnUpload] = useState(true);
  const [uploadingMascot, setUploadingMascot] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [spotifyUser, setSpotifyUser] = useState<SpotifyProfile | null>(() =>
    isSpotifyConnected() ? getSpotifyProfile() : null
  );
  const [spotifyConnectedState, setSpotifyConnectedState] = useState<boolean>(
    () => isSpotifyConnected()
  );
  const [spotifySdkReady, setSpotifySdkReady] = useState(false);
  const [spotifyPremiumRequired, setSpotifyPremiumRequired] = useState(false);
  const [spotifyBusy, setSpotifyBusy] = useState(false);
  const [spotifySyncMsg, setSpotifySyncMsg] = useState('');
  const [spotifyError, setSpotifyError] = useState(initialSpotifyNotice || '');
  const [copiedUri, setCopiedUri] = useState('');
  const [pcDisplays, setPcDisplays] = useState<DisplayInfo[]>([]);
  const [syncingDisplay, setSyncingDisplay] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const mascotUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return subscribeSpotifyAuth((snap) => {
      setSpotifyConnectedState(snap.connected);
      setSpotifyUser(snap.profile);
      setSpotifySdkReady(snap.sdkReady);
      setSpotifyPremiumRequired(snap.premiumRequired);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const checkAi = async () => {
      try {
        const isFileProtocol =
          typeof window !== 'undefined' && window.location.protocol === 'file:';
        if (isFileProtocol && window.aenzoriaElectron?.getAiStatus) {
          const st = await window.aenzoriaElectron.getAiStatus();
          if (!cancelled) setAiConfigured(Boolean(st?.configured));
          return;
        }
        const res = await fetch('/api/health');
        if (res.ok) {
          const data = (await res.json()) as { geminiConfigured?: boolean };
          if (!cancelled) setAiConfigured(Boolean(data?.geminiConfigured));
          return;
        }
      } catch {
        // ignore check failure
      }
      if (!cancelled) setAiConfigured(false);
    };
    checkAi();
    return () => {
      cancelled = true;
    };
  }, [section]);

  useEffect(() => {
    const bridge = window.aenzoriaElectron;
    if (!bridge?.getDisplays) return;
    bridge
      .getDisplays()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setPcDisplays(list);
      })
      .catch(() => {});
    const unsub = bridge.onDisplayUpdate?.((list) => {
      if (Array.isArray(list) && list.length > 0) setPcDisplays(list);
    });
    return () => unsub?.();
  }, []);

  const copyRedirectUri = (uri: string) => {
    navigator.clipboard?.writeText(uri).catch(() => {});
    setCopiedUri(uri);
    window.setTimeout(() => setCopiedUri(''), 1800);
  };

  const patch = (partial: Partial<AenzoriaConfig>) => {
    onUpdate({ ...config, ...partial });
  };

  const livePreviewPose =
    previewPoseId ||
    (config.mascot_mode === 'fixed'
      ? config.mascot_fixed_pose
      : activeMascotPose);

  const livePoseMeta = resolveMascotPose(
    livePreviewPose,
    config.mascot_custom_poses
  );

  const handleSelectPoseCard = (poseId: string) => {
    setPreviewPoseId(poseId);
    onPreviewMascotPose?.(poseId);
    if (config.mascot_mode === 'fixed') {
      patch({ mascot_fixed_pose: poseId });
    }
  };

  const handleLockPose = (poseId: string) => {
    setPreviewPoseId(poseId);
    onPreviewMascotPose?.(poseId);
    patch({ mascot_mode: 'fixed', mascot_fixed_pose: poseId });
  };

  const handleUploadCustomMascot = async (file: File) => {
    setUploadError('');
    setUploadingMascot(true);
    try {
      const processed = await processCustomMascotFile(file, removeBgOnUpload);
      await window.aenzoriaElectron
        ?.saveCustomMascotFile(file.name, processed.src)
        .catch(() => null);
      const cleanName =
        file.name.replace(/\.[^.]+$/, '').slice(0, 22) || 'Personalizada';
      const nextPose: CustomMascotPose = {
        id: `custom-${Date.now()}`,
        label: cleanName,
        src: processed.src,
        isGif: processed.isGif,
        bgRemoved: processed.bgRemoved,
        createdAt: new Date().toISOString(),
      };
      const nextList = [nextPose, ...(config.mascot_custom_poses || [])];
      patch({
        mascot_custom_poses: nextList,
        mascot_mode: 'fixed',
        mascot_fixed_pose: nextPose.id,
      });
      setPreviewPoseId(nextPose.id);
      onPreviewMascotPose?.(nextPose.id);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'No se pudo procesar la imagen'
      );
    } finally {
      setUploadingMascot(false);
    }
  };

  const handleDeleteCustomPose = (id: string) => {
    const nextList = (config.mascot_custom_poses || []).filter(
      (c) => c.id !== id
    );
    const nextFixed =
      config.mascot_fixed_pose === id ? 'idle' : config.mascot_fixed_pose;
    if (previewPoseId === id) setPreviewPoseId(null);
    patch({
      mascot_custom_poses: nextList,
      mascot_fixed_pose: nextFixed,
    });
  };

  const patchWidget = (key: keyof AenzoriaConfig['widgets'], val: boolean) => {
    patch({
      widgets: {
        ...config.widgets,
        [key]: val,
      },
    });
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= config.pages.length) return;
    const copy = [...config.pages];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    patch({ pages: copy });
  };

  const reorderPage = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    const copy = [...config.pages];
    const [item] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, item);
    patch({ pages: copy });
  };

  const togglePage = (id: PageId) => {
    const copy = config.pages.map((p) =>
      p.id === id ? { ...p, on: !p.on } : p
    );
    if (!copy.some((p) => p.on)) return;
    patch({ pages: copy });
  };

  const fallbackMainRes = (() => {
    if (typeof window === 'undefined') return { w: 1920, h: 1080 };
    const dpr = window.devicePixelRatio || 1;
    const rawW = Math.round(window.screen.width * dpr);
    const rawH = Math.round(window.screen.height * dpr);
    if (rawW >= 1920 && rawH >= 1080) {
      return { w: rawW, h: rawH };
    }
    return { w: 1920, h: 1080 };
  })();

  const resolvedDisplays: DisplayInfo[] =
    pcDisplays.length > 0
      ? pcDisplays
      : [
          {
            index: 0,
            id: 0,
            isPrimary: true,
            label: `${fallbackMainRes.w} × ${fallbackMainRes.h} · Main`,
            physicalWidth: fallbackMainRes.w,
            physicalHeight: fallbackMainRes.h,
            logicalWidth: fallbackMainRes.w,
            logicalHeight: fallbackMainRes.h,
            scaleFactor: 1,
            refreshHz: 60,
          },
        ];

  const activeDisplay =
    resolvedDisplays[config.monitor] || resolvedDisplays[0];

  const handleSyncPcDisplay = async () => {
    setSyncingDisplay(true);
    try {
      const bridge = window.aenzoriaElectron;
      if (bridge?.syncDisplay) {
        const nextList = await bridge.syncDisplay({
          pos: config.pos,
          style: config.style,
          monitor: config.monitor,
        });
        if (Array.isArray(nextList) && nextList.length > 0) {
          setPcDisplays(nextList);
        }
      }
      onTestHud(
        `Pantalla sincronizada · ${activeDisplay.physicalWidth} × ${activeDisplay.physicalHeight}`,
        undefined,
        '#3b82f6'
      );
    } finally {
      window.setTimeout(() => setSyncingDisplay(false), 350);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      onClick={onClose}
    >
      <div
        className="aenzoria-interactive w-full max-w-[880px] h-[600px] max-h-[90vh] rounded-2xl bg-[#0e0e14]/98 border border-white/16 shadow-2xl flex overflow-hidden"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Sidebar: 15 Sections with colored rounded-square white SVG icons */}
        <aside className="w-[232px] bg-[#090a0f] border-r border-white/12 p-3 flex flex-col justify-between shrink-0">
          <div className="flex items-center gap-2.5 px-2 py-2 mb-2">
            <img
              src="assets/aenzoria_icono.png"
              alt="AENZORIA"
              className="w-7 h-7 rounded-lg object-contain"
            />
            <div>
              <div className="text-sm font-display font-bold text-white leading-tight">
                AENZORIA
              </div>
              <div className="text-[11px] text-zinc-500">Settings · v1.5.2</div>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto space-y-0.5 pr-1">
            {SECTIONS.map((s) => {
              const active = section === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(s.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white/12 text-white'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-[8px] flex items-center justify-center shrink-0 ring-1 ring-inset ring-white/25 text-white"
                    style={{
                      background: s.gradient,
                      boxShadow: active ? `0 2px 10px ${s.glow}` : undefined,
                    }}
                  >
                    <SectionIconSvg
                      id={s.id}
                      className="w-3.5 h-3.5 shrink-0 drop-shadow-sm"
                    />
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="mt-2 w-full py-2 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            Listo
          </button>
        </aside>

        {/* Right Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <div
            className="flex items-center justify-between px-6 py-4 border-b border-white/8"
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          >
            <div className="flex items-center gap-2.5">
              {(() => {
                const activeMeta = SECTIONS.find((s) => s.id === section);
                if (!activeMeta) return null;
                return (
                  <span
                    className="w-7 h-7 rounded-[9px] flex items-center justify-center shrink-0 ring-1 ring-inset ring-white/25 text-white"
                    style={{
                      background: activeMeta.gradient,
                      boxShadow: `0 4px 12px ${activeMeta.glow}`,
                    }}
                  >
                    <SectionIconSvg
                      id={activeMeta.id}
                      className="w-4 h-4 shrink-0 drop-shadow-sm"
                    />
                  </span>
                );
              })()}
              <h2 className="text-base font-display font-bold text-white">
                {SECTIONS.find((s) => s.id === section)?.label}
              </h2>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Cerrar ajustes"
              style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* 1. GENERAL */}
            {section === 'general' && (
              <div className="space-y-4">
                <Card title="Startup">
                  <ToggleRow
                    label="Start with Windows"
                    sub="Iniciar AENZORIA automáticamente al encender Windows"
                    checked={config.start_with_windows}
                    onChange={(v) => {
                      patch({ start_with_windows: v });
                      window.aenzoriaElectron?.setAutoLaunch(v).catch(() => {});
                    }}
                  />
                </Card>

                <Card title="Notch">
                  <Row label="Notch scale">
                    <Segmented
                      options={['Auto', '100%', '115%', '130%', '150%']}
                      value={config.notch_scale}
                      onChange={(v) => patch({ notch_scale: v as NotchScale })}
                    />
                  </Row>
                  <Row label="Nombre del asistente">
                    <div className="relative w-44">
                      <input
                        type="text"
                        value="AENZORIA"
                        readOnly
                        disabled
                        aria-disabled="true"
                        title="El nombre del asistente está bloqueado"
                        className="w-full bg-[#15161e] border border-white/8 rounded-lg pl-3 pr-8 py-1.5 text-xs text-zinc-400 cursor-not-allowed select-none opacity-80"
                      />
                      <Lock className="w-3.5 h-3.5 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </Row>
                </Card>

                <Card title="Comportamiento">
                  <ToggleRow
                    label="Minimal notch"
                    sub="Oculta reloj y anillo cuando no hay música ni Pomodoro activo"
                    checked={config.minimal}
                    onChange={(v) => patch({ minimal: v })}
                  />
                  <ToggleRow
                    label="AENZORIA mascot"
                    sub="Mostrar el robot-gato interactivo en el notch"
                    checked={config.show_mascot}
                    onChange={(v) => patch({ show_mascot: v })}
                  />
                  <ToggleRow
                    label="Date & time"
                    sub="Mostrar reloj y fecha junto al anillo"
                    checked={config.show_clock}
                    onChange={(v) => patch({ show_clock: v })}
                  />
                  <ToggleRow
                    label="Reminder sounds"
                    checked={config.sounds}
                    onChange={(v) => patch({ sounds: v })}
                  />
                  <ToggleRow
                    label="Hide in full screen"
                    sub="Ocultar automáticamente al reproducir pantalla completa"
                    checked={config.hide_fs}
                    onChange={(v) => patch({ hide_fs: v })}
                  />
                </Card>
              </div>
            )}

            {/* 2. DISPLAY */}
            {section === 'display' && (
              <div className="space-y-4">
                <Card title="Notch screen">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                    <div className="flex items-center gap-2 text-xs text-zinc-300">
                      <span className="w-2 h-2 rounded-full bg-[#22c55e] shrink-0" />
                      <span className="font-mono-tabular font-semibold text-white">
                        {activeDisplay.physicalWidth} × {activeDisplay.physicalHeight}
                      </span>
                      <span className="text-zinc-400">
                        · {activeDisplay.isPrimary ? 'Main' : `Display ${activeDisplay.index + 1}`} ·{' '}
                        {activeDisplay.refreshHz} Hz · {Math.round((activeDisplay.scaleFactor || 1) * 100)}%
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSyncPcDisplay}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#3b82f6]/18 hover:bg-[#3b82f6]/28 text-[11px] font-medium text-[#60a5fa] border border-[#3b82f6]/30 cursor-pointer transition-colors"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${syncingDisplay ? 'animate-spin' : ''}`}
                      />
                      Sincronizar pantalla PC
                    </button>
                  </div>

                  <div className="flex flex-col items-center gap-3 py-2">
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      {resolvedDisplays.map((disp) => {
                        const selected = config.monitor === disp.index;
                        const notchAlign =
                          config.pos === 'Izquierda'
                            ? 'justify-start pl-2.5'
                            : config.pos === 'Derecha'
                            ? 'justify-end pr-2.5'
                            : 'justify-center';
                        const ringPreviewColor =
                          config.ring_mode === 'Water'
                            ? '#2f9bff'
                            : config.ring_mode === 'To-do'
                            ? '#2fb457'
                            : config.ring_mode === 'Off'
                            ? 'transparent'
                            : config.accent;
                        return (
                          <button
                            key={disp.id}
                            type="button"
                            onClick={() => {
                              patch({ monitor: disp.index });
                              window.aenzoriaElectron
                                ?.syncDisplay?.({
                                  pos: config.pos,
                                  style: config.style,
                                  monitor: disp.index,
                                })
                                .catch(() => {});
                            }}
                            className={`w-56 aspect-video rounded-xl border-2 overflow-hidden flex flex-col justify-between transition-all cursor-pointer relative ${
                              selected
                                ? 'border-[#3b82f6] bg-gradient-to-b from-[#171c2d] via-[#121420] to-[#0c0d14] shadow-lg shadow-[#3b82f6]/15'
                                : 'border-white/12 bg-[#12131a] hover:border-white/25'
                            }`}
                          >
                            {/* Top PC Notch synced live */}
                            <div
                              className={`w-full flex ${notchAlign} ${
                                config.style === 'Floating' ? 'pt-1.5' : ''
                              }`}
                            >
                              <div
                                className={`h-3.5 px-2 bg-black border border-white/15 flex items-center gap-1.5 ${
                                  config.style === 'Floating'
                                    ? 'rounded-full'
                                    : 'rounded-b-md border-t-0'
                                }`}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: config.accent }}
                                />
                                {config.show_clock && (
                                  <span className="text-[7px] font-mono-tabular text-white leading-none">
                                    12:00
                                  </span>
                                )}
                                {config.ring_mode !== 'Off' && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full border"
                                    style={{ borderColor: ringPreviewColor }}
                                  />
                                )}
                              </div>
                            </div>

                            {/* Center PC Screen Resolution Label */}
                            <div className="flex flex-col items-center justify-center px-2">
                              <div className="text-[11px] font-mono-tabular font-semibold text-white">
                                {disp.physicalWidth} × {disp.physicalHeight} ·{' '}
                                {disp.isPrimary ? 'Main' : `Display ${disp.index + 1}`}
                              </div>
                              <div className="text-[9px] text-zinc-400 mt-0.5">
                                {selected ? 'Pantalla activa del Notch' : 'Clic para mover aquí'}
                              </div>
                            </div>

                            {/* Mini Windows 11 Taskbar */}
                            <div className="w-full h-3 bg-black/55 border-t border-white/8 flex items-center justify-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-[2px] bg-[#3b82f6]" />
                              <span className="w-1.5 h-1.5 rounded-[2px] bg-white/40" />
                              <span className="w-1.5 h-1.5 rounded-[2px] bg-white/40" />
                              <span className="w-1.5 h-1.5 rounded-[2px] bg-white/40" />
                            </div>
                          </button>
                        );
                      })}

                      {resolvedDisplays.length === 1 && (
                        <button
                          type="button"
                          onClick={() => patch({ monitor: 1 })}
                          className={`w-40 aspect-video rounded-xl border-2 p-2 flex flex-col justify-between items-center transition-colors cursor-pointer ${
                            config.monitor === 1
                              ? 'border-[#3b82f6] bg-[#161925]'
                              : 'border-white/10 bg-[#101118] opacity-75 hover:opacity-100'
                          }`}
                        >
                          <div className="w-11 h-2 rounded-b-md bg-black border border-white/15" />
                          <div className="text-center">
                            <div className="text-[10px] font-mono-tabular text-zinc-300">
                              Display 2
                            </div>
                            <div className="text-[9px] text-zinc-500">
                              Monitor secundario
                            </div>
                          </div>
                          <div className="w-full h-2 bg-black/40 rounded-sm" />
                        </button>
                      )}
                    </div>

                    <div className="w-full space-y-1 pt-1">
                      <Row label="Posición horizontal">
                        <Segmented
                          options={['Izquierda', 'Centro', 'Derecha']}
                          value={config.pos}
                          onChange={(v) =>
                            patch({ pos: v as AenzoriaConfig['pos'] })
                          }
                        />
                      </Row>
                      <Row label="Notch scale">
                        <Segmented
                          options={['Auto', '100%', '115%', '130%', '150%']}
                          value={config.notch_scale}
                          onChange={(v) =>
                            patch({ notch_scale: v as NotchScale })
                          }
                        />
                      </Row>
                      <Row label="Estilo en pantalla">
                        <Segmented
                          options={['Classic', 'Floating']}
                          value={config.style}
                          onChange={(v) =>
                            patch({ style: v as AenzoriaConfig['style'] })
                          }
                        />
                      </Row>
                      <ToggleRow
                        label="Hide in full screen"
                        sub="Ocultar automáticamente al ver videos o juegos en pantalla completa"
                        checked={config.hide_fs}
                        onChange={(v) => patch({ hide_fs: v })}
                      />
                    </div>
                  </div>
                </Card>

                <Card title="Ring next to the clock">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        { id: 'Auto', color: '#7c5cff', sub: 'Dinámico' },
                        { id: 'Water', color: '#2f9bff', sub: 'Hidratación' },
                        { id: 'To-do', color: '#2fb457', sub: 'Tareas' },
                        { id: 'Off', color: '#52525b', sub: 'Oculto' },
                      ] as const
                    ).map((item) => {
                      const active = config.ring_mode === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => patch({ ring_mode: item.id as RingMode })}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1b1d29] border-[#3b82f6]'
                              : 'bg-[#13141c] border-white/8 hover:border-white/20'
                          }`}
                        >
                          <div className="h-8 rounded-lg bg-[#07070b] border border-white/10 px-2 flex items-center justify-between mb-2">
                            <span className="text-[10px] font-mono text-white">
                              12:00
                            </span>
                            {item.id !== 'Off' && (
                              <span
                                className="w-3.5 h-3.5 rounded-full border-2"
                                style={{ borderColor: item.color }}
                              />
                            )}
                          </div>
                          <div className="text-xs font-semibold text-white">
                            {item.id}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {item.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </Card>
              </div>
            )}

            {/* 3. PAGES */}
            {section === 'pages' && (
              <Card title="Dock pages (1–8)">
                <p className="text-xs text-zinc-400 mb-3">
                  Arrastra o usa las flechas para reordenar. Activa o desactiva
                  pestañas con los interruptores verdes.
                </p>
                <div className="space-y-1.5">
                  {config.pages.map((p, idx) => {
                    const meta = PAGES_META[p.id];
                    return (
                      <div
                        key={p.id}
                        draggable
                        onDragStart={() => setDragIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragIdx !== null) reorderPage(dragIdx, idx);
                          setDragIdx(null);
                        }}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#181922] border border-white/6 cursor-grab active:cursor-grabbing"
                      >
                        <div className="flex items-center gap-2.5">
                          <GripVertical className="w-3.5 h-3.5 text-zinc-500" />
                          <span className="text-xs font-mono-tabular text-zinc-400 w-4">
                            {idx + 1}.
                          </span>
                          <span
                            className="w-6 h-6 rounded-[8px] flex items-center justify-center shrink-0 ring-1 ring-inset ring-white/25 text-white"
                            style={{
                              background:
                                PAGE_LIST_GRADIENTS[p.id] || meta.color,
                            }}
                          >
                            <PageIconSvg
                              id={p.id}
                              className="w-3.5 h-3.5 shrink-0 drop-shadow-sm"
                            />
                          </span>
                          <span className="text-xs font-medium text-white">
                            {meta.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => movePage(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Subir"
                            className="p-1 rounded text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => movePage(idx, 1)}
                            disabled={idx === config.pages.length - 1}
                            aria-label="Bajar"
                            className="p-1 rounded text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <Switch
                            checked={p.on}
                            color="#34c759"
                            onChange={() => togglePage(p.id)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* 4. APPEARANCE */}
            {section === 'appearance' && (
              <div className="space-y-4">
                <Card title="Notch style">
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        {
                          id: 'Classic',
                          sub: 'Pegado al borde superior',
                        },
                        {
                          id: 'Floating',
                          sub: 'Flotando bajo el borde',
                        },
                      ] as const
                    ).map((st) => {
                      const active = config.style === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => patch({ style: st.id })}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1a1c28] border-[#ec4899]'
                              : 'bg-[#13141c] border-white/8 hover:border-white/20'
                          }`}
                        >
                          <div className="h-14 rounded-lg bg-[#07070b] border border-white/10 flex justify-center mb-2 overflow-hidden">
                            <div
                              className={`w-24 h-5 bg-[#15161f] border border-white/20 ${
                                st.id === 'Classic'
                                  ? 'rounded-b-xl border-t-0'
                                  : 'rounded-xl mt-2'
                              }`}
                            />
                          </div>
                          <div className="text-xs font-semibold text-white">
                            {st.id}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {st.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </Card>

                <Card title="Estilo y animación">
                  <ToggleRow
                    label="Glass (desenfoque detrás del notch)"
                    checked={config.glass}
                    onChange={(v) => patch({ glass: v })}
                  />
                  <Row label="Glass tint">
                    <Stepper
                      value={config.glass_tint}
                      unit="%"
                      step={5}
                      min={0}
                      max={100}
                      onChange={(v) => patch({ glass_tint: v })}
                    />
                  </Row>
                  <Row label="Open the notch">
                    <Segmented
                      options={['Hover', 'Click']}
                      value={config.open_mode}
                      onChange={(v) =>
                        patch({
                          open_mode: v as AenzoriaConfig['open_mode'],
                        })
                      }
                    />
                  </Row>
                  <ToggleRow
                    label="Page icons"
                    sub="Mostrar iconos de página en lugar de los puntos paginadores"
                    checked={config.page_icons}
                    onChange={(v) => patch({ page_icons: v })}
                  />
                  <Row label="Animation speed">
                    <Segmented
                      options={['Normal', 'Fast']}
                      value={config.anim_speed}
                      onChange={(v) =>
                        patch({
                          anim_speed: v as AenzoriaConfig['anim_speed'],
                        })
                      }
                    />
                  </Row>
                  <ToggleRow
                    label="Motion blur"
                    checked={config.motion_blur}
                    onChange={(v) => patch({ motion_blur: v })}
                  />
                  <Row label="Color de acento">
                    <div className="flex items-center gap-2">
                      {ACCENT_PRESETS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => patch({ accent: c })}
                          aria-label={`Color ${c}`}
                          className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                            config.accent === c
                              ? 'ring-2 ring-white scale-110'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </Row>
                </Card>
              </div>
            )}

            {/* 5. MASCOTA */}
            {section === 'mascot' && (
              <div className="space-y-4">
                {/* Vista previa en vivo */}
                <div
                  className="rounded-2xl border border-white/10 p-4 flex flex-col sm:flex-row items-center justify-between gap-4 relative overflow-hidden"
                  style={{
                    background: `radial-gradient(circle at 22% 50%, ${config.accent}24, #0d0e15 70%)`,
                  }}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-24 h-24 rounded-2xl bg-[#07070c]/90 border border-white/10 flex items-center justify-center shrink-0 shadow-inner overflow-visible">
                      <AenzoriaMascot
                        size={84}
                        pose={livePreviewPose}
                        customPoses={config.mascot_custom_poses}
                        animate={config.mascot_breathing}
                        talking={previewTalking}
                        musicPlaying={livePreviewPose === 'music'}
                        eyesFollow={config.eyes_follow}
                        accent={config.accent}
                        onPet={() => {
                          setPreviewPoseId('heart');
                          onPreviewMascotPose?.('heart');
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: config.accent }}
                        />
                        {config.mascot_mode === 'auto'
                          ? 'Modo Automático'
                          : 'Modo Pose fija'}
                      </div>
                      <h3 className="text-base font-display font-bold text-white">
                        {livePoseMeta.label}
                      </h3>
                      <p className="text-xs text-zinc-400">
                        Haz clic en cualquier pose o acaricia la mascota para ver las reacciones.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewTalking((v) => !v)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                        previewTalking
                          ? 'bg-[#38bdf8]/25 text-[#67e8f9] border border-[#38bdf8]/50'
                          : 'bg-white/8 hover:bg-white/14 text-zinc-200 border border-white/10'
                      }`}
                    >
                      {previewTalking ? 'Hablando' : 'Probar voz'}
                    </button>
                    {previewPoseId && previewPoseId !== config.mascot_fixed_pose && (
                      <button
                        type="button"
                        onClick={() => handleLockPose(previewPoseId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                        style={{ backgroundColor: config.accent }}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        Fijar esta pose
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewPoseId(null);
                        setPreviewTalking(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-medium text-zinc-200 cursor-pointer"
                    >
                      Estado real
                    </button>
                  </div>
                </div>

                {/* Selector de Modo */}
                <Card title="Modo de comportamiento">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        {
                          id: 'auto' as MascotMode,
                          title: 'Automático',
                          desc: 'Reacciona a música, Chat, Pomodoro, hover e inactividad',
                        },
                        {
                          id: 'fixed' as MascotMode,
                          title: 'Pose fija',
                          desc: 'Mantiene siempre la expresión o GIF que elijas',
                        },
                      ] as const
                    ).map((m) => {
                      const active = config.mascot_mode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setPreviewPoseId(null);
                            patch({ mascot_mode: m.id });
                          }}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1c1829] border-[#a855f7]'
                              : 'bg-[#12131b] border-white/8 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-white">
                              {m.title}
                            </span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-[#a855f7]" />
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-400 mt-1">
                            {m.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </Card>

                {/* Cuadrícula interactiva de poses + subida personalizada */}
                <Card title="Galería de poses y expresiones">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/6">
                    <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={removeBgOnUpload}
                        onChange={(e) => setRemoveBgOnUpload(e.target.checked)}
                        className="rounded accent-[#a855f7] cursor-pointer"
                      />
                      Quitar fondo blanco al subir imagen (PNG/JPG)
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingMascot}
                        onClick={() => mascotUploadRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer transition-opacity disabled:opacity-50"
                        style={{ backgroundColor: config.accent }}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingMascot
                          ? 'Procesando'
                          : 'Subir imagen / GIF personalizado'}
                      </button>
                      <input
                        ref={mascotUploadRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadCustomMascot(f);
                          e.target.value = '';
                        }}
                      />
                    </div>
                  </div>

                  {uploadError && (
                    <div className="text-xs text-red-400">{uploadError}</div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {BUILTIN_MASCOT_POSES.map((pose) => {
                      const isFixedSelected =
                        config.mascot_mode === 'fixed' &&
                        config.mascot_fixed_pose === pose.id;
                      const isPreviewing = livePreviewPose === pose.id;
                      return (
                        <div
                          key={pose.id}
                          onClick={() => handleSelectPoseCard(pose.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectPoseCard(pose.id);
                            }
                          }}
                          className={`group relative rounded-xl border p-2.5 flex flex-col items-center text-center transition-all cursor-pointer ${
                            isFixedSelected
                              ? 'bg-[#1c172b] border-[#a855f7]'
                              : isPreviewing
                              ? 'bg-[#181925] border-white/30'
                              : 'bg-[#101119] border-white/8 hover:border-white/20'
                          }`}
                        >
                          <div className="w-16 h-16 rounded-xl bg-[#0b0c14] border border-white/10 flex items-center justify-center mb-2 overflow-visible shrink-0">
                            <AenzoriaMascot
                              size={52}
                              pose={pose.id}
                              customPoses={config.mascot_custom_poses}
                              animate={config.mascot_breathing}
                              eyesFollow={isPreviewing && config.eyes_follow}
                              accent={config.accent}
                              onPet={() => handleSelectPoseCard(pose.id)}
                            />
                          </div>
                          <div className="text-xs font-semibold text-white">
                            {pose.label}
                          </div>
                          <div className="text-[10px] text-zinc-500 line-clamp-1 mt-0.5">
                            {pose.hint}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLockPose(pose.id);
                            }}
                            className={`mt-2 px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer transition-colors ${
                              isFixedSelected
                                ? 'bg-[#a855f7] text-white'
                                : 'bg-white/6 text-zinc-300 hover:bg-white/14'
                            }`}
                          >
                            {isFixedSelected ? 'Fijada' : 'Fijar'}
                          </button>
                        </div>
                      );
                    })}

                    {(config.mascot_custom_poses || []).map((cp) => {
                      const isFixedSelected =
                        config.mascot_mode === 'fixed' &&
                        config.mascot_fixed_pose === cp.id;
                      const isPreviewing = livePreviewPose === cp.id;
                      return (
                        <div
                          key={cp.id}
                          onClick={() => handleSelectPoseCard(cp.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectPoseCard(cp.id);
                            }
                          }}
                          className={`group relative rounded-xl border p-2.5 flex flex-col items-center text-center transition-all cursor-pointer ${
                            isFixedSelected
                              ? 'bg-[#1c172b] border-[#a855f7]'
                              : isPreviewing
                              ? 'bg-[#181925] border-white/30'
                              : 'bg-[#101119] border-white/8 hover:border-white/20'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCustomPose(cp.id);
                            }}
                            title="Eliminar pose personalizada"
                            aria-label="Eliminar pose"
                            className="absolute top-1.5 right-1.5 p-1 rounded-md text-zinc-500 hover:text-red-400 hover:bg-white/8 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                          <div className="w-16 h-16 rounded-xl bg-[#07070b] border border-white/6 flex items-center justify-center mb-2 overflow-visible">
                            <AenzoriaMascot
                              size={52}
                              pose={cp.id}
                              customPoses={config.mascot_custom_poses}
                              animate={config.mascot_breathing}
                              eyesFollow={false}
                              accent={config.accent}
                              onPet={() => handleSelectPoseCard(cp.id)}
                            />
                          </div>
                          <div className="text-xs font-semibold text-white truncate max-w-full px-1">
                            {cp.label}
                          </div>
                          <div className="text-[10px] text-zinc-500 mt-0.5">
                            {cp.isGif
                              ? 'GIF animado'
                              : cp.bgRemoved
                              ? 'Sin fondo'
                              : 'Personalizada'}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLockPose(cp.id);
                            }}
                            className={`mt-2 px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer transition-colors ${
                              isFixedSelected
                                ? 'bg-[#a855f7] text-white'
                                : 'bg-white/6 text-zinc-300 hover:bg-white/14'
                            }`}
                          >
                            {isFixedSelected ? 'Fijada' : 'Fijar'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </Card>

                {/* Toggles individuales de reacciones automáticas */}
                <Card title="Reacciones automáticas y animación">
                  <ToggleRow
                    label="Saludar al abrir el Notch o pasar el mouse"
                    sub="Muestra Saludando o Corazón con un salto suave"
                    checked={config.mascot_react_hover}
                    onChange={(v) => patch({ mascot_react_hover: v })}
                  />
                  <ToggleRow
                    label="Ponerse audífonos al reproducir música"
                    sub="Activa pose Música con movimiento rítmico"
                    checked={config.mascot_react_music}
                    onChange={(v) => patch({ mascot_react_music: v })}
                  />
                  <ToggleRow
                    label="Laptop, Pensando e Idea en Ask AENZORIA y Pomodoro"
                    sub="Cambia entre Laptop, Curioso (?) al pensar e Idea al responder"
                    checked={config.mascot_react_work}
                    onChange={(v) => patch({ mascot_react_work: v })}
                  />
                  <ToggleRow
                    label="Dormirse tras minutos sin actividad"
                    sub="Cambia suavemente a Durmiendo con Zzz"
                    checked={config.mascot_react_sleep}
                    onChange={(v) => patch({ mascot_react_sleep: v })}
                  />
                  {config.mascot_react_sleep && (
                    <Row label="Minutos para dormirse">
                      <Stepper
                        value={config.sleep_min}
                        unit=" min"
                        step={1}
                        min={1}
                        max={30}
                        onChange={(v) => patch({ sleep_min: v })}
                      />
                    </Row>
                  )}
                  <ToggleRow
                    label="Animación de respiración y rebote"
                    sub="Flotación constante y rebote spring al cambiar de pose"
                    checked={config.mascot_breathing}
                    onChange={(v) =>
                      patch({ mascot_breathing: v, animate: v })
                    }
                  />
                  <ToggleRow
                    label="Inclinación suave hacia el cursor"
                    checked={config.eyes_follow}
                    onChange={(v) => patch({ eyes_follow: v })}
                  />
                  <div className="pt-1 text-[11px] text-zinc-500">
                    Todos los cambios y poses personalizadas se guardan automáticamente en config.json.
                  </div>
                </Card>
              </div>
            )}

            {/* 6. MUSIC AND LYRICS */}
            {section === 'music' && (
              <div className="space-y-4">
                <Card title="Music and lyrics">
                  <ToggleRow
                    label="Show lyrics"
                    sub="Letras sincronizadas en vivo desde LRCLIB"
                    checked={config.lyrics_on}
                    onChange={(v) => patch({ lyrics_on: v })}
                  />
                  <Row label="Show lyrics earlier">
                    <Segmented
                      options={['Off', '0.3 s', '0.6 s', '1 s']}
                      value={
                        config.lyrics_offset === 0
                          ? 'Off'
                          : config.lyrics_offset === 0.3
                          ? '0.3 s'
                          : config.lyrics_offset === 0.6
                          ? '0.6 s'
                          : '1 s'
                      }
                      onChange={(v) =>
                        patch({
                          lyrics_offset:
                            v === 'Off'
                              ? 0
                              : v === '0.3 s'
                              ? 0.3
                              : v === '0.6 s'
                              ? 0.6
                              : 1.0,
                        })
                      }
                    />
                  </Row>
                </Card>

                <Card title="Spotify Cuenta & Escritorio PC (Windows)">
                  <p className="text-xs text-zinc-400">
                    Inicia sesión con tu cuenta de Spotify para controlar y
                    reproducir música desde el Notch, o sincroniza en tiempo real
                    con Spotify Desktop de tu PC.
                  </p>

                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0d0f15] border border-white/8 px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          smtcSpotifyActive ? 'bg-[#1db954]' : 'bg-zinc-600'
                        }`}
                      />
                      <Laptop className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                      <span className="text-[11px] text-zinc-300 truncate">
                        {smtcSpotifyActive
                          ? 'Spotify Desktop PC detectado en vivo (Windows SMTC)'
                          : 'Spotify Desktop PC listo para sincronizar en tu escritorio'}
                      </span>
                    </div>
                    {spotifyDeviceName && (
                      <span className="text-[10px] font-semibold text-[#1db954] shrink-0">
                        {spotifyDeviceName}
                      </span>
                    )}
                  </div>

                  {spotifyConnectedState ? (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {spotifyUser?.imageUrl && (
                            <img
                              src={spotifyUser.imageUrl}
                              alt={spotifyUser.display_name}
                              className="w-8 h-8 rounded-full object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {spotifyUser?.display_name || 'Cuenta Spotify'}
                            </div>
                            <div className="text-[11px] text-[#1db954]">
                              {spotifySdkReady
                                ? 'Reproductor interno AENZORIA activo'
                                : spotifyPremiumRequired
                                ? 'Conectado (Cuenta Free · sincronizado con Spotify Desktop)'
                                : 'Cuenta Spotify conectada y sincronizada'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                          <button
                            type="button"
                            onClick={async () => {
                              setSpotifySyncMsg('');
                              const handler =
                                onSyncSpotifyDevice || transferSpotifyPlayback;
                              const res = await handler('desktop').catch(
                                () => ({
                                  ok: false,
                                  message: 'No se pudo sincronizar con PC.',
                                })
                              );
                              setSpotifySyncMsg(res.message);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                          >
                            <Laptop className="w-3 h-3 text-[#1db954]" />
                            Sincronizar PC
                          </button>
                          <button
                            type="button"
                            onClick={() => openSpotifyApp('spotify:')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1db954]/18 hover:bg-[#1db954]/28 text-xs font-medium text-[#1db954] cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Abrir Spotify
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              disconnectSpotify();
                              setSpotifyUser(null);
                              setSpotifySyncMsg('');
                              onSpotifyConnected?.();
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-red-500/20 text-xs text-zinc-200 hover:text-red-300 cursor-pointer"
                          >
                            Desconectar
                          </button>
                        </div>
                      </div>
                      {spotifySyncMsg && (
                        <div className="text-[11px] text-[#1db954]">
                          {spotifySyncMsg}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 pt-1">
                      <Row label="Spotify Client ID (PKCE)">
                        <input
                          type="text"
                          value={config.spotify_client_id || ''}
                          onChange={(e) =>
                            patch({ spotify_client_id: e.target.value.trim() })
                          }
                          placeholder="Pega tu Client ID de Spotify Developer"
                          className="bg-[#1b1c24] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white w-56 focus:outline-none focus:border-[#1db954]"
                        />
                      </Row>

                      <div className="rounded-lg bg-[#0b0c11] border border-white/8 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-zinc-400 font-medium">
                            Redirect URIs para Spotify Developer Dashboard:
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              openSpotifyApp(
                                'https://developer.spotify.com/dashboard'
                              )
                            }
                            className="inline-flex items-center gap-1 text-[10px] text-[#1db954] hover:underline cursor-pointer shrink-0"
                          >
                            <ExternalLink className="w-2.5 h-2.5" />
                            Abrir Spotify Developer
                          </button>
                        </div>
                        {[
                          getSpotifyRedirectUri(),
                          ...(window.aenzoriaElectron?.isElectron
                            ? []
                            : ['http://127.0.0.1:43821/auth/spotify/callback']),
                        ].map((uri) => (
                          <div
                            key={uri}
                            className="flex items-center justify-between gap-2 bg-[#15161f] rounded px-2 py-1"
                          >
                            <code className="text-[10px] text-zinc-300 truncate font-mono">
                              {uri}
                            </code>
                            <button
                              type="button"
                              onClick={() => copyRedirectUri(uri)}
                              className="inline-flex items-center gap-1 text-[10px] text-zinc-300 hover:text-white cursor-pointer shrink-0"
                            >
                              {copiedUri === uri ? (
                                <>
                                  <Check className="w-3 h-3 text-[#1db954]" />
                                  Copiado
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  Copiar
                                </>
                              )}
                            </button>
                          </div>
                        ))}
                      </div>

                      {spotifyError && (
                        <div className="rounded-lg bg-amber-500/15 border border-amber-400/35 px-3 py-2 text-xs text-amber-200 leading-relaxed">
                          {spotifyError}
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openSpotifyApp('spotify:')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/16 text-xs text-zinc-100 cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Abrir Spotify PC
                        </button>
                        <button
                          type="button"
                          disabled={spotifyBusy}
                          onClick={async () => {
                            setSpotifyError('');
                            const rawId = (config.spotify_client_id || '').trim();
                            if (rawId && !isValidSpotifyClientId(rawId)) {
                              setSpotifyError(
                                'El Client ID ingresado no es válido. Copia el Client ID de tu app en Spotify Developer Dashboard.'
                              );
                              return;
                            }
                            setSpotifyBusy(true);
                            try {
                              const profile = await connectSpotify(rawId || undefined);
                              setSpotifyUser(profile);
                              onSpotifyConnected?.();
                            } catch (err) {
                              setSpotifyError(
                                err instanceof Error
                                  ? err.message
                                  : 'Debes ingresar tu Client ID de Spotify Developer antes de conectar.'
                              );
                            } finally {
                              setSpotifyBusy(false);
                            }
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#1db954] hover:bg-[#1ed760] text-black text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {spotifyBusy
                            ? 'Conectando'
                            : 'Conectar Spotify'}
                        </button>
                      </div>
                    </div>
                  )}
                </Card>
              </div>
            )}

            {/* 6. NOTIFICATIONS */}
            {section === 'notifications' && (
              <div className="space-y-4">
                <Card title="Notifications">
                  <ToggleRow
                    label="Show notifications"
                    checked={config.notch_notifications}
                    onChange={(v) => patch({ notch_notifications: v })}
                  />
                  <ToggleRow
                    label="Show message preview"
                    checked={config.message_preview}
                    onChange={(v) => patch({ message_preview: v })}
                  />
                </Card>

                <Card title="Today page">
                  <div className="rounded-xl bg-[#0b0c11] border border-white/8 p-3 grid grid-cols-2 gap-3 mb-3">
                    <div className="rounded-lg bg-[#15161f] p-2.5 text-[11px] text-zinc-400">
                      <div className="text-white font-semibold mb-1">
                        Notifications
                      </div>
                      You&apos;re all caught up
                    </div>
                    <div className="rounded-lg bg-[#15161f] p-2.5 text-[11px] text-zinc-400">
                      <div className="text-white font-semibold mb-1">
                        Calendar & Tasks
                      </div>
                      November 2026
                    </div>
                  </div>
                  <ToggleRow
                    label="Show Today page"
                    checked={config.today_page}
                    onChange={(v) => {
                      const nextPages = config.pages.map((p) =>
                        p.id === 'today' ? { ...p, on: v } : p
                      );
                      patch({ today_page: v, pages: nextPages });
                    }}
                  />
                </Card>
              </div>
            )}

            {/* 7. WIDGETS */}
            {section === 'widgets' && (
              <div className="space-y-4">
                <Card title="Widgets page">
                  <ToggleRow
                    label="Show Widgets page"
                    checked={config.widgets_page}
                    onChange={(v) => {
                      const nextPages = config.pages.map((p) =>
                        p.id === 'status' ? { ...p, on: v } : p
                      );
                      patch({ widgets_page: v, pages: nextPages });
                    }}
                  />
                  <Row label="Position">
                    <Segmented
                      options={['Left', 'Right']}
                      value={config.widgets_side}
                      onChange={(v) =>
                        patch({ widgets_side: v as 'Left' | 'Right' })
                      }
                    />
                  </Row>
                </Card>

                <Card title="Active widgets">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { k: 'week', label: 'This week' },
                        { k: 'water', label: 'Water' },
                        { k: 'focus_today', label: 'Focus today' },
                        { k: 'worldclock', label: 'World clock' },
                        { k: 'battery', label: 'Battery' },
                        { k: 'mouse', label: 'Mouse' },
                        { k: 'countdown', label: 'Countdown' },
                        { k: 'weather', label: 'Weather' },
                      ] as Array<{
                        k: keyof AenzoriaConfig['widgets'];
                        label: string;
                      }>
                    ).map((w) => {
                      const active = config.widgets[w.k];
                      return (
                        <button
                          key={w.k}
                          type="button"
                          onClick={() => patchWidget(w.k, !active)}
                          className={`p-2.5 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#19231c] border-[#22c55e] text-white'
                              : 'bg-[#13141c] border-white/8 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                </Card>

                <Card title="World clock & Countdown">
                  <Row label="First city">
                    <select
                      value={config.world_city_1}
                      onChange={(e) => patch({ world_city_1: e.target.value })}
                      className="bg-[#1b1c24] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      {WORLD_CITIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </Row>
                  <Row label="Second city">
                    <select
                      value={config.world_city_2}
                      onChange={(e) => patch({ world_city_2: e.target.value })}
                      className="bg-[#1b1c24] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      {WORLD_CITIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </Row>
                  <Row label="Countdown to">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={config.countdown_title}
                        onChange={(e) =>
                          patch({ countdown_title: e.target.value })
                        }
                        className="bg-[#1b1c24] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white w-28"
                      />
                      <input
                        type="date"
                        value={config.countdown_date}
                        onChange={(e) =>
                          patch({ countdown_date: e.target.value })
                        }
                        className="bg-[#1b1c24] border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </div>
                  </Row>
                </Card>
              </div>
            )}

            {/* 8. ASK AENZORIA (IA & Google OAuth) */}
            {section === 'ask' && (
              <div className="space-y-4">
                <Card title="Gemini AI & Personalidad">
                  <Row label="Motor de IA (Gemini)">
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          aiConfigured === true
                            ? 'bg-[#22c55e]'
                            : aiConfigured === false
                            ? 'bg-[#f5a623]'
                            : 'bg-zinc-500'
                        }`}
                      />
                      <span
                        className={
                          aiConfigured === true
                            ? 'text-[#22c55e] font-medium'
                            : 'text-zinc-300'
                        }
                      >
                        {aiConfigured === true
                          ? 'Gemini IA activo (Streaming rápido)'
                          : aiConfigured === false
                          ? 'Gestionado en Settings > Secrets'
                          : 'Verificando'}
                      </span>
                    </div>
                  </Row>
                  <Row label="Personalidad">
                    <select
                      value={config.tone}
                      onChange={(e) =>
                        patch({ tone: e.target.value as ToneKey })
                      }
                      className="bg-[#1b1c24] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white"
                    >
                      {(Object.keys(TONES_INFO) as ToneKey[]).map((t) => (
                        <option key={t} value={t}>
                          {t} — {TONES_INFO[t]}
                        </option>
                      ))}
                    </select>
                  </Row>
                  <ToggleRow
                    label="Global shortcut (Ctrl + Alt + Space)"
                    checked={config.hotkey}
                    onChange={(v) => patch({ hotkey: v })}
                  />
                  <ToggleRow
                    label="Leer respuestas en voz alta (TTS)"
                    checked={config.speak}
                    onChange={(v) => patch({ speak: v })}
                  />
                  <div className="space-y-1 pt-1">
                    <label className="text-xs text-zinc-300">
                      Instrucciones adicionales
                    </label>
                    <textarea
                      rows={2}
                      value={config.extra}
                      onChange={(e) => patch({ extra: e.target.value })}
                      placeholder="Ej: Respuestas breves, enfoque en programación..."
                      className="w-full bg-[#1b1c24] border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder:text-zinc-500"
                    />
                  </div>
                </Card>

                <Card title="Cuenta de Google (Calendar y Gmail)">
                  {googleUser && googleTokenActive ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {googleUser.photoURL && (
                          <img
                            src={googleUser.photoURL}
                            alt={googleUser.displayName || 'Google'}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {googleUser.displayName || 'Cuenta conectada'}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {googleUser.email}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onGoogleLogout}
                        className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-red-500/20 text-xs text-zinc-200 hover:text-red-300 cursor-pointer"
                      >
                        Desconectar
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-xs text-zinc-400">
                        Conecta tu cuenta de Google para leer/crear eventos en
                        Calendar y revisar o enviar correos de Gmail.
                      </p>
                      <GoogleSignInButton onClick={onGoogleLogin} />
                    </div>
                  )}
                </Card>
              </div>
            )}

            {/* 9. TO-DO */}
            {section === 'todo' && (
              <div className="space-y-4">
                <Card title="Recordatorios y vista">
                  <ToggleRow
                    label="When a task starts"
                    checked={config.task_remind_start}
                    onChange={(v) => patch({ task_remind_start: v })}
                  />
                  <ToggleRow
                    label="When time is up"
                    checked={config.task_remind_end}
                    onChange={(v) => patch({ task_remind_end: v })}
                  />
                  <Row label="Snooze for">
                    <Segmented
                      options={['5 min', '10 min', '15 min']}
                      value={`${config.task_snooze} min`}
                      onChange={(v) =>
                        patch({
                          task_snooze: parseInt(v, 10) as 5 | 10 | 15,
                        })
                      }
                    />
                  </Row>
                  <Row label="Week starts on">
                    <Segmented
                      options={['Sunday', 'Monday']}
                      value={config.week_start}
                      onChange={(v) =>
                        patch({ week_start: v as 'Sunday' | 'Monday' })
                      }
                    />
                  </Row>
                  <Row label="Default view">
                    <Segmented
                      options={['Month', 'Week']}
                      value={config.task_view}
                      onChange={(v) =>
                        patch({ task_view: v as 'Month' | 'Week' })
                      }
                    />
                  </Row>
                </Card>

                <Card title="Google Calendar">
                  <ToggleRow
                    label="Calendar link (sincronización)"
                    checked={config.task_calendar_sync}
                    onChange={(v) => patch({ task_calendar_sync: v })}
                  />
                  {!googleTokenActive && (
                    <div className="pt-2">
                      <GoogleSignInButton
                        onClick={onGoogleLogin}
                        label="Conectar Google Calendar"
                      />
                    </div>
                  )}
                </Card>
              </div>
            )}

            {/* 10. POMODORO */}
            {section === 'pomodoro' && (
              <Card title="Duración de ciclos">
                <Row label="Focus">
                  <Stepper
                    value={config.pomo_work}
                    unit=" min"
                    step={1}
                    min={1}
                    max={120}
                    onChange={(v) => patch({ pomo_work: v })}
                  />
                </Row>
                <Row label="Short break">
                  <Stepper
                    value={config.pomo_break}
                    unit=" min"
                    step={1}
                    min={1}
                    max={60}
                    onChange={(v) => patch({ pomo_break: v })}
                  />
                </Row>
                <Row label="Long break">
                  <Stepper
                    value={config.pomo_long}
                    unit=" min"
                    step={1}
                    min={1}
                    max={90}
                    onChange={(v) => patch({ pomo_long: v })}
                  />
                </Row>
                <ToggleRow
                  label="Auto-start next cycle"
                  checked={config.pomo_auto}
                  onChange={(v) => patch({ pomo_auto: v })}
                />
              </Card>
            )}

            {/* 11. WATER */}
            {section === 'water' && (
              <Card title="Hydration">
                <ToggleRow
                  label="Water reminders"
                  checked={config.water_on}
                  onChange={(v) => patch({ water_on: v })}
                />
                <Row label="Daily goal">
                  <Segmented
                    options={['1.5 L', '2 L', '2.5 L', '3 L']}
                    value={`${config.water_goal_l} L`}
                    onChange={(v) =>
                      patch({
                        water_goal_l: parseFloat(v.replace(' L', '')) || 1.5,
                      })
                    }
                  />
                </Row>
                <Row label="Bottle size">
                  <Stepper
                    value={config.water_bottle_ml}
                    unit=" ml"
                    step={50}
                    min={100}
                    max={2000}
                    onChange={(v) => patch({ water_bottle_ml: v })}
                  />
                </Row>
                <Row label="Active from">
                  <input
                    type="time"
                    value={config.water_start}
                    onChange={(e) => patch({ water_start: e.target.value })}
                    className="bg-[#1b1c24] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono-tabular"
                  />
                </Row>
                <Row label="Active until">
                  <input
                    type="time"
                    value={config.water_end}
                    onChange={(e) => patch({ water_end: e.target.value })}
                    className="bg-[#1b1c24] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white font-mono-tabular"
                  />
                </Row>
                <Row label={`Today's progress (${config.water_ml} ml)`}>
                  <button
                    type="button"
                    onClick={onResetWater}
                    className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                  >
                    Reset
                  </button>
                </Row>
              </Card>
            )}

            {/* 12. SHELF */}
            {section === 'shelf' && (
              <div className="space-y-4">
                <Card title="Shelf & Clipboard history">
                  <ToggleRow
                    label="Start with an empty shelf"
                    checked={config.shelf_start_empty}
                    onChange={(v) => patch({ shelf_start_empty: v })}
                  />
                  <Row label="Clipboard history limit">
                    <Stepper
                      value={config.clip_limit}
                      unit=" items"
                      step={5}
                      min={5}
                      max={50}
                      onChange={(v) => patch({ clip_limit: v })}
                    />
                  </Row>
                  <ToggleRow
                    label="Remember after restart"
                    checked={config.clip_remember}
                    onChange={(v) => patch({ clip_remember: v })}
                  />
                </Card>

                <Card title="Copy text from screen (OCR)">
                  <ToggleRow
                    label="Shortcut Ctrl + Alt + T"
                    sub="Abre captura/extracción de texto desde imagen con Gemini"
                    checked={config.ocr_shortcut}
                    onChange={(v) => patch({ ocr_shortcut: v })}
                  />
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={onOpenOcrModal}
                      className="px-3.5 py-2 rounded-xl bg-[#f5a623] text-[#1a1204] text-xs font-semibold cursor-pointer"
                    >
                      Probar Copy text from screen
                    </button>
                  </div>
                </Card>
              </div>
            )}

            {/* 13. HUD & POPUPS */}
            {section === 'hud' && (
              <div className="space-y-4">
                <Card title="Indicators">
                  <HudToggleRow
                    label="Volume"
                    checked={config.hud_volume}
                    onChange={(v) => patch({ hud_volume: v })}
                    onTest={() => onTestHud('Volume · 75%', 75, config.accent)}
                  />
                  <HudToggleRow
                    label="Brightness"
                    checked={config.hud_brightness}
                    onChange={(v) => patch({ hud_brightness: v })}
                    onTest={() => onTestHud('Brightness · 85%', 85, '#f5a623')}
                  />
                  <HudToggleRow
                    label="Caps Lock"
                    checked={config.hud_capslock}
                    onChange={(v) => patch({ hud_capslock: v })}
                    onTest={() => onTestHud('Caps Lock ON', undefined, '#7c5cff')}
                  />
                  <HudToggleRow
                    label="Input language"
                    checked={config.hud_input_lang}
                    onChange={(v) => patch({ hud_input_lang: v })}
                    onTest={() => onTestHud('Input · ES (Chile)', undefined, '#3b82f6')}
                  />
                </Card>

                <Card title="Popups">
                  <HudToggleRow
                    label="Battery"
                    checked={config.hud_battery}
                    onChange={(v) => patch({ hud_battery: v })}
                    onTest={() => onTestHud('Battery · 92% Charging', 92, '#34c759')}
                  />
                  <HudToggleRow
                    label="Wi-Fi"
                    checked={config.hud_wifi}
                    onChange={(v) => patch({ hud_wifi: v })}
                    onTest={() => onTestHud('Wi-Fi Connected', undefined, '#2f9bff')}
                  />
                  <HudToggleRow
                    label="Bluetooth headset"
                    checked={config.hud_bluetooth}
                    onChange={(v) => patch({ hud_bluetooth: v })}
                    onTest={() => onTestHud('Headset Connected · 80%', 80, '#8a6cf0')}
                  />
                </Card>
              </div>
            )}

            {/* 14. ABOUT */}
            {section === 'about' && (
              <div className="flex flex-col items-center text-center py-6 space-y-4">
                <img
                  src="assets/aenzoria_icono.png"
                  alt="AENZORIA"
                  className="w-20 h-20 rounded-2xl object-contain"
                />
                <div>
                  <h3 className="text-xl font-display font-bold text-white">
                    AENZORIA
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5 font-mono-tabular">
                    Version 1.5.2
                  </p>
                </div>
                <p className="text-xs text-zinc-300 max-w-md leading-relaxed">
                  Asistente inteligente flotante estilo Aenzoria con mascota
                  interactiva, música y letras sincronizadas LRCLIB, Pomodoro,
                  agua, estante de archivos, tareas, Google Calendar, Gmail y
                  Gemini AI.
                </p>
                <div className="flex items-center gap-3 pt-2 flex-wrap justify-center">
                  <a
                    href={
                      typeof window !== 'undefined' &&
                      window.location.protocol === 'file:'
                        ? 'https://github.com/Crt2026/AENZORIA/releases'
                        : '/download'
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 border border-[#38bdf8]/30 text-xs font-semibold text-sky-300"
                  >
                    Descargar Windows (.zip)
                  </a>
                  <a
                    href="https://github.com/Crt2026/AENZORIA"
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-medium text-white"
                  >
                    GitHub Repository
                  </a>
                </div>
                <p className="text-[11px] text-zinc-500 pt-2">
                  Créditos: Crt2026 · AENZORIA Project
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const Card: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <div className="rounded-2xl bg-[#151621] border border-white/12 p-4 space-y-3 shadow-sm">
    <div className="text-xs font-semibold text-zinc-200">{title}</div>
    <div className="space-y-3">{children}</div>
  </div>
);

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-xs text-zinc-200">{label}</span>
    {children}
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  sub?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, sub, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4">
    <div className="min-w-0">
      <div className="text-xs text-zinc-200">{label}</div>
      {sub && <div className="text-[11px] text-zinc-500">{sub}</div>}
    </div>
    <Switch checked={checked} onChange={onChange} />
  </div>
);

const HudToggleRow: React.FC<{
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  onTest: () => void;
}> = ({ label, checked, onChange, onTest }) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-xs text-zinc-200">{label}</span>
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={onTest}
        className="px-2 py-0.5 rounded-md bg-white/6 hover:bg-white/12 text-[11px] text-zinc-300 cursor-pointer"
      >
        Probar
      </button>
      <Switch checked={checked} onChange={onChange} />
    </div>
  </div>
);

const Stepper: React.FC<{
  value: number;
  unit: string;
  step: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}> = ({ value, unit, step, min, max, onChange }) => (
  <div className="inline-flex items-center gap-2 bg-[#1c1d27] border border-white/10 rounded-lg px-2 py-1">
    <button
      type="button"
      onClick={() => onChange(Math.max(min, value - step))}
      className="w-5 h-5 rounded bg-white/8 hover:bg-white/15 text-xs text-white cursor-pointer"
    >
      -
    </button>
    <span className="text-xs font-mono-tabular text-white min-w-[60px] text-center">
      {value}
      {unit}
    </span>
    <button
      type="button"
      onClick={() => onChange(Math.min(max, value + step))}
      className="w-5 h-5 rounded bg-white/8 hover:bg-white/15 text-xs text-white cursor-pointer"
    >
      +
    </button>
  </div>
);

const Switch: React.FC<{
  checked: boolean;
  color?: string;
  onChange: (v: boolean) => void;
}> = ({ checked, color = '#7c5cff', onChange }) => {
  const [stretching, setStretching] = useState(false);

  const handleToggle = () => {
    setStretching(true);
    window.setTimeout(() => setStretching(false), 180);
    onChange(!checked);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={handleToggle}
      className="w-10 h-5.5 rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 active:scale-[0.94] flex items-center"
      style={{
        backgroundColor: checked ? color : '#333442',
        justifyContent: checked ? 'flex-end' : 'flex-start',
      }}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 520, damping: 30, mass: 0.7 }}
        animate={{
          scaleX: stretching ? 1.28 : 1,
          scaleY: stretching ? 0.9 : 1,
        }}
        className="block w-4.5 h-4.5 rounded-full bg-white shadow-sm"
      />
    </button>
  );
};

const Segmented: React.FC<{
  options: string[];
  value: string;
  onChange: (val: string) => void;
}> = ({ options, value, onChange }) => {
  const segId = useId();
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#191a23] border border-white/6 flex-wrap relative">
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`relative px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap active:scale-[0.94] ${
              active ? 'text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`seg-bg-${segId}`}
                transition={{
                  type: 'spring',
                  stiffness: 460,
                  damping: 32,
                  mass: 0.75,
                }}
                className="absolute inset-0 rounded-md bg-white shadow-sm"
              />
            )}
            <span className="relative z-10">{opt}</span>
          </button>
        );
      })}
    </div>
  );
};
