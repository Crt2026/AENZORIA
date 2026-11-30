import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  Mic,
  Pin,
  PinOff,
  RotateCcw,
  ScanText,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { AenzoriaMascot } from './components/AenzoriaMascot';
import {
  ConfirmWorkspaceModal,
  PendingWorkspaceAction,
} from './components/ConfirmWorkspaceModal';
import { DownloadSection } from './components/DownloadSection';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { OcrCaptureModal } from './components/OcrCaptureModal';
import { RingProgress } from './components/RingProgress';
import { PageIconSvg, SectionIconSvg } from './components/SectionIcons';
import { SettingsModal, SettingsSectionKey } from './components/SettingsModal';
import { ChatPage, PendingAttachment } from './components/pages/ChatPage';
import { MusicPage } from './components/pages/MusicPage';
import { PomodoroPage, PomoPhase } from './components/pages/PomodoroPage';
import { RestPage } from './components/pages/RestPage';
import { ShelfPage } from './components/pages/ShelfPage';
import { TasksPage } from './components/pages/TasksPage';
import { TodayPage } from './components/pages/TodayPage';
import { WaterPage } from './components/pages/WaterPage';
import { WidgetsPage } from './components/pages/WidgetsPage';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { useLyricsSync } from './hooks/useLyricsSync';
import { DominantColors, extractDominantColors } from './utils/colorExtract';
import {
  CalendarEventItem,
  GmailSummary,
  createGoogleCalendarEvent,
  fetchUnreadGmailMessages,
  fetchUpcomingCalendarEvents,
  sendGmailMessage,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
  subscribeGoogleAuth,
} from './services/googleWorkspace';
import { resolveSpotifyClientId, searchAndPlaySpotify } from './services/spotify';
import {
  AenzoriaConfig,
  ChatMessage,
  NotificationItem,
  PAGES_META,
  PageId,
  ShelfItem,
  TaskItem,
} from './types/aenzoria';
import { SystemAudioState, SystemHardwareState } from './types/electron';
import {
  fetchServerConfig,
  loadChatHistory,
  loadClipboardHistory,
  loadConfig,
  playChime,
  saveChatHistory,
  saveClipboardHistory,
  saveConfig,
  todayKey,
} from './utils/storage';

interface HudState {
  text: string;
  value?: number;
  color?: string;
}

function nowClock(): string {
  return new Date().toLocaleTimeString('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function nowDateLabel(): string {
  const s = new Date().toLocaleDateString('es-CL', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function App() {
  const isElectron =
    typeof window !== 'undefined' && Boolean(window.aenzoriaElectron?.isElectron);
  const [config, setConfig] = useState<AenzoriaConfig>(() => loadConfig());
  const [notchVisible, setNotchVisible] = useState(true);
  const [expanded, setExpanded] = useState(() => !isElectron);
  const [pinnedOpen, setPinnedOpen] = useState(() => !isElectron);
  const [notchHovered, setNotchHovered] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] =
    useState<SettingsSectionKey>('general');
  const [trayMenuOpen, setTrayMenuOpen] = useState(false);

  const [clock, setClock] = useState(nowClock);
  const [dateLabel, setDateLabel] = useState(nowDateLabel);
  const [batteryPct, setBatteryPct] = useState<number | null>(null);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [nativeBoundsExpanded, setNativeBoundsExpanded] = useState(
    () => !isElectron
  );
  const collapseBoundsTimerRef = useRef<number | null>(null);
  const [tabDirection, setTabDirection] = useState<1 | -1>(1);
  const prevPageIdxRef = useRef(0);

  // Mascot state
  const [mascotState, setMascotState] = useState<'idle' | 'think' | 'talk'>(
    'idle'
  );
  const [mascotSleeping, setMascotSleeping] = useState(false);
  const [mascotBurstPose, setMascotBurstPose] = useState<string | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const hoverPoseAltRef = useRef(0);
  const petPoseAltRef = useRef(0);
  const lastActivityRef = useRef<number>(Date.now());

  // HUD popup
  const [hud, setHud] = useState<HudState | null>(null);
  const hudTimerRef = useRef<number | null>(null);

  // Notifications
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Pomodoro state (1..4 + long)
  const [pomoPhase, setPomoPhase] = useState<PomoPhase>(1);
  const [pomoIsBreak, setPomoIsBreak] = useState(false);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoLeft, setPomoLeft] = useState(() => config.pomo_work * 60);

  // Rest / Night Mode state (20-20-20 eye rest + night sleep mode)
  const [nightMode, setNightMode] = useState(false);
  const [restBreakActive, setRestBreakActive] = useState(false);
  const [restBreakLeft, setRestBreakLeft] = useState(20);
  const [restSessionLeft, setRestSessionLeft] = useState(
    () => config.rest_min * 60
  );

  // Shelf & Clipboard
  const [shelfItems, setShelfItems] = useState<ShelfItem[]>([]);
  const [clipboardHistory, setClipboardHistory] = useState<string[]>(() =>
    loadClipboardHistory(config.clip_remember)
  );

  // OCR / Copy text from screen modal
  const [ocrOpen, setOcrOpen] = useState(false);
  const [ocrInitialCapture, setOcrInitialCapture] = useState<string | null>(null);

  // Google Workspace Auth & Data
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleTokenActive, setGoogleTokenActive] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [gmailMessages, setGmailMessages] = useState<GmailSummary[]>([]);
  const [pendingWorkspaceAction, setPendingWorkspaceAction] =
    useState<PendingWorkspaceAction | null>(null);
  const [workspaceBusy, setWorkspaceBusy] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = loadChatHistory<ChatMessage>();
    if (saved.length > 0) return saved;
    return [
      {
        id: 'welcome-1',
        role: 'assistant',
        text: `Hola, soy ${config.name}. Pasa el mouse por el notch, arrastra archivos aquí o escríbeme lo que necesites.`,
        ts: nowClock(),
      },
    ];
  });
  const [typingText, setTypingText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [listening, setListening] = useState(false);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);

  // Audio player (relaxed polling when collapsed; keeps 1s lyrics sync while playing)
  const player = useAudioPlayer(expanded, config.lyrics_on);
  const lyricsData = useLyricsSync(
    player.track,
    player.positionSec,
    config.lyrics_on,
    config.lyrics_offset,
    player.playing
  );
  const [ambientColors, setAmbientColors] = useState<DominantColors>({
    primary: '#ff4d6d',
    secondary: '#7c5cff',
  });
  const [spotifyAuthBusy, setSpotifyAuthBusy] = useState(false);
  const [spotifyNotice, setSpotifyNotice] = useState<string | null>(null);
  const dockHoverTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    extractDominantColors(player.track?.artworkUrl).then((colors) => {
      if (!cancelled) setAmbientColors(colors);
    });
    return () => {
      cancelled = true;
    };
  }, [player.track?.artworkUrl]);

  const scaleFactor =
    config.notch_scale === '115%'
      ? 1.1
      : config.notch_scale === '130%'
      ? 1.2
      : config.notch_scale === '150%'
      ? 1.3
      : 1;

  const compactTargetWidth = Math.min(
    Math.round(210 * scaleFactor),
    Math.max(190, viewportWidth - 24)
  );
  const compactTargetHeight = Math.round(38 * scaleFactor);

  // Real Windows hardware & master audio state (event-driven from Electron bridge)
  const [systemAudio, setSystemAudio] = useState<SystemAudioState>({
    volume: 75,
    muted: false,
  });
  const [systemHardware, setSystemHardware] =
    useState<SystemHardwareState | null>(null);
  const hasAudioSnapRef = useRef(false);
  const prevAudioSnapRef = useRef<SystemAudioState | null>(null);
  const hasHwSnapRef = useRef(false);
  const prevHwSnapRef = useRef<SystemHardwareState | null>(null);
  const notchCardRef = useRef<HTMLDivElement | null>(null);
  const prevMuteVolumeRef = useRef<number>(75);
  const speakFallbackTimerRef = useRef<number | null>(null);
  const lastWaterRemindRef = useRef<number>(0);

  // Hover open/close timers
  const hoverTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const updateConfig = useCallback((next: AenzoriaConfig) => {
    setConfig(next);
    saveConfig(next);
  }, []);

  // Hydrate from server config.json on mount
  useEffect(() => {
    fetchServerConfig().then((serverCfg) => {
      if (serverCfg) {
        setConfig(serverCfg);
      }
    });
  }, []);

  const touchActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    setMascotSleeping(false);
  }, []);

  const triggerMascotBurst = useCallback((poseId: string, ms = 2400) => {
    setMascotBurstPose(poseId);
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => {
      setMascotBurstPose(null);
    }, ms);
  }, []);

  const triggerHappy = useCallback(
    (ms = 2400) => {
      triggerMascotBurst('heart', ms);
    },
    [triggerMascotBurst]
  );

  const handlePetMascot = useCallback(() => {
    touchActivity();
    const petCycle = ['heart', 'playful', 'surprised', 'wave'];
    const next = petCycle[petPoseAltRef.current % petCycle.length];
    petPoseAltRef.current += 1;
    triggerMascotBurst(next, 2400);
  }, [touchActivity, triggerMascotBurst]);

  const syncNativeBounds = useCallback(
    (isExpanded: boolean, hudShowing = Boolean(hud)) => {
      const electron = window.aenzoriaElectron;
      if (electron) {
        if (settingsOpen || ocrOpen || pendingWorkspaceAction) {
          electron.setNotchBounds('overlay', { monitor: config.monitor });
        } else if (isExpanded) {
          electron.setNotchBounds('expanded', {
            width: Math.round(420 * scaleFactor),
            height: Math.round(215 * scaleFactor),
            pos: config.pos,
            style: config.style,
            monitor: config.monitor,
            hud: hudShowing,
          });
        } else if (hudShowing) {
          electron.setNotchBounds('compact', {
            width: Math.max(compactTargetWidth, 316),
            height: 122,
            pos: config.pos,
            style: config.style,
            monitor: config.monitor,
          });
        } else {
          electron.setNotchBounds('compact', {
            width: compactTargetWidth,
            height: compactTargetHeight,
            pos: config.pos,
            style: config.style,
            monitor: config.monitor,
          });
        }
      }
      const win = window as unknown as {
        aenzoriaNative?: { setBounds?: (expanded: boolean) => void };
        pywebview?: { api?: { set_bounds?: (expanded: boolean) => void } };
      };
      win.aenzoriaNative?.setBounds?.(isExpanded);
      win.pywebview?.api?.set_bounds?.(isExpanded);
    },
    [
      compactTargetHeight,
      compactTargetWidth,
      config.monitor,
      config.pos,
      config.style,
      hud,
      ocrOpen,
      pendingWorkspaceAction,
      scaleFactor,
      settingsOpen,
    ]
  );

  const setExpandedSynced = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setExpanded((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        if (collapseBoundsTimerRef.current) {
          window.clearTimeout(collapseBoundsTimerRef.current);
          collapseBoundsTimerRef.current = null;
        }
        if (resolved) {
          // Expand native bounds immediately before spring opens to avoid clipping
          setNativeBoundsExpanded(true);
          syncNativeBounds(true);
        } else {
          // Wait 300ms for collapse spring animation to complete before shrinking native window bounds
          collapseBoundsTimerRef.current = window.setTimeout(() => {
            collapseBoundsTimerRef.current = null;
            setNativeBoundsExpanded(false);
            syncNativeBounds(false);
            window.aenzoriaElectron?.trimMemory?.();
          }, 300);
        }
        return resolved;
      });
    },
    [syncNativeBounds]
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showHud = useCallback(
    (text: string, value?: number, color?: string) => {
      if (!config.hud_on) return;
      setHud({ text, value, color: color || config.accent });
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = window.setTimeout(() => {
        setHud(null);
      }, Math.round(config.hud_sec * 1000));
    },
    [config.hud_on, config.hud_sec, config.accent]
  );

  const pushNotification = useCallback(
    (title: string, body: string, source = 'AENZORIA') => {
      if (!config.notch_notifications) return;
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          body,
          time: nowClock(),
          source,
          read: false,
        },
        ...prev.slice(0, 14),
      ]);
    },
    [config.notch_notifications]
  );

  const openSettingsTo = useCallback((sec: SettingsSectionKey) => {
    setSettingsSection(sec);
    setSettingsOpen(true);
    setTrayMenuOpen(false);
  }, []);

  const handleConnectSpotifyFromNotch = useCallback(async () => {
    if (spotifyAuthBusy) return;
    setSpotifyNotice(null);
    setSpotifyAuthBusy(true);
    try {
      const cid = await resolveSpotifyClientId(config.spotify_client_id);
      if (!cid) {
        const msg =
          'Ingresa tu Client ID de Spotify Developer en Ajustes > Music and lyrics para conectar tu cuenta.';
        setSpotifyNotice(msg);
        openSettingsTo('music');
        showHud('Falta tu Spotify Client ID', undefined, '#f5a623');
        return;
      }
      const profile = await player.connectSpotifyAccount(cid);
      setSpotifyNotice(null);
      triggerHappy(2200);
      showHud(
        `Spotify: ${profile?.display_name || 'Conectado'}`,
        undefined,
        '#1db954'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo conectar Spotify';
      setSpotifyNotice(msg);
      showHud(msg, undefined, '#ef4444');
    } finally {
      setSpotifyAuthBusy(false);
    }
  }, [config.spotify_client_id, openSettingsTo, player, showHud, spotifyAuthBusy, triggerHappy]);

  const handlePlaySpotifyUriFromNotch = useCallback(
    async (uri: string) => {
      await player.playSpotifyTrack(uri);
      triggerMascotBurst('music', 2400);
    },
    [player, triggerMascotBurst]
  );

  const openOcrWithCapture = useCallback(async () => {
    setOcrInitialCapture(null);
    if (window.aenzoriaElectron?.captureScreen) {
      const shot = await window.aenzoriaElectron
        .captureScreen(config.monitor)
        .catch(() => null);
      if (shot) setOcrInitialCapture(shot);
    }
    setOcrOpen(true);
  }, [config.monitor]);

  // Electron transparent mode, bounds sync, hit-testing click-through, and Tray/shortcut IPC
  useEffect(() => {
    if (!isElectron) return;
    document.documentElement.classList.add('aenzoria-electron');
    document.body.classList.add('aenzoria-electron');
    return () => {
      document.documentElement.classList.remove('aenzoria-electron');
      document.body.classList.remove('aenzoria-electron');
    };
  }, [isElectron]);

  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;

  useEffect(() => {
    if (!isElectron) return;
    const electron = window.aenzoriaElectron;
    if (!electron) return;

    if (settingsOpen || ocrOpen || pendingWorkspaceAction) {
      if (hoverTimerRef.current) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      electron.setNotchBounds('overlay', { monitor: config.monitor });
      electron.setIgnoreMouseEvents(false);
      return;
    }

    syncNativeBounds(expandedRef.current, Boolean(hud));
    // Re-arm click-through outside Notch whenever cursor is not currently hovering the Notch card
    if (!notchCardRef.current?.matches(':hover')) {
      setNotchHovered(false);
      electron.setIgnoreMouseEvents(true, true);
    }
  }, [
    config.monitor,
    config.notch_scale,
    config.pos,
    config.style,
    hud,
    isElectron,
    ocrOpen,
    pendingWorkspaceAction,
    settingsOpen,
    syncNativeBounds,
  ]);

  // Safety guard: release Electron mouse capture if window loses focus without modal overlay
  useEffect(() => {
    if (!isElectron) return;
    const onBlur = () => {
      if (settingsOpen || ocrOpen || pendingWorkspaceAction) return;
      setNotchHovered(false);
      window.aenzoriaElectron?.setIgnoreMouseEvents(true, true);
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [isElectron, ocrOpen, pendingWorkspaceAction, settingsOpen]);

  useEffect(() => {
    if (!isElectron || !window.aenzoriaElectron?.onDisplayUpdate) return;
    return window.aenzoriaElectron.onDisplayUpdate(() => {
      syncNativeBounds(expandedRef.current, Boolean(hud));
    });
  }, [hud, isElectron, syncNativeBounds]);

  // Re-sync Electron bounds when HUD toast toggles on/off so it never clips in compact or expanded mode
  useEffect(() => {
    if (!isElectron) return;
    if (settingsOpen || ocrOpen || pendingWorkspaceAction) return;
    syncNativeBounds(expanded || nativeBoundsExpanded, Boolean(hud));
  }, [
    compactTargetHeight,
    compactTargetWidth,
    expanded,
    hud,
    isElectron,
    nativeBoundsExpanded,
    ocrOpen,
    pendingWorkspaceAction,
    settingsOpen,
    syncNativeBounds,
  ]);

  // Event-driven Windows CoreAudio (Volume/Mute) & Hardware (Brightness, Wi-Fi, LAN, Bluetooth, Power/Battery) updates
  useEffect(() => {
    const electron = window.aenzoriaElectron;
    if (!electron) return;

    electron.refreshSystemState?.(false).catch(() => {});

    const unsubAudio = electron.onAudioUpdate?.((st) => {
      setSystemAudio(st);
      player.syncExternalVolume(st.volume);
      if (hasAudioSnapRef.current && prevAudioSnapRef.current) {
        const prev = prevAudioSnapRef.current;
        if (
          (st.muted !== prev.muted || st.volume !== prev.volume) &&
          config.hud_volume
        ) {
          if (st.muted) {
            showHud('Volumen silenciado', 0, config.accent);
          } else {
            showHud(`Volumen · ${st.volume}%`, st.volume, config.accent);
          }
        }
      }
      hasAudioSnapRef.current = true;
      prevAudioSnapRef.current = st;
    });

    const unsubSystem = electron.onSystemUpdate?.((hw) => {
      setSystemHardware(hw);
      if (hw.power?.hasBattery) {
        setBatteryPct(hw.power.percent);
      }

      if (hasHwSnapRef.current && prevHwSnapRef.current) {
        const prev = prevHwSnapRef.current;
        if (
          hw.brightness.supported &&
          hw.brightness.value !== prev.brightness.value &&
          config.hud_brightness
        ) {
          showHud(
            `Brillo · ${hw.brightness.value}%`,
            hw.brightness.value,
            '#f5a623'
          );
        }
        if (
          (hw.wifi.enabled !== prev.wifi.enabled ||
            hw.wifi.ssid !== prev.wifi.ssid) &&
          config.hud_wifi
        ) {
          showHud(
            hw.wifi.enabled
              ? hw.wifi.ssid
                ? `Wi-Fi · ${hw.wifi.ssid}`
                : 'Wi-Fi activado'
              : 'Wi-Fi desactivado',
            hw.wifi.enabled && hw.wifi.connected ? hw.wifi.signal : undefined,
            '#2f9bff'
          );
        }
        if (
          hw.lan &&
          prev.lan &&
          hw.lan.connected !== prev.lan.connected &&
          config.hud_wifi
        ) {
          showHud(
            hw.lan.connected
              ? `LAN conectado · ${hw.lan.adapterName || 'Ethernet'}`
              : 'Cable LAN desconectado',
            hw.lan.connected ? 100 : 0,
            hw.lan.connected ? '#22c55e' : '#f5a623'
          );
        }
        if (
          hw.bluetooth.enabled !== prev.bluetooth.enabled &&
          config.hud_bluetooth
        ) {
          showHud(
            hw.bluetooth.enabled
              ? 'Bluetooth activado'
              : 'Bluetooth desactivado',
            undefined,
            '#3b82f6'
          );
        }
        if (hw.power && prev.power && config.hud_battery) {
          if (hw.power.charging !== prev.power.charging) {
            if (hw.power.charging) {
              playChime(config.sounds, 'notify');
              showHud(
                hw.power.hasBattery
                  ? `Cargando PC · ${hw.power.percent}%`
                  : 'Cargador conectado · AC',
                hw.power.percent,
                '#34c759'
              );
            } else {
              showHud(
                `Cargador desconectado · ${hw.power.percent}%`,
                hw.power.percent,
                '#f5a623'
              );
            }
          } else if (
            hw.power.hasBattery &&
            !hw.power.charging &&
            hw.power.percent <= 20 &&
            (prev.power.percent > 20 ||
              (hw.power.percent <= 10 && prev.power.percent > 10))
          ) {
            playChime(config.sounds, 'notify');
            showHud(
              `Batería baja · ${hw.power.percent}%`,
              hw.power.percent,
              '#ef4444'
            );
            pushNotification(
              'Batería baja',
              `Queda ${hw.power.percent}% de batería en el PC.`,
              'Sistema'
            );
          }
        }
      }
      hasHwSnapRef.current = true;
      prevHwSnapRef.current = hw;
    });

    return () => {
      unsubAudio?.();
      unsubSystem?.();
    };
  }, [
    config.accent,
    config.hud_battery,
    config.hud_bluetooth,
    config.hud_brightness,
    config.hud_volume,
    config.hud_wifi,
    config.sounds,
    player,
    pushNotification,
    showHud,
  ]);

  useEffect(() => {
    const electron = window.aenzoriaElectron;
    if (!electron?.onGlobalAction) return;
    return electron.onGlobalAction((action) => {
      touchActivity();
      if (action.type === 'open-chat') {
        setNotchVisible(true);
        setExpandedSynced(true);
        updateConfig({ ...config, last_page: 'chat' });
        window.setTimeout(() => chatInputRef.current?.focus(), 100);
      } else if (action.type === 'open-ocr') {
        openOcrWithCapture();
      } else if (action.type === 'open-settings') {
        openSettingsTo((action.section as SettingsSectionKey) || 'general');
      } else if (action.type === 'toggle-notch') {
        setNotchVisible(true);
        setExpandedSynced((v) => !v);
      }
    });
  }, [
    config,
    openOcrWithCapture,
    openSettingsTo,
    setExpandedSynced,
    touchActivity,
    updateConfig,
  ]);

  // Google Auth subscription & sync
  const refreshGoogleWorkspaceData = useCallback(async () => {
    try {
      const [events, mails] = await Promise.all([
        fetchUpcomingCalendarEvents(8),
        fetchUnreadGmailMessages(5),
      ]);
      setCalendarEvents(events);
      setGmailMessages(mails);
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    return subscribeGoogleAuth((user, hasToken) => {
      setGoogleUser(user);
      setGoogleTokenActive(hasToken);
      if (user && hasToken) {
        refreshGoogleWorkspaceData();
      } else {
        setCalendarEvents([]);
        setGmailMessages([]);
      }
    });
  }, [refreshGoogleWorkspaceData]);

  const handleGoogleLogin = useCallback(async () => {
    try {
      const res = await signInWithGoogleWorkspace();
      setGoogleUser(res.user);
      setGoogleTokenActive(true);
      showHud(`Conectado: ${res.user.email || 'Google'}`, undefined, '#34c759');
      await refreshGoogleWorkspaceData();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
      showHud(msg, undefined, '#ef4444');
    }
  }, [refreshGoogleWorkspaceData, showHud]);

  const handleGoogleLogout = useCallback(async () => {
    await signOutGoogleWorkspace();
    setGoogleUser(null);
    setGoogleTokenActive(false);
    setCalendarEvents([]);
    setGmailMessages([]);
    showHud('Cuenta de Google desconectada', undefined, '#9aa0a6');
  }, [showHud]);

  // Persist clipboard history when enabled
  useEffect(() => {
    saveClipboardHistory(
      clipboardHistory.slice(0, config.clip_limit),
      config.clip_remember
    );
  }, [clipboardHistory, config.clip_limit, config.clip_remember]);

  // Minute-aligned live clock & sleep check (zero 1s background wakeups)
  useEffect(() => {
    let timer: number;
    const syncClock = () => {
      setClock(nowClock());
      setDateLabel(nowDateLabel());
      const idleMin = (Date.now() - lastActivityRef.current) / 60000;
      if (idleMin >= config.sleep_min) {
        setMascotSleeping(true);
      }
    };
    const scheduleNext = () => {
      const msToNextMin = (60 - new Date().getSeconds()) * 1000 + 50;
      timer = window.setTimeout(() => {
        syncClock();
        scheduleNext();
      }, msToNextMin);
    };
    syncClock();
    scheduleNext();
    return () => window.clearTimeout(timer);
  }, [config.sleep_min]);

  // Real HUD listeners: Caps Lock & Wi-Fi online/offline
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'CapsLock' && config.hud_capslock) {
        const state = e.getModifierState('CapsLock');
        showHud(`Caps Lock ${state ? 'ON' : 'OFF'}`, undefined, '#7c5cff');
      }
    };
    const onOnline = () => {
      if (config.hud_wifi) showHud('Wi-Fi Connected', undefined, '#2f9bff');
    };
    const onOffline = () => {
      if (config.hud_wifi) showHud('Wi-Fi Disconnected', undefined, '#f5a623');
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [config.hud_capslock, config.hud_wifi, showHud]);

  // Battery API (Web & browser fallback + charging/low-battery sync)
  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, fn: () => void) => void;
        removeEventListener: (ev: string, fn: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return;
    let disposed = false;
    let batRef: {
      level: number;
      charging: boolean;
      addEventListener: (ev: string, fn: () => void) => void;
      removeEventListener: (ev: string, fn: () => void) => void;
    } | null = null;
    let prevCharging: boolean | null = null;
    let prevPct: number | null = null;

    const handleSync = () => {
      if (disposed || !batRef) return;
      const pct = Math.round(batRef.level * 100);
      setBatteryPct(pct);
      if (!isElectron && config.hud_battery) {
        if (prevCharging !== null && batRef.charging !== prevCharging) {
          showHud(
            batRef.charging
              ? `Cargando PC · ${pct}%`
              : `Cargador desconectado · ${pct}%`,
            pct,
            batRef.charging ? '#34c759' : '#f5a623'
          );
        } else if (
          !batRef.charging &&
          pct <= 20 &&
          prevPct !== null &&
          (prevPct > 20 || (pct <= 10 && prevPct > 10))
        ) {
          showHud(`Batería baja · ${pct}%`, pct, '#ef4444');
        }
      }
      prevCharging = batRef.charging;
      prevPct = pct;
    };

    nav
      .getBattery()
      .then((b) => {
        if (disposed) return;
        batRef = b;
        handleSync();
        b.addEventListener('levelchange', handleSync);
        b.addEventListener('chargingchange', handleSync);
      })
      .catch(() => {});

    return () => {
      disposed = true;
      if (batRef) {
        batRef.removeEventListener('levelchange', handleSync);
        batRef.removeEventListener('chargingchange', handleSync);
      }
    };
  }, [config.hud_battery, isElectron, showHud]);

  // Persist chat history
  useEffect(() => {
    saveChatHistory(messages);
  }, [messages]);

  // Global shortcuts: Ctrl+Alt+Space (Chat) and Ctrl+Alt+T (Copy text from screen)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        config.hotkey &&
        e.ctrlKey &&
        e.altKey &&
        (e.code === 'Space' || e.key === ' ')
      ) {
        e.preventDefault();
        touchActivity();
        setNotchVisible(true);
        setExpandedSynced(true);
        updateConfig({ ...config, last_page: 'chat' });
        window.setTimeout(() => chatInputRef.current?.focus(), 80);
      } else if (
        config.ocr_shortcut &&
        e.ctrlKey &&
        e.altKey &&
        e.key.toLowerCase() === 't'
      ) {
        e.preventDefault();
        openOcrWithCapture();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [config, openOcrWithCapture, setExpandedSynced, touchActivity, updateConfig]);

  // Pomodoro tick (side effects run strictly outside React state updaters)
  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      if (pomoLeft > 1) {
        setPomoLeft(pomoLeft - 1);
        return;
      }

      playChime(config.sounds, 'done');
      triggerHappy(2600);

      if (pomoPhase === 'long') {
        setPomoPhase(1);
        setPomoIsBreak(false);
        if (!config.pomo_auto) setPomoRunning(false);
        showHud('Long break terminado · ¡Listo para Focus!', 100, '#8a6cf0');
        pushNotification('Pomodoro', 'Long break terminado', 'Pomodoro');
        setPomoLeft(config.pomo_work * 60);
        return;
      }

      if (!pomoIsBreak) {
        updateConfig({
          ...config,
          pomo_focus_min_today: config.pomo_focus_min_today + config.pomo_work,
          pomo_sessions_today: config.pomo_sessions_today + 1,
        });
        if (pomoPhase === 4) {
          setPomoPhase('long');
          setPomoIsBreak(true);
          if (!config.pomo_auto) setPomoRunning(false);
          showHud('¡4 sesiones listas! Toma un Long break', 100, '#20b2a0');
          pushNotification('Pomodoro', 'Inicio de Long break', 'Pomodoro');
          setPomoLeft(config.pomo_long * 60);
          return;
        }
        setPomoIsBreak(true);
        if (!config.pomo_auto) setPomoRunning(false);
        showHud('Focus completado · Short break', 100, '#20b2a0');
        pushNotification('Pomodoro', 'Toma un descanso corto', 'Pomodoro');
        setPomoLeft(config.pomo_break * 60);
        return;
      }

      const nextPhase = ((pomoPhase as number) + 1) as PomoPhase;
      setPomoPhase(nextPhase);
      setPomoIsBreak(false);
      if (!config.pomo_auto) setPomoRunning(false);
      showHud(`Descanso terminado · Focus ${nextPhase} of 4`, 100, '#8a6cf0');
      setPomoLeft(config.pomo_work * 60);
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    pomoRunning,
    pomoLeft,
    pomoPhase,
    pomoIsBreak,
    config,
    pushNotification,
    showHud,
    triggerHappy,
    updateConfig,
  ]);

  // Water reminder scheduler (respects configured local start/end window)
  useEffect(() => {
    if (!config.water_on) {
      lastWaterRemindRef.current = 0;
      return;
    }
    const intervalMs = Math.max(15, config.water_min || 60) * 60 * 1000;
    if (!lastWaterRemindRef.current) {
      lastWaterRemindRef.current = Date.now();
    }
    const parseHm = (hm: string, fallback: number) => {
      const [h, m] = (hm || '').split(':').map((n) => parseInt(n, 10));
      return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : fallback;
    };
    const id = window.setInterval(() => {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const startMin = parseHm(config.water_start, 8 * 60);
      const endMin = parseHm(config.water_end, 17 * 60);
      const inWindow =
        startMin <= endMin
          ? nowMin >= startMin && nowMin <= endMin
          : nowMin >= startMin || nowMin <= endMin;
      if (!inWindow) return;
      if (Date.now() - lastWaterRemindRef.current < intervalMs) return;
      lastWaterRemindRef.current = Date.now();
      playChime(config.sounds, 'notify');
      triggerHappy(2400);
      showHud('Hora de tomar agua', undefined, '#2f9bff');
      pushNotification(
        'Hidratación',
        `Toma un sorbo (${config.water_bottle_ml} ml) para tu meta diaria`,
        'Water'
      );
    }, 60000);
    return () => window.clearInterval(id);
  }, [
    config.sounds,
    config.water_bottle_ml,
    config.water_end,
    config.water_min,
    config.water_on,
    config.water_start,
    pushNotification,
    showHud,
    triggerHappy,
  ]);

  // Task reminder polling only when pending scheduled tasks exist
  const hasPendingReminders = useMemo(
    () => config.tasks.some((t) => Boolean(t.due && !t.d && !t.n)),
    [config.tasks]
  );

  useEffect(() => {
    if (!hasPendingReminders) return;
    const id = window.setInterval(() => {
      const now = new Date();
      const nowIso = `${todayKey()}T${String(now.getHours()).padStart(
        2,
        '0'
      )}:${String(now.getMinutes()).padStart(2, '0')}`;
      let changed = false;
      const updated = config.tasks.map((task) => {
        if (task.due && !task.n && !task.d && task.due <= nowIso) {
          changed = true;
          playChime(config.sounds, 'notify');
          showHud(`Tarea: ${task.t}`, undefined, '#2fb457');
          pushNotification('Recordatorio de tarea', task.t, 'To-do');
          triggerHappy(2500);
          return { ...task, n: true };
        }
        return task;
      });
      if (changed) {
        updateConfig({ ...config, tasks: updated });
      }
    }, 20000);
    return () => window.clearInterval(id);
  }, [
    config,
    hasPendingReminders,
    pushNotification,
    showHud,
    triggerHappy,
    updateConfig,
  ]);

  // Rest & 20-20-20 Eye Break timer (runs only when active — 0 idle overhead)
  useEffect(() => {
    if (!restBreakActive && !config.rest_on) return;
    const id = window.setInterval(() => {
      if (restBreakActive) {
        setRestBreakLeft((prev) => {
          if (prev > 1) return prev - 1;
          setRestBreakActive(false);
          playChime(config.sounds, 'done');
          triggerHappy(2200);
          showHud('Descanso visual completado', 100, '#818CF8');
          pushNotification('Descanso', 'Descanso visual de 20s completado', 'Descanso');
          setRestSessionLeft(config.rest_min * 60);
          return 20;
        });
      } else if (config.rest_on) {
        setRestSessionLeft((prev) => {
          if (prev > 1) return prev - 1;
          playChime(config.sounds, 'notify');
          showHud('Hora de descansar la vista (20s)', 100, '#818CF8');
          pushNotification('Descanso 20-20-20', 'Mira a 6 metros durante 20s', 'Descanso');
          setRestBreakActive(true);
          setRestBreakLeft(20);
          return config.rest_min * 60;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    config.rest_min,
    config.rest_on,
    config.sounds,
    pushNotification,
    restBreakActive,
    showHud,
    triggerHappy,
  ]);

  // Active dock pages
  const enabledPages = useMemo(() => {
    const list = config.pages.filter((p) => p.on).map((p) => p.id);
    return list.length > 0 ? list : (['music'] as PageId[]);
  }, [config.pages]);

  const activePage: PageId =
    config.last_page === 'chat' || enabledPages.includes(config.last_page)
      ? config.last_page
      : enabledPages[0];

  const goPage = useCallback(
    (pid: PageId) => {
      touchActivity();
      const prevIdx = Math.max(0, enabledPages.indexOf(activePage));
      const nextIdx = Math.max(0, enabledPages.indexOf(pid));
      setTabDirection(nextIdx >= prevIdx ? 1 : -1);
      prevPageIdxRef.current = nextIdx;
      setNotchVisible(true);
      setExpandedSynced(true);
      updateConfig({ ...config, last_page: pid });
      if (pid === 'chat') {
        window.setTimeout(() => chatInputRef.current?.focus(), 100);
      }
    },
    [activePage, enabledPages, setExpandedSynced, touchActivity, updateConfig, config]
  );

  // Water handlers
  const handleDrinkWater = () => {
    touchActivity();
    const today = todayKey();
    const baseMl = config.water_day === today ? config.water_ml : 0;
    const nextMl = baseMl + config.water_bottle_ml;
    const goalMl = Math.max(100, Math.round(config.water_goal_l * 1000));
    updateConfig({ ...config, water_day: today, water_ml: nextMl });
    triggerHappy(2000);
    playChime(config.sounds, 'click');
    showHud(
      `Water: ${(nextMl / 1000).toFixed(1)} / ${config.water_goal_l.toFixed(1)} L`,
      Math.min(100, (nextMl / goalMl) * 100),
      '#2f9bff'
    );
  };

  const handleResetWater = () => {
    updateConfig({ ...config, water_day: todayKey(), water_ml: 0 });
    showHud("Today's water reset", 0, '#2f9bff');
  };

  // Tasks handlers
  const handleAddTask = (raw: string) => {
    touchActivity();
    let clean = raw.trim();
    if (!clean) return;
    let due = '';
    const m = clean.match(/\s*@\s*(\d{1,2}):(\d{2})\s*$/);
    if (m) {
      const hh = Math.min(23, parseInt(m[1], 10));
      const mm = Math.min(59, parseInt(m[2], 10));
      const now = new Date();
      const target = new Date(now);
      target.setHours(hh, mm, 0, 0);
      if (target < now) target.setDate(target.getDate() + 1);
      const y = target.getFullYear();
      const mo = String(target.getMonth() + 1).padStart(2, '0');
      const da = String(target.getDate()).padStart(2, '0');
      due = `${y}-${mo}-${da}T${String(hh).padStart(2, '0')}:${String(mm).padStart(
        2,
        '0'
      )}`;
      clean = clean.slice(0, m.index).trim();
    }
    const nextTask: TaskItem = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      t: clean,
      d: false,
      due,
      n: false,
      created: new Date().toISOString(),
    };
    updateConfig({ ...config, tasks: [...config.tasks, nextTask] });
    playChime(config.sounds, 'click');
  };

  const handleUpdateTask = (id: string, nextTitle: string) => {
    updateConfig({
      ...config,
      tasks: config.tasks.map((t) =>
        t.id === id ? { ...t, t: nextTitle } : t
      ),
    });
  };

  const handleToggleTask = (id: string) => {
    let completed = false;
    const updated = config.tasks.map((t) => {
      if (t.id !== id) return t;
      completed = !t.d;
      return { ...t, d: !t.d };
    });
    updateConfig({ ...config, tasks: updated });
    if (completed && config.mascot_mode === 'auto') {
      triggerMascotBurst('playful', 1900);
    }
  };

  const handleDeleteTask = (id: string) => {
    updateConfig({
      ...config,
      tasks: config.tasks.filter((t) => t.id !== id),
    });
  };

  const handleClearDoneTasks = () => {
    updateConfig({
      ...config,
      tasks: config.tasks.filter((t) => !t.d),
    });
  };

  // Explicit Confirmation for Workspace Mutations (Calendar + Gmail)
  const requestCreateCalendarEvent = (summary: string, startIso: string) => {
    setPendingWorkspaceAction({
      title: 'Crear evento en Google Calendar',
      description: `Se creará el siguiente evento en tu calendario principal:\n\nTítulo: ${summary}\nInicio: ${new Date(
        startIso
      ).toLocaleString('es-CL')}`,
      confirmLabel: 'Crear evento',
      onConfirm: async () => {
        await createGoogleCalendarEvent({ summary, startIso });
        await refreshGoogleWorkspaceData();
        showHud(`Evento creado: ${summary}`, undefined, '#2f9bff');
        pushNotification('Google Calendar', `Evento creado: ${summary}`, 'Calendar');
      },
    });
  };

  const requestSendGmail = (to: string, subject: string, body: string) => {
    setPendingWorkspaceAction({
      title: 'Enviar correo con Gmail',
      description: `Para: ${to}\nAsunto: ${subject}\n\n${body}`,
      confirmLabel: 'Enviar correo',
      onConfirm: async () => {
        await sendGmailMessage({ to, subject, body });
        showHud(`Correo enviado a ${to}`, undefined, '#34c759');
        pushNotification('Gmail', `Correo enviado a ${to}`, 'Gmail');
      },
    });
  };

  const executePendingWorkspaceAction = async () => {
    if (!pendingWorkspaceAction) return;
    setWorkspaceBusy(true);
    try {
      await pendingWorkspaceAction.onConfirm();
      setPendingWorkspaceAction(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error en Workspace';
      showHud(msg, undefined, '#ef4444');
    } finally {
      setWorkspaceBusy(false);
    }
  };

  // Shelf handlers
  const handleAddShelfFiles = useCallback(
    (files: FileList | File[]) => {
      touchActivity();
      const arr = Array.from(files);
      const audioFiles = arr.filter(
        (f) =>
          f.type.startsWith('audio/') ||
          /\.(mp3|wav|ogg|m4a|flac)$/i.test(f.name)
      );
      const otherFiles = arr.filter((f) => !audioFiles.includes(f));

      if (audioFiles.length > 0) {
        player.addLocalFiles(audioFiles);
        goPage('music');
        showHud(`Reproduciendo ${audioFiles[0].name}`, undefined, '#ff4d6d');
      }

      if (otherFiles.length > 0) {
        const added: ShelfItem[] = otherFiles.map((file) => {
          const objectUrl = URL.createObjectURL(file);
          const nativePath =
            window.aenzoriaElectron?.getPathForFile?.(file) || undefined;
          return {
            id: `shelf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            size: file.size,
            type: file.type || 'application/octet-stream',
            url: objectUrl,
            previewUrl: file.type.startsWith('image/') ? objectUrl : undefined,
            filePath: nativePath,
            addedAt: nowClock(),
          };
        });
        setShelfItems((prev) => [...added, ...prev]);
        goPage('shelf');
        triggerHappy(2000);
        showHud(
          `${added.length} archivo(s) guardado(s) en Shelf`,
          undefined,
          '#f5a623'
        );
      }
    },
    [goPage, player, showHud, touchActivity, triggerHappy]
  );

  // Speak helper
  const speakReply = useCallback(
    (text: string, force = false) => {
      if (
        (!force && !config.speak) ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        return;
      }
      try {
        if (speakFallbackTimerRef.current) {
          window.clearTimeout(speakFallbackTimerRef.current);
          speakFallbackTimerRef.current = null;
        }
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'es-CL';
        utter.rate = 1.05;
        setMascotState('talk');
        const finishSpeak = () => {
          if (speakFallbackTimerRef.current) {
            window.clearTimeout(speakFallbackTimerRef.current);
            speakFallbackTimerRef.current = null;
          }
          setMascotState('idle');
        };
        utter.onend = finishSpeak;
        utter.onerror = finishSpeak;
        // Safeguard in case Chromium speechSynthesis drops onend
        const estMs = Math.min(25000, Math.max(3500, text.length * 75));
        speakFallbackTimerRef.current = window.setTimeout(finishSpeak, estMs);
        window.speechSynthesis.speak(utter);
      } catch {
        setMascotState('idle');
      }
    },
    [config.speak]
  );

  // Chat send + local commands + Google Calendar/Gmail commands
  const handleSendChat = useCallback(
    async (rawText: string, attachment: PendingAttachment | null) => {
      touchActivity();
      const userMsg: ChatMessage = {
        id: `msg-${Date.now()}-u`,
        role: 'user',
        text: rawText || (attachment ? `Adjunto: ${attachment.filename}` : ''),
        ts: nowClock(),
        attachmentName: attachment?.filename,
        attachmentPreview: attachment?.previewUrl,
      };
      setMessages((prev) => [...prev, userMsg]);

      const lower = rawText.toLowerCase().trim();

      if (
        !attachment &&
        (lower === 'limpiar' ||
          lower === 'borrar chat' ||
          lower === 'limpia el chat')
      ) {
        setMessages([
          {
            id: `msg-${Date.now()}-a`,
            role: 'assistant',
            text: 'Chat limpiado.',
            ts: nowClock(),
          },
        ]);
        return;
      }

      if (
        !attachment &&
        (lower === 'hora' || lower === 'qué hora es' || lower === 'que hora es')
      ) {
        const reply = `Son las ${nowClock()} del ${new Date().toLocaleDateString(
          'es-CL'
        )}.`;
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-a`, role: 'assistant', text: reply, ts: nowClock() },
        ]);
        speakReply(reply);
        return;
      }

      // Google Calendar / Gmail commands (explicit user inbox/calendar queries only)
      if (
        !attachment &&
        (/(?:^|\b)(?:revisa|ver|lee|muestra|mis|tengo|hay|env[íi]a|manda|escribe)\b.*\b(correos?|gmails?|mails?|bandeja)\b/i.test(
          lower
        ) ||
          /^(?:gmail|correos?|bandeja)\s*$/i.test(lower))
      ) {
        if (!googleTokenActive) {
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-g`,
              role: 'assistant',
              text: 'Para consultar o enviar correos primero conecta tu cuenta de Google en Ajustes > Ask AENZORIA.',
              ts: nowClock(),
            },
          ]);
          return;
        }
        const sendMatch = rawText.match(
          /^(?:env[íi]a|manda|escribe)(?: un)? correo a (\S+@\S+?)[,]?\s+(?:asunto:?\s*)(.+?)\s+(?:mensaje|diciendo):?\s*(.+)$/i
        );
        if (sendMatch) {
          requestSendGmail(
            sendMatch[1].trim(),
            sendMatch[2].trim(),
            sendMatch[3].trim()
          );
          return;
        }
        try {
          const mails = await fetchUnreadGmailMessages(5);
          setGmailMessages(mails);
          const reply =
            mails.length === 0
              ? 'No tienes correos recientes en tu bandeja.'
              : mails
                  .map(
                    (m, idx) =>
                      `${idx + 1}. ${m.subject} — ${m.from}`
                  )
                  .join('\n');
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-gm`, role: 'assistant', text: reply, ts: nowClock() },
          ]);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Error de Gmail';
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-ge`, role: 'assistant', text: msg, ts: nowClock() },
          ]);
        }
        return;
      }

      if (
        !attachment &&
        (/(?:^|\b)(?:revisa|ver|lee|muestra|mis|tengo|hay|qu[eé]\s+hay)\b.*\b(calendario|agenda|eventos?)\b/i.test(
          lower
        ) ||
          /^(?:calendario|agenda|eventos)\s*$/i.test(lower))
      ) {
        if (!googleTokenActive) {
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-c`,
              role: 'assistant',
              text: 'Conecta tu cuenta de Google en Ajustes > Ask AENZORIA para leer o crear eventos de Google Calendar.',
              ts: nowClock(),
            },
          ]);
          return;
        }
        try {
          const evs = await fetchUpcomingCalendarEvents(6);
          setCalendarEvents(evs);
          const reply =
            evs.length === 0
              ? 'No tienes eventos próximos en Google Calendar.'
              : evs
                  .map(
                    (ev, idx) =>
                      `${idx + 1}. ${ev.summary} (${ev.start.slice(0, 16).replace('T', ' ')})`
                  )
                  .join('\n');
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-ce`, role: 'assistant', text: reply, ts: nowClock() },
          ]);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Error de Calendar';
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-ce2`, role: 'assistant', text: msg, ts: nowClock() },
          ]);
        }
        return;
      }

      // Spotify search & play command: "pon <cancion> en spotify"
      const spotifyCmdMatch = rawText.match(
        /^(?:pon|reproduce|escuchar|toca|busca)\s+(.+?)\s+en\s+spotify\s*$/i
      );
      if (!attachment && spotifyCmdMatch) {
        const songQuery = spotifyCmdMatch[1].trim();
        try {
          const hit = await searchAndPlaySpotify(songQuery);
          if (hit) {
            player.triggerSpotifyRefresh();
            triggerMascotBurst('music', 2800);
            const reply = `Reproduciendo en Spotify: ${hit.title} — ${hit.artist}`;
            setMessages((prev) => [
              ...prev,
              { id: `msg-${Date.now()}-sp`, role: 'assistant', text: reply, ts: nowClock() },
            ]);
            showHud(`${hit.title} · ${hit.artist}`, undefined, '#1db954');
            speakReply(reply);
          } else {
            setMessages((prev) => [
              ...prev,
              {
                id: `msg-${Date.now()}-sp0`,
                role: 'assistant',
                text: `No encontré "${songQuery}" en Spotify.`,
                ts: nowClock(),
              },
            ]);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Error de Spotify.';
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-spe`, role: 'assistant', text: msg, ts: nowClock() },
          ]);
        }
        return;
      }

      // Direct Windows Media / SMTC controls from chat
      if (
        !attachment &&
        /^(pausa|pausar|pause|play|reproduce|reanuda)( la)?( m[úu]sica)?$/i.test(
          lower
        )
      ) {
        player.togglePlay();
        const reply = player.playing
          ? 'Música pausada.'
          : 'Reproduciendo música.';
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-mc`, role: 'assistant', text: reply, ts: nowClock() },
        ]);
        return;
      }

      if (
        !attachment &&
        /^(siguiente|next|siguiente canci[óo]n|otra canci[óo]n)$/i.test(lower)
      ) {
        player.nextTrack();
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-mn`,
            role: 'assistant',
            text: 'Saltando a la siguiente canción.',
            ts: nowClock(),
          },
        ]);
        return;
      }

      if (
        !attachment &&
        /^(anterior|prev|previous|canci[óo]n anterior)$/i.test(lower)
      ) {
        player.prevTrack();
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-mp`,
            role: 'assistant',
            text: 'Volviendo a la canción anterior.',
            ts: nowClock(),
          },
        ]);
        return;
      }

      // Windows Hardware Controls from Chat (Volume, Brightness, Wi-Fi, Bluetooth)
      const volMatch = lower.match(
        /(?:pon|cambia|ajusta|deja)?\s*(?:el\s+)?volumen\s+(?:al?|en)\s+(\d{1,3})\s*%?/i
      );
      if (!attachment && volMatch && window.aenzoriaElectron?.setSystemVolume) {
        const pct = Math.max(0, Math.min(100, parseInt(volMatch[1], 10)));
        window.aenzoriaElectron.setSystemVolume(pct).catch(() => {});
        const reply = `Volumen maestro ajustado al ${pct}%.`;
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-vol`, role: 'assistant', text: reply, ts: nowClock() },
        ]);
        return;
      }

      if (
        !attachment &&
        /^(silencia|silenciar|mute|quita el sonido|apaga el sonido)$/i.test(lower) &&
        window.aenzoriaElectron?.toggleSystemMute
      ) {
        window.aenzoriaElectron.toggleSystemMute(true).catch(() => {});
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-mut`,
            role: 'assistant',
            text: 'Audio del PC silenciado.',
            ts: nowClock(),
          },
        ]);
        return;
      }

      const brightMatch = lower.match(
        /(?:pon|cambia|ajusta|deja)?\s*(?:el\s+)?brillo\s+(?:al?|en)\s+(\d{1,3})\s*%?/i
      );
      if (
        !attachment &&
        brightMatch &&
        window.aenzoriaElectron?.setSystemBrightness
      ) {
        const pct = Math.max(0, Math.min(100, parseInt(brightMatch[1], 10)));
        window.aenzoriaElectron.setSystemBrightness(pct).catch(() => {});
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-bri`,
            role: 'assistant',
            text: `Brillo de pantalla ajustado al ${pct}%.`,
            ts: nowClock(),
          },
        ]);
        return;
      }

      if (
        !attachment &&
        /^(enciende|activa|apaga|desactiva)\s+(el\s+)?(wi-?fi|wlan|bluetooth)$/i.test(
          lower
        )
      ) {
        const enable = /^(enciende|activa)/i.test(lower);
        const isWifi = /wi-?fi|wlan/i.test(lower);
        if (isWifi && window.aenzoriaElectron?.toggleWifi) {
          window.aenzoriaElectron.toggleWifi(enable).catch(() => {});
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-wf`,
              role: 'assistant',
              text: enable ? 'Activando adaptador Wi-Fi' : 'Desactivando Wi-Fi',
              ts: nowClock(),
            },
          ]);
          return;
        }
        if (!isWifi && window.aenzoriaElectron?.toggleBluetooth) {
          window.aenzoriaElectron.toggleBluetooth(enable).catch(() => {});
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-bt`,
              role: 'assistant',
              text: enable ? 'Activando Bluetooth' : 'Desactivando Bluetooth',
              ts: nowClock(),
            },
          ]);
          return;
        }
      }

      // Allow-listed Windows App Launcher commands
      type LaunchAppKey =
        | 'calculator'
        | 'notepad'
        | 'explorer'
        | 'paint'
        | 'taskmgr'
        | 'terminal'
        | 'spotify'
        | 'settings';
      const launchPatterns: Array<{
        re: RegExp;
        key: LaunchAppKey;
        label: string;
      }> = [
        {
          re: /^(?:abre|abrir|lanza|ejecuta)\s+(?:la\s+)?calculadora$/i,
          key: 'calculator',
          label: 'Calculadora',
        },
        {
          re: /^(?:abre|abrir|lanza|ejecuta)\s+(?:el\s+)?(?:bloc de notas|notepad)$/i,
          key: 'notepad',
          label: 'Bloc de notas',
        },
        {
          re: /^(?:abre|abrir|lanza|ejecuta)\s+(?:el\s+)?explorador(?:\s+de\s+archivos)?$/i,
          key: 'explorer',
          label: 'Explorador de archivos',
        },
        {
          re: /^(?:abre|abrir|lanza|ejecuta)\s+(?:el\s+)?paint$/i,
          key: 'paint',
          label: 'Paint',
        },
        {
          re: /^(?:abre|abrir|lanza|ejecuta)\s+(?:el\s+)?administrador de tareas$/i,
          key: 'taskmgr',
          label: 'Administrador de tareas',
        },
        {
          re: /^(?:abre|abrir|lanza|ejecuta)\s+(?:la\s+)?(?:terminal|consola|cmd)$/i,
          key: 'terminal',
          label: 'Terminal',
        },
        {
          re: /^(?:abre|abrir|pon|inicia)\s+spotify$/i,
          key: 'spotify',
          label: 'Spotify',
        },
        {
          re: /^(?:abre|abrir)\s+(?:la\s+)?configuraci[óo]n(?:\s+de\s+windows)?$/i,
          key: 'settings',
          label: 'Configuración de Windows',
        },
      ];
      const launchHit = !attachment
        ? launchPatterns.find((p) => p.re.test(lower))
        : undefined;
      if (launchHit) {
        let launched = false;
        if (window.aenzoriaElectron?.launchApp) {
          launched = await window.aenzoriaElectron
            .launchApp(launchHit.key)
            .catch(() => false);
        }
        if (!launched && launchHit.key === 'spotify') {
          launched = await player.openSpotify().catch(() => false);
        }
        const reply = launched
          ? `Abriendo ${launchHit.label}.`
          : window.aenzoriaElectron?.isElectron
          ? `No se pudo abrir ${launchHit.label}.`
          : `Comando "${launchHit.label}" disponible en la app de escritorio Windows (Electron).`;
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-app`,
            role: 'assistant',
            text: reply,
            ts: nowClock(),
          },
        ]);
        if (launched) triggerHappy(1800);
        speakReply(reply);
        return;
      }

      if (!attachment && /^(estado del pc|estado)$/.test(lower)) {
        const goalMl = Math.round(config.water_goal_l * 1000);
        const reply = [
          `CPU lógica: ${navigator.hardwareConcurrency || '—'} núcleos`,
          systemHardware?.power
            ? systemHardware.power.hasBattery
              ? `Batería: ${systemHardware.power.percent}% (${systemHardware.power.charging ? 'Cargando' : 'En batería'})`
              : 'Energía: Corriente AC conectada'
            : batteryPct !== null
            ? `Batería: ${batteryPct}%`
            : null,
          `Volumen: ${systemAudio.muted ? 'Silenciado' : `${systemAudio.volume}%`}`,
          systemHardware?.brightness.supported
            ? `Brillo: ${systemHardware.brightness.value}%`
            : null,
          systemHardware?.wifi
            ? `Wi-Fi: ${
                systemHardware.wifi.connected
                  ? `${systemHardware.wifi.ssid} (${systemHardware.wifi.signal}%)`
                  : systemHardware.wifi.enabled
                  ? 'Encendido (sin red)'
                  : 'Apagado'
              }`
            : `Internet: ${navigator.onLine ? 'conectado' : 'sin conexión'}`,
          systemHardware?.lan
            ? `LAN / Ethernet: ${
                systemHardware.lan.connected
                  ? `${systemHardware.lan.ip} (${systemHardware.lan.speedMbps} Mbps)`
                  : 'Desconectado'
              }`
            : null,
          systemHardware?.bluetooth.supported
            ? `Bluetooth: ${systemHardware.bluetooth.enabled ? 'Activo' : 'Apagado'}`
            : null,
          `Agua hoy: ${(config.water_ml / 1000).toFixed(1)} / ${(goalMl / 1000).toFixed(1)} L`,
          `Tareas pendientes: ${config.tasks.filter((t) => !t.d).length}`,
        ]
          .filter(Boolean)
          .join('\n');
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-a`, role: 'assistant', text: reply, ts: nowClock() },
        ]);
        return;
      }

      // Enrich "planifica mi día" with real tasks + Google Calendar events
      let outgoingMessage = rawText;
      if (!attachment && /planifica\s+mi\s+d[íi]a/i.test(lower)) {
        const pendingTasks = config.tasks
          .filter((t) => !t.d)
          .slice(0, 12)
          .map((t) => `- ${t.t}${t.due ? ` (${t.due.slice(11, 16)})` : ''}`);
        const calLines = calendarEvents
          .slice(0, 8)
          .map(
            (ev) =>
              `- ${ev.summary} (${ev.start.slice(0, 16).replace('T', ' ')})`
          );
        outgoingMessage = [
          rawText,
          '',
          `Contexto real de hoy (${nowClock()}):`,
          `Tareas pendientes (${pendingTasks.length}):`,
          pendingTasks.length
            ? pendingTasks.join('\n')
            : '- Ninguna tarea pendiente',
          `Eventos de Google Calendar (${calLines.length}):`,
          calLines.length
            ? calLines.join('\n')
            : '- Sin eventos sincronizados',
          'Organiza un plan práctico por bloques de horario.',
        ].join('\n');
      }

      // Gemini API real-time streaming call (SSE on Web, IPC stream on Desktop)
      chatAbortRef.current?.abort();
      const abortController = new AbortController();
      chatAbortRef.current = abortController;
      setIsGenerating(true);
      setMascotState('think');
      setTypingText(`${config.name} está pensando`);
      const assistantMsgId = `msg-${Date.now()}-a`;
      let bubbleCreated = false;
      let accumulated = '';
      let streamError = '';

      const upsertAssistantBubble = (nextText: string) => {
        if (!bubbleCreated) {
          bubbleCreated = true;
          setTypingText('');
          setMascotState('talk');
          setMessages((prev) => [
            ...prev,
            {
              id: assistantMsgId,
              role: 'assistant',
              text: nextText,
              ts: nowClock(),
            },
          ]);
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, text: nextText } : m
            )
          );
        }
      };

      try {
        const pendingTasksCount = config.tasks.filter((t) => !t.d).length;
        const liveContextParts = [
          `Hora: ${nowClock()}`,
          `Tareas pendientes: ${pendingTasksCount}`,
          `Agua: ${(config.water_ml / 1000).toFixed(1)}/${config.water_goal_l.toFixed(1)}L`,
          player.track
            ? `Música (${player.playing ? 'sonando' : 'pausada'}): ${player.track.title} - ${player.track.artist}`
            : null,
          systemHardware?.power?.hasBattery
            ? `Batería: ${systemHardware.power.percent}%`
            : null,
        ].filter(Boolean);

        const chatPayload = {
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          message: outgoingMessage,
          tone: config.tone,
          name: config.name,
          extra: config.extra,
          contextNote: liveContextParts.join(' · '),
          attachment: attachment
            ? {
                filename: attachment.filename,
                mimeType: attachment.mimeType,
                text: attachment.text,
                imageData: attachment.imageData,
              }
            : null,
        };

        const isFileProtocol =
          typeof window !== 'undefined' && window.location.protocol === 'file:';

        if (isFileProtocol && window.aenzoriaElectron?.aiChatStream) {
          const streamId = `s-${Date.now()}`;
          const unsub = window.aenzoriaElectron.onAiChatChunk?.((ev) => {
            if (abortController.signal.aborted) return;
            if (ev.streamId === streamId && ev.chunk) {
              accumulated += ev.chunk;
              upsertAssistantBubble(accumulated);
            }
          });
          try {
            const res = await window.aenzoriaElectron.aiChatStream({
              streamId,
              ...chatPayload,
            });
            if (res.error) streamError = res.error;
            else if (res.reply && !accumulated) accumulated = res.reply;
          } finally {
            unsub?.();
          }
        } else if (isFileProtocol && window.aenzoriaElectron?.aiChat) {
          const data = await window.aenzoriaElectron.aiChat(chatPayload);
          if (data.error) streamError = data.error;
          else accumulated = data.reply || '';
        } else {
          const res = await fetch('/api/chat/stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(chatPayload),
            signal: abortController.signal,
          });

          const contentType = res.headers.get('content-type') || '';
          if (contentType.includes('text/event-stream') && res.body) {
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let sseBuf = '';
            while (true) {
              if (abortController.signal.aborted) break;
              const { value, done } = await reader.read();
              if (done) break;
              sseBuf += decoder.decode(value, { stream: true });
              const events = sseBuf.split('\n\n');
              sseBuf = events.pop() || '';
              for (const rawEv of events) {
                const line = rawEv
                  .split('\n')
                  .find((l) => l.startsWith('data:'));
                if (!line) continue;
                try {
                  const parsed = JSON.parse(line.slice(5).trim()) as {
                    chunk?: string;
                    error?: string;
                    done?: boolean;
                  };
                  if (parsed.chunk) {
                    accumulated += parsed.chunk;
                    upsertAssistantBubble(accumulated);
                  } else if (parsed.error) {
                    streamError = parsed.error;
                  }
                } catch {
                  // ignore malformed SSE chunk
                }
              }
            }
          } else {
            const rawBody = await res.text();
            try {
              const data = JSON.parse(rawBody) as {
                reply?: string;
                error?: string;
              };
              if (data.error) streamError = data.error;
              else accumulated = data.reply || '';
            } catch {
              streamError = res.ok
                ? 'Respuesta inesperada del servidor de IA.'
                : `Error del servidor (${res.status}).`;
            }
          }
        }

        if (abortController.signal.aborted) {
          if (accumulated.trim()) {
            upsertAssistantBubble(accumulated.trim());
          }
          return;
        }

        const finalText =
          accumulated.trim() ||
          streamError ||
          'No pude obtener respuesta del servidor.';
        upsertAssistantBubble(finalText);

        if (accumulated.trim()) {
          if (config.mascot_react_work) {
            triggerMascotBurst('idea', 2800);
          } else {
            triggerHappy(1600);
          }
          speakReply(finalText);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (accumulated.trim()) {
            upsertAssistantBubble(accumulated.trim());
          }
        } else {
          upsertAssistantBubble(
            accumulated.trim() || 'No pude conectar con el servidor de IA.'
          );
        }
      } finally {
        if (chatAbortRef.current === abortController) {
          chatAbortRef.current = null;
        }
        setIsGenerating(false);
        setTypingText('');
        if (!(config.speak && accumulated.trim())) {
          setMascotState('idle');
        }
      }
    },
    [
      batteryPct,
      calendarEvents,
      config.extra,
      config.mascot_react_work,
      config.name,
      config.speak,
      config.tasks,
      config.tone,
      config.water_goal_l,
      config.water_ml,
      googleTokenActive,
      messages,
      player,
      speakReply,
      systemAudio.muted,
      systemAudio.volume,
      systemHardware,
      touchActivity,
      triggerHappy,
      triggerMascotBurst,
    ]
  );

  const handleStopGeneration = useCallback(() => {
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    setIsGenerating(false);
    setTypingText('');
    setMascotState('idle');
  }, []);

  const handleRegenerateLast = useCallback(() => {
    if (isGenerating) return;
    let lastUserIdx = -1;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'user') {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx < 0) return;
    const promptText = messages[lastUserIdx].text;
    setMessages((prev) => prev.slice(0, lastUserIdx));
    window.setTimeout(() => {
      handleSendChat(promptText, null);
    }, 20);
  }, [handleSendChat, isGenerating, messages]);

  // Voice dictation (Web Speech API)
  const handleMicClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const SpeechRec =
      (
        window as unknown as {
          SpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            onresult: (ev: {
              results: ArrayLike<ArrayLike<{ transcript: string }>>;
            }) => void;
            onerror: () => void;
            onend: () => void;
            start: () => void;
          };
          webkitSpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            onresult: (ev: {
              results: ArrayLike<ArrayLike<{ transcript: string }>>;
            }) => void;
            onerror: () => void;
            onend: () => void;
            start: () => void;
          };
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            onresult: (ev: {
              results: ArrayLike<ArrayLike<{ transcript: string }>>;
            }) => void;
            onerror: () => void;
            onend: () => void;
            start: () => void;
          };
        }
      ).webkitSpeechRecognition;

    if (!SpeechRec) {
      showHud(
        'Dictado por voz no compatible en este navegador',
        undefined,
        '#f5a623'
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'es-CL';
      rec.interimResults = false;
      let captured = false;
      setListening(true);
      setMascotState('think');
      setTypingText('Escuchando');
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          captured = true;
          goPage('chat');
          handleSendChat(transcript, null);
        }
      };
      rec.onerror = () => {
        setListening(false);
        if (!captured) {
          setMascotState('idle');
          setTypingText('');
        }
      };
      rec.onend = () => {
        setListening(false);
        if (!captured) {
          setTypingText('');
          setMascotState('idle');
        }
      };
      rec.start();
    } catch {
      setListening(false);
    }
  };

  // Compute dynamic compact ring state
  const ringState = useMemo(() => {
    const mode = config.ring_mode;
    const pick = () => {
      if (mode === 'Water') return 'water';
      if (mode === 'To-do') return 'todo';
      if (mode === 'Off') return 'off';
      if (pomoRunning) return 'pomo';
      if (player.playing && player.durationSec > 0) return 'music';
      if (config.water_on || config.water_ml > 0) return 'water';
      if (config.tasks.length > 0) return 'todo';
      return 'battery';
    };
    const kind = pick();
    if (kind === 'music') {
      return {
        value: player.positionSec / Math.max(1, player.durationSec),
        color: '#ff4d6d',
      };
    }
    if (kind === 'pomo') {
      const tot =
        (pomoPhase === 'long'
          ? config.pomo_long
          : pomoIsBreak
          ? config.pomo_break
          : config.pomo_work) * 60;
      return {
        value: 1 - pomoLeft / Math.max(1, tot),
        color: pomoIsBreak ? '#20b2a0' : '#8a6cf0',
      };
    }
    if (kind === 'water') {
      const goalMl = Math.max(100, Math.round(config.water_goal_l * 1000));
      return {
        value: config.water_ml / goalMl,
        color: '#2f9bff',
      };
    }
    if (kind === 'todo') {
      const done = config.tasks.filter((t) => t.d).length;
      return {
        value: config.tasks.length ? done / config.tasks.length : 0,
        color: '#2fb457',
      };
    }
    if (kind === 'battery') {
      const pct = batteryPct ?? 100;
      return {
        value: pct / 100,
        color: pct > 20 ? '#34c759' : '#f0a030',
      };
    }
    return { value: 0, color: '#555555' };
  }, [
    batteryPct,
    config.pomo_break,
    config.pomo_long,
    config.pomo_work,
    config.ring_mode,
    config.tasks,
    config.water_goal_l,
    config.water_ml,
    config.water_on,
    player.durationSec,
    player.playing,
    player.positionSec,
    pomoIsBreak,
    pomoLeft,
    pomoPhase,
    pomoRunning,
  ]);


  // Smart Auto / Fixed Mascot Pose Resolver
  const resolvedMascotPose = useMemo(() => {
    if (mascotBurstPose) return mascotBurstPose;
    if (config.mascot_mode === 'fixed') {
      return config.mascot_fixed_pose || 'idle';
    }
    if ((config.mascot_react_sleep && mascotSleeping) || nightMode) return 'sleep';
    if (config.mascot_react_work && mascotState === 'think') return 'curious';
    if (config.mascot_react_music && player.playing) return 'music';
    if (config.mascot_react_work && pomoRunning && (pomoIsBreak || pomoPhase === 'long')) {
      return 'playful';
    }
    if (
      config.mascot_react_work &&
      (activePage === 'chat' || pomoRunning)
    ) {
      return 'laptop';
    }
    return 'idle';
  }, [
    activePage,
    config.mascot_fixed_pose,
    config.mascot_mode,
    config.mascot_react_music,
    config.mascot_react_sleep,
    config.mascot_react_work,
    mascotBurstPose,
    mascotSleeping,
    mascotState,
    nightMode,
    player.playing,
    pomoIsBreak,
    pomoPhase,
    pomoRunning,
  ]);

  // Hover enter/leave on Notch (native event-driven Electron click-through, 0 polling)
  const handleNotchMouseEnter = () => {
    setNotchHovered(true);
    touchActivity();
    if (isElectron && !settingsOpen && !ocrOpen && !pendingWorkspaceAction) {
      window.aenzoriaElectron?.setIgnoreMouseEvents(false);
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (config.mascot_mode === 'auto' && config.mascot_react_hover) {
      const greetPose = hoverPoseAltRef.current % 3 === 2 ? 'heart' : 'wave';
      hoverPoseAltRef.current += 1;
      triggerMascotBurst(greetPose, 2400);
    }
    if (config.open_mode === 'Hover' && !expanded) {
      hoverTimerRef.current = window.setTimeout(() => {
        setExpandedSynced(true);
      }, 120);
    }
  };

  const handleNotchMouseLeave = () => {
    setNotchHovered(false);
    if (isElectron && !settingsOpen && !ocrOpen && !pendingWorkspaceAction) {
      window.aenzoriaElectron?.setIgnoreMouseEvents(true, true);
    }
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (
      config.auto_close &&
      expanded &&
      !pinnedOpen &&
      !settingsOpen &&
      !ocrOpen &&
      !pendingWorkspaceAction
    ) {
      closeTimerRef.current = window.setTimeout(() => {
        setExpandedSynced(false);
      }, config.close_ms);
    }
  };

  const alignmentClass =
    config.pos === 'Izquierda'
      ? 'justify-start pl-3'
      : config.pos === 'Derecha'
      ? 'justify-end pr-3'
      : 'justify-center';

  const targetWidth = expanded
    ? Math.min(Math.round(420 * scaleFactor), Math.max(360, viewportWidth - 16))
    : compactTargetWidth;
  const targetHeight = expanded
    ? Math.round(215 * scaleFactor)
    : compactTargetHeight;

  const isFastAnim = config.anim_speed === 'Fast';
  const notchSpring = useMemo(
    () =>
      isFastAnim
        ? {
            type: 'spring' as const,
            stiffness: 520,
            damping: 32,
          }
        : {
            type: 'spring' as const,
            stiffness: 400,
            damping: 30,
          },
    [isFastAnim]
  );

  const staggerContainerVariants = useMemo(
    () => ({
      hidden: { opacity: 0 },
      visible: {
        opacity: 1,
        transition: {
          staggerChildren: 0.03,
          delayChildren: 0.02,
        },
      },
    }),
    []
  );

  const staggerBlockVariants = useMemo(
    () => ({
      hidden: {
        opacity: 0,
        scale: 0.94,
        filter: config.motion_blur ? 'blur(6px)' : 'blur(0px)',
      },
      visible: {
        opacity: 1,
        scale: 1,
        filter: 'blur(0px)',
        transition: notchSpring,
      },
    }),
    [config.motion_blur, notchSpring]
  );

  const tabSlideVariants = useMemo(
    () => ({
      enter: (dir: 1 | -1) => ({
        x: dir * 26,
        opacity: 0,
        filter: config.motion_blur ? 'blur(4px)' : 'blur(0px)',
      }),
      center: {
        x: 0,
        opacity: 1,
        filter: 'blur(0px)',
      },
      exit: (dir: 1 | -1) => ({
        x: dir * -26,
        opacity: 0,
      }),
    }),
    [config.motion_blur]
  );

  const minimalHide =
    config.minimal && !player.playing && !pomoRunning && !expanded;

  const pomoTotalSec =
    (pomoPhase === 'long'
      ? config.pomo_long
      : pomoIsBreak
      ? config.pomo_break
      : config.pomo_work) * 60;

  return (
    <div
      className={`min-h-screen w-full relative flex flex-col overflow-x-hidden ${
        isElectron ? 'bg-transparent text-zinc-100' : 'bg-[#07070b] text-zinc-100'
      }`}
      style={
        isElectron
          ? undefined
          : {
              backgroundImage: `radial-gradient(ellipse 75% 45% at 50% 0%, ${config.accent}1f, transparent 70%)`,
            }
      }
    >
      {/* Floating Nusa-style Notch Container (pointer-events-none wrapper, zero overflow shadow) */}
      {notchVisible && (
        <div
          data-native-bounds={nativeBoundsExpanded ? 'expanded' : 'compact'}
          className={`sticky top-0 z-40 w-full flex ${alignmentClass} pointer-events-none ${
            config.style === 'Floating' ? 'pt-1.5' : ''
          }`}
        >
          <motion.div
            ref={notchCardRef}
            onMouseEnter={handleNotchMouseEnter}
            onMouseLeave={handleNotchMouseLeave}
            onDragEnter={(e) => {
              e.preventDefault();
              touchActivity();
              if (
                isElectron &&
                !settingsOpen &&
                !ocrOpen &&
                !pendingWorkspaceAction
              ) {
                window.aenzoriaElectron?.setIgnoreMouseEvents(false);
              }
              if (!expanded || activePage !== 'shelf') {
                goPage('shelf');
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files?.length) {
                handleAddShelfFiles(e.dataTransfer.files);
              }
            }}
            initial={false}
            animate={{
              width: targetWidth,
              height: targetHeight,
              borderTopLeftRadius:
                config.style === 'Classic' ? 0 : expanded ? 22 : 999,
              borderTopRightRadius:
                config.style === 'Classic' ? 0 : expanded ? 22 : 999,
              borderBottomLeftRadius:
                config.style === 'Classic'
                  ? expanded
                    ? 22
                    : 18
                  : expanded
                  ? 22
                  : 999,
              borderBottomRightRadius:
                config.style === 'Classic'
                  ? expanded
                    ? 22
                    : 18
                  : expanded
                  ? 22
                  : 999,
            }}
            transition={notchSpring}
            onAnimationComplete={() => {
              if (!expanded) {
                if (
                  isElectron &&
                  !settingsOpen &&
                  !ocrOpen &&
                  !pendingWorkspaceAction &&
                  !notchCardRef.current?.matches(':hover')
                ) {
                  window.aenzoriaElectron?.setIgnoreMouseEvents(true, true);
                }
                window.aenzoriaElectron?.trimMemory?.();
              }
            }}
            className={`aenzoria-interactive pointer-events-auto border border-white/16 overflow-hidden ${
              config.glass ? (expanded ? 'backdrop-blur-xl' : 'backdrop-blur-md') : ''
            } ${config.style === 'Classic' ? 'border-t-0' : ''}`}
            style={{
              backgroundColor: config.glass
                ? 'rgba(14, 14, 20, 0.82)'
                : 'rgba(14, 14, 20, 0.94)',
              backgroundImage:
                expanded && activePage === 'music' && player.track
                  ? `radial-gradient(circle at 18% 22%, ${ambientColors.primary}2e, transparent 58%), radial-gradient(circle at 82% 82%, ${ambientColors.secondary}24, transparent 56%)`
                  : undefined,
              opacity: Math.max(0.95, (config.opacity ?? 100) / 100),
              transform: 'translateZ(0)',
              willChange: expanded
                ? 'transform, width, height, border-radius'
                : 'auto',
            }}
          >
            {!expanded ? (
              <div
                onClick={() => {
                  if (config.mascot_mode === 'auto' && config.mascot_react_hover) {
                    triggerMascotBurst('wave', 2200);
                  }
                  setExpandedSynced(true);
                }}
                className="flex items-center justify-between px-3 h-full cursor-pointer select-none"
              >
                {/* Compact Element 1: Animated Neon Robot-Cat Mascot Left */}
                <div className="shrink-0 flex items-center justify-center w-[34px] overflow-visible">
                  {config.show_mascot && (
                    <AenzoriaMascot
                      size={30}
                      pose={resolvedMascotPose}
                      customPoses={config.mascot_custom_poses}
                      animate={config.mascot_breathing && config.animate}
                      musicPlaying={player.playing}
                      talking={mascotState === 'talk' || isGenerating}
                      eyesFollow={config.eyes_follow}
                      accent={config.accent}
                      compactEyes={notchHovered}
                      paused={false}
                      onPet={handlePetMascot}
                    />
                  )}
                </div>

                {/* Compact Element 2: Bold White HH:MM Clock Center */}
                <div className="flex-1 min-w-0 flex items-center justify-center">
                  {config.show_clock && !minimalHide && (
                    <span className="text-[13px] font-display font-bold text-white leading-none tracking-tight tabular-nums">
                      {clock}
                    </span>
                  )}
                </div>

                {/* Compact Element 3: Circular Progress Ring Right */}
                <div className="shrink-0 flex items-center justify-end w-[32px]">
                  {!minimalHide && config.ring_mode !== 'Off' && (
                    <RingProgress
                      value={ringState.value}
                      size={20}
                      strokeWidth={2.5}
                      color={ringState.color}
                    />
                  )}
                </div>
              </div>
            ) : (
              <motion.div
                key="expanded-choreography"
                variants={staggerContainerVariants}
                initial="hidden"
                animate="visible"
                className="flex flex-col h-full px-3 py-2 gap-1.5"
              >
                {/* Compact Expanded Header (Date + Time Left, Mini Actions Right) */}
                <motion.div
                  variants={staggerBlockVariants}
                  className="flex items-center justify-between gap-2 h-[30px] px-0.5 shrink-0"
                >
                  <div className="flex items-center gap-2 min-w-0 overflow-visible">
                    {config.show_mascot ? (
                      <AenzoriaMascot
                        size={28}
                        pose={resolvedMascotPose}
                        customPoses={config.mascot_custom_poses}
                        animate={config.mascot_breathing && config.animate}
                        musicPlaying={player.playing}
                        talking={mascotState === 'talk' || isGenerating}
                        eyesFollow={config.eyes_follow}
                        accent={config.accent}
                        compactEyes={expanded}
                        onPet={handlePetMascot}
                      />
                    ) : (
                      <img
                        src="assets/aenzoria_icono.png"
                        alt="AENZORIA"
                        className="w-5 h-5 rounded-md object-contain"
                      />
                    )}
                    {config.show_clock && (
                      <div className="flex items-baseline gap-1.5 min-w-0">
                        <span className="text-xs font-display font-bold text-white tabular-nums">
                          {clock}
                        </span>
                        <span className="text-[10px] text-zinc-400 truncate">
                          {dateLabel}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Right Compact Controls */}
                  <div className="flex items-center gap-1 shrink-0">
                    {config.ring_mode !== 'Off' && (
                      <RingProgress
                        value={ringState.value}
                        size={18}
                        strokeWidth={2.5}
                        color={ringState.color}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setPinnedOpen((p) => !p)}
                      aria-label={
                        pinnedOpen ? 'Desfijar notch' : 'Fijar notch abierto'
                      }
                      title={
                        pinnedOpen
                          ? 'Notch fijado abierto'
                          : 'Permitir auto-cierre'
                      }
                      className={`p-1 rounded-full transition-all active:scale-[0.92] cursor-pointer ${
                        pinnedOpen
                          ? 'text-white bg-white/10'
                          : 'text-zinc-400 hover:text-white hover:bg-white/8'
                      }`}
                    >
                      {pinnedOpen ? (
                        <Pin className="w-3 h-3" />
                      ) : (
                        <PinOff className="w-3 h-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => goPage('chat')}
                      aria-label="Ask AENZORIA"
                      title="Ask AENZORIA (Ctrl+Alt+Espacio)"
                      className={`p-1 rounded-full transition-all active:scale-[0.92] cursor-pointer ${
                        activePage === 'chat'
                          ? 'bg-[#7c5cff]/25 text-[#c4b5fd]'
                          : 'text-zinc-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <SectionIconSvg id="ask" className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleMicClick}
                      aria-label="Dictado por voz"
                      title="Hablar con AENZORIA"
                      className={`p-1 rounded-full transition-all active:scale-[0.92] cursor-pointer ${
                        listening
                          ? 'bg-[#ff4d6d] text-white'
                          : 'text-zinc-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Mic className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPinnedOpen(false);
                        setExpandedSynced(false);
                      }}
                      aria-label="Contraer notch"
                      title="Contraer notch"
                      className="p-1 rounded-full text-zinc-300 hover:text-white hover:bg-white/10 transition-all active:scale-[0.92] cursor-pointer"
                    >
                      <ChevronDown className="w-3.5 h-3.5 rotate-180" />
                    </button>
                  </div>
                </motion.div>

                {/* Main Page Viewport */}
                <motion.div
                  variants={staggerBlockVariants}
                  className="flex-1 min-h-0 rounded-xl bg-[#12131c]/95 border border-white/12 p-2 overflow-hidden relative"
                >
                  <AnimatePresence
                    mode="popLayout"
                    custom={tabDirection}
                    initial={false}
                  >
                    <motion.div
                      key={activePage}
                      custom={tabDirection}
                      variants={tabSlideVariants}
                      initial="enter"
                      animate="center"
                      exit={{ opacity: 0, pointerEvents: 'none' }}
                      transition={{
                        duration: 0.12,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="h-full w-full"
                    >
                      {activePage === 'music' && (
                        <MusicPage
                          tracks={player.tracks}
                          activeTrack={player.track}
                          currentIndex={player.currentIndex}
                          playing={player.playing}
                          positionSec={player.positionSec}
                          durationSec={player.durationSec}
                          shuffle={player.shuffle}
                          repeat={player.repeat}
                          volume={player.volume}
                          muted={systemAudio.muted}
                          lyricsOn={config.lyrics_on}
                          lyricsData={lyricsData}
                          ambientColors={ambientColors}
                          spotifyConnected={player.spotifyConnected}
                          spotifySdkReady={player.spotifySdkReady}
                          spotifyBusy={spotifyAuthBusy}
                          smtcSpotifyActive={player.smtcSpotifyActive}
                          spotifyDeviceName={player.spotifyDeviceName}
                          spotifyNotice={spotifyNotice}
                          onTogglePlay={player.togglePlay}
                          onPrev={player.prevTrack}
                          onNext={player.nextTrack}
                          onSeek={player.seek}
                          onVolumeChange={(v) => {
                            player.setVolume(v);
                            if (config.hud_volume) {
                              showHud(`Volume · ${v}%`, v, config.accent);
                            }
                          }}
                          onToggleMute={() => {
                            if (window.aenzoriaElectron?.toggleSystemMute) {
                              window.aenzoriaElectron.toggleSystemMute();
                              return;
                            }
                            if (player.volume > 0) {
                              prevMuteVolumeRef.current = player.volume;
                              player.setVolume(0);
                              setSystemAudio((prev) => ({ ...prev, muted: true }));
                              showHud('Audio silenciado', 0, '#9aa0a6');
                            } else {
                              const restore = prevMuteVolumeRef.current || 75;
                              player.setVolume(restore);
                              setSystemAudio((prev) => ({
                                ...prev,
                                volume: restore,
                                muted: false,
                              }));
                              showHud(`Volumen · ${restore}%`, restore, config.accent);
                            }
                          }}
                          onToggleShuffle={player.toggleShuffle}
                          onToggleRepeat={player.toggleRepeat}
                          onToggleLyricsPanel={() =>
                            updateConfig({
                              ...config,
                              lyrics_on: !config.lyrics_on,
                            })
                          }
                          onUploadAudio={player.addLocalFiles}
                          onConnectSpotify={handleConnectSpotifyFromNotch}
                          onPlaySpotifyUri={handlePlaySpotifyUriFromNotch}
                          onOpenSpotify={player.openSpotify}
                          onSyncSpotifyDevice={async (target) => {
                            const res = await player.syncSpotifyDevice(target);
                            showHud(res.message, undefined, '#1db954');
                            return res;
                          }}
                        />
                      )}

                      {activePage === 'pomo' && (
                        <PomodoroPage
                          phase={pomoPhase}
                          isBreak={pomoIsBreak}
                          secondsLeft={pomoLeft}
                          totalSeconds={pomoTotalSec}
                          running={pomoRunning}
                          workMinutes={config.pomo_work}
                          breakMinutes={config.pomo_break}
                          longBreakMinutes={config.pomo_long}
                          onToggle={() => {
                            touchActivity();
                            setPomoRunning((r) => !r);
                          }}
                          onReset={() => {
                            setPomoRunning(false);
                            setPomoPhase(1);
                            setPomoIsBreak(false);
                            setPomoLeft(config.pomo_work * 60);
                          }}
                          onSelectPhase={(ph) => {
                            setPomoRunning(false);
                            setPomoPhase(ph);
                            if (ph === 'long') {
                              setPomoIsBreak(true);
                              setPomoLeft(config.pomo_long * 60);
                            } else {
                              setPomoIsBreak(false);
                              setPomoLeft(config.pomo_work * 60);
                            }
                          }}
                        />
                      )}

                      {activePage === 'water' && (
                        <WaterPage
                          waterMl={config.water_ml}
                          goalL={config.water_goal_l}
                          bottleMl={config.water_bottle_ml}
                          remindersOn={config.water_on}
                          onDrink={handleDrinkWater}
                          onOpenSettings={() => openSettingsTo('water')}
                        />
                      )}

                      {activePage === 'shelf' && (
                        <ShelfPage
                          items={shelfItems}
                          clipboardHistory={clipboardHistory}
                          onAddFiles={handleAddShelfFiles}
                          onRemoveItem={(id) =>
                            setShelfItems((prev) => {
                              const target = prev.find((it) => it.id === id);
                              if (target?.url.startsWith('blob:')) {
                                URL.revokeObjectURL(target.url);
                              }
                              if (
                                target?.previewUrl?.startsWith('blob:') &&
                                target.previewUrl !== target.url
                              ) {
                                URL.revokeObjectURL(target.previewUrl);
                              }
                              return prev.filter((it) => it.id !== id);
                            })
                          }
                          onClearItems={() =>
                            setShelfItems((prev) => {
                              prev.forEach((it) => {
                                if (it.url.startsWith('blob:')) {
                                  URL.revokeObjectURL(it.url);
                                }
                                if (
                                  it.previewUrl?.startsWith('blob:') &&
                                  it.previewUrl !== it.url
                                ) {
                                  URL.revokeObjectURL(it.previewUrl);
                                }
                              });
                              return [];
                            })
                          }
                          onAddClip={(txt) =>
                            setClipboardHistory((prev) =>
                              [txt, ...prev.filter((x) => x !== txt)].slice(
                                0,
                                config.clip_limit
                              )
                            )
                          }
                          onCopyClip={(txt) => {
                            navigator.clipboard?.writeText(txt).catch(() => {});
                            triggerHappy(1500);
                            showHud(
                              'Copiado al portapapeles',
                              undefined,
                              '#f5a623'
                            );
                          }}
                        />
                      )}

                      {activePage === 'tasks' && (
                        <TasksPage
                          tasks={config.tasks}
                          googleConnected={googleTokenActive}
                          calendarEvents={calendarEvents}
                          onConnectGoogle={handleGoogleLogin}
                          onAddTask={handleAddTask}
                          onUpdateTask={handleUpdateTask}
                          onToggleTask={handleToggleTask}
                          onDeleteTask={handleDeleteTask}
                          onClearDone={handleClearDoneTasks}
                          onSyncTaskToCalendar={(task) => {
                            const startIso = task.due
                              ? new Date(task.due).toISOString()
                              : new Date(Date.now() + 3600000).toISOString();
                            requestCreateCalendarEvent(task.t, startIso);
                          }}
                        />
                      )}

                      {activePage === 'rest' && (
                        <RestPage
                          restOn={config.rest_on}
                          restMin={config.rest_min}
                          nightMode={nightMode}
                          breakActive={restBreakActive}
                          breakSecondsLeft={restBreakLeft}
                          sessionSecondsLeft={restSessionLeft}
                          onToggleRestReminders={(next) => {
                            updateConfig({ ...config, rest_on: next });
                            setRestSessionLeft(config.rest_min * 60);
                            showHud(
                              next
                                ? `Descanso visual cada ${config.rest_min} min`
                                : 'Recordatorio de descanso desactivado',
                              undefined,
                              '#818CF8'
                            );
                          }}
                          onChangeRestMin={(m) => {
                            updateConfig({ ...config, rest_min: m });
                            setRestSessionLeft(m * 60);
                          }}
                          onToggleNightMode={() => {
                            setNightMode((prev) => {
                              const next = !prev;
                              showHud(
                                next ? 'Modo Noche activado' : 'Modo Noche desactivado',
                                undefined,
                                '#818CF8'
                              );
                              return next;
                            });
                          }}
                          onStartEyeBreak={() => {
                            setRestBreakLeft(20);
                            setRestBreakActive(true);
                            showHud('Descanso 20-20-20 iniciado', 100, '#818CF8');
                          }}
                          onResetEyeBreak={() => {
                            setRestBreakActive(false);
                            setRestBreakLeft(20);
                            setRestSessionLeft(config.rest_min * 60);
                          }}
                        />
                      )}

                      {activePage === 'chat' && (
                        <ChatPage
                          messages={messages}
                          typingText={typingText}
                          isGenerating={isGenerating}
                          accent={config.accent}
                          assistantName={config.name}
                          inputRef={chatInputRef}
                          onSendMessage={handleSendChat}
                          onStopGeneration={handleStopGeneration}
                          onRegenerateLast={handleRegenerateLast}
                          onSpeakMessage={(t) => speakReply(t, true)}
                          onClearChat={() => {
                            handleStopGeneration();
                            setMessages([
                              {
                                id: `msg-${Date.now()}-clr`,
                                role: 'assistant',
                                text: 'Chat limpiado.',
                                ts: nowClock(),
                              },
                            ]);
                          }}
                        />
                      )}

                      {activePage === 'today' && (
                        <TodayPage
                          notifications={notifications}
                          messagePreview={config.message_preview}
                          tasks={config.tasks}
                          weekStart={config.week_start}
                          googleConnected={googleTokenActive}
                          calendarEvents={calendarEvents}
                          gmailMessages={gmailMessages}
                          onClearNotifications={() => setNotifications([])}
                          onCreateCalendarEvent={requestCreateCalendarEvent}
                          onConnectGoogle={handleGoogleLogin}
                        />
                      )}

                      {activePage === 'status' && (
                        <WidgetsPage
                          config={config}
                          calendarEvents={calendarEvents}
                          systemAudio={systemAudio}
                          systemHardware={systemHardware}
                          onSetVolume={(val) => {
                            setSystemAudio((prev) => ({
                              ...prev,
                              volume: val,
                              muted: val === 0 ? true : false,
                            }));
                            window.aenzoriaElectron?.setSystemVolume?.(val);
                          }}
                          onToggleMute={() => {
                            if (window.aenzoriaElectron?.toggleSystemMute) {
                              window.aenzoriaElectron.toggleSystemMute();
                              return;
                            }
                            setSystemAudio((prev) => {
                              const nextMuted = !prev.muted;
                              if (nextMuted) {
                                prevMuteVolumeRef.current = prev.volume || player.volume || 75;
                                player.setVolume(0);
                                return { ...prev, muted: true };
                              }
                              const restore = prevMuteVolumeRef.current || 75;
                              player.setVolume(restore);
                              return { ...prev, volume: restore, muted: false };
                            });
                          }}
                          onSetBrightness={(val) => {
                            window.aenzoriaElectron?.setSystemBrightness?.(val);
                          }}
                          onToggleWifi={(enabled) => {
                            window.aenzoriaElectron?.toggleWifi?.(enabled);
                          }}
                          onScanWifi={() => {
                            window.aenzoriaElectron?.scanWifi?.();
                          }}
                          onConnectWifi={(ssid) => {
                            window.aenzoriaElectron?.connectWifi?.(ssid);
                          }}
                          onToggleBluetooth={(enabled) => {
                            window.aenzoriaElectron?.toggleBluetooth?.(enabled);
                          }}
                          onToggleBluetoothDevice={(id, connect) => {
                            window.aenzoriaElectron?.toggleBluetoothDevice?.(
                              id,
                              connect
                            );
                          }}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </motion.div>

                {/* Bottom Navigation Dock + Settings Gear */}
                <motion.div
                  variants={staggerBlockVariants}
                  className="flex items-center justify-center shrink-0 h-[18px]"
                >
                  <div
                    onMouseLeave={() => {
                      if (dockHoverTimerRef.current) {
                        window.clearTimeout(dockHoverTimerRef.current);
                        dockHoverTimerRef.current = null;
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 h-[18px] px-2.5 rounded-full border border-white/14 max-w-full"
                    style={{
                      backgroundColor: '#161722',
                    }}
                  >
                    {enabledPages.map((pid) => {
                      const meta = PAGES_META[pid];
                      const isActive = activePage === pid;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => {
                            if (dockHoverTimerRef.current) {
                              window.clearTimeout(dockHoverTimerRef.current);
                              dockHoverTimerRef.current = null;
                            }
                            goPage(pid);
                          }}
                          onMouseEnter={() => {
                            if (dockHoverTimerRef.current) {
                              window.clearTimeout(dockHoverTimerRef.current);
                            }
                            if (activePage !== pid) {
                              dockHoverTimerRef.current = window.setTimeout(() => {
                                goPage(pid);
                              }, 80);
                            }
                          }}
                          onMouseLeave={() => {
                            if (dockHoverTimerRef.current) {
                              window.clearTimeout(dockHoverTimerRef.current);
                              dockHoverTimerRef.current = null;
                            }
                          }}
                          title={meta.label}
                          aria-label={meta.label}
                          className="flex items-center justify-center cursor-pointer shrink-0 py-1 px-0.5 transition-transform active:scale-90"
                        >
                          {config.page_icons ? (
                            <span
                              className={`inline-flex transition-colors ${
                                isActive
                                  ? 'text-white'
                                  : 'text-white/60 hover:text-white'
                              }`}
                            >
                              <PageIconSvg
                                id={pid}
                                className="w-3.5 h-3.5"
                                color={isActive ? meta.color : undefined}
                              />
                            </span>
                          ) : (
                            <span
                              className={`block rounded-full transition-all duration-200 ${
                                isActive
                                  ? 'w-3.5 h-1.5'
                                  : 'w-1.5 h-1.5 bg-white/45 hover:bg-white/75'
                              }`}
                              style={
                                isActive
                                  ? { backgroundColor: meta.color }
                                  : undefined
                              }
                            />
                          )}
                        </button>
                      );
                    })}

                    <div className="w-[1px] h-2.5 bg-white/20 shrink-0" />

                    <button
                      type="button"
                      onClick={() => openSettingsTo('general')}
                      title="Settings"
                      aria-label="Settings"
                      className="flex items-center justify-center text-white/70 hover:text-white transition-colors duration-200 cursor-pointer shrink-0 active:scale-90"
                    >
                      <SectionIconSvg id="general" className="w-3 h-3 shrink-0" />
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </motion.div>
        </div>
      )}

      {/* Spring HUD Popup emerging cleanly below the Notch */}
      <AnimatePresence>
        {hud && (
          <motion.div
            key="notch-hud"
            initial={{ opacity: 0, y: -14, scaleX: 0.8, scaleY: 0.7 }}
            animate={{ opacity: 1, y: 0, scaleX: 1, scaleY: 1 }}
            exit={{ opacity: 0, y: -12, scaleX: 0.85, scaleY: 0.75 }}
            transition={{
              type: 'spring',
              stiffness: 460,
              damping: 30,
              mass: 0.75,
            }}
            className={`fixed left-1/2 -translate-x-1/2 z-50 pointer-events-none origin-top ${
              expanded ? 'top-[224px]' : 'top-[48px]'
            }`}
          >
            <div
              className="w-[290px] rounded-2xl bg-[#0e0e14]/96 backdrop-blur-xl px-3.5 py-2 border shadow-xl"
              style={{ borderColor: hud.color || config.accent }}
            >
              <div className="text-xs font-semibold text-white truncate">
                {hud.text}
              </div>
              {hud.value !== undefined && (
                <div className="w-full h-1.5 rounded-full bg-white/15 mt-1.5 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, hud.value))}%`,
                      backgroundColor: hud.color || config.accent,
                    }}
                  />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Workspace Canvas (shown in Browser/Web preview; hidden in transparent Electron Desktop window) */}
      {!isElectron && (
        <main className="flex-1 w-full max-w-[1120px] mx-auto px-6 py-8 flex flex-col justify-between gap-8">
          <section className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/8 pb-6">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-2">
                <span>AENZORIA 1.5.2</span>
                <span aria-hidden="true">·</span>
                <span>Asistente flotante estilo Aenzoria</span>
                <span aria-hidden="true">·</span>
                <a
                  href="https://github.com/Crt2026/AENZORIA"
                  target="_blank"
                  rel="noreferrer"
                  className="text-zinc-300 hover:text-white underline underline-offset-4"
                >
                  github.com/Crt2026/AENZORIA
                </a>
              </div>
              <h1 className="text-2xl md:text-3xl font-display font-bold text-white tracking-tight">
                Espacio de trabajo · {config.name}
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Usa el notch superior, presiona{' '}
                <span className="font-mono text-zinc-200">
                  Ctrl + Alt + Espacio
                </span>{' '}
                para Ask AENZORIA o{' '}
                <span className="font-mono text-zinc-200">Ctrl + Alt + T</span>{' '}
                para capturar y extraer texto de la pantalla.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {!googleTokenActive && (
                <GoogleSignInButton onClick={handleGoogleLogin} />
              )}
              <button
                type="button"
                onClick={openOcrWithCapture}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/14 text-zinc-200 cursor-pointer whitespace-nowrap"
              >
                <ScanText className="w-3.5 h-3.5" />
                Capturar texto
              </button>
              <button
                type="button"
                onClick={() => {
                  setNotchVisible(true);
                  setExpandedSynced((v) => !v);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/8 hover:bg-white/14 text-white transition-all active:scale-[0.94] cursor-pointer whitespace-nowrap"
              >
                {!notchVisible
                  ? 'Mostrar notch'
                  : expanded
                  ? 'Modo compacto'
                  : 'Expandir notch'}
              </button>
              <button
                type="button"
                onClick={() => openSettingsTo('mascot')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/14 text-zinc-200 cursor-pointer whitespace-nowrap"
              >
                <SectionIconSvg id="mascot" className="w-3.5 h-3.5 text-[#a855f7]" />
                Mascota
              </button>
              <button
                type="button"
                onClick={() => openSettingsTo('general')}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: config.accent }}
              >
                Configuración
              </button>
            </div>
          </section>

          {/* Quick Access Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {enabledPages.map((pid) => {
              const meta = PAGES_META[pid];
              let summary = '';
              if (pid === 'music') {
                summary = player.track
                  ? `${player.playing ? 'Sonando' : 'Pausado'}: ${player.track.title}`
                  : 'Spotify / Windows / Local';
              } else if (pid === 'pomo') {
                const m = Math.floor(pomoLeft / 60);
                const s = pomoLeft % 60;
                summary = `${pomoIsBreak ? 'Break' : 'Focus'} ${String(m).padStart(
                  2,
                  '0'
                )}:${String(s).padStart(2, '0')}`;
              } else if (pid === 'water') {
                summary = `${(config.water_ml / 1000).toFixed(
                  1
                )} / ${config.water_goal_l.toFixed(1)} L today`;
              } else if (pid === 'shelf') {
                summary = `${shelfItems.length} archivo(s) · ${clipboardHistory.length} clips`;
              } else if (pid === 'tasks') {
                const done = config.tasks.filter((t) => t.d).length;
                summary = `${done}/${config.tasks.length} Task Done Today`;
              } else if (pid === 'rest') {
                summary = nightMode
                  ? 'Modo Noche activo'
                  : config.rest_on
                  ? `Cada ${config.rest_min} min (20-20-20)`
                  : 'Descanso visual';
              } else if (pid === 'chat') {
                summary = `Gemini · Tono ${config.tone}`;
              } else if (pid === 'today') {
                summary = googleTokenActive
                  ? `${calendarEvents.length} eventos · ${gmailMessages.length} correos`
                  : 'Calendario y notificaciones';
              } else if (pid === 'status') {
                summary = `Reloj ${clock} · Widgets`;
              }

              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => goPage(pid)}
                  className={`group text-left p-4 rounded-2xl border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                    activePage === pid && expanded && notchVisible
                      ? 'bg-[#171826] border-white/25'
                      : 'bg-[#11121c] border-white/12 hover:border-white/22 hover:bg-[#161724]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="w-8 h-8 rounded-[10px] inline-flex items-center justify-center text-white shadow-sm ring-1 ring-inset ring-white/20 transition-transform duration-200 group-hover:scale-105"
                      style={{
                        background: `linear-gradient(135deg, ${meta.color}, ${meta.color}cc)`,
                        boxShadow: `0 6px 14px -6px ${meta.color}99`,
                      }}
                    >
                      <PageIconSvg id={pid} className="w-4 h-4 text-white" />
                    </span>
                    <span className="text-[11px] text-zinc-500">Abrir</span>
                  </div>
                  <div>
                    <div className="text-sm font-display font-semibold text-white">
                      {meta.label}
                    </div>
                    <div className="text-xs text-zinc-400 mt-1 truncate tabular-nums">
                      {summary}
                    </div>
                  </div>
                </button>
              );
            })}
          </section>

          {/* Official Windows Download Section (Nusa-style) */}
          <DownloadSection accent={config.accent} />

          {/* Bottom System Tray Bar */}
          <footer className="flex items-center justify-between gap-4 pt-3 border-t border-white/8 text-xs text-zinc-400 relative">
            <div className="flex items-center gap-3">
              <span>AENZORIA 1.5.2</span>
              <span aria-hidden="true">·</span>
              <span>
                {googleTokenActive && googleUser?.email
                  ? `Google: ${googleUser.email}`
                  : 'Google sin conectar'}
              </span>
            </div>

            {/* System Tray Icon + Menu */}
            <div className="relative">
              {trayMenuOpen && (
                <div className="absolute bottom-10 right-0 w-52 rounded-xl bg-[#14151e] border border-white/12 shadow-2xl p-1.5 z-50 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setNotchVisible(true);
                      setExpandedSynced(true);
                      setTrayMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-zinc-100 hover:bg-white/10 cursor-pointer"
                  >
                    Abrir AENZORIA
                  </button>
                  <button
                    type="button"
                    onClick={() => openSettingsTo('mascot')}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-zinc-100 hover:bg-white/10 cursor-pointer"
                  >
                    Mascota y poses
                  </button>
                  <button
                    type="button"
                    onClick={() => openSettingsTo('general')}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-zinc-100 hover:bg-white/10 cursor-pointer"
                  >
                    Configuración
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTrayMenuOpen(false);
                      setNotchVisible(true);
                      setExpandedSynced(false);
                      showHud('AENZORIA reiniciada', undefined, config.accent);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-zinc-100 hover:bg-white/10 cursor-pointer flex items-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
                    Reiniciar
                  </button>
                  <div className="h-px bg-white/8 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setNotchVisible(false);
                      setExpandedSynced(false);
                      setTrayMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    Salir (ocultar en bandeja)
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setTrayMenuOpen((v) => !v)}
                title="Bandeja del sistema AENZORIA"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#13141c] hover:bg-[#1a1c27] border border-white/10 text-xs text-zinc-200 cursor-pointer"
              >
                <img
                  src="assets/aenzoria_icono.png"
                  alt="Tray AENZORIA"
                  className="w-4 h-4 rounded object-contain"
                />
                <span className="font-mono-tabular">{clock}</span>
              </button>
            </div>
          </footer>
        </main>
      )}

      {/* 15-Section Settings Window */}
      {settingsOpen && (
        <SettingsModal
          config={config}
          initialSection={settingsSection}
          activeMascotPose={resolvedMascotPose}
          googleUser={googleUser}
          googleTokenActive={googleTokenActive}
          smtcSpotifyActive={player.smtcSpotifyActive}
          spotifyDeviceName={player.spotifyDeviceName}
          initialSpotifyNotice={spotifyNotice}
          onGoogleLogin={handleGoogleLogin}
          onGoogleLogout={handleGoogleLogout}
          onSpotifyConnected={() => {
            setSpotifyNotice(null);
            player.triggerSpotifyRefresh();
          }}
          onSyncSpotifyDevice={async (target) => {
            const res = await player.syncSpotifyDevice(target);
            showHud(res.message, undefined, '#1db954');
            return res;
          }}
          onUpdate={updateConfig}
          onClose={() => {
            setSettingsOpen(false);
            setSpotifyNotice(null);
            window.aenzoriaElectron?.trimMemory?.();
          }}
          onResetWater={handleResetWater}
          onTestHud={showHud}
          onOpenOcrModal={() => {
            setSettingsOpen(false);
            openOcrWithCapture();
          }}
          onPreviewMascotPose={(pid) => triggerMascotBurst(pid, 3200)}
        />
      )}

      {/* Confirmation Dialog for Calendar & Gmail Write Operations */}
      <ConfirmWorkspaceModal
        action={pendingWorkspaceAction}
        busy={workspaceBusy}
        onCancel={() => setPendingWorkspaceAction(null)}
        onConfirm={executePendingWorkspaceAction}
      />

      {/* Interactive Screen Capture, Crop & Gemini Vision OCR Modal (Ctrl + Alt + T) */}
      <OcrCaptureModal
        open={ocrOpen}
        assistantName={config.name}
        monitorIndex={config.monitor}
        initialDataUrl={ocrInitialCapture}
        onClose={() => setOcrOpen(false)}
        onExtracted={(txt) => {
          setClipboardHistory((prev) =>
            [txt, ...prev.filter((x) => x !== txt)].slice(0, config.clip_limit)
          );
          showHud('Texto copiado al portapapeles', undefined, '#f5a623');
        }}
        onAskAboutText={(txt) => {
          setOcrOpen(false);
          goPage('chat');
          handleSendChat(
            `Analiza este texto capturado de mi pantalla:\n\n${txt}`,
            null
          );
        }}
      />
    </div>
  );
}
