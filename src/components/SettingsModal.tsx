import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  GripVertical,
  KeyRound,
  Laptop,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AenzoriaConfig,
  BUILTIN_MASCOT_POSES,
  CornerRoundness,
  CustomMascotPose,
  MASCOT_POSE_CATEGORIES,
  MascotMode,
  MascotPoseCategory,
  NotchScale,
  PAGES_META,
  PageId,
  RingMode,
  SurfaceTheme,
  TONES_INFO,
  ToneKey,
  VisibilityMode,
  WORLD_CITIES,
} from '../types/aenzoria';
import { processCustomMascotFile } from '../utils/imageBgRemove';
import { openSpotifyApp, SpotifyProfile } from '../services/spotify';
import {
  ELECTRON_GOOGLE_REDIRECT_URI,
  getStoredGoogleClientId,
  setStoredGoogleClientId,
} from '../services/googleWorkspace';
import { DisplayInfo, UpdaterStateSnapshot } from '../types/electron';
import {
  NEURAL_VOICE_OPTIONS,
  NeuralVoiceId,
  speakNaturalVoice,
  stopActiveSpeech,
} from '../utils/tts';
import { AenzoriaMascot, resolveMascotPose } from './AenzoriaMascot';
import { GoogleSignInButton } from './GoogleSignInButton';
import { APP_ICON_THEMES, AppIconSquircle } from './AppIcons';
import { IosSwitch } from './IosSwitch';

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
  | 'updates'
  | 'about';

interface SettingsModalProps {
  config: AenzoriaConfig;
  initialSection?: SettingsSectionKey;
  activeMascotPose?: string;
  googleUser: User | null;
  googleTokenActive: boolean;
  googleAuthError?: string | null;
  smtcSpotifyActive?: boolean;
  spotifyDeviceName?: string | null;
  initialSpotifyNotice?: string | null;
  onGoogleLogin: () => void;
  onGoogleLogout: () => void;
  onSpotifyConnected?: (profile?: SpotifyProfile | null) => void;
  onSyncSpotifyDevice?: (
    target: 'notch' | 'desktop'
  ) => Promise<{ ok: boolean; deviceName?: string; message: string }>;
  onUpdate: (next: AenzoriaConfig) => void;
  onClose: () => void;
  onResetWater: () => void;
  onTestHud: (
    text: string,
    value?: number,
    color?: string,
    kind?: 'volume' | 'mute' | 'brightness' | 'battery' | 'wifi' | 'bluetooth' | 'info',
    extra?: { charging?: boolean; secondaryColor?: string; glowColor?: string }
  ) => void;
  onOpenOcrModal: () => void;
  onPreviewMascotPose?: (poseId: string) => void;
  ambientPrimaryColor?: string;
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
    id: 'updates',
    label: 'Actualizaciones',
    color: '#10b981',
    gradient: 'linear-gradient(135deg, #34d399 0%, #059669 100%)',
    glow: 'rgba(16,185,129,0.45)',
  },
  {
    id: 'about',
    label: 'About',
    color: '#64748b',
    gradient: 'linear-gradient(135deg, #94a3b8 0%, #334155 100%)',
    glow: 'rgba(100,116,139,0.38)',
  },
];


const ACCENT_PRESETS: Array<{ color: string; label: string }> = [
  { color: '#7c5cff', label: 'Morado Neón' },
  { color: '#06b6d4', label: 'Cian Mascota' },
  { color: '#3b82f6', label: 'Azul Apple' },
  { color: '#1db954', label: 'Verde Spotify' },
  { color: '#ec4899', label: 'Rosa / Magenta' },
  { color: '#f4f4f8', label: 'Blanco Puro' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  config,
  initialSection = 'general',
  activeMascotPose = 'idle',
  googleUser,
  googleTokenActive,
  googleAuthError = null,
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
  ambientPrimaryColor = '#ff4d6d',
}) => {
  const [section, setSection] = useState<SettingsSectionKey>(initialSection);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [previewPoseId, setPreviewPoseId] = useState<string | null>(null);
  const [previewTalking, setPreviewTalking] = useState(false);
  const [poseGalleryFilter, setPoseGalleryFilter] = useState<'all' | MascotPoseCategory>('all');
  const [poseSearchQuery, setPoseSearchQuery] = useState('');
  const [removeBgOnUpload, setRemoveBgOnUpload] = useState(true);
  const [uploadingMascot, setUploadingMascot] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [spotifySyncing, setSpotifySyncing] = useState(false);
  const [spotifySyncMsg, setSpotifySyncMsg] = useState('');
  const [pcDisplays, setPcDisplays] = useState<DisplayInfo[]>([]);
  const [syncingDisplay, setSyncingDisplay] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState(() => {
    try {
      return window.localStorage.getItem('aenzoria_gemini_api_key') || '';
    } catch {
      return '';
    }
  });
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [aiMaskedKey, setAiMaskedKey] = useState('');
  const [aiModel, setAiModel] = useState(() => {
    try {
      const saved = (window.localStorage.getItem('aenzoria_gemini_model') || '').trim();
      const allowed = new Set([
        'gemini-2.5-flash-lite',
        'gemini-3-flash-preview',
        'gemini-2.5-pro',
      ]);
      return allowed.has(saved) ? saved : 'gemini-2.5-flash-lite';
    } catch {
      return 'gemini-2.5-flash-lite';
    }
  });
  const [aiSource, setAiSource] = useState<'userData' | 'env' | 'none'>('none');
  const [aiEncryptionAvailable, setAiEncryptionAvailable] = useState(false);
  const [testingAiKey, setTestingAiKey] = useState(false);
  const [aiTestMsg, setAiTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [googleOAuthConfigOpen, setGoogleOAuthConfigOpen] = useState(false);
  const [googleClientIdInput, setGoogleClientIdInput] = useState(() =>
    getStoredGoogleClientId()
  );
  const [googleCopiedUri, setGoogleCopiedUri] = useState(false);
  const [googleClientSavedMsg, setGoogleClientSavedMsg] = useState<string | null>(
    null
  );
  const [updaterState, setUpdaterState] = useState<UpdaterStateSnapshot>({
    status: 'idle',
    currentVersion: '1.5.2',
    availableVersion: null,
    progress: 0,
  });
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const mascotUploadRef = useRef<HTMLInputElement>(null);
  const geminiSaveDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (geminiSaveDebounceRef.current) {
        window.clearTimeout(geminiSaveDebounceRef.current);
      }
    };
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    const maskLocal = (val: string) =>
      !val ? '' : val.length <= 8 ? '••••••••' : `${val.slice(0, 4)}••••••••${val.slice(-4)}`;

    const checkAi = async () => {
      let lsKey = '';
      let lsModel = '';
      try {
        lsKey = (window.localStorage.getItem('aenzoria_gemini_api_key') || '').trim();
        lsModel = (window.localStorage.getItem('aenzoria_gemini_model') || '').trim();
      } catch {
        // ignore
      }

      const allowedModels = new Set([
        'gemini-2.5-flash-lite',
        'gemini-3-flash-preview',
        'gemini-2.5-pro',
      ]);
      const normalizeModel = (m: string) => {
        const c = (m || '').trim();
        return allowedModels.has(c) ? c : 'gemini-2.5-flash-lite';
      };

      try {
        if (window.aenzoriaElectron?.loadGeminiConfig) {
          const st = await window.aenzoriaElectron.loadGeminiConfig();
          if (!cancelled && st) {
            const diskKey = (st.apiKey || '').trim();
            const diskGoogleClientId = (st.googleClientId || '').trim();
            const chosenModel = normalizeModel(st.model || lsModel || 'gemini-2.5-flash-lite');
            if (diskGoogleClientId) {
              setGoogleClientIdInput(diskGoogleClientId);
              try {
                window.localStorage.setItem('aenzoria_google_client_id', diskGoogleClientId);
              } catch {
                // ignore
              }
            }
            if (diskKey) {
              setGeminiKeyInput(diskKey);
              setAiConfigured(true);
              setAiMaskedKey(st.maskedKey || maskLocal(diskKey));
              setAiSource(st.source || 'userData');
              try {
                window.localStorage.setItem('aenzoria_gemini_api_key', diskKey);
                window.localStorage.setItem('aenzoria_gemini_model', chosenModel);
              } catch {
                // ignore
              }
            } else if (lsKey) {
              setGeminiKeyInput(lsKey);
              setAiConfigured(true);
              setAiMaskedKey(maskLocal(lsKey));
              setAiSource('userData');
              window.aenzoriaElectron
                .saveGeminiConfig?.({ apiKey: lsKey, model: chosenModel })
                .catch(() => {});
            } else {
              setAiConfigured(Boolean(st.configured));
              setAiMaskedKey(st.maskedKey || '');
              setAiSource(st.source || 'none');
            }
            setAiModel(chosenModel);
            setAiEncryptionAvailable(Boolean(st.encryptionAvailable));
          }
          return;
        }
        if (window.aenzoriaElectron?.getAiSettings) {
          const st = await window.aenzoriaElectron.getAiSettings();
          if (!cancelled && st) {
            const key = (st.apiKey || lsKey || '').trim();
            if (key) setGeminiKeyInput(key);
            setAiConfigured(Boolean(st.configured || key));
            setAiMaskedKey(st.maskedKey || maskLocal(key));
            setAiModel(normalizeModel(st.model || lsModel || 'gemini-2.5-flash-lite'));
            setAiSource(st.source || (key ? 'userData' : 'none'));
            setAiEncryptionAvailable(Boolean(st.encryptionAvailable));
          }
          return;
        }
        const res = await fetch('/api/ai/settings');
        if (res.ok) {
          const data = (await res.json()) as {
            configured?: boolean;
            maskedKey?: string;
            model?: string;
            source?: 'userData' | 'env' | 'none';
          };
          if (!cancelled) {
            if (lsKey) setGeminiKeyInput(lsKey);
            setAiConfigured(Boolean(data?.configured || lsKey));
            setAiMaskedKey(data?.maskedKey || maskLocal(lsKey));
            setAiModel(normalizeModel(data?.model || lsModel || 'gemini-2.5-flash-lite'));
            setAiSource(data?.source || (lsKey ? 'userData' : 'none'));
          }
          return;
        }
      } catch {
        // ignore check failure
      }
      if (!cancelled) {
        if (lsKey) {
          setGeminiKeyInput(lsKey);
          setAiConfigured(true);
          setAiMaskedKey(maskLocal(lsKey));
        } else {
          setAiConfigured(false);
        }
      }
    };
    checkAi();
    return () => {
      cancelled = true;
    };
  }, [section]);

  useEffect(() => {
    const bridge = window.aenzoriaElectron;
    if (!bridge?.getUpdaterState) return;
    bridge
      .getUpdaterState()
      .then((snap) => {
        if (snap) setUpdaterState(snap);
      })
      .catch(() => {});
    const unsub = bridge.onUpdaterStatus?.((snap) => {
      if (snap) setUpdaterState(snap);
    });
    return () => unsub?.();
  }, []);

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

  const persistGeminiConfig = async (
    rawKey: string,
    modelChoice: string,
    showNotice = false
  ) => {
    const cleanKey = rawKey.trim();
    const maskLocal = (val: string) =>
      !val ? '' : val.length <= 8 ? '••••••••' : `${val.slice(0, 4)}••••••••${val.slice(-4)}`;

    try {
      if (cleanKey) {
        window.localStorage.setItem('aenzoria_gemini_api_key', cleanKey);
      } else {
        window.localStorage.removeItem('aenzoria_gemini_api_key');
      }
      window.localStorage.setItem('aenzoria_gemini_model', modelChoice);
    } catch {
      // ignore localStorage errors
    }

    if (window.aenzoriaElectron?.saveGeminiConfig) {
      const saved = await window.aenzoriaElectron.saveGeminiConfig({
        apiKey: cleanKey,
        model: modelChoice,
      });
      if (saved?.ok) {
        setAiConfigured(Boolean(saved.configured));
        setAiMaskedKey(saved.maskedKey || maskLocal(cleanKey));
        setAiSource(saved.configured ? 'userData' : 'none');
        if (typeof saved.encryptionAvailable === 'boolean') {
          setAiEncryptionAvailable(saved.encryptionAvailable);
        }
        if (showNotice && cleanKey) {
          setAiTestMsg({
            ok: true,
            text: 'API Key guardada automáticamente en config.json y localStorage.',
          });
        }
      }
      return;
    }

    setAiConfigured(Boolean(cleanKey));
    setAiMaskedKey(maskLocal(cleanKey));
    if (showNotice && cleanKey) {
      setAiTestMsg({
        ok: true,
        text: 'API Key guardada en localStorage. Pulsa "Probar y Guardar" para verificar conexión.',
      });
    }
  };

  const handleGeminiInputChange = (nextVal: string) => {
    setGeminiKeyInput(nextVal);
    if (geminiSaveDebounceRef.current) {
      window.clearTimeout(geminiSaveDebounceRef.current);
    }
    geminiSaveDebounceRef.current = window.setTimeout(() => {
      geminiSaveDebounceRef.current = null;
      void persistGeminiConfig(nextVal, aiModel, Boolean(nextVal.trim()));
    }, 400);
  };

  const handlePasteGeminiKey = async () => {
    try {
      let clipText = '';
      if (window.aenzoriaElectron?.getClipboardText) {
        clipText = (await window.aenzoriaElectron.getClipboardText()) || '';
      } else if (navigator.clipboard?.readText) {
        clipText = (await navigator.clipboard.readText()) || '';
      }
      if (clipText.trim()) {
        const clean = clipText.trim();
        if (geminiSaveDebounceRef.current) {
          window.clearTimeout(geminiSaveDebounceRef.current);
          geminiSaveDebounceRef.current = null;
        }
        setGeminiKeyInput(clean);
        await persistGeminiConfig(clean, aiModel, true);
      }
    } catch {
      // clipboard permission denied
    }
  };

  const handleTestAndSaveGeminiKey = async () => {
    if (testingAiKey) return;
    if (geminiSaveDebounceRef.current) {
      window.clearTimeout(geminiSaveDebounceRef.current);
      geminiSaveDebounceRef.current = null;
    }
    setTestingAiKey(true);
    setAiTestMsg(null);
    const cleanInput = geminiKeyInput.trim();
    try {
      await persistGeminiConfig(cleanInput, aiModel, false);
      const payload = {
        apiKey: cleanInput || undefined,
        model: aiModel,
      };
      if (window.aenzoriaElectron?.testAndSaveGeminiKey) {
        const res = await window.aenzoriaElectron.testAndSaveGeminiKey(payload);
        if (res?.ok && res?.connected) {
          setAiConfigured(true);
          if (res.maskedKey) setAiMaskedKey(res.maskedKey);
          if (res.model) setAiModel(res.model);
          setAiSource('userData');
          setAiTestMsg({
            ok: true,
            text: `Conectado correctamente (${res.model || aiModel}). Guardado en %APPDATA%\\AENZORIA\\config.json.`,
          });
        } else {
          setAiTestMsg({
            ok: false,
            text: res?.error || 'Clave guardada localmente, pero Gemini rechazó la conexión.',
          });
        }
      } else {
        const res = await fetch('/api/ai/test-and-save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          connected?: boolean;
          model?: string;
          maskedKey?: string;
          error?: string;
        };
        if (res.ok && data?.ok && data?.connected) {
          setAiConfigured(true);
          if (data.maskedKey) setAiMaskedKey(data.maskedKey);
          if (data.model) setAiModel(data.model);
          setAiTestMsg({
            ok: true,
            text: `Conectado correctamente (${data.model || aiModel}).`,
          });
        } else {
          setAiTestMsg({
            ok: false,
            text: data?.error || 'No se pudo validar la API Key de Gemini.',
          });
        }
      }
    } catch (err) {
      setAiTestMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Error al probar la API Key.',
      });
    } finally {
      setTestingAiKey(false);
    }
  };

  const handleClearGeminiKey = async () => {
    if (geminiSaveDebounceRef.current) {
      window.clearTimeout(geminiSaveDebounceRef.current);
      geminiSaveDebounceRef.current = null;
    }
    try {
      window.localStorage.removeItem('aenzoria_gemini_api_key');
    } catch {
      // ignore
    }
    setGeminiKeyInput('');
    if (window.aenzoriaElectron?.clearGeminiKey) {
      const res = await window.aenzoriaElectron.clearGeminiKey();
      setAiConfigured(Boolean(res?.configured));
      setAiMaskedKey(res?.maskedKey || '');
      setAiSource(res?.configured ? 'env' : 'none');
    } else {
      setAiConfigured(false);
      setAiMaskedKey('');
      setAiSource('none');
    }
    setAiTestMsg({
      ok: false,
      text: 'Clave personalizada eliminada de config.json y localStorage.',
    });
  };

  const handleCheckUpdates = async () => {
    if (window.aenzoriaElectron?.checkForUpdates) {
      setUpdaterState((prev) => ({ ...prev, status: 'checking', error: '' }));
      const snap = await window.aenzoriaElectron.checkForUpdates();
      if (snap) setUpdaterState(snap);
      return;
    }
    setUpdaterState((prev) => ({ ...prev, status: 'checking', error: '' }));
    try {
      const res = await fetch('/api/release');
      if (res.ok) {
        const rel = (await res.json()) as {
          version?: string;
          hasInstaller?: boolean;
          installerName?: string;
          zipUrl?: string;
        };
        setUpdaterState((prev) => ({
          ...prev,
          status: 'not-available',
          currentVersion: rel.version || prev.currentVersion,
          lastCheckedAt: new Date().toISOString(),
        }));
      }
    } catch {
      setUpdaterState((prev) => ({
        ...prev,
        status: 'error',
        error: 'No se pudo consultar el servidor de versiones.',
      }));
    }
  };

  const handleDownloadUpdate = async () => {
    if (!window.aenzoriaElectron?.downloadUpdate) return;
    const snap = await window.aenzoriaElectron.downloadUpdate();
    if (snap) setUpdaterState(snap);
  };

  const handlePickLocalUpdate = async () => {
    if (!window.aenzoriaElectron?.pickLocalUpdatePackage) return;
    const snap = await window.aenzoriaElectron.pickLocalUpdatePackage();
    if (snap) setUpdaterState(snap);
  };

  const handleInstallAndRestart = async () => {
    if (!window.aenzoriaElectron?.installUpdateAndRestart || installingUpdate) return;
    setInstallingUpdate(true);
    try {
      const res = await window.aenzoriaElectron.installUpdateAndRestart();
      if (!res?.ok) {
        setUpdaterState((prev) => ({
          ...prev,
          status: 'error',
          error: res?.error || 'No se pudo iniciar la actualización.',
        }));
        setInstallingUpdate(false);
      }
    } catch (err) {
      setUpdaterState((prev) => ({
        ...prev,
        status: 'error',
        error: err instanceof Error ? err.message : 'Error al instalar la actualización.',
      }));
      setInstallingUpdate(false);
    }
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
        bgMode: processed.bgMode,
        eyeOverlay: true,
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

  const handleToggleCustomEyeOverlay = (id: string) => {
    const nextList = (config.mascot_custom_poses || []).map((c) =>
      c.id === id ? { ...c, eyeOverlay: c.eyeOverlay === false } : c
    );
    patch({ mascot_custom_poses: nextList });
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
          offsetY: config.offset_y,
        });
        if (Array.isArray(nextList) && nextList.length > 0) {
          setPcDisplays(nextList);
        }
      }
      onTestHud(
        `Pantalla sincronizada · ${activeDisplay.physicalWidth} × ${activeDisplay.physicalHeight} · ${activeDisplay.refreshHz} Hz`,
        undefined,
        '#3b82f6'
      );
    } finally {
      window.setTimeout(() => setSyncingDisplay(false), 350);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
      style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      onClick={onClose}
    >
      <div
        className="aenzoria-interactive w-full max-w-[880px] h-[600px] max-h-[90vh] rounded-[26px] bg-gradient-to-b from-[#161822]/92 via-[#0f1018]/94 to-[#0a0b10]/96 backdrop-blur-2xl border border-white/[0.18] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_32px_72px_rgba(0,0,0,0.86)] flex overflow-hidden"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Sidebar: 16 Sections with iOS 27 / macOS Tahoe Liquid Glass */}
        <aside className="w-[246px] bg-white/[0.03] backdrop-blur-xl border-r border-white/[0.10] p-3.5 flex flex-col justify-between shrink-0">
          <div className="flex items-center gap-2.5 px-2 py-2 mb-2">
            <img
              src="assets/aenzoria_icono.png"
              alt="AENZORIA"
              className="w-7 h-7 rounded-lg object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]"
            />
            <div>
              <div className="text-sm font-display font-bold text-white leading-tight tracking-tight">
                AENZORIA
              </div>
              <div className="text-[11px] text-white/50">Ajustes · iOS 27 Glass</div>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto ios-scroll-area space-y-1 pr-1">
            {SECTIONS.map((s) => {
              const active = section === s.id;
              const theme = APP_ICON_THEMES[s.id];
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(s.id)}
                  style={
                    active
                      ? {
                          boxShadow: `0 8px 22px -8px ${theme.glowStrong}, inset 0 1px 0 rgba(255,255,255,0.24)`,
                        }
                      : undefined
                  }
                  className={`group w-full min-h-[38px] flex items-center gap-3 px-2.5 py-1.5 rounded-[14px] border text-[12.5px] font-medium transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-b from-white/[0.16] to-white/[0.07] border-white/[0.22] backdrop-blur-md text-white'
                      : 'border-transparent text-zinc-400 hover:text-white hover:bg-white/[0.06] hover:border-white/[0.10] hover:backdrop-blur-sm'
                  }`}
                >
                  <AppIconSquircle
                    id={s.id}
                    size="settings"
                    active={active}
                    className={
                      active
                        ? 'scale-[1.08]'
                        : 'group-hover:scale-[1.08] group-hover:brightness-110'
                    }
                  />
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
            className="ios27-specular-btn mt-2.5 w-full min-h-[38px] py-2 rounded-full active:scale-[0.98] text-xs font-semibold text-white transition-all cursor-pointer"
          >
            Listo
          </button>
        </aside>

        {/* Right Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <div
            className="flex items-center justify-between px-6 py-4 border-b border-white/[0.09] bg-white/[0.02]"
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          >
            <div className="flex items-center gap-3">
              {(() => {
                const activeMeta = SECTIONS.find((s) => s.id === section);
                if (!activeMeta) return null;
                return (
                  <AppIconSquircle
                    id={activeMeta.id}
                    size="header"
                    active
                  />
                );
              })()}
              <h2 className="text-base font-display font-bold text-white tracking-tight">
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
              className="ios27-glass-control w-9 h-9 rounded-full flex items-center justify-center text-white/75 hover:text-white active:scale-95 transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto ios-scroll-area p-6 space-y-5">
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
                      options={['Auto', '85%', '100%', '115%', '130%', '150%']}
                      labels={{ '85%': 'Normal (85%)' }}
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
                <Card title="Monitores conectados (Windows)">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                    <div className="flex items-center gap-2 text-xs text-zinc-300">
                      <span className="w-2 h-2 rounded-full bg-[#22c55e] shrink-0" />
                      <span className="font-mono-tabular font-semibold text-white">
                        {activeDisplay.physicalWidth} × {activeDisplay.physicalHeight}
                      </span>
                      <span className="text-zinc-400 font-mono-tabular">
                        · {activeDisplay.isPrimary ? 'Principal' : `Monitor ${activeDisplay.index + 1}`} ·{' '}
                        {activeDisplay.refreshHz} Hz · Escala {Math.round((activeDisplay.scaleFactor || 1) * 100)}%
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSyncPcDisplay}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#3b82f6]/18 hover:bg-[#3b82f6]/28 text-[11px] font-medium text-[#60a5fa] border border-[#3b82f6]/30 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${syncingDisplay ? 'animate-spin' : ''}`}
                      />
                      Detectar pantallas
                    </button>
                  </div>

                  <div className="flex flex-col items-center gap-3 py-2">
                    <div className="flex flex-wrap items-center justify-center gap-3 w-full">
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
                        const previewScaleFactor =
                          config.notch_scale === '85%'
                            ? 1
                            : config.notch_scale === '100%'
                            ? 1.1
                            : config.notch_scale === '115%'
                            ? 1.2
                            : config.notch_scale === '130%'
                            ? 1.32
                            : config.notch_scale === '150%'
                            ? 1.45
                            : 1;
                        const previewOffsetPx = Math.round(
                          ((config.offset_y ?? 0) / 36) * 8 +
                            (config.style === 'Floating' ? 4 : 0)
                        );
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
                                  offsetY: config.offset_y,
                                })
                                .catch(() => {});
                            }}
                            className={`w-60 aspect-video rounded-xl border-2 overflow-hidden flex flex-col justify-between transition-all cursor-pointer relative ${
                              selected
                                ? 'border-[#3b82f6] bg-gradient-to-b from-[#171c2d] via-[#121420] to-[#0c0d14] shadow-lg shadow-[#3b82f6]/15'
                                : 'border-white/12 bg-[#12131a] hover:border-white/25'
                            }`}
                          >
                            {/* Top PC Notch live preview (position, style, scale & vertical offset) */}
                            <div
                              className={`w-full flex ${notchAlign}`}
                              style={{ paddingTop: `${previewOffsetPx}px` }}
                            >
                              <div
                                style={{
                                  transform: `scale(${previewScaleFactor})`,
                                  transformOrigin:
                                    config.pos === 'Izquierda'
                                      ? 'top left'
                                      : config.pos === 'Derecha'
                                      ? 'top right'
                                      : 'top center',
                                }}
                                className={`h-3.5 px-2 bg-[#06070c]/95 border border-white/20 flex items-center gap-1.5 shadow-sm transition-transform duration-150 ${
                                  config.style === 'Floating'
                                    ? 'rounded-full'
                                    : previewOffsetPx > 1
                                    ? 'rounded-md'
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

                            {/* Center PC Screen Resolution & Spec Label */}
                            <div className="flex flex-col items-center justify-center px-2">
                              <div className="text-[11px] font-mono-tabular font-semibold text-white">
                                {disp.physicalWidth} × {disp.physicalHeight} ·{' '}
                                {disp.refreshHz} Hz
                              </div>
                              <div className="text-[9.5px] font-mono-tabular text-zinc-400 mt-0.5">
                                {disp.isPrimary ? 'Monitor principal' : `Monitor ${disp.index + 1}`} · DPI{' '}
                                {Math.round((disp.scaleFactor || 1) * 100)}%
                              </div>
                              <div className="text-[9px] text-sky-400/90 mt-0.5">
                                {selected ? 'Notch activo aquí' : 'Clic para mover aquí'}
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
                    </div>

                    <div className="w-full space-y-2.5 pt-2">
                      <Row label="Posición horizontal">
                        <Segmented
                          options={['Izquierda', 'Centro', 'Derecha']}
                          value={config.pos}
                          onChange={(v) =>
                            patch({ pos: v as AenzoriaConfig['pos'] })
                          }
                        />
                      </Row>
                      <Row label="Escala del Notch">
                        <Segmented
                          options={['Auto', '85%', '100%', '115%', '130%', '150%']}
                          labels={{ '85%': 'Normal (85%)' }}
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
                      <div className="flex items-center justify-between gap-4 pt-0.5">
                        <div className="min-w-0">
                          <div className="text-xs text-zinc-200">
                            Margen superior (Offset Y)
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            Separación desde el borde superior de la pantalla
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <input
                            type="range"
                            min={0}
                            max={36}
                            step={1}
                            value={config.offset_y ?? 0}
                            onChange={(e) => {
                              const nextY = Number(e.target.value);
                              patch({ offset_y: nextY });
                              window.aenzoriaElectron
                                ?.syncDisplay?.({
                                  pos: config.pos,
                                  style: config.style,
                                  monitor: config.monitor,
                                  offsetY: nextY,
                                })
                                .catch(() => {});
                            }}
                            aria-label="Margen superior del Notch"
                            className="touch-slider w-32 h-8 accent-[#3b82f6] cursor-pointer"
                          />
                          <span className="w-11 text-right text-xs font-mono-tabular text-white">
                            {config.offset_y ?? 0} px
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>

                <Card title="Modos de visibilidad inteligente">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: 'always',
                          title: 'Siempre visible',
                          desc: 'Mantiene el Notch accesible sobre cualquier ventana normal.',
                        },
                        {
                          id: 'maximized_safe',
                          title: 'Discreto en maximizadas',
                          desc: 'Se compacta sobre ventanas maximizadas sin tapar pestañas de Chrome.',
                        },
                        {
                          id: 'desktop_only',
                          title: 'Solo en el escritorio',
                          desc: 'Se oculta al usar apps activas y aparece al volver al escritorio.',
                        },
                      ] as const
                    ).map((mode) => {
                      const active = (config.visibility_mode || 'maximized_safe') === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() =>
                            patch({ visibility_mode: mode.id as VisibilityMode })
                          }
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1a1f2e] border-[#3b82f6]'
                              : 'bg-[#13141c] border-white/8 hover:border-white/20'
                          }`}
                        >
                          <div className="text-xs font-semibold text-white">
                            {mode.title}
                          </div>
                          <div className="text-[11px] text-zinc-400 mt-1 leading-snug">
                            {mode.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <ToggleRow
                    label="Ocultar en pantalla completa"
                    sub="Oculta el Notch automáticamente al reproducir videos o juegos en fullscreen"
                    checked={config.hide_fs}
                    onChange={(v) => patch({ hide_fs: v })}
                  />
                </Card>

                <Card title="Ring next to the clock">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        { id: 'Auto', color: '#22C55E', sub: 'Dinámico' },
                        { id: 'Water', color: '#38BDF8', sub: 'Hidratación' },
                        { id: 'To-do', color: '#22C55E', sub: 'Tareas' },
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
              <Card title="Dock pages (1–9)">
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
                        className="group flex items-center justify-between px-3 py-2 rounded-xl bg-[#181922] border border-white/6 hover:border-white/14 transition-colors cursor-grab active:cursor-grabbing"
                      >
                        <div className="flex items-center gap-2.5">
                          <GripVertical className="w-3.5 h-3.5 text-zinc-500" />
                          <span className="text-xs font-mono-tabular text-zinc-400 w-4">
                            {idx + 1}.
                          </span>
                          <AppIconSquircle
                            id={p.id}
                            size="settings"
                            className="group-hover:scale-[1.06]"
                          />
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
            {section === 'appearance' && (() => {
              const activeTheme: SurfaceTheme =
                config.surface_theme || (config.glass ? 'midnight' : 'obsidian');
              const activeRadius: CornerRoundness = config.corner_roundness || 'normal';
              const clampedOpacity = Math.max(75, Math.min(100, config.opacity ?? 100));
              const glowBorderOn = config.notch_glow_border ?? true;
              const shadowOn = config.notch_shadow ?? true;
              const selectedAccentMeta = ACCENT_PRESETS.find(
                (p) => p.color.toLowerCase() === (config.accent || '').toLowerCase()
              );
              const previewRadiusPx =
                activeRadius === 'compact'
                  ? 10
                  : activeRadius === 'ultra'
                  ? 22
                  : 15;
              const previewSurfaceBg =
                activeTheme === 'obsidian'
                  ? `rgba(9, 9, 13, ${(clampedOpacity / 100).toFixed(2)})`
                  : activeTheme === 'adaptive'
                  ? `linear-gradient(135deg, ${ambientPrimaryColor}40 0%, rgba(12, 14, 22, ${Math.min(0.94, (clampedOpacity / 100) * 0.9).toFixed(2)}) 70%)`
                  : `rgba(18, 21, 32, ${Math.min(0.92, (clampedOpacity / 100) * 0.84).toFixed(2)})`;
              const roundnessOptions = [
                { id: 'compact' as CornerRoundness, label: 'Compacto' },
                { id: 'normal' as CornerRoundness, label: 'Normal' },
                { id: 'ultra' as CornerRoundness, label: 'Ultra Redondeado' },
              ];
              const currentRoundnessLabel =
                roundnessOptions.find((o) => o.id === activeRadius)?.label || 'Normal';

              return (
                <div className="space-y-4">
                  {/* 1. Notch Style Cards with Real Desktop Preview */}
                  <Card title="Estilo del Notch">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(
                        [
                          {
                            id: 'Classic' as const,
                            title: 'Classic',
                            sub: 'Pegado al borde superior con curvas integradas',
                          },
                          {
                            id: 'Floating' as const,
                            title: 'Floating',
                            sub: 'Cápsula flotante separada con sombra profunda',
                          },
                        ] as const
                      ).map((st) => {
                        const active = config.style === st.id;
                        const isClassic = st.id === 'Classic';
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => patch({ style: st.id })}
                            className="p-3 rounded-xl border text-left transition-all cursor-pointer bg-[#13141c] hover:bg-[#171924]"
                            style={{
                              borderColor: active
                                ? config.accent
                                : 'rgba(255, 255, 255, 0.08)',
                              boxShadow: active
                                ? `0 0 0 1px ${config.accent}55, 0 10px 26px -12px ${config.accent}66`
                                : undefined,
                            }}
                          >
                            {/* Miniature Desktop Wallpaper Scene */}
                            <div
                              className="relative h-24 rounded-lg border border-white/12 mb-2.5 overflow-hidden select-none"
                              style={{
                                background:
                                  'radial-gradient(circle at 18% 22%, #38bdf8 0%, transparent 48%), radial-gradient(circle at 82% 28%, #a855f7 0%, transparent 52%), radial-gradient(circle at 52% 90%, #ec4899 0%, transparent 56%), linear-gradient(135deg, #0b1022 0%, #1c1b3a 55%, #160f29 100%)',
                              }}
                            >
                              {/* Subtle top edge highlight */}
                              <div className="absolute inset-x-0 top-0 h-px bg-white/25" />

                              {/* Integrated Top Notch (Classic) vs Floating Capsule */}
                              <div
                                className={`relative z-10 flex justify-center w-full ${
                                  isClassic ? 'pt-0' : 'pt-2.5'
                                }`}
                              >
                                <div className="relative flex items-start justify-center">
                                  {isClassic && (
                                    <svg
                                      width="10"
                                      height="10"
                                      viewBox="0 0 10 10"
                                      className="shrink-0 -mr-[0.5px]"
                                      aria-hidden="true"
                                    >
                                      <path
                                        d="M0 0 H10 V10 C10 4.5 5.5 0 0 0 Z"
                                        fill="#09090d"
                                      />
                                    </svg>
                                  )}
                                  <div
                                    className="flex items-center justify-between gap-2 px-2.5 h-8 min-w-[136px] transition-all duration-200"
                                    style={{
                                      background: previewSurfaceBg,
                                      backdropFilter:
                                        activeTheme !== 'obsidian' ? 'blur(12px)' : undefined,
                                      borderTopLeftRadius: isClassic ? 0 : `${previewRadiusPx}px`,
                                      borderTopRightRadius: isClassic ? 0 : `${previewRadiusPx}px`,
                                      borderBottomLeftRadius: `${previewRadiusPx}px`,
                                      borderBottomRightRadius: `${previewRadiusPx}px`,
                                      border: glowBorderOn
                                        ? isClassic
                                          ? `1px solid ${config.accent}66`
                                          : `1px solid ${config.accent}77`
                                        : '1px solid rgba(255,255,255,0.08)',
                                      borderTopWidth: isClassic ? 0 : 1,
                                      boxShadow: shadowOn
                                        ? isClassic
                                          ? '0 8px 18px rgba(0, 0, 0, 0.72)'
                                          : '0 12px 24px rgba(0, 0, 0, 0.85), 0 2px 8px rgba(0, 0, 0, 0.5)'
                                        : 'none',
                                    }}
                                  >
                                    <img
                                      src="assets/mascots/poses/s3_sit.png"
                                      alt=""
                                      className="w-5 h-5 object-contain shrink-0"
                                      draggable={false}
                                    />
                                    <span className="text-[11px] font-display font-bold text-white tracking-tight tabular-nums">
                                      10:42
                                    </span>
                                    <span
                                      className="w-3.5 h-3.5 rounded-full border-2 shrink-0"
                                      style={{
                                        borderColor: `${config.accent}44`,
                                        borderTopColor: config.accent,
                                      }}
                                    />
                                  </div>
                                  {isClassic && (
                                    <svg
                                      width="10"
                                      height="10"
                                      viewBox="0 0 10 10"
                                      className="shrink-0 -ml-[0.5px]"
                                      aria-hidden="true"
                                    >
                                      <path
                                        d="M10 0 H0 V10 C0 4.5 4.5 0 10 0 Z"
                                        fill="#09090d"
                                      />
                                    </svg>
                                  )}
                                </div>
                              </div>

                              {/* Decorative miniature desktop taskbar at bottom */}
                              <div className="absolute inset-x-0 bottom-0 h-3.5 bg-black/35 backdrop-blur-md border-t border-white/10 flex items-center justify-center gap-1.5">
                                <span
                                  className="w-2 h-2 rounded-[2px]"
                                  style={{ backgroundColor: config.accent }}
                                />
                                <span className="w-2 h-2 rounded-[2px] bg-white/30" />
                                <span className="w-2 h-2 rounded-[2px] bg-white/25" />
                                <span className="w-2 h-2 rounded-[2px] bg-white/20" />
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-display font-semibold text-white">
                                {st.title}
                              </span>
                              {active && (
                                <Check
                                  className="w-3.5 h-3.5 shrink-0"
                                  style={{
                                    color:
                                      config.accent.toLowerCase() === '#f4f4f8'
                                        ? '#ffffff'
                                        : config.accent,
                                  }}
                                />
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                              {st.sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </Card>

                  {/* 2. Theme & Surface */}
                  <Card title="Tema y Superficie">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {(
                        [
                          {
                            id: 'obsidian' as SurfaceTheme,
                            title: 'Obsidian Dark',
                            desc: 'Negro OLED puro #09090D',
                            previewBg: '#09090D',
                            previewAccent: 'rgba(255,255,255,0.06)',
                          },
                          {
                            id: 'midnight' as SurfaceTheme,
                            title: 'Midnight Glass',
                            desc: 'Cristal oscuro con blur',
                            previewBg: 'rgba(24, 28, 44, 0.72)',
                            previewAccent: 'rgba(148, 163, 184, 0.25)',
                          },
                          {
                            id: 'adaptive' as SurfaceTheme,
                            title: 'Adaptive Album',
                            desc: 'Tinte según carátula',
                            previewBg: `linear-gradient(135deg, ${ambientPrimaryColor}55, rgba(13, 15, 24, 0.9))`,
                            previewAccent: `${ambientPrimaryColor}88`,
                          },
                        ] as const
                      ).map((t) => {
                        const active = activeTheme === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              if (t.id === 'obsidian') {
                                patch({
                                  surface_theme: 'obsidian',
                                  glass: false,
                                  glass_tint: 0,
                                });
                              } else if (t.id === 'midnight') {
                                patch({
                                  surface_theme: 'midnight',
                                  glass: true,
                                  glass_tint: Math.max(25, config.glass_tint || 35),
                                });
                              } else {
                                patch({
                                  surface_theme: 'adaptive',
                                  glass: true,
                                  glass_tint: Math.max(20, config.glass_tint || 30),
                                });
                              }
                            }}
                            className="p-2.5 rounded-xl border text-left transition-all cursor-pointer bg-[#12131b] hover:bg-[#171924]"
                            style={{
                              borderColor: active
                                ? config.accent
                                : 'rgba(255,255,255,0.08)',
                              boxShadow: active
                                ? `0 0 0 1px ${config.accent}44`
                                : undefined,
                            }}
                          >
                            <div
                              className="h-9 rounded-lg border border-white/12 mb-2 flex items-center justify-between px-2.5 overflow-hidden relative"
                              style={{
                                background: t.previewBg,
                                backdropFilter: t.id !== 'obsidian' ? 'blur(10px)' : undefined,
                              }}
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full"
                                  style={{ backgroundColor: t.previewAccent }}
                                />
                                <span className="h-1.5 w-8 rounded-full bg-white/25" />
                              </div>
                              {active && (
                                <Check
                                  className="w-3.5 h-3.5 shrink-0"
                                  style={{
                                    color:
                                      config.accent.toLowerCase() === '#f4f4f8'
                                        ? '#ffffff'
                                        : config.accent,
                                  }}
                                />
                              )}
                            </div>
                            <div className="text-xs font-semibold text-white">
                              {t.title}
                            </div>
                            <div className="text-[10.5px] text-zinc-400 mt-0.5">
                              {t.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </Card>

                  {/* 3. Accent Color, Opacity, Glow/Shadow & Corner Roundness */}
                  <Card title="Personalización en Vivo">
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs text-zinc-200 font-medium">
                            Color de acento
                          </div>
                          <div className="text-[11px] text-zinc-400 tabular-nums">
                            {selectedAccentMeta
                              ? `${selectedAccentMeta.label} · ${selectedAccentMeta.color}`
                              : config.accent}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {ACCENT_PRESETS.map((preset) => {
                            const selected =
                              (config.accent || '').toLowerCase() ===
                              preset.color.toLowerCase();
                            return (
                              <button
                                key={preset.color}
                                type="button"
                                onClick={() => patch({ accent: preset.color })}
                                aria-label={`${preset.label} (${preset.color})`}
                                title={preset.label}
                                className={`w-6 h-6 rounded-full cursor-pointer transition-all flex items-center justify-center ${
                                  selected
                                    ? 'ring-2 ring-white ring-offset-2 ring-offset-[#12131a] scale-110'
                                    : 'opacity-80 hover:opacity-100 hover:scale-105'
                                }`}
                                style={{
                                  backgroundColor: preset.color,
                                  boxShadow: selected
                                    ? `0 0 12px ${preset.color}88`
                                    : undefined,
                                }}
                              >
                                {selected && (
                                  <Check
                                    className="w-3 h-3"
                                    strokeWidth={2.5}
                                    style={{
                                      color:
                                        preset.color.toLowerCase() === '#f4f4f8'
                                          ? '#09090d'
                                          : '#ffffff',
                                    }}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/6 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="text-xs text-zinc-200 font-medium">
                              Transparencia / Opacidad del Notch
                            </div>
                            <div className="text-[11px] text-zinc-400">
                              Ajusta la densidad del fondo en vivo (75% – 100%)
                            </div>
                          </div>
                          <span className="text-xs font-mono-tabular font-semibold text-white shrink-0">
                            {clampedOpacity}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={75}
                          max={100}
                          step={1}
                          value={clampedOpacity}
                          onChange={(e) =>
                            patch({ opacity: Number(e.target.value) })
                          }
                          aria-label="Opacidad del notch"
                          className="touch-slider w-full win11-slider h-7"
                          style={
                            {
                              '--slider-accent': config.accent,
                              background: `linear-gradient(to right, ${config.accent} ${
                                ((clampedOpacity - 75) / 25) * 100
                              }%, rgba(255,255,255,0.14) ${
                                ((clampedOpacity - 75) / 25) * 100
                              }%)`,
                            } as React.CSSProperties
                          }
                        />
                      </div>

                      <div className="pt-2 border-t border-white/6 space-y-2.5">
                        <ToggleRow
                          label="Borde luminoso (1px glass border)"
                          sub="Contorno sutil alrededor de la cápsula del notch"
                          checked={glowBorderOn}
                          onChange={(v) => patch({ notch_glow_border: v })}
                        />
                        <ToggleRow
                          label="Sombra flotante profunda"
                          sub="Elevación ambiental debajo del notch sobre tus ventanas"
                          checked={shadowOn}
                          onChange={(v) => patch({ notch_shadow: v })}
                        />
                      </div>

                      <div className="pt-2 border-t border-white/6">
                        <Row label="Radio de bordes">
                          <Segmented
                            options={roundnessOptions.map((o) => o.label)}
                            value={currentRoundnessLabel}
                            onChange={(label) => {
                              const found = roundnessOptions.find(
                                (o) => o.label === label
                              );
                              if (found) {
                                patch({ corner_roundness: found.id });
                              }
                            }}
                          />
                        </Row>
                      </div>
                    </div>
                  </Card>

                  {/* 4. Interaction & Animation Behavior */}
                  <Card title="Comportamiento y Animación">
                    <Row label="Abrir el notch">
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
                      label="Íconos en el dock"
                      sub="Mostrar iconos vectoriales en lugar de los puntos paginadores"
                      checked={config.page_icons}
                      onChange={(v) => patch({ page_icons: v })}
                    />
                    <Row label="Velocidad de animación">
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
                  </Card>
                </div>
              );
            })()}

            {/* 5. MASCOTA */}
            {section === 'mascot' && (
              <div className="space-y-4">
                {/* Vista previa en vivo */}
                <div
                  className="rounded-2xl border border-white/10 p-4 flex flex-col sm:flex-row items-center justify-between gap-4 relative overflow-hidden"
                  style={{
                    background: `radial-gradient(circle at 18% 50%, ${config.accent}24, #0d0e15 68%)`,
                  }}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-24 h-24 flex items-center justify-center shrink-0 overflow-visible">
                      <AenzoriaMascot
                        size={86}
                        pose={livePreviewPose}
                        customPoses={config.mascot_custom_poses}
                        animate={config.mascot_breathing}
                        talking={previewTalking}
                        musicPlaying={livePreviewPose === 'music' || livePreviewPose === 'dj'}
                        eyesFollow={config.eyes_follow}
                        accent={config.accent}
                        onPet={() => {
                          setPreviewPoseId('heart');
                          onPreviewMascotPose?.('heart');
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-[11px] font-medium flex items-center gap-1.5">
                        <span
                          className={
                            config.mascot_mode === 'fixed'
                              ? 'text-[#34d399] font-semibold'
                              : 'text-[#c4b5fd]'
                          }
                        >
                          {config.mascot_mode === 'auto'
                            ? 'Modo Automático'
                            : 'Modo Pose fija'}
                        </span>
                        {config.mascot_mode === 'fixed' && (
                          <>
                            <span className="text-zinc-500" aria-hidden="true">·</span>
                            <span className="text-zinc-400">Fijada</span>
                          </>
                        )}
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
                      onClick={() => {
                        const next = !previewTalking;
                        if (next) {
                          setPreviewTalking(true);
                          speakNaturalVoice({
                            text: '¡Miau! Soy Aenzoria, tu asistente en Windows 11. Estoy lista para ayudarte con lo que necesites.',
                            voice: config.voice_id || 'es-CL-CatalinaNeural',
                            onStart: () => setPreviewTalking(true),
                            onEnd: () => setPreviewTalking(false),
                          }).catch(() => setPreviewTalking(false));
                        } else {
                          stopActiveSpeech();
                          setPreviewTalking(false);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                        previewTalking
                          ? 'bg-[#38bdf8]/25 text-[#67e8f9] border border-[#38bdf8]/50'
                          : 'bg-white/8 hover:bg-white/14 text-zinc-200 border border-white/10'
                      }`}
                    >
                      {previewTalking ? 'Hablando' : 'Probar voz'}
                    </button>
                    {previewPoseId &&
                      !(
                        config.mascot_mode === 'fixed' &&
                        config.mascot_fixed_pose === previewPoseId
                      ) && (
                        <button
                          type="button"
                          onClick={() => handleLockPose(previewPoseId)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer bg-gradient-to-r from-[#8b5cf6] to-[#10b981] hover:opacity-95"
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
                          desc: 'Reacciona a música, Chat, Pomodoro, juego y alertas',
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
                              ? m.id === 'fixed'
                                ? 'bg-[#121f1c] border-[#10b981]'
                                : 'bg-[#1c1829] border-[#a855f7]'
                              : 'bg-[#12131b] border-white/8 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-white">
                              {m.title}
                            </span>
                            {active && (
                              <Check
                                className={`w-3.5 h-3.5 ${
                                  m.id === 'fixed' ? 'text-[#34d399]' : 'text-[#a855f7]'
                                }`}
                              />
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
                      Quitar fondo blanco/oscuro al subir imagen (PNG/GIF)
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

                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-zinc-400">
                        {BUILTIN_MASCOT_POSES.length} poses oficiales + {(config.mascot_custom_poses || []).length} personalizadas
                      </span>

                      <div className="relative flex-1 min-w-[200px] max-w-[280px]">
                        <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={poseSearchQuery}
                          onChange={(e) => setPoseSearchQuery(e.target.value)}
                          placeholder="Buscar pose (ej. mago, lluvia, vr...)"
                          className="w-full rounded-lg bg-[#0d0e15] border border-white/10 pl-8 pr-7 py-1.5 text-[11px] text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                        />
                        {poseSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setPoseSearchQuery('')}
                            aria-label="Limpiar búsqueda"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      <button
                        type="button"
                        onClick={() => setPoseGalleryFilter('all')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          poseGalleryFilter === 'all'
                            ? 'bg-white/14 text-white border border-white/15'
                            : 'bg-[#0d0e15] text-zinc-400 border border-white/8 hover:text-zinc-200'
                        }`}
                      >
                        Todas ({BUILTIN_MASCOT_POSES.length})
                      </button>
                      {MASCOT_POSE_CATEGORIES.map((cat) => {
                        const count = BUILTIN_MASCOT_POSES.filter(
                          (p) => p.category === cat.id
                        ).length;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setPoseGalleryFilter(cat.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                              poseGalleryFilter === cat.id
                                ? 'bg-white/14 text-white border border-white/15'
                                : 'bg-[#0d0e15] text-zinc-400 border border-white/8 hover:text-zinc-200'
                            }`}
                          >
                            {cat.label} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(() => {
                    const q = poseSearchQuery.trim().toLowerCase();
                    const filteredPoses = BUILTIN_MASCOT_POSES.filter((p) => {
                      const matchesCat =
                        poseGalleryFilter === 'all' ||
                        p.category === poseGalleryFilter;
                      if (!matchesCat) return false;
                      if (!q) return true;
                      return (
                        p.label.toLowerCase().includes(q) ||
                        p.hint.toLowerCase().includes(q) ||
                        p.id.toLowerCase().includes(q)
                      );
                    });
                    const filteredCustom = (config.mascot_custom_poses || []).filter(
                      (cp) => !q || cp.label.toLowerCase().includes(q)
                    );
                    return (
                      <>
                        {filteredPoses.length === 0 && filteredCustom.length === 0 ? (
                          <div className="rounded-xl border border-white/8 bg-[#101119] p-6 text-center text-xs text-zinc-400">
                            No se encontraron poses con “{poseSearchQuery}”.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                            {filteredPoses.map((pose) => {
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
                              ? 'bg-[#151c22] border-[#10b981] shadow-[0_0_16px_rgba(16,185,129,0.16)]'
                              : isPreviewing
                              ? 'bg-[#181925] border-[#a855f7]/70'
                              : 'bg-[#101119] border-white/8 hover:border-white/20'
                          }`}
                        >
                          <div className="w-16 h-16 flex items-center justify-center mb-1.5 overflow-visible shrink-0">
                            <AenzoriaMascot
                              size={56}
                              pose={pose.id}
                              customPoses={config.mascot_custom_poses}
                              animate={config.mascot_breathing}
                              musicPlaying={
                                pose.id === 'music' ||
                                pose.id === 'dj' ||
                                pose.id === 's3_music' ||
                                pose.id === 's4_music_side' ||
                                pose.id === 's5_dj' ||
                                pose.id === 's6_music' ||
                                pose.id === 's6_dj_sit'
                              }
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
                            className={`mt-2 px-2.5 py-0.5 rounded-md text-[10px] cursor-pointer transition-all ${
                              isFixedSelected
                                ? 'bg-gradient-to-r from-[#8b5cf6] to-[#10b981] text-white font-semibold shadow-[0_2px_8px_rgba(16,185,129,0.35)]'
                                : 'bg-white/6 text-zinc-300 font-medium hover:bg-white/14'
                            }`}
                          >
                            {isFixedSelected ? 'Fijada' : 'Fijar'}
                          </button>
                        </div>
                      );
                    })}

                            {filteredCustom.map((cp) => {
                      const isFixedSelected =
                        config.mascot_mode === 'fixed' &&
                        config.mascot_fixed_pose === cp.id;
                      const isPreviewing = livePreviewPose === cp.id;
                      const hasEyeOverlay = cp.eyeOverlay !== false;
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
                              ? 'bg-[#151c22] border-[#10b981] shadow-[0_0_16px_rgba(16,185,129,0.16)]'
                              : isPreviewing
                              ? 'bg-[#181925] border-[#a855f7]/70'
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
                            className="absolute top-1.5 right-1.5 z-10 p-1 rounded-md text-zinc-500 hover:text-red-400 hover:bg-white/8 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                          <div className="w-16 h-16 flex items-center justify-center mb-1.5 overflow-visible shrink-0">
                            <AenzoriaMascot
                              size={56}
                              pose={cp.id}
                              customPoses={config.mascot_custom_poses}
                              animate={config.mascot_breathing}
                              eyesFollow={config.eyes_follow}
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
                          <div className="mt-2 flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleLockPose(cp.id);
                              }}
                              className={`px-2.5 py-0.5 rounded-md text-[10px] cursor-pointer transition-all ${
                                isFixedSelected
                                  ? 'bg-gradient-to-r from-[#8b5cf6] to-[#10b981] text-white font-semibold shadow-[0_2px_8px_rgba(16,185,129,0.35)]'
                                  : 'bg-white/6 text-zinc-300 font-medium hover:bg-white/14'
                              }`}
                            >
                              {isFixedSelected ? 'Fijada' : 'Fijar'}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleCustomEyeOverlay(cp.id);
                              }}
                              title="Activar/desactivar brillo y parpadeo ocular superpuesto"
                              className={`px-1.5 py-0.5 rounded-md text-[10px] cursor-pointer transition-colors ${
                                hasEyeOverlay
                                  ? 'bg-[#38bdf8]/20 text-[#67e8f9]'
                                  : 'bg-white/6 text-zinc-500 hover:text-zinc-300'
                              }`}
                            >
                              Ojos
                            </button>
                          </div>
                        </div>
                      );
                    })}
                          </div>
                        )}
                      </>
                    );
                  })()}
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

                <Card title="Spotify Desktop & Windows Media (SMTC)">
                  <p className="text-xs text-zinc-400">
                    Sincronización directa y automática con Spotify Desktop PC y
                    Google Chrome mediante Windows Media (SMTC), sin necesidad de
                    iniciar sesión ni credenciales externas.
                  </p>

                  <div className="flex items-center justify-between gap-3 rounded-[16px] bg-white/[0.04] border border-white/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          smtcSpotifyActive
                            ? 'bg-[#1db954] shadow-[0_0_8px_#1db954]'
                            : 'bg-[#1db954]/85'
                        }`}
                      />
                      <Laptop className="w-4 h-4 text-zinc-200 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          Spotify Desktop PC · Sincronización activa
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          Lectura en vivo de Spotify y Google Chrome vía Windows SMTC
                        </div>
                      </div>
                    </div>
                    {spotifyDeviceName && (
                      <span className="text-[10.5px] font-semibold text-[#1db954] shrink-0 whitespace-nowrap">
                        {spotifyDeviceName}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={spotifySyncing}
                      onClick={async () => {
                        setSpotifySyncing(true);
                        setSpotifySyncMsg('');
                        try {
                          await window.aenzoriaElectron
                            ?.smtcControl?.('refresh')
                            .catch(() => {});
                          await window.aenzoriaElectron
                            ?.refreshSystemState?.(false)
                            .catch(() => {});
                          if (onSyncSpotifyDevice) {
                            const res = await onSyncSpotifyDevice('desktop').catch(
                              () => null
                            );
                            setSpotifySyncMsg(
                              res?.message ||
                                'Spotify Desktop PC · Sincronización activa'
                            );
                          } else {
                            setSpotifySyncMsg(
                              'Spotify Desktop PC · Sincronización activa'
                            );
                          }
                        } finally {
                          setSpotifySyncing(false);
                        }
                      }}
                      className="ios27-glass-control inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-white cursor-pointer disabled:opacity-50 transition-all"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-[#1db954] ${
                          spotifySyncing ? 'animate-spin' : ''
                        }`}
                      />
                      <span>Sincronizar PC</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSpotifyApp('spotify:')}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-b from-[#1ed760] to-[#1db954] hover:brightness-105 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_14px_rgba(29,185,84,0.35)] text-black text-xs font-bold cursor-pointer transition-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir Spotify</span>
                    </button>
                  </div>

                  {spotifySyncMsg && (
                    <div className="rounded-lg px-2.5 py-1.5 text-[11px] leading-snug bg-[#1db954]/12 border border-[#1db954]/30 text-[#86efac]">
                      {spotifySyncMsg}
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
                      {new Date()
                        .toLocaleDateString('es-CL', {
                          month: 'long',
                          year: 'numeric',
                        })
                        .replace(/^./, (c) => c.toUpperCase())}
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
                <Card title="Gemini API Key y Modelo">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          aiConfigured === true
                            ? 'bg-[#22c55e] shadow-[0_0_8px_rgba(34,197,94,0.65)]'
                            : aiConfigured === false
                            ? 'bg-[#f5a623]'
                            : 'bg-zinc-500'
                        }`}
                      />
                      <span
                        className={
                          aiConfigured === true
                            ? 'text-[#22c55e] font-semibold'
                            : 'text-zinc-300 font-medium'
                        }
                      >
                        {aiConfigured === true
                          ? 'Conectado correctamente'
                          : aiConfigured === false
                          ? 'Sin API Key configurada'
                          : 'Verificando conexión...'}
                      </span>
                    </div>
                    {aiMaskedKey && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/6 border border-white/10 text-[11px] font-mono-tabular text-zinc-300">
                        <KeyRound className="w-3 h-3 text-violet-400" />
                        {aiMaskedKey}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-zinc-300 block">
                      API Key de Google Gemini
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type={showGeminiKey ? 'text' : 'password'}
                          value={geminiKeyInput}
                          onChange={(e) => handleGeminiInputChange(e.target.value)}
                          onPaste={(e) => {
                            const pasted = e.clipboardData?.getData('text')?.trim();
                            if (pasted) {
                              e.preventDefault();
                              if (geminiSaveDebounceRef.current) {
                                window.clearTimeout(geminiSaveDebounceRef.current);
                                geminiSaveDebounceRef.current = null;
                              }
                              setGeminiKeyInput(pasted);
                              void persistGeminiConfig(pasted, aiModel, true);
                            }
                          }}
                          placeholder="AIzaSy..."
                          autoComplete="off"
                          spellCheck={false}
                          className="ios27-glass-input w-full outline-none rounded-full pl-3.5 pr-9 py-2 text-xs text-white font-mono-tabular placeholder:text-zinc-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowGeminiKey((v) => !v)}
                          aria-label={showGeminiKey ? 'Ocultar API Key' : 'Mostrar API Key'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer p-0.5"
                        >
                          {showGeminiKey ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={handlePasteGeminiKey}
                        className="ios27-glass-control inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium text-zinc-100 cursor-pointer shrink-0"
                      >
                        <Clipboard className="w-3.5 h-3.5" />
                        Pegar
                      </button>
                    </div>
                  </div>

                  <Row label="Modelo de Gemini">
                    <select
                      value={aiModel}
                      onChange={(e) => {
                        const nextModel = e.target.value;
                        setAiModel(nextModel);
                        void persistGeminiConfig(geminiKeyInput, nextModel, false);
                      }}
                      className="ios27-glass-input rounded-full px-3 py-1.5 text-xs text-white outline-none"
                    >
                      <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite (Recomendado)</option>
                      <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                      <option value="gemini-3-flash-preview">gemini-3-flash-preview</option>
                    </select>
                  </Row>

                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>
                        {aiEncryptionAvailable
                          ? 'Guardado cifrado en %APPDATA%\\AENZORIA\\config.json + localStorage'
                          : 'Guardado persistente en %APPDATA%\\AENZORIA\\config.json + localStorage'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {(aiSource === 'userData' || Boolean(geminiKeyInput)) && (
                        <button
                          type="button"
                          onClick={handleClearGeminiKey}
                          className="ios27-glass-control px-3 py-1.5 rounded-full hover:bg-red-500/20 text-xs text-zinc-300 hover:text-red-300 cursor-pointer"
                        >
                          Borrar clave
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={testingAiKey}
                        onClick={handleTestAndSaveGeminiKey}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#9175ff] to-[#6e4aff] hover:brightness-110 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_6px_18px_rgba(124,92,255,0.38)]"
                      >
                        {testingAiKey ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {testingAiKey ? 'Probando conexión...' : 'Probar y Guardar API Key'}
                      </button>
                    </div>
                  </div>

                  {aiTestMsg && (
                    <div
                      className={`rounded-2xl px-3 py-2 text-xs border flex items-center gap-2 ${
                        aiTestMsg.ok
                          ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                          : 'bg-red-500/12 border-red-500/35 text-red-300'
                      }`}
                    >
                      {aiTestMsg.ok && <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />}
                      <span>{aiTestMsg.text}</span>
                    </div>
                  )}
                </Card>

                <Card title="Personalidad y Voz">
                  <Row label="Motor activo">
                    <span className="text-xs font-mono-tabular text-violet-300">
                      {aiModel}
                    </span>
                  </Row>
                  <Row label="Personalidad">
                    <select
                      value={config.tone}
                      onChange={(e) =>
                        patch({ tone: e.target.value as ToneKey })
                      }
                      className="ios27-glass-input rounded-full px-3 py-1.5 text-xs text-white outline-none"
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
                  <Row label="Voz neuronal femenina">
                    <div className="flex items-center gap-2">
                      <select
                        value={config.voice_id || 'es-CL-CatalinaNeural'}
                        onChange={(e) =>
                          patch({ voice_id: e.target.value as NeuralVoiceId })
                        }
                        className="ios27-glass-input rounded-full px-3 py-1.5 text-xs text-white outline-none"
                      >
                        {NEURAL_VOICE_OPTIONS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          stopActiveSpeech();
                          speakNaturalVoice({
                            text: 'Hola, soy Aenzoria. Así suena mi voz natural.',
                            voice: config.voice_id || 'es-CL-CatalinaNeural',
                          }).catch(() => {});
                        }}
                        className="ios27-glass-control px-3 py-1.5 rounded-full text-[11px] text-white cursor-pointer shrink-0"
                      >
                        Probar voz
                      </button>
                    </div>
                  </Row>
                  <div className="space-y-1 pt-1">
                    <label className="text-xs text-zinc-300">
                      Instrucciones adicionales
                    </label>
                    <textarea
                      rows={2}
                      value={config.extra}
                      onChange={(e) => patch({ extra: e.target.value })}
                      placeholder="Ej: Respuestas breves, enfoque en programación..."
                      className="ios27-glass-input w-full rounded-2xl p-2.5 text-xs text-white placeholder:text-zinc-500 outline-none"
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

                  {googleAuthError && (
                    <div className="mt-2.5 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-[11px] text-red-300 leading-relaxed">
                      {googleAuthError}
                    </div>
                  )}

                  <div className="mt-3 pt-2.5 border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => setGoogleOAuthConfigOpen((v) => !v)}
                      className="w-full flex items-center justify-between text-left text-[11px] font-medium text-zinc-300 hover:text-white cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-zinc-400" />
                        <span>
                          Configuración OAuth de escritorio (opcional · Client ID y URL)
                        </span>
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                          googleOAuthConfigOpen || Boolean(googleAuthError)
                            ? 'rotate-180'
                            : ''
                        }`}
                      />
                    </button>

                    {(googleOAuthConfigOpen || Boolean(googleAuthError)) && (
                      <div className="mt-2.5 space-y-2.5 rounded-xl bg-[#13141c] border border-white/10 p-3">
                        <div className="space-y-1">
                          <div className="text-[10.5px] font-medium text-zinc-300">
                            URL de redirección exacta (Loopback PKCE)
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              readOnly
                              value={ELECTRON_GOOGLE_REDIRECT_URI}
                              className="flex-1 bg-[#0b0c12] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-zinc-200 select-all"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard
                                  ?.writeText(ELECTRON_GOOGLE_REDIRECT_URI)
                                  .catch(() => {});
                                setGoogleCopiedUri(true);
                                window.setTimeout(
                                  () => setGoogleCopiedUri(false),
                                  1800
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 text-[11px] text-white cursor-pointer shrink-0"
                            >
                              {googleCopiedUri ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-400" />
                                  Copiado
                                </>
                              ) : (
                                <>
                                  <Clipboard className="w-3 h-3" />
                                  Copiar
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[10.5px] font-medium text-zinc-300">
                            Google OAuth Client ID propio (tipo Aplicación de escritorio)
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={googleClientIdInput}
                              onChange={(e) => {
                                setGoogleClientIdInput(e.target.value);
                                setGoogleClientSavedMsg(null);
                              }}
                              placeholder="1234567890-xxxx.apps.googleusercontent.com"
                              className="flex-1 bg-[#0b0c12] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-white placeholder:text-zinc-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const saved = setStoredGoogleClientId(
                                  googleClientIdInput
                                );
                                setGoogleClientIdInput(saved);
                                setGoogleClientSavedMsg(
                                  saved
                                    ? 'Client ID guardado.'
                                    : 'Client ID personalizado eliminado.'
                                );
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-[11px] font-medium text-white cursor-pointer shrink-0"
                            >
                              Guardar
                            </button>
                            {googleClientIdInput && (
                              <button
                                type="button"
                                onClick={() => {
                                  setStoredGoogleClientId('');
                                  setGoogleClientIdInput('');
                                  setGoogleClientSavedMsg('Client ID restablecido.');
                                }}
                                title="Limpiar Client ID"
                                className="p-1.5 rounded-lg bg-white/8 hover:bg-red-500/20 text-zinc-300 hover:text-red-300 cursor-pointer shrink-0"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          {googleClientSavedMsg && (
                            <p className="text-[10.5px] text-emerald-400">
                              {googleClientSavedMsg}
                            </p>
                          )}
                          <p className="text-[10px] text-zinc-400 leading-relaxed">
                            En Google Cloud Console crea un ID de cliente OAuth de tipo{' '}
                            <span className="text-zinc-200 font-medium">
                              Aplicación de escritorio
                            </span>{' '}
                            (Desktop App + PKCE) o autoriza la URL exacta de arriba para
                            evitar <span className="font-mono">redirect_uri_mismatch</span>.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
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
                    onTest={() => onTestHud('Volumen', 75, '#ffffff', 'volume')}
                  />
                  <HudToggleRow
                    label="Brightness"
                    checked={config.hud_brightness}
                    onChange={(v) => patch({ hud_brightness: v })}
                    onTest={() => onTestHud('Brillo', 85, '#ffffff', 'brightness')}
                  />
                  <HudToggleRow
                    label="Caps Lock"
                    checked={config.hud_capslock}
                    onChange={(v) => patch({ hud_capslock: v })}
                    onTest={() => onTestHud('Caps Lock ON', undefined, '#7c5cff', 'info')}
                  />
                  <HudToggleRow
                    label="Input language"
                    checked={config.hud_input_lang}
                    onChange={(v) => patch({ hud_input_lang: v })}
                    onTest={() => onTestHud('Input · ES (Chile)', undefined, '#3b82f6', 'info')}
                  />
                </Card>

                <Card title="Popups">
                  <HudToggleRow
                    label="Battery"
                    checked={config.hud_battery}
                    onChange={(v) => patch({ hud_battery: v })}
                    onTest={() =>
                      onTestHud('Cargando · 92%', 92, '#10b981', 'battery', {
                        charging: true,
                        secondaryColor: '#22d3ee',
                        glowColor: 'rgba(34, 211, 238, 0.45)',
                      })
                    }
                  />
                  <HudToggleRow
                    label="Wi-Fi"
                    checked={config.hud_wifi}
                    onChange={(v) => patch({ hud_wifi: v })}
                    onTest={() => onTestHud('Wi-Fi Connected', undefined, '#2f9bff', 'wifi')}
                  />
                  <HudToggleRow
                    label="Bluetooth headset"
                    checked={config.hud_bluetooth}
                    onChange={(v) => patch({ hud_bluetooth: v })}
                    onTest={() => onTestHud('Headset Connected · 80%', 80, '#8a6cf0', 'bluetooth')}
                  />
                </Card>
              </div>
            )}

            {/* 14. ACTUALIZACIONES */}
            {section === 'updates' && (
              <div className="space-y-4">
                <Card title="Actualizaciones automáticas">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <div className="text-xs text-zinc-400">Versión instalada</div>
                      <div className="text-lg font-display font-bold text-white font-mono-tabular">
                        v{updaterState.currentVersion || '1.5.2'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-zinc-400">Canal oficial</div>
                      <div className="text-xs font-medium text-emerald-400">
                        github.com/Crt2026/AENZORIA
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#10111a] border border-white/10 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-zinc-200">
                        {updaterState.status === 'checking' && 'Buscando actualizaciones en GitHub...'}
                        {updaterState.status === 'available' &&
                          `Nueva versión disponible: v${updaterState.availableVersion}`}
                        {updaterState.status === 'not-available' &&
                          'Ya tienes la última versión instalada.'}
                        {updaterState.status === 'downloading' &&
                          `Descargando actualización (${updaterState.progress}%)...`}
                        {updaterState.status === 'downloaded' &&
                          `Actualización lista para instalar${
                            updaterState.availableVersion
                              ? ` (v${updaterState.availableVersion})`
                              : ''
                          }`}
                        {updaterState.status === 'idle' &&
                          'Comprobación automática activada al iniciar AENZORIA.'}
                        {updaterState.status === 'error' &&
                          (updaterState.error || 'No se pudo comprobar actualizaciones.')}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
                          updaterState.status === 'downloaded' ||
                          updaterState.status === 'available'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : updaterState.status === 'downloading' ||
                              updaterState.status === 'checking'
                            ? 'bg-sky-500/20 text-sky-300'
                            : updaterState.status === 'error'
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        {updaterState.status === 'not-available'
                          ? 'Al día'
                          : updaterState.status === 'checking'
                          ? 'Buscando'
                          : updaterState.status === 'available'
                          ? 'Disponible'
                          : updaterState.status === 'downloading'
                          ? `${updaterState.progress}%`
                          : updaterState.status === 'downloaded'
                          ? 'Lista'
                          : updaterState.status === 'error'
                          ? 'Aviso'
                          : 'Lista'}
                      </span>
                    </div>

                    {(updaterState.status === 'downloading' ||
                      updaterState.status === 'downloaded') && (
                      <div className="space-y-1.5">
                        <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all duration-200"
                            style={{
                              width: `${Math.max(0, Math.min(100, updaterState.progress || 0))}%`,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono-tabular">
                          <span>{updaterState.assetName || 'Paquete de actualización'}</span>
                          <span>
                            {updaterState.total && updaterState.total > 0
                              ? `${((updaterState.transferred || 0) / (1024 * 1024)).toFixed(1)} / ${(
                                  updaterState.total /
                                  (1024 * 1024)
                                ).toFixed(1)} MB`
                              : `${updaterState.progress || 0}%`}
                          </span>
                        </div>
                      </div>
                    )}

                    {updaterState.releaseNotes && (
                      <p className="text-[11px] text-zinc-400 whitespace-pre-line line-clamp-4 pt-1 border-t border-white/8">
                        {updaterState.releaseNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap pt-1">
                    <button
                      type="button"
                      disabled={
                        updaterState.status === 'checking' ||
                        updaterState.status === 'downloading'
                      }
                      onClick={handleCheckUpdates}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/16 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          updaterState.status === 'checking' ? 'animate-spin' : ''
                        }`}
                      />
                      Buscar actualizaciones ahora
                    </button>

                    {updaterState.status === 'available' &&
                      window.aenzoriaElectron?.downloadUpdate && (
                        <button
                          type="button"
                          onClick={handleDownloadUpdate}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-xs font-semibold text-slate-950 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Descargar actualización
                        </button>
                      )}

                    {updaterState.status === 'downloaded' &&
                      window.aenzoriaElectron?.installUpdateAndRestart && (
                        <button
                          type="button"
                          disabled={installingUpdate}
                          onClick={handleInstallAndRestart}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-xs font-semibold text-slate-950 cursor-pointer shadow-[0_6px_18px_rgba(16,185,129,0.35)]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {installingUpdate
                            ? 'Reiniciando para instalar...'
                            : 'Instalar actualización y reiniciar'}
                        </button>
                      )}

                    {window.aenzoriaElectron?.pickLocalUpdatePackage && (
                      <button
                        type="button"
                        onClick={handlePickLocalUpdate}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-medium text-zinc-200 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Cargar paquete (.exe / .zip)
                      </button>
                    )}
                  </div>
                </Card>

                <Card title="Conservación de datos">
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Al actualizar mediante el instalador oficial de Windows o paquete local,
                    tus configuraciones, API Key de Gemini cifrada, tareas y estado de
                    mascota guardados en <span className="font-mono-tabular text-zinc-100">userData</span> se
                    mantienen intactos.
                  </p>
                </Card>
              </div>
            )}

            {/* 15. ABOUT */}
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
  <div className="ios27-glass-card rounded-[20px] p-4 space-y-3">
    <div className="text-xs font-semibold text-white/90 tracking-tight">{title}</div>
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
      {sub && <div className="text-[11px] text-zinc-400">{sub}</div>}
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
        className="ios27-glass-control px-2.5 py-0.5 rounded-full text-[11px] text-white/80 hover:text-white cursor-pointer"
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
  <div className="ios27-glass-pill inline-flex items-center gap-1 rounded-full p-1">
    <button
      type="button"
      onClick={() => onChange(Math.max(min, value - step))}
      className="w-8 h-7 rounded-full bg-white/[0.09] hover:bg-white/[0.18] active:scale-95 text-sm font-semibold text-white cursor-pointer flex items-center justify-center transition-all"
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
      className="w-8 h-7 rounded-full bg-white/[0.09] hover:bg-white/[0.18] active:scale-95 text-sm font-semibold text-white cursor-pointer flex items-center justify-center transition-all"
    >
      +
    </button>
  </div>
);

const Switch: React.FC<{
  checked: boolean;
  color?: string;
  onChange: (v: boolean) => void;
}> = ({ checked, color = '#34c759', onChange }) => (
  <IosSwitch checked={checked} accentColor={color} onChange={onChange} />
);

const Segmented: React.FC<{
  options: string[];
  labels?: Record<string, string>;
  value: string;
  onChange: (val: string) => void;
}> = ({ options, labels, value, onChange }) => {
  const segId = useId();
  return (
    <div className="ios27-glass-pill inline-flex items-center gap-1 p-1 rounded-full flex-wrap relative">
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`relative px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap active:scale-[0.94] ${
              active ? 'text-black font-semibold' : 'text-zinc-300 hover:text-white'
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
                className="absolute inset-0 rounded-full bg-gradient-to-b from-white to-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_rgba(0,0,0,0.3)]"
              />
            )}
            <span className="relative z-10">{labels?.[opt] ?? opt}</span>
          </button>
        );
      })}
    </div>
  );
};
