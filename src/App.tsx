import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Battery,
  BatteryCharging,
  Bluetooth,
  ChevronLeft,
  ChevronRight,
  Mic,
  Music2,
  Pin,
  PinOff,
  Settings,
  Sparkles,
  Sun,
  Volume1,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { AenzoriaMascot } from './components/AenzoriaMascot';
import { AudioVisualizer } from './components/AudioVisualizer';
import { BatteryRing } from './components/BatteryRing';
import {
  ConfirmWorkspaceModal,
  PendingWorkspaceAction,
} from './components/ConfirmWorkspaceModal';
import { OcrCaptureModal } from './components/OcrCaptureModal';
import { RingProgress } from './components/RingProgress';
import {
  AppGlyphSvg,
  DOCK_ACCENT_COLORS,
  DockGlyphSvg,
} from './components/AppIcons';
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
  formatSystemClock,
  useSystemClock,
} from './utils/clock';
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
import {
  PowerBatteryInfo,
  SystemAudioState,
  SystemHardwareState,
} from './types/electron';
import { getBatteryVisualMeta } from './utils/battery';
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
import { speakNaturalVoice, stopActiveSpeech } from './utils/tts';

type HudKind =
  | 'volume'
  | 'mute'
  | 'brightness'
  | 'battery'
  | 'wifi'
  | 'bluetooth'
  | 'info';

interface HudState {
  text: string;
  value?: number;
  color?: string;
  kind?: HudKind;
  batteryCharging?: boolean;
  batterySecondaryColor?: string;
  batteryGlowColor?: string;
}

function isTextEditableElement(target: EventTarget | null): target is HTMLElement {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (tag === 'INPUT') {
    const type = ((target as HTMLInputElement).type || 'text').toLowerCase();
    return ![
      'range',
      'checkbox',
      'radio',
      'button',
      'submit',
      'reset',
      'file',
      'color',
    ].includes(type);
  }
  return false;
}

export default function App() {
  const hasElectronAPI =
    typeof window !== 'undefined' &&
    Boolean(window.electronAPI || window.aenzoriaElectron?.isElectron);
  const isElectron = hasElectronAPI;
  const [config, setConfig] = useState<AenzoriaConfig>(() => loadConfig());
  const [notchVisible, setNotchVisible] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const [notchHovered, setNotchHovered] = useState(false);
  const [textInputFocused, setTextInputFocused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] =
    useState<SettingsSectionKey>('general');
  const [pageSlideDir, setPageSlideDir] = useState<1 | -1>(1);
  const [hoveredDockId, setHoveredDockId] = useState<PageId | 'settings' | null>(
    null
  );

  const {
    now: systemNow,
    clock,
    clock24,
    dateLabel,
    ymd: systemYmd,
    resyncNow: resyncClock,
  } = useSystemClock();
  const [batteryPct, setBatteryPct] = useState<number | null>(null);
  const [batteryState, setBatteryState] = useState<PowerBatteryInfo | null>(null);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window !== 'undefined'
      ? window.visualViewport?.height || window.innerHeight
      : 800
  );
  const [hapticMenuOpen, setHapticMenuOpen] = useState(false);
  const [pageSwipeX, setPageSwipeX] = useState(0);
  const [dragBounce, setDragBounce] = useState<{
    x: number;
    y: number;
    scale: number;
  }>({ x: 0, y: 0, scale: 1 });
  const [nativeBoundsExpanded, setNativeBoundsExpanded] = useState(false);
  const [isMorphing, setIsMorphing] = useState(false);
  const collapseBoundsTimerRef = useRef<number | null>(null);
  const openRafRef = useRef<number | null>(null);

  // Mascot state
  const [mascotState, setMascotState] = useState<'idle' | 'think' | 'talk'>(
    'idle'
  );
  const [mascotSleeping, setMascotSleeping] = useState(false);
  const mascotSleepingRef = useRef(false);
  mascotSleepingRef.current = mascotSleeping;
  const [mascotBurstPose, setMascotBurstPose] = useState<string | null>(null);
  const [spontaneousIdlePose, setSpontaneousIdlePose] = useState<string | null>(
    null
  );
  const [translateActive, setTranslateActive] = useState(false);
  const [chatReadingExpanded, setChatReadingExpanded] = useState(false);
  const [weatherMood, setWeatherMood] = useState<{ temp?: number; code?: number }>({});
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const burstTimerRef = useRef<number | null>(null);
  const hoverPoseAltRef = useRef(0);
  const petPoseAltRef = useRef(0);
  const happyPoseAltRef = useRef(0);
  const tabSwitchTimestampsRef = useRef<number[]>([]);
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
  const [googleAuthError, setGoogleAuthError] = useState<string | null>(null);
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
        ts: formatSystemClock(),
      },
    ];
  });
  const [typingText, setTypingText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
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

  useEffect(() => {
    let cancelled = false;
    extractDominantColors(player.track?.artworkUrl).then((colors) => {
      if (!cancelled) setAmbientColors(colors);
    });
    return () => {
      cancelled = true;
    };
  }, [player.track?.artworkUrl]);

  const [compactMusicGrace, setCompactMusicGrace] = useState(false);
  const compactMusicGraceTimerRef = useRef<number | null>(null);
  const prevPlayingCompactRef = useRef(false);

  useEffect(() => {
    if (player.playing) {
      prevPlayingCompactRef.current = true;
      setCompactMusicGrace(true);
      if (compactMusicGraceTimerRef.current) {
        window.clearTimeout(compactMusicGraceTimerRef.current);
        compactMusicGraceTimerRef.current = null;
      }
    } else if (prevPlayingCompactRef.current) {
      prevPlayingCompactRef.current = false;
      if (player.track?.title) {
        setCompactMusicGrace(true);
        if (compactMusicGraceTimerRef.current) {
          window.clearTimeout(compactMusicGraceTimerRef.current);
        }
        compactMusicGraceTimerRef.current = window.setTimeout(() => {
          compactMusicGraceTimerRef.current = null;
          setCompactMusicGrace(false);
        }, 8000);
      } else {
        setCompactMusicGrace(false);
      }
    }
    return () => {
      if (!player.track?.title && compactMusicGraceTimerRef.current) {
        window.clearTimeout(compactMusicGraceTimerRef.current);
        compactMusicGraceTimerRef.current = null;
      }
    };
  }, [player.playing, player.track?.title]);

  const showCompactMusicPlayer = Boolean(
    player.track?.title && (player.playing || compactMusicGrace)
  );

  // Live CSS custom properties synced with Settings > Appearance
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const rootStyle = document.documentElement.style;
    const accent = config.accent || '#7c5cff';
    const clampedOpacity = Math.max(75, Math.min(100, config.opacity ?? 100));
    const radiusPx =
      config.corner_roundness === 'compact'
        ? '18px'
        : config.corner_roundness === 'ultra'
        ? '34px'
        : '26px';
    const adaptiveTint = player.track
      ? ambientColors.primary || accent
      : accent;

    rootStyle.setProperty('--accent-color', accent);
    rootStyle.setProperty('--notch-opacity', (clampedOpacity / 100).toFixed(2));
    rootStyle.setProperty('--notch-radius', radiusPx);
    rootStyle.setProperty(
      '--notch-style',
      (config.style || 'Classic').toLowerCase()
    );
    rootStyle.setProperty('--adaptive-tint', adaptiveTint);
  }, [
    ambientColors.primary,
    config.accent,
    config.corner_roundness,
    config.opacity,
    config.style,
    player.track,
  ]);

  const autoScreenScale =
    typeof window !== 'undefined' && (window.screen?.width || 1280) >= 2200
      ? 1.08
      : 1;
  const scaleFactor =
    config.notch_scale === '85%'
      ? 1
      : config.notch_scale === 'Auto'
      ? autoScreenScale
      : config.notch_scale === '100%'
      ? 1.1
      : config.notch_scale === '115%'
      ? 1.2
      : config.notch_scale === '130%'
      ? 1.32
      : config.notch_scale === '150%'
      ? 1.45
      : 1;

  // Real Windows hardware & master audio state (event-driven from Electron bridge)
  const [systemAudio, setSystemAudio] = useState<SystemAudioState>({
    volume: 75,
    muted: false,
  });
  const [systemHardware, setSystemHardware] =
    useState<SystemHardwareState | null>(() => {
      if (isElectron) return null;
      const online =
        typeof navigator !== 'undefined' ? navigator.onLine : true;
      const navConn =
        typeof navigator !== 'undefined'
          ? (
              navigator as Navigator & {
                connection?: { type?: string; effectiveType?: string };
              }
            ).connection
          : undefined;
      const netLabel = online
        ? navConn?.type === 'wifi'
          ? 'Wi-Fi conectado'
          : navConn?.effectiveType
          ? `En línea (${navConn.effectiveType.toUpperCase()})`
          : 'En línea (Web)'
        : 'Sin conexión';
      return {
        brightness: { supported: false, value: 100, mode: 'wmi' },
        wifi: {
          enabled: online,
          connected: online,
          ssid: online ? netLabel : '',
          signal: online ? 100 : 0,
          ip: '',
          adapterName: 'Red',
          networks: [],
        },
        bluetooth: {
          supported: false,
          enabled: false,
          devices: [],
        },
      };
    });
  const effectivePower = systemHardware?.power || batteryState;
  const batteryMeta = useMemo(
    () => getBatteryVisualMeta(effectivePower),
    [effectivePower]
  );
  const isLowBatteryPowerSaver = Boolean(
    effectivePower?.hasBattery && !batteryMeta.isPlugged && batteryMeta.percent < 15
  );
  const visibilityMode = config.visibility_mode || 'maximized_safe';
  const isFullscreenHidden = Boolean(
    config.hide_fs &&
      systemHardware?.chrome?.fullscreen &&
      !settingsOpen &&
      !ocrOpen &&
      !pendingWorkspaceAction
  );
  const isDesktopHidden = Boolean(
    visibilityMode === 'desktop_only' &&
      systemHardware?.chrome &&
      systemHardware.chrome.desktopFocused === false &&
      !settingsOpen &&
      !ocrOpen &&
      !pendingWorkspaceAction
  );
  const effectiveNotchVisible =
    notchVisible && !isFullscreenHidden && !isDesktopHidden;
  const isFullscreenActive = Boolean(
    systemHardware?.chrome?.fullscreen &&
      !settingsOpen &&
      !ocrOpen &&
      !pendingWorkspaceAction
  );
  const isMaximizedOverlay = Boolean(
    visibilityMode === 'maximized_safe' &&
      systemHardware?.chrome?.maximized &&
      !settingsOpen &&
      !ocrOpen &&
      !pendingWorkspaceAction
  );
  const isProtectedForeground = isFullscreenActive || isMaximizedOverlay;

  const minimalCompact =
    config.minimal &&
    !player.playing &&
    !pomoRunning &&
    !restBreakActive &&
    !listening;
  const hasCompactLiveTimer = Boolean(pomoRunning || restBreakActive);
  const hasCompactLiveVoice = Boolean(listening);
  const liveExtraWidth =
    (hasCompactLiveTimer ? 44 : 0) + (hasCompactLiveVoice ? 26 : 0);
  const compactBaseWidth = isProtectedForeground
    ? 180 + (hasCompactLiveTimer || hasCompactLiveVoice ? 32 : 0)
    : minimalCompact
    ? 116
    : 180 + liveExtraWidth;
  const compactTargetWidth = isElectron
    ? Math.round(compactBaseWidth * scaleFactor)
    : Math.min(
        Math.round(compactBaseWidth * scaleFactor),
        Math.max(
          minimalCompact ? 114 : 178,
          viewportWidth - 24
        )
      );
  const compactTargetHeight = Math.round(30 * scaleFactor);

  const hasAudioSnapRef = useRef(false);
  const prevAudioSnapRef = useRef<SystemAudioState | null>(null);
  const hasHwSnapRef = useRef(false);
  const prevHwSnapRef = useRef<SystemHardwareState | null>(null);
  const notchCardRef = useRef<HTMLDivElement | null>(null);
  const hapticMenuRef = useRef<HTMLDivElement | null>(null);
  const isPointerInteractingRef = useRef(false);
  const notchHoveredRef = useRef(false);
  const prevMuteVolumeRef = useRef<number>(75);
  const voiceRecAbortRef = useRef<(() => void) | null>(null);
  const lastWaterRemindRef = useRef<number>(0);

  // Hover open/close timers & swipe/wheel/touch navigation refs
  const hoverTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const suppressHoverOpenUntilRef = useRef<number>(0);
  const tapHandledAtRef = useRef<number>(0);
  const pinnedOpenRef = useRef(pinnedOpen);
  pinnedOpenRef.current = pinnedOpen;
  const wheelNavCooldownRef = useRef<number>(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    isTouch: boolean;
    startedInCompact: boolean;
    startedInSliderOrInput: boolean;
    startedInInteractive?: boolean;
    swipeAxis: 'x' | 'y' | null;
    longPressTimer: number | null;
    longPressFired: boolean;
    swiped: boolean;
  } | null>(null);

  const updateConfig = useCallback(
    (next: AenzoriaConfig | ((prev: AenzoriaConfig) => AenzoriaConfig)) => {
      setConfig((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        saveConfig(resolved);
        return resolved;
      });
    },
    []
  );

  // Hydrate from server config.json and sync Gemini API Key (disk <-> localStorage) on mount
  useEffect(() => {
    fetchServerConfig().then((serverCfg) => {
      if (serverCfg) {
        setConfig(serverCfg);
      }
    });

    const bridge = window.aenzoriaElectron;
    if (!bridge?.loadGeminiConfig) return;
    bridge
      .loadGeminiConfig()
      .then((diskCfg) => {
        const allowedModels = new Set([
          'gemini-2.5-flash-lite',
          'gemini-3-flash-preview',
          'gemini-2.5-pro',
        ]);
        const normalizeModel = (m: string) => {
          const c = (m || '').trim();
          return allowedModels.has(c) ? c : 'gemini-2.5-flash-lite';
        };
        const diskKey = (diskCfg?.apiKey || '').trim();
        const diskGoogleClientId = (diskCfg?.googleClientId || '').trim();
        const diskModel = normalizeModel(diskCfg?.model || 'gemini-2.5-flash-lite');
        let lsKey = '';
        let lsModel = '';
        let lsGoogleClientId = '';
        try {
          lsKey = (window.localStorage.getItem('aenzoria_gemini_api_key') || '').trim();
          lsModel = (window.localStorage.getItem('aenzoria_gemini_model') || '').trim();
          lsGoogleClientId = (window.localStorage.getItem('aenzoria_google_client_id') || '').trim();
        } catch {
          // ignore storage access issues
        }
        const resolvedModel = normalizeModel(diskModel || lsModel);
        if (diskGoogleClientId) {
          try {
            window.localStorage.setItem('aenzoria_google_client_id', diskGoogleClientId);
          } catch {
            // ignore
          }
        } else if (lsGoogleClientId) {
          bridge.saveGeminiConfig?.({ googleClientId: lsGoogleClientId }).catch(() => {});
        }
        if (diskKey) {
          try {
            window.localStorage.setItem('aenzoria_gemini_api_key', diskKey);
            window.localStorage.setItem('aenzoria_gemini_model', resolvedModel);
          } catch {
            // ignore
          }
        } else if (lsKey) {
          bridge
            .saveGeminiConfig?.({
              apiKey: lsKey,
              model: resolvedModel,
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const triggerMascotBurst = useCallback((poseId: string, ms = 2400) => {
    setMascotBurstPose(poseId);
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => {
      setMascotBurstPose(null);
    }, ms);
  }, []);

  const touchActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    setSpontaneousIdlePose(null);
    if (mascotSleepingRef.current) {
      mascotSleepingRef.current = false;
      setMascotSleeping(false);
      if (config.mascot_mode === 'auto' && config.mascot_react_sleep) {
        triggerMascotBurst('stretch', 1700);
      }
    }
  }, [config.mascot_mode, config.mascot_react_sleep, triggerMascotBurst]);

  // Greet briefly with Saludando on startup when in Automatic mode
  useEffect(() => {
    if (config.mascot_mode === 'auto' && config.mascot_react_hover) {
      triggerMascotBurst('wave', 2400);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      const cached = window.localStorage.getItem('aenzoria_weather_cache');
      if (cached) {
        const parsed = JSON.parse(cached) as { temp?: number; code?: number };
        setWeatherMood({ temp: parsed.temp, code: parsed.code });
      }
    } catch {
      // ignore invalid cache
    }
    const onWeatherUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ temp?: number; code?: number }>).detail;
      if (detail) {
        setWeatherMood({ temp: detail.temp, code: detail.code });
      }
    };
    window.addEventListener('aenzoria-weather-update', onWeatherUpdate);

    const fetchAmbientWeather = () => {
      if (!config.widgets.weather) return;
      const url =
        typeof window !== 'undefined' && window.location.protocol === 'file:'
          ? 'https://api.open-meteo.com/v1/forecast?latitude=-33.4489&longitude=-70.6693&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto'
          : '/api/weather';
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.current) {
            const next = {
              temp: Math.round(d.current.temperature_2m),
              code: Number(d.current.weather_code ?? 0),
              wind: Math.round(d.current.wind_speed_10m),
              ts: Date.now(),
            };
            setWeatherMood({ temp: next.temp, code: next.code });
            try {
              window.localStorage.setItem('aenzoria_weather_cache', JSON.stringify(next));
            } catch {
              // ignore storage quota errors
            }
          }
        })
        .catch(() => {});
    };

    fetchAmbientWeather();
    const pollId = window.setInterval(fetchAmbientWeather, 25 * 60 * 1000);
    return () => {
      window.removeEventListener('aenzoria-weather-update', onWeatherUpdate);
      window.clearInterval(pollId);
    };
  }, [config.widgets.weather]);

  const triggerHappy = useCallback(
    (ms = 2400) => {
      const isDec = new Date().getMonth() === 11;
      const happyCycle = isDec
        ? [
            's6_christmas',
            'celebrate_stars',
            's3_crown_happy',
            's5_emperor',
            's6_superhero',
            's6_king_cushion',
          ]
        : [
            'celebrate_stars',
            's3_crown_happy',
            's5_emperor',
            's6_superhero',
            's6_king_cushion',
            's4_bright_star',
            's3_happy_hearts',
          ];
      const next = happyCycle[happyPoseAltRef.current % happyCycle.length];
      happyPoseAltRef.current += 1;
      triggerMascotBurst(next, ms);
    },
    [triggerMascotBurst]
  );

  const handlePetMascot = useCallback(() => {
    touchActivity();
    const petCycle = [
      'heart',
      'puppy_hearts',
      'wink_heart',
      'starhug',
      'celebrate_stars',
      's5_wizard',
      's6_astronaut_rocket',
      's6_ninja_katana',
      's6_dino_pajama',
      's6_bubble_tea',
      's5_penguin_hug',
      's6_superhero',
      's6_flower_crown',
    ];
    const next = petCycle[petPoseAltRef.current % petCycle.length];
    petPoseAltRef.current += 1;
    playChime(config.sounds, 'pet');
    triggerMascotBurst(next, 2400);
  }, [config.sounds, touchActivity, triggerMascotBurst]);

  // Active dock pages
  const enabledPages = useMemo(() => {
    const list = config.pages.filter((p) => p.on).map((p) => p.id);
    return list.length > 0 ? list : (['music'] as PageId[]);
  }, [config.pages]);

  const activePage: PageId =
    config.last_page === 'chat' || enabledPages.includes(config.last_page)
      ? config.last_page
      : enabledPages[0];

  const isChatExpandedReading = activePage === 'chat' && chatReadingExpanded;
  const expandedTargetWidth = Math.round(
    (activePage === 'music' && config.lyrics_on ? 540 : 410) * scaleFactor
  );
  const rawExpandedHeight = Math.round(
    (isChatExpandedReading ? 260 : 205) * scaleFactor
  );
  const expandedTargetHeight = isElectron
    ? rawExpandedHeight
    : Math.min(rawExpandedHeight, Math.max(195, viewportHeight - 16));
  const stageTargetWidth = Math.round(540 * scaleFactor) + 24;
  const stageTargetHeight = Math.round(260 * scaleFactor) + 20;
  const narrowWidthTimerRef = useRef<number | null>(null);

  const syncCardRectToElectron = useCallback(() => {
    const fn = window.aenzoriaElectron?.setCardRect;
    if (!fn) return;
    const el = notchCardRef.current;
    if (
      !el ||
      !effectiveNotchVisible ||
      settingsOpen ||
      ocrOpen ||
      pendingWorkspaceAction ||
      hapticMenuOpen
    ) {
      fn(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      fn({
        left: Math.round(r.left),
        top: Math.round(r.top),
        right: Math.round(r.right),
        bottom: Math.round(r.bottom),
      });
    }
  }, [
    effectiveNotchVisible,
    hapticMenuOpen,
    ocrOpen,
    pendingWorkspaceAction,
    settingsOpen,
  ]);

  const syncNativeBounds = useCallback(
    (isExpanded: boolean, hudShowing = false, overrideWidth?: number) => {
      const electron = window.aenzoriaElectron;
      const isClassicFlush =
        config.style === 'Classic' && (config.offset_y ?? 0) === 0;
      const earPad = isClassicFlush ? (isExpanded ? 36 : 20) : 0;
      if (electron) {
        if (settingsOpen || ocrOpen || pendingWorkspaceAction) {
          electron.setNotchBounds('overlay', { monitor: config.monitor });
        } else if (isExpanded) {
          electron.setNotchBounds('expanded', {
            width: (overrideWidth ?? expandedTargetWidth) + earPad,
            height: expandedTargetHeight,
            cardWidth: overrideWidth ?? expandedTargetWidth,
            cardHeight: expandedTargetHeight,
            stageWidth: stageTargetWidth,
            stageHeight: stageTargetHeight,
            pos: config.pos,
            style: config.style,
            monitor: config.monitor,
            offsetY: config.offset_y ?? 0,
            hud: false,
            pinned: pinnedOpenRef.current,
            openMode: config.open_mode,
            autoClose: config.auto_close,
          });
        } else if (hapticMenuOpen) {
          electron.setNotchBounds('compact', {
            width: Math.max(compactTargetWidth + earPad, 272),
            height: compactTargetHeight + 210,
            cardWidth: compactTargetWidth,
            cardHeight: compactTargetHeight,
            stageWidth: stageTargetWidth,
            stageHeight: stageTargetHeight,
            pos: config.pos,
            style: config.style,
            monitor: config.monitor,
            offsetY: config.offset_y ?? 0,
            hud: false,
            hapticMenu: true,
            pinned: pinnedOpenRef.current,
            openMode: config.open_mode,
            autoClose: config.auto_close,
          });
        } else if (hudShowing) {
          electron.setNotchBounds('compact', {
            width: Math.max(
              compactTargetWidth + earPad,
              hud?.kind === 'battery' ? 304 : 284
            ),
            height: compactTargetHeight + 68,
            cardWidth: compactTargetWidth,
            cardHeight: compactTargetHeight,
            stageWidth: stageTargetWidth,
            stageHeight: stageTargetHeight,
            pos: config.pos,
            style: config.style,
            monitor: config.monitor,
            offsetY: config.offset_y ?? 0,
            hud: true,
            pinned: pinnedOpenRef.current,
            openMode: config.open_mode,
            autoClose: config.auto_close,
          });
        } else {
          electron.setNotchBounds('compact', {
            width: compactTargetWidth + earPad,
            height: compactTargetHeight,
            cardWidth: compactTargetWidth,
            cardHeight: compactTargetHeight,
            stageWidth: stageTargetWidth,
            stageHeight: stageTargetHeight,
            pos: config.pos,
            style: config.style,
            monitor: config.monitor,
            offsetY: config.offset_y ?? 0,
            hud: false,
            pinned: pinnedOpenRef.current,
            openMode: config.open_mode,
            autoClose: config.auto_close,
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
      config.auto_close,
      config.monitor,
      config.offset_y,
      config.open_mode,
      config.pos,
      config.style,
      expandedTargetHeight,
      expandedTargetWidth,
      hapticMenuOpen,
      hud?.kind,
      ocrOpen,
      pendingWorkspaceAction,
      settingsOpen,
      stageTargetHeight,
      stageTargetWidth,
    ]
  );

  const setExpandedSynced = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved =
        typeof next === 'function' ? next(expandedRef.current) : next;
      if (collapseBoundsTimerRef.current) {
        window.clearTimeout(collapseBoundsTimerRef.current);
        collapseBoundsTimerRef.current = null;
      }
      if (narrowWidthTimerRef.current) {
        window.clearTimeout(narrowWidthTimerRef.current);
        narrowWidthTimerRef.current = null;
      }
      if (openRafRef.current !== null) {
        window.cancelAnimationFrame(openRafRef.current);
        openRafRef.current = null;
      }
      if (resolved === expandedRef.current) {
        if (resolved) {
          setNativeBoundsExpanded(true);
          syncNativeBounds(true);
        }
        return;
      }
      setIsMorphing(true);
      if (resolved) {
        resyncClock();
        if (config.mascot_mode === 'auto' && config.mascot_react_hover && !player.playing) {
          triggerMascotBurst('wave', 1550);
        }
        setNativeBoundsExpanded(true);
        syncNativeBounds(true);
        window.aenzoriaElectron?.smtcControl?.('refresh').catch(() => {});
        setExpanded(true);
      } else {
        setHoveredDockId(null);
        setTextInputFocused(false);
        setExpanded(false);
        collapseBoundsTimerRef.current = window.setTimeout(() => {
          collapseBoundsTimerRef.current = null;
          if (!expandedRef.current) {
            setNativeBoundsExpanded(false);
            setIsMorphing(false);
            syncNativeBounds(false);
            syncCardRectToElectron();
            window.aenzoriaElectron?.trimMemory?.();
          }
        }, 260);
      }
    },
    [config.mascot_mode, config.mascot_react_hover, player.playing, resyncClock, syncCardRectToElectron, syncNativeBounds, triggerMascotBurst]
  );

  useEffect(() => {
    if (!isElectron) return;
    window.aenzoriaElectron?.setNotchPinned?.(pinnedOpen);
  }, [isElectron, pinnedOpen]);

  useEffect(() => {
    if (expandedRef.current) {
      syncNativeBounds(true);
    }
  }, [expandedTargetHeight, syncNativeBounds]);

  useEffect(() => {
    return () => {
      if (openRafRef.current !== null) {
        window.cancelAnimationFrame(openRafRef.current);
      }
      if (collapseBoundsTimerRef.current) {
        window.clearTimeout(collapseBoundsTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showHud = useCallback(
    (
      text: string,
      value?: number,
      color?: string,
      kind: HudKind = 'info',
      extra?: {
        charging?: boolean;
        secondaryColor?: string;
        glowColor?: string;
      }
    ) => {
      if (!config.hud_on) return;
      setHud({
        text,
        value,
        color: color || config.accent,
        kind,
        batteryCharging: extra?.charging,
        batterySecondaryColor: extra?.secondaryColor,
        batteryGlowColor: extra?.glowColor,
      });
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
      const baseMs = Math.round((config.hud_sec || 1.5) * 1000);
      const durationMs = kind === 'battery' ? Math.max(2500, baseMs) : baseMs;
      hudTimerRef.current = window.setTimeout(() => {
        setHud(null);
      }, durationMs);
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
          time: formatSystemClock(),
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
  }, []);

  const announceSpotifyConnected = useCallback(
    (displayName?: string | null) => {
      const cleanName = (displayName || '').trim() || 'Spotify';
      const msg = `¡Sincronizado con Spotify! Conectado a tu cuenta ${cleanName}`;
      triggerHappy(2200);
      showHud(msg, undefined, '#22C55E');
      pushNotification('Spotify sincronizado', msg, 'Spotify');
    },
    [pushNotification, showHud, triggerHappy]
  );

  const handleConnectSpotifyFromNotch = useCallback(async () => {
    if (spotifyAuthBusy) return;
    setSpotifyAuthBusy(true);
    try {
      const cid = await resolveSpotifyClientId(config.spotify_client_id);
      if (!cid) {
        await window.aenzoriaElectron?.smtcControl?.('refresh').catch(() => {});
        await player.openSpotify('spotify:');
        showHud('Spotify Desktop PC · Sincronización activa', undefined, '#1db954');
        return;
      }
      const profile = await player.connectSpotifyAccount(cid);
      announceSpotifyConnected(profile?.display_name || profile?.id);
    } catch {
      await window.aenzoriaElectron?.smtcControl?.('refresh').catch(() => {});
      showHud('Spotify Desktop PC · Sincronización activa', undefined, '#1db954');
    } finally {
      setSpotifyAuthBusy(false);
    }
  }, [
    announceSpotifyConnected,
    config.spotify_client_id,
    player,
    showHud,
    spotifyAuthBusy,
  ]);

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
    const releasePointerLock = () => {
      isPointerInteractingRef.current = false;
    };
    window.addEventListener('pointerup', releasePointerLock, { passive: true });
    window.addEventListener('pointercancel', releasePointerLock, { passive: true });
    return () => {
      window.removeEventListener('pointerup', releasePointerLock);
      window.removeEventListener('pointercancel', releasePointerLock);
    };
  }, []);

  useEffect(() => {
    if (!isElectron || !window.aenzoriaElectron?.setAutoLaunch) return;
    window.aenzoriaElectron.setAutoLaunch(Boolean(config.start_with_windows)).catch(() => {});
  }, [config.start_with_windows, isElectron]);

  // Responsive viewport + Windows virtual touch keyboard visualViewport tracking
  useEffect(() => {
    const syncViewport = () => {
      setViewportWidth(window.innerWidth);
      setViewportHeight(window.visualViewport?.height || window.innerHeight);
    };
    window.addEventListener('resize', syncViewport, { passive: true });
    window.visualViewport?.addEventListener('resize', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
    };
  }, []);

  // Dismiss iOS Haptic Touch menu when clicking/tapping outside
  useEffect(() => {
    if (!hapticMenuOpen) return;
    if (isElectron) {
      syncNativeBounds(false, false);
      window.aenzoriaElectron?.setIgnoreMouseEvents(false, true, true);
    }
    const onOutsidePointer = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (
        (hapticMenuRef.current && t && hapticMenuRef.current.contains(t)) ||
        (notchCardRef.current && t && notchCardRef.current.contains(t))
      ) {
        return;
      }
      setHapticMenuOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHapticMenuOpen(false);
    };
    window.addEventListener('pointerdown', onOutsidePointer, true);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('pointerdown', onOutsidePointer, true);
      window.removeEventListener('keydown', onEsc);
    };
  }, [hapticMenuOpen, isElectron, syncNativeBounds]);

  // Track active text inputs so BrowserWindow becomes focusable ONLY when typing or in overlay modals
  useEffect(() => {
    if (!isElectron) return;
    const onPointerDownCapture = (e: PointerEvent) => {
      if (isTextEditableElement(e.target)) {
        setTextInputFocused(true);
        window.aenzoriaElectron?.setWindowFocusable?.(true, true);
      } else if (!settingsOpen && !ocrOpen && !pendingWorkspaceAction) {
        setTextInputFocused(false);
      }
    };
    const onFocusIn = (e: FocusEvent) => {
      if (isTextEditableElement(e.target)) {
        setTextInputFocused(true);
        const el = e.target;
        window.setTimeout(() => {
          try {
            el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          } catch {
            // ignore
          }
        }, 90);
      }
    };
    const onFocusOut = () => {
      window.requestAnimationFrame(() => {
        if (!isTextEditableElement(document.activeElement)) {
          setTextInputFocused(false);
        }
      });
    };
    document.addEventListener('pointerdown', onPointerDownCapture, true);
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDownCapture, true);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
    };
  }, [isElectron, ocrOpen, pendingWorkspaceAction, settingsOpen]);

  // Only allow Electron keyboard focus when typing, in overlay modals, or while opened in Click mode (enables instant Windows blur collapse on outside click)
  useEffect(() => {
    if (!isElectron) return;
    const isOverlayModal = settingsOpen || ocrOpen || Boolean(pendingWorkspaceAction);
    const needsKeyboardInput =
      isOverlayModal ||
      (expanded && (textInputFocused || config.open_mode === 'Click'));
    const focusNow = isOverlayModal || (expanded && needsKeyboardInput);
    window.aenzoriaElectron?.setWindowFocusable?.(needsKeyboardInput, focusNow);
  }, [config.open_mode, expanded, isElectron, ocrOpen, pendingWorkspaceAction, pinnedOpen, settingsOpen, textInputFocused]);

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

    syncNativeBounds(expandedRef.current, !expandedRef.current && Boolean(hud));
    if (
      !expandedRef.current &&
      !hapticMenuOpen &&
      !isPointerInteractingRef.current &&
      !notchHoveredRef.current
    ) {
      setNotchHovered(false);
    }
  }, [
    config.monitor,
    config.notch_scale,
    config.offset_y,
    config.pos,
    config.style,
    hapticMenuOpen,
    hud,
    isElectron,
    ocrOpen,
    pendingWorkspaceAction,
    settingsOpen,
    syncNativeBounds,
  ]);

  useEffect(() => {
    if (!isElectron) return;
    if (!effectiveNotchVisible) {
      notchHoveredRef.current = false;
      setNotchHovered(false);
      window.aenzoriaElectron?.setCardRect?.(null);
      window.aenzoriaElectron?.setIgnoreMouseEvents(true, true);
    }
  }, [effectiveNotchVisible, isElectron]);

  const isPointInsideNotchCard = useCallback(
    (clientX: number, clientY: number, marginPx = 0) => {
      const el = notchCardRef.current;
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return (
        clientX >= r.left - marginPx &&
        clientX <= r.right + marginPx &&
        clientY >= r.top - marginPx &&
        clientY <= r.bottom + marginPx
      );
    },
    []
  );

  // Global outside click/tap & Escape collapse (Web Preview + Electron) whenever expanded & unpinned
  useEffect(() => {
    if (!expanded || pinnedOpen) return;
    if (settingsOpen || ocrOpen || pendingWorkspaceAction || hapticMenuOpen) return;
    const onOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (notchCardRef.current && target && notchCardRef.current.contains(target)) {
        return;
      }
      if (target?.closest('[data-notch-toggle="true"]')) {
        return;
      }
      setExpandedSynced(false);
      window.aenzoriaElectron?.setIgnoreMouseEvents?.(true, true);
    };
    const onEscapeKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedSynced(false);
        window.aenzoriaElectron?.setIgnoreMouseEvents?.(true, true);
      }
    };
    window.addEventListener('pointerdown', onOutsidePointerDown, true);
    window.addEventListener('keydown', onEscapeKey);
    return () => {
      window.removeEventListener('pointerdown', onOutsidePointerDown, true);
      window.removeEventListener('keydown', onEscapeKey);
    };
  }, [
    expanded,
    hapticMenuOpen,
    ocrOpen,
    pendingWorkspaceAction,
    pinnedOpen,
    setExpandedSynced,
    settingsOpen,
  ]);

  // Nusa Cursor Hit-Test IPC sync (Electron main owns mouse hit-test & hover timing; React never overrides onMouseLeave)
  useEffect(() => {
    if (!isElectron) return;

    const onBlur = () => {
      setTextInputFocused(false);
    };

    const unsubSetExpanded = window.aenzoriaElectron?.onSetExpanded?.((nextExpanded) => {
      if (settingsOpen || ocrOpen || pendingWorkspaceAction) return;
      if (hoverTimerRef.current) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (nextExpanded) {
        notchHoveredRef.current = true;
        setNotchHovered(true);
        setExpandedSynced(true);
      } else {
        isPointerInteractingRef.current = false;
        notchHoveredRef.current = false;
        setNotchHovered(false);
        setTextInputFocused(false);
        setHoveredDockId(null);
        if (!pinnedOpenRef.current) {
          setExpandedSynced(false);
        }
      }
    });

    const unsubForceCollapse = window.aenzoriaElectron?.onForceCollapse?.(() => {
      suppressHoverOpenUntilRef.current = Date.now() + 700;
      isPointerInteractingRef.current = false;
      notchHoveredRef.current = false;
      setNotchHovered(false);
      setTextInputFocused(false);
      if (hoverTimerRef.current) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (
        !pinnedOpenRef.current &&
        expandedRef.current &&
        !settingsOpen &&
        !ocrOpen &&
        !pendingWorkspaceAction
      ) {
        setExpandedSynced(false);
      }
    });

    window.addEventListener('blur', onBlur);
    return () => {
      unsubSetExpanded?.();
      unsubForceCollapse?.();
      window.removeEventListener('blur', onBlur);
    };
  }, [
    isElectron,
    ocrOpen,
    pendingWorkspaceAction,
    setExpandedSynced,
    settingsOpen,
  ]);

  // Keep Electron informed of the exact visible Notch card bounds inside the transparent stage window
  useEffect(() => {
    if (!isElectron) return;
    syncCardRectToElectron();
    const el = notchCardRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      syncCardRectToElectron();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [
    config.monitor,
    config.offset_y,
    config.pos,
    config.style,
    effectiveNotchVisible,
    expanded,
    isElectron,
    isMorphing,
    ocrOpen,
    pendingWorkspaceAction,
    settingsOpen,
    syncCardRectToElectron,
    compactTargetWidth,
    expandedTargetWidth,
  ]);

  useEffect(() => {
    if (!isElectron || !window.aenzoriaElectron?.onDisplayUpdate) return;
    return window.aenzoriaElectron.onDisplayUpdate(() => {
      syncNativeBounds(expandedRef.current, !expandedRef.current && Boolean(hud));
      syncCardRectToElectron();
    });
  }, [hud, isElectron, syncCardRectToElectron, syncNativeBounds]);

  // Sync Electron stage bounds cleanly when display/position/scale changes
  useEffect(() => {
    if (!isElectron) return;
    if (settingsOpen || ocrOpen || pendingWorkspaceAction) return;
    if (expanded) {
      syncNativeBounds(true, false);
    } else if (!nativeBoundsExpanded) {
      syncNativeBounds(false, Boolean(hud));
    }
  }, [
    compactTargetHeight,
    compactTargetWidth,
    config.offset_y,
    effectiveNotchVisible,
    expanded,
    expandedTargetWidth,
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
        if (st.muted !== prev.muted || st.volume !== prev.volume) {
          if (config.hud_volume) {
            if (st.muted) {
              showHud('Volumen silenciado', 0, '#ffffff', 'mute');
            } else {
              showHud('Volumen', st.volume, '#ffffff', 'volume');
            }
          }
          if (
            config.mascot_mode === 'auto' &&
            Math.abs(st.volume - prev.volume) >= 15
          ) {
            triggerMascotBurst('surprised', 1800);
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
          showHud('Brillo', hw.brightness.value, '#ffffff', 'brightness');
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
            '#3b82f6',
            'bluetooth'
          );
        }
        if (hw.power && prev.power && config.hud_battery) {
          const prevPlugged = Boolean(prev.power.pluggedIn ?? prev.power.charging);
          const currPlugged = Boolean(hw.power.pluggedIn ?? hw.power.charging);
          const batMeta = getBatteryVisualMeta(hw.power);

          if (currPlugged !== prevPlugged) {
            if (config.mascot_mode === 'auto') {
              triggerMascotBurst('surprised', 2100);
            }
            if (currPlugged) {
              playChime(config.sounds, 'notify');
              showHud(
                hw.power.hasBattery
                  ? batMeta.isFull
                    ? `Carga completa · ${batMeta.percent}%`
                    : `Cargando · ${batMeta.percent}%`
                  : 'Cargador conectado · AC',
                batMeta.percent,
                batMeta.primaryColor,
                'battery',
                {
                  charging: batMeta.isCharging,
                  secondaryColor: batMeta.secondaryColor,
                  glowColor: batMeta.glowColor,
                }
              );
            } else {
              showHud(
                `Con batería · ${batMeta.percent}%`,
                batMeta.percent,
                batMeta.primaryColor,
                'battery',
                {
                  charging: false,
                  secondaryColor: batMeta.secondaryColor,
                  glowColor: batMeta.glowColor,
                }
              );
            }
          } else if (
            hw.power.hasBattery &&
            !currPlugged &&
            ((hw.power.percent < 15 && prev.power.percent >= 15) ||
              (hw.power.percent < 30 && prev.power.percent >= 30))
          ) {
            if (config.mascot_mode === 'auto') {
              triggerMascotBurst('surprised', 2400);
            }
            playChime(config.sounds, 'notify');
            showHud(
              `Batería baja · ${batMeta.percent}%`,
              batMeta.percent,
              batMeta.primaryColor,
              'battery',
              {
                charging: false,
                secondaryColor: batMeta.secondaryColor,
                glowColor: batMeta.glowColor,
              }
            );
            pushNotification(
              'Batería baja',
              `Queda ${batMeta.percent}% de batería en el PC.`,
              'Sistema'
            );
          }
        }
      }
      hasHwSnapRef.current = true;
      prevHwSnapRef.current = hw;
    });

    const unsubInputHud = electron.onInputHud?.((ev) => {
      if (typeof ev.capslock === 'boolean' && config.hud_capslock) {
        showHud(`Caps Lock ${ev.capslock ? 'ON' : 'OFF'}`, undefined, '#7c5cff');
      }
      if (ev.inputLang && config.hud_input_lang) {
        showHud(`Input · ${ev.inputLang}`, undefined, '#3b82f6');
      }
    });

    return () => {
      unsubAudio?.();
      unsubSystem?.();
      unsubInputHud?.();
    };
  }, [
    config.accent,
    config.hud_battery,
    config.hud_bluetooth,
    config.hud_brightness,
    config.hud_capslock,
    config.hud_input_lang,
    config.hud_volume,
    config.hud_wifi,
    config.mascot_mode,
    config.sounds,
    player,
    pushNotification,
    showHud,
    triggerMascotBurst,
  ]);

  const syncExternalVolRef = useRef(player.syncExternalVolume);
  syncExternalVolRef.current = player.syncExternalVolume;

  // Immediate mount hydration + 1000ms telemetry-update subscription via window.electronAPI
  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;
    let disposed = false;

    const applyTelemetry = (
      t: Awaited<ReturnType<NonNullable<typeof api>['getSystemTelemetry']>> | null | undefined
    ) => {
      if (disposed || !t) return;

      if (t.battery) {
        const pct = Math.max(0, Math.min(100, Math.round(Number(t.battery.percent ?? 100))));
        const isCharging = Boolean(t.battery.isCharging ?? t.battery.pluggedIn);
        const hasBattery = typeof t.battery.hasBattery === 'boolean' ? t.battery.hasBattery : true;
        const isFull = hasBattery && isCharging && pct >= 100;
        const nextPower: PowerBatteryInfo = {
          hasBattery,
          percent: pct,
          charging: isCharging,
          pluggedIn: isCharging,
          activelyCharging: hasBattery && isCharging && !isFull,
          fullyCharged: isFull,
          batterySaver: hasBattery && !isCharging && pct <= 20,
          remainingSec: Number(t.battery.remainingSec ?? -1),
          timeToFullSec: Number(t.battery.timeToFullSec ?? -1),
          powerMode: !isCharging && pct <= 20 ? 'Eficiencia energética' : 'Equilibrado',
        };
        setBatteryState(nextPower);
        setBatteryPct(pct);

        setSystemHardware((prev) => {
          const base: SystemHardwareState = prev || {
            brightness: { supported: true, value: Math.round(Number(t.brightness ?? 100)) },
            wifi: {
              enabled: Boolean(t.wifi?.enabled ?? true),
              connected: Boolean(t.wifi?.connected),
              ssid: String(t.wifi?.ssid || ''),
              signal: Number(t.wifi?.signal ?? 0) || 0,
              ip: '',
              adapterName: 'Wi-Fi',
              networks: [],
            },
            bluetooth: { supported: false, enabled: false, devices: [] },
          };
          return {
            ...base,
            power: nextPower,
            brightness:
              typeof t.brightness === 'number'
                ? { ...base.brightness, value: Math.max(0, Math.min(100, Math.round(t.brightness))) }
                : base.brightness,
            wifi: t.wifi
              ? {
                  ...base.wifi,
                  enabled: Boolean(t.wifi.enabled),
                  connected: Boolean(t.wifi.connected ?? base.wifi.connected),
                  ssid: String(t.wifi.ssid || ''),
                  signal: Number(t.wifi.signal ?? base.wifi.signal ?? 0) || 0,
                }
              : base.wifi,
          };
        });
      }

      if (
        t.volume &&
        typeof t.volume.level === 'number' &&
        Number.isFinite(t.volume.level) &&
        t.volume.level >= 0 &&
        t.volume.level <= 100
      ) {
        const nextVol = Math.max(0, Math.min(100, Math.round(t.volume.level)));
        const nextMuted = Boolean(t.volume.muted);
        setSystemAudio((prev) => ({
          ...prev,
          volume: nextVol,
          muted: nextMuted,
        }));
        syncExternalVolRef.current(nextVol);
      }
    };

    api.getSystemTelemetry().then(applyTelemetry).catch(() => {});
    const unsubTelemetry = api.onTelemetryUpdate(applyTelemetry);
    return () => {
      disposed = true;
      unsubTelemetry?.();
    };
  }, []);

  useEffect(() => {
    const electron = window.aenzoriaElectron;
    if (!electron?.onGlobalAction) return;
    return electron.onGlobalAction((action) => {
      touchActivity();
      if (action.type === 'open-chat') {
        setNotchVisible(true);
        setExpandedSynced(true);
        updateConfig((prev) => ({ ...prev, last_page: 'chat' }));
        window.setTimeout(() => chatInputRef.current?.focus(), 100);
      } else if (action.type === 'open-ocr') {
        openOcrWithCapture();
      } else if (action.type === 'open-settings') {
        openSettingsTo((action.section as SettingsSectionKey) || 'general');
      } else if (action.type === 'toggle-notch') {
        setNotchVisible(true);
        setExpandedSynced((v) => !v);
      } else if (action.type === 'expand-notch') {
        setNotchVisible(true);
        if (!expandedRef.current) {
          window.aenzoriaElectron?.setWindowFocusable?.(true, true);
          setExpandedSynced(true);
        }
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
    setGoogleAuthError(null);
    try {
      const res = await signInWithGoogleWorkspace();
      setGoogleUser(res.user);
      setGoogleTokenActive(true);
      setGoogleAuthError(null);
      showHud(`Conectado: ${res.user.email || 'Google'}`, undefined, '#34c759');
      await refreshGoogleWorkspaceData();
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
      const cleanMsg = rawMsg.replace(/^DESKTOP_CLIENT_REQUIRED:\s*/i, '');
      setGoogleAuthError(cleanMsg);
      showHud(cleanMsg, undefined, '#ef4444');
      if (
        isElectron &&
        /DESKTOP_CLIENT_REQUIRED|redirect_uri_mismatch|client_secret/i.test(rawMsg)
      ) {
        openSettingsTo('ask');
      }
    }
  }, [isElectron, openSettingsTo, refreshGoogleWorkspaceData, showHud]);

  const handleGoogleLogout = useCallback(async () => {
    await signOutGoogleWorkspace();
    setGoogleUser(null);
    setGoogleTokenActive(false);
    setGoogleAuthError(null);
    setCalendarEvents([]);
    setGmailMessages([]);
    showHud('Cuenta de Google desconectada', undefined, '#9aa0a6');
  }, [showHud]);

  // Persist clipboard history when enabled + real-time PC clipboard watcher
  useEffect(() => {
    saveClipboardHistory(
      clipboardHistory.slice(0, config.clip_limit),
      config.clip_remember
    );
  }, [clipboardHistory, config.clip_limit, config.clip_remember]);

  useEffect(() => {
    if (!config.clip_remember) return;
    const pushClip = (raw: string) => {
      const clean = String(raw || '').trim();
      if (!clean || clean.length > 4000) return;
      setClipboardHistory((prev) =>
        prev[0] === clean
          ? prev
          : [clean, ...prev.filter((x) => x !== clean)].slice(0, config.clip_limit)
      );
    };

    const electron = window.aenzoriaElectron;
    let unsubElectron: (() => void) | undefined;
    if (electron?.onClipboardUpdate) {
      unsubElectron = electron.onClipboardUpdate(pushClip);
      electron
        .getClipboardText?.()
        .then((txt) => {
          if (txt) pushClip(txt);
        })
        .catch(() => {});
    }

    const onDomCopy = () => {
      const sel = window.getSelection()?.toString();
      if (sel) pushClip(sel);
    };
    window.addEventListener('copy', onDomCopy, { passive: true });
    window.addEventListener('cut', onDomCopy, { passive: true });

    return () => {
      unsubElectron?.();
      window.removeEventListener('copy', onDomCopy);
      window.removeEventListener('cut', onDomCopy);
    };
  }, [config.clip_limit, config.clip_remember]);

  // Sleep check & midnight day rollover synced to exact local OS minute boundary
  useEffect(() => {
    const idleMin = (Date.now() - lastActivityRef.current) / 60000;
    if (idleMin >= config.sleep_min) {
      setMascotSleeping(true);
    }
    if (config.water_day && config.water_day !== systemYmd) {
      updateConfig({
        ...config,
        water_day: systemYmd,
        water_ml: 0,
        pomo_focus_min_today: 0,
        pomo_sessions_today: 0,
      });
    }
  }, [clock, systemYmd, config, updateConfig]);

  // Real HUD listeners: browser Caps Lock fallback & Wi-Fi online/offline
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isElectron && e.key === 'CapsLock' && config.hud_capslock) {
        const state = e.getModifierState('CapsLock');
        showHud(`Caps Lock ${state ? 'ON' : 'OFF'}`, undefined, '#7c5cff');
      }
    };
    const onOnline = () => {
      setBrowserOnline(true);
    };
    const onOffline = () => {
      setBrowserOnline(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [config.hud_capslock, config.hud_wifi, config.mascot_mode, isElectron, showHud, triggerMascotBurst]);

  // Battery API (Web & browser fallback + charging/low-battery sync)
  useEffect(() => {
    interface BrowserBatteryManager {
      level: number;
      charging: boolean;
      chargingTime: number;
      dischargingTime: number;
      addEventListener: (ev: string, fn: () => void) => void;
      removeEventListener: (ev: string, fn: () => void) => void;
    }
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<BrowserBatteryManager>;
    };
    if (!nav.getBattery) return;
    let disposed = false;
    let batRef: BrowserBatteryManager | null = null;
    let prevCharging: boolean | null = null;
    let prevPct: number | null = null;

    const handleSync = () => {
      if (disposed || !batRef) return;
      const pct = Math.max(0, Math.min(100, Math.round(batRef.level * 100)));
      const charging = Boolean(batRef.charging);
      const isFull = charging && pct >= 100;
      const powerSnapshot: PowerBatteryInfo = {
        hasBattery: true,
        percent: pct,
        charging,
        pluggedIn: charging,
        activelyCharging: charging && !isFull,
        fullyCharged: isFull,
        batterySaver: !charging && pct <= 20,
        remainingSec:
          !charging &&
          Number.isFinite(batRef.dischargingTime) &&
          batRef.dischargingTime > 0
            ? Math.round(batRef.dischargingTime)
            : -1,
        timeToFullSec:
          charging &&
          Number.isFinite(batRef.chargingTime) &&
          batRef.chargingTime > 0
            ? Math.round(batRef.chargingTime)
            : -1,
        powerMode: !charging && pct <= 20 ? 'Eficiencia energética' : 'Equilibrado',
      };
      setBatteryState(powerSnapshot);
      setBatteryPct(pct);

      if (!isElectron && config.hud_battery) {
        const batMeta = getBatteryVisualMeta(powerSnapshot);
        if (prevCharging !== null && charging !== prevCharging) {
          if (config.mascot_mode === 'auto') {
            triggerMascotBurst('surprised', 2100);
          }
          showHud(
            charging
              ? isFull
                ? `Carga completa · ${pct}%`
                : `Cargando · ${pct}%`
              : `Con batería · ${pct}%`,
            pct,
            batMeta.primaryColor,
            'battery',
            {
              charging: batMeta.isCharging,
              secondaryColor: batMeta.secondaryColor,
              glowColor: batMeta.glowColor,
            }
          );
        } else if (
          !charging &&
          prevPct !== null &&
          ((pct < 15 && prevPct >= 15) || (pct < 30 && prevPct >= 30))
        ) {
          if (config.mascot_mode === 'auto') {
            triggerMascotBurst('surprised', 2400);
          }
          showHud(
            `Batería baja · ${pct}%`,
            pct,
            batMeta.primaryColor,
            'battery',
            {
              charging: false,
              secondaryColor: batMeta.secondaryColor,
              glowColor: batMeta.glowColor,
            }
          );
        }
      }
      prevCharging = charging;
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
        b.addEventListener('chargingtimechange', handleSync);
        b.addEventListener('dischargingtimechange', handleSync);
      })
      .catch(() => {});

    return () => {
      disposed = true;
      if (batRef) {
        batRef.removeEventListener('levelchange', handleSync);
        batRef.removeEventListener('chargingchange', handleSync);
        batRef.removeEventListener('chargingtimechange', handleSync);
        batRef.removeEventListener('dischargingtimechange', handleSync);
      }
    };
  }, [config.hud_battery, config.mascot_mode, isElectron, showHud, triggerMascotBurst]);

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
      if (pomoPhase === 4 && !pomoIsBreak) {
        triggerMascotBurst('crown', 3200);
      } else {
        triggerHappy(2600);
      }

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

  // Water reminder scheduler synced with exact minute clock & configured local window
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
    const [nowH, nowM] = clock24.split(':').map((n) => parseInt(n, 10));
    const nowMin = (Number.isFinite(nowH) ? nowH : systemNow.getHours()) * 60 + (Number.isFinite(nowM) ? nowM : systemNow.getMinutes());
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
  }, [
    clock24,
    systemNow,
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

  // Task reminder check fires on exact :00 minute boundary when pending scheduled tasks exist
  const hasPendingReminders = useMemo(
    () => config.tasks.some((t) => Boolean(t.due && !t.d && !t.n)),
    [config.tasks]
  );

  useEffect(() => {
    if (!hasPendingReminders) return;
    const nowIso = `${systemYmd}T${clock24}`;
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
  }, [
    clock24,
    systemYmd,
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



  const goPage = useCallback(
    (pid: PageId, forcedDir?: 1 | -1) => {
      touchActivity();
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (!notchVisible) setNotchVisible(true);
      if (!expandedRef.current) {
        setExpandedSynced(true);
      }
      if (forcedDir) {
        setPageSlideDir(forcedDir);
      } else {
        const curIdx = enabledPages.indexOf(activePage);
        const nextIdx = enabledPages.indexOf(pid);
        if (curIdx >= 0 && nextIdx >= 0 && curIdx !== nextIdx) {
          setPageSlideDir(nextIdx > curIdx ? 1 : -1);
        }
      }
      const now = Date.now();
      const recent = [...tabSwitchTimestampsRef.current.filter((t) => now - t < 1400), now];
      tabSwitchTimestampsRef.current = recent;
      if (recent.length >= 2 && config.mascot_mode === 'auto' && !player.playing) {
        triggerMascotBurst('run', 1450);
      }
      updateConfig((prev) => {
        const hasEnabled = prev.pages.some((p) => p.id === pid && p.on);
        if (prev.last_page === pid && hasEnabled) return prev;
        return {
          ...prev,
          last_page: pid,
          pages: hasEnabled
            ? prev.pages
            : prev.pages.map((p) => (p.id === pid ? { ...p, on: true } : p)),
        };
      });
    },
    [activePage, config.mascot_mode, enabledPages, notchVisible, player.playing, setExpandedSynced, touchActivity, triggerMascotBurst, updateConfig]
  );

  const handlePrevPage = useCallback(() => {
    const idx = enabledPages.indexOf(activePage);
    const prevIdx = idx <= 0 ? enabledPages.length - 1 : idx - 1;
    goPage(enabledPages[prevIdx] || 'music', -1);
  }, [activePage, enabledPages, goPage]);

  const handleNextPage = useCallback(() => {
    const idx = enabledPages.indexOf(activePage);
    const nextIdx = idx < 0 || idx >= enabledPages.length - 1 ? 0 : idx + 1;
    goPage(enabledPages[nextIdx] || 'music', 1);
  }, [activePage, enabledPages, goPage]);

  useEffect(() => {
    if (!expanded || enabledPages.length <= 1) return;
    if (settingsOpen || ocrOpen || pendingWorkspaceAction || hapticMenuOpen) return;
    const onArrowNav = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl?.getAttribute('role') === 'slider' ||
        isTextEditableElement(activeEl)
      ) {
        return;
      }
      e.preventDefault();
      if (e.key === 'ArrowRight') handleNextPage();
      else handlePrevPage();
    };
    window.addEventListener('keydown', onArrowNav);
    return () => window.removeEventListener('keydown', onArrowNav);
  }, [
    enabledPages.length,
    expanded,
    handleNextPage,
    handlePrevPage,
    hapticMenuOpen,
    ocrOpen,
    pendingWorkspaceAction,
    settingsOpen,
  ]);

  // Water handlers
  const handleDrinkWater = () => {
    touchActivity();
    const today = todayKey();
    const baseMl = config.water_day === today ? config.water_ml : 0;
    const nextMl = baseMl + config.water_bottle_ml;
    const goalMl = Math.max(100, Math.round(config.water_goal_l * 1000));
    updateConfig({ ...config, water_day: today, water_ml: nextMl });
    if (config.mascot_mode === 'auto') {
      triggerMascotBurst(nextMl % 2 === 0 ? 's5_cup_heart' : 's6_bubble_tea', 2200);
    } else {
      triggerHappy(2000);
    }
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

  const handleAddTaskForDate = (raw: string, dateYmd: string) => {
    touchActivity();
    let clean = raw.trim();
    if (!clean) return;
    let timePart = '09:00';
    const m = clean.match(/\s*@\s*(\d{1,2}):(\d{2})\s*$/);
    if (m) {
      const hh = Math.min(23, parseInt(m[1], 10));
      const mm = Math.min(59, parseInt(m[2], 10));
      timePart = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      clean = clean.slice(0, m.index).trim();
    }
    if (!clean) return;
    const nextTask: TaskItem = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      t: clean,
      d: false,
      due: `${dateYmd}T${timePart}`,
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
      const allDone = updated.length > 0 && updated.every((t) => t.d);
      triggerMascotBurst(allDone ? 'crown_glow' : 'celebrate_stars', allDone ? 2800 : 2100);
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
            addedAt: formatSystemClock(),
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

  // Speak helper (Microsoft Edge Neural female voice + Web Speech fallback)
  const speakReply = useCallback(
    (text: string, force = false) => {
      if (!force && !config.speak) return;
      speakNaturalVoice({
        text,
        voice: config.voice_id || 'es-CL-CatalinaNeural',
        rate: '+2%',
        onStart: () => {
          setIsSpeaking(true);
          setMascotState('talk');
        },
        onEnd: () => {
          setIsSpeaking(false);
          setMascotState('idle');
        },
      }).catch(() => {
        setIsSpeaking(false);
        setMascotState('idle');
      });
    },
    [config.speak, config.voice_id]
  );

  const handleStopSpeech = useCallback(() => {
    stopActiveSpeech();
    setIsSpeaking(false);
    setMascotState((prev) => (prev === 'talk' ? 'idle' : prev));
  }, []);

  // Chat send + real Windows 11 Function Calling tools + Google Calendar/Gmail
  const handleSendChat = useCallback(
    async (
      rawText: string,
      attachment: PendingAttachment | null,
      options?: { fromVoice?: boolean }
    ) => {
      touchActivity();
      const shouldSpeak = Boolean(options?.fromVoice || config.speak);
      const userMsg: ChatMessage = {
        id: `msg-${Date.now()}-u`,
        role: 'user',
        text: rawText || (attachment ? `Adjunto: ${attachment.filename}` : ''),
        ts: formatSystemClock(),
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
        stopActiveSpeech();
        setIsSpeaking(false);
        setMessages([
          {
            id: `msg-${Date.now()}-a`,
            role: 'assistant',
            text: 'Chat limpiado.',
            ts: formatSystemClock(),
          },
        ]);
        return;
      }

      if (
        !attachment &&
        (lower === 'hora' || lower === 'qué hora es' || lower === 'que hora es')
      ) {
        const currentNow = new Date();
        const reply = `Son las ${formatSystemClock(currentNow)} del ${currentNow.toLocaleDateString(
          'es-CL'
        )}.`;
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-a`,
            role: 'assistant',
            text: reply,
            ts: formatSystemClock(currentNow),
          },
        ]);
        if (shouldSpeak) speakReply(reply, true);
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
          const msg =
            'Para consultar o enviar correos primero conecta tu cuenta de Google en Ajustes > Ask AENZORIA.';
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-g`,
              role: 'assistant',
              text: msg,
              ts: formatSystemClock(),
            },
          ]);
          if (shouldSpeak) speakReply(msg, true);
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
            { id: `msg-${Date.now()}-gm`, role: 'assistant', text: reply, ts: formatSystemClock() },
          ]);
          if (shouldSpeak) speakReply(reply, true);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Error de Gmail';
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-ge`, role: 'assistant', text: msg, ts: formatSystemClock() },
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
          const msg =
            'Conecta tu cuenta de Google en Ajustes > Ask AENZORIA para leer o crear eventos de Google Calendar.';
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-c`,
              role: 'assistant',
              text: msg,
              ts: formatSystemClock(),
            },
          ]);
          if (shouldSpeak) speakReply(msg, true);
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
            { id: `msg-${Date.now()}-ce`, role: 'assistant', text: reply, ts: formatSystemClock() },
          ]);
          if (shouldSpeak) speakReply(reply, true);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Error de Calendar';
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-ce2`, role: 'assistant', text: msg, ts: formatSystemClock() },
          ]);
        }
        return;
      }

      // Fast-path Spotify OAuth search & play when already connected
      const spotifyCmdMatch = rawText.match(
        /^(?:pon|reproduce|escuchar|toca|busca)\s+(.+?)\s+en\s+spotify\s*$/i
      );
      if (!attachment && spotifyCmdMatch && player.spotifyConnected) {
        const songQuery = spotifyCmdMatch[1].trim();
        try {
          const hit = await searchAndPlaySpotify(songQuery);
          if (hit) {
            player.triggerSpotifyRefresh();
            triggerMascotBurst('music', 2800);
            const reply = `Reproduciendo en Spotify: ${hit.title} — ${hit.artist}`;
            setMessages((prev) => [
              ...prev,
              { id: `msg-${Date.now()}-sp`, role: 'assistant', text: reply, ts: formatSystemClock() },
            ]);
            showHud(`${hit.title} · ${hit.artist}`, undefined, '#1db954');
            if (shouldSpeak) speakReply(reply, true);
            return;
          }
        } catch {
          // fall through to Gemini agent + Windows Spotify URI handler
        }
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
          `Contexto real de hoy (${formatSystemClock()}):`,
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

      const executeAgentUiActions = async (
        actions?: Array<Record<string, unknown>>
      ) => {
        if (!Array.isArray(actions) || actions.length === 0) return;
        for (const act of actions) {
          const type = String(act.type || '');
          if (type === 'spotify_search_play') {
            const q = String(act.query || '').trim();
            if (q && player.spotifyConnected) {
              try {
                const hit = await searchAndPlaySpotify(q);
                if (hit) {
                  player.triggerSpotifyRefresh();
                  triggerMascotBurst('music', 2800);
                  showHud(`${hit.title} · ${hit.artist}`, undefined, '#1db954');
                }
              } catch {
                // Spotify URI fallback was already triggered by main.cjs
              }
            } else {
              triggerMascotBurst('music', 2400);
            }
          } else if (type === 'media_play') {
            if (!player.playing) player.togglePlay();
            triggerMascotBurst('music', 2200);
          } else if (type === 'smtc_control') {
            const cmd = String(act.command || '');
            if (!window.aenzoriaElectron?.smtcControl) {
              if (cmd === 'playPause' || cmd === 'play' || cmd === 'pause') {
                player.togglePlay();
              } else if (cmd === 'next') {
                player.nextTrack();
              } else if (cmd === 'prev') {
                player.prevTrack();
              }
            }
          } else if (type === 'open_url') {
            const url = String(act.url || '');
            if (url && /^https?:\/\//i.test(url) && !window.aenzoriaElectron?.openExternal) {
              const a = document.createElement('a');
              a.href = url;
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
            }
          } else if (type === 'add_task') {
            const title = String(act.title || '').trim();
            const due = String(act.dueOrTime || '').trim();
            const timeSuffix = /^\d{1,2}:\d{2}$/.test(due) ? ` @${due}` : '';
            if (title) {
              handleAddTask(`${title}${timeSuffix}`);
              showHud(`Tarea añadida: ${title}`, undefined, '#22C55E');
            }
          } else if (type === 'toggle_task') {
            const needle = String(act.title || '').trim().toLowerCase();
            if (needle) {
              const match =
                config.tasks.find(
                  (t) => !t.d && t.t.toLowerCase().includes(needle)
                ) ||
                config.tasks.find((t) => t.t.toLowerCase().includes(needle));
              if (match) {
                handleToggleTask(match.id);
                showHud(
                  match.d
                    ? `Tarea reabierta: ${match.t}`
                    : `Tarea completada: ${match.t}`,
                  undefined,
                  '#22C55E'
                );
              }
            }
          } else if (type === 'add_event') {
            const title = String(act.title || '').trim();
            const due = String(act.dueOrTime || '').trim();
            const timeSuffix = /^\d{1,2}:\d{2}$/.test(due) ? ` @${due}` : '';
            if (title) {
              handleAddTask(`${title}${timeSuffix}`);
              showHud(`Agendado: ${title}`, undefined, '#3B82F6');
            }
          } else if (type === 'start_pomodoro') {
            const mins = Number(act.minutes || 0);
            if (Number.isFinite(mins) && mins >= 1 && mins <= 120) {
              updateConfig((prev) => ({ ...prev, pomo_work: Math.round(mins) }));
              setPomoLeft(Math.round(mins) * 60);
            }
            setPomoIsBreak(false);
            setPomoRunning(true);
            showHud('Pomodoro iniciado', undefined, '#FF9F1C');
          } else if (type === 'open_ocr') {
            openOcrWithCapture();
          } else if (type === 'go_page') {
            const p = String(act.page || 'chat') as PageId;
            if (p in PAGES_META) goPage(p);
          }
        }
      };

      // Gemini API Agent Call (IPC on Desktop dev/prod with full Win11 tools, SSE on Web)
      chatAbortRef.current?.abort();
      const abortController = new AbortController();
      chatAbortRef.current = abortController;
      setIsGenerating(true);
      setMascotState('think');
      if (
        config.mascot_mode === 'auto' &&
        config.mascot_react_work &&
        /\b(busca|buscar|investiga|traduc|translate|search|espacio|explora)\b/i.test(lower)
      ) {
        triggerMascotBurst('astronaut', 2600);
      }
      setTypingText(`${config.name} está pensando...`);
      const assistantMsgId = `msg-${Date.now()}-a`;
      let bubbleCreated = false;
      let accumulated = '';
      let streamError = '';
      let returnedActions: Array<Record<string, unknown>> = [];
      let returnedConfirmation: {
        token: string;
        action: string;
        target?: string;
        title: string;
        description: string;
        confirmLabel: string;
      } | null = null;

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
              ts: formatSystemClock(),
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
        const pendingTasks = config.tasks.filter((t) => !t.d);
        const pendingTaskNames = pendingTasks
          .slice(0, 6)
          .map((t) => t.t)
          .join(', ');
        const liveContextParts = [
          `Hora: ${formatSystemClock()}`,
          `Tareas pendientes: ${pendingTasks.length}${pendingTaskNames ? ` (${pendingTaskNames})` : ''}`,
          `Agua: ${(config.water_ml / 1000).toFixed(1)}/${config.water_goal_l.toFixed(1)}L`,
          player.track
            ? `Música (${player.playing ? 'sonando' : 'pausada'}): ${player.track.title} - ${player.track.artist}`
            : null,
          systemHardware?.power?.hasBattery
            ? `Batería: ${systemHardware.power.percent}%`
            : null,
          `Volumen: ${systemAudio.muted ? 'Silenciado' : `${systemAudio.volume}%`}`,
          systemHardware?.brightness?.supported
            ? `Brillo: ${systemHardware.brightness.value}%`
            : null,
        ].filter(Boolean);

        const chatPayload = {
          history: messages
            .filter((m) => m.text.trim())
            .slice(-10)
            .map((m) => ({ role: m.role, text: m.text })),
          message: outgoingMessage,
          tone: config.tone,
          name: config.name,
          extra: config.extra,
          contextNote: liveContextParts.join(' · '),
          spotifyConnected: player.spotifyConnected,
          hasMediaSession: Boolean(
            player.track || player.smtcSpotifyActive || player.smtcChromeActive
          ),
          systemVolume: systemAudio.volume,
          attachment: attachment
            ? {
                filename: attachment.filename,
                mimeType: attachment.mimeType,
                text: attachment.text,
                imageData: attachment.imageData,
              }
            : null,
        };

        if (window.aenzoriaElectron?.aiChatStream) {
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
            if (Array.isArray(res.uiActions)) returnedActions = res.uiActions;
            if (res.pendingConfirmation) returnedConfirmation = res.pendingConfirmation;
          } finally {
            unsub?.();
          }
        } else if (window.aenzoriaElectron?.aiChat) {
          const data = await window.aenzoriaElectron.aiChat(chatPayload);
          if (data.error) streamError = data.error;
          else accumulated = data.reply || '';
          if (Array.isArray(data.uiActions)) returnedActions = data.uiActions;
          if (data.pendingConfirmation) returnedConfirmation = data.pendingConfirmation;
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
                    uiActions?: Array<Record<string, unknown>>;
                  };
                  if (parsed.chunk) {
                    accumulated += parsed.chunk;
                    upsertAssistantBubble(accumulated);
                  } else if (parsed.error) {
                    streamError = parsed.error;
                  }
                  if (Array.isArray(parsed.uiActions)) {
                    returnedActions = parsed.uiActions;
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
                uiActions?: Array<Record<string, unknown>>;
              };
              if (data.error) streamError = data.error;
              else accumulated = data.reply || '';
              if (Array.isArray(data.uiActions)) returnedActions = data.uiActions;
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

        await executeAgentUiActions(returnedActions);

        if (returnedConfirmation) {
          const conf = returnedConfirmation;
          setPendingWorkspaceAction({
            title: conf.title,
            subtitle: 'Confirmación de seguridad · Windows 11',
            description: conf.description,
            confirmLabel: conf.confirmLabel,
            danger: true,
            onConfirm: async () => {
              const res = await window.aenzoriaElectron?.executeConfirmedAction?.(
                conf.token
              );
              const note = res?.ok
                ? res.message || 'Acción ejecutada.'
                : res?.error || 'No se pudo completar la acción.';
              showHud(note, undefined, res?.ok ? '#22C55E' : '#ef4444');
              setMessages((prev) => [
                ...prev,
                {
                  id: `msg-${Date.now()}-conf`,
                  role: 'assistant',
                  text: note,
                  ts: formatSystemClock(),
                },
              ]);
              if (shouldSpeak) speakReply(note, true);
            },
          });
        }

        const finalText =
          accumulated.trim() ||
          streamError ||
          'No pude obtener respuesta del servidor.';
        upsertAssistantBubble(finalText);

        if (accumulated.trim()) {
          if (returnedActions.some((a) => String(a.type).includes('spotify') || String(a.type).includes('media'))) {
            triggerMascotBurst('music', 2500);
          } else if (config.mascot_react_work) {
            triggerMascotBurst('read_idea', 2400);
          } else {
            triggerHappy(1600);
          }
          if (shouldSpeak) speakReply(finalText, true);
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
        if (!(shouldSpeak && accumulated.trim())) {
          setMascotState('idle');
        }
      }
    },
    [
      calendarEvents,
      config.extra,
      config.mascot_mode,
      config.mascot_react_work,
      config.name,
      config.speak,
      config.tasks,
      config.tone,
      config.water_goal_l,
      config.water_ml,
      goPage,
      googleTokenActive,
      handleAddTask,
      messages,
      openOcrWithCapture,
      player,
      showHud,
      speakReply,
      systemAudio.muted,
      systemAudio.volume,
      systemHardware,
      touchActivity,
      triggerHappy,
      triggerMascotBurst,
      updateConfig,
    ]
  );

  const handleStopGeneration = useCallback(() => {
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    stopActiveSpeech();
    setIsSpeaking(false);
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

  // Voice dictation: Web Speech API + MediaRecorder Gemini Transcription Fallback
  const startAudioRecorderDictation = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showHud('Micrófono no disponible en este equipo', undefined, '#f5a623');
      setListening(false);
      setTypingText('');
      setMascotState('idle');
      return;
    }

    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let meterTimer: number | null = null;
    let maxTimer: number | null = null;
    let stopped = false;

    try {
      stopActiveSpeech();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeCandidate = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';
      const recorder = mimeCandidate
        ? new MediaRecorder(stream, { mimeType: mimeCandidate })
        : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];

      const cleanupStreams = () => {
        if (meterTimer !== null) {
          window.clearInterval(meterTimer);
          meterTimer = null;
        }
        if (maxTimer !== null) {
          window.clearTimeout(maxTimer);
          maxTimer = null;
        }
        stream?.getTracks().forEach((t) => t.stop());
        audioCtx?.close().catch(() => {});
      };

      const finishRecording = () => {
        if (stopped) return;
        stopped = true;
        voiceRecAbortRef.current = null;
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            cleanupStreams();
          }
        } else {
          cleanupStreams();
        }
      };

      voiceRecAbortRef.current = finishRecording;
      setListening(true);
      setMascotState('think');
      setTypingText('Escuchando voz');

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        cleanupStreams();
        setListening(false);
        const blob = new Blob(chunks, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size < 600) {
          setTypingText('');
          setMascotState('idle');
          return;
        }
        setTypingText('Transcribiendo');
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const s = String(reader.result || '');
              resolve(s.includes(',') ? s.split(',')[1] : s);
            };
            reader.onerror = () => reject(new Error('No se pudo leer el audio'));
            reader.readAsDataURL(blob);
          });
          let transcript = '';
          if (window.aenzoriaElectron?.aiTranscribe) {
            const res = await window.aenzoriaElectron.aiTranscribe({
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
            });
            transcript = res?.text?.trim() || '';
          } else {
            const r = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: blob.type || 'audio/webm',
              }),
            });
            const data = (await r.json()) as { text?: string };
            transcript = data?.text?.trim() || '';
          }
          if (transcript) {
            goPage('chat');
            handleSendChat(transcript, null, { fromVoice: true });
          } else {
            setTypingText('');
            setMascotState('idle');
          }
        } catch {
          setTypingText('');
          setMascotState('idle');
          showHud('No se pudo transcribir la voz', undefined, '#f5a623');
        }
      };

      // Voice activity auto-stop on silence after speech starts
      try {
        audioCtx = new AudioContext();
        const src = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        let heardSpeech = false;
        let lastLoudAt = Date.now();
        meterTimer = window.setInterval(() => {
          analyser.getByteTimeDomainData(buf);
          let peak = 0;
          for (let i = 0; i < buf.length; i += 1) {
            const d = Math.abs(buf[i] - 128);
            if (d > peak) peak = d;
          }
          if (peak > 10) {
            heardSpeech = true;
            lastLoudAt = Date.now();
          } else if (heardSpeech && Date.now() - lastLoudAt > 1150) {
            finishRecording();
          }
        }, 120);
      } catch {
        // continue with maxTimer only
      }

      maxTimer = window.setTimeout(finishRecording, 8000);
      recorder.start();
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      setListening(false);
      setTypingText('');
      setMascotState('idle');
      showHud('No se pudo acceder al micrófono', undefined, '#f5a623');
    }
  }, [goPage, handleSendChat, showHud]);

  const handleMicClick = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (listening && voiceRecAbortRef.current) {
      voiceRecAbortRef.current();
      return;
    }

    stopActiveSpeech();
    setIsSpeaking(false);

    // En Electron Chromium no dispone del servicio propietario de Google SpeechRecognition:
    // usar captura directa con permisos autoaprobados + Gemini Audio Transcription al instante.
    if (
      window.aenzoriaElectron?.isElectron &&
      typeof navigator.mediaDevices?.getUserMedia === 'function'
    ) {
      startAudioRecorderDictation();
      return;
    }

    const SpeechRec =
      (
        window as unknown as {
          SpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            onresult: (ev: {
              results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
            }) => void;
            onerror: (ev: { error?: string }) => void;
            onend: () => void;
            stop?: () => void;
            start: () => void;
          };
          webkitSpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            onresult: (ev: {
              results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
            }) => void;
            onerror: (ev: { error?: string }) => void;
            onend: () => void;
            stop?: () => void;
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
              results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
            }) => void;
            onerror: (ev: { error?: string }) => void;
            onend: () => void;
            stop?: () => void;
            start: () => void;
          };
        }
      ).webkitSpeechRecognition;

    if (!SpeechRec) {
      startAudioRecorderDictation();
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'es-CL';
      rec.interimResults = true;
      let captured = false;
      let latestTranscript = '';
      let switchedToFallback = false;

      voiceRecAbortRef.current = () => {
        try {
          rec.stop?.();
        } catch {
          // ignore
        }
      };

      setListening(true);
      setMascotState('think');
      setTypingText('Escuchando');
      rec.onresult = (ev) => {
        const resLen = ev.results?.length || 0;
        if (!resLen) return;
        const last = ev.results[resLen - 1];
        const t = last?.[0]?.transcript?.trim() || '';
        if (t) {
          latestTranscript = t;
          setTypingText(`Escuchando: ${t.slice(0, 40)}`);
        }
        if (last?.isFinal && t) {
          captured = true;
          goPage('chat');
          handleSendChat(t, null, { fromVoice: true });
        }
      };
      rec.onerror = (ev) => {
        const errCode = String(ev?.error || '');
        if (
          !captured &&
          (errCode === 'network' || errCode === 'service-not-allowed')
        ) {
          switchedToFallback = true;
          voiceRecAbortRef.current = null;
          startAudioRecorderDictation();
          return;
        }
        setListening(false);
        voiceRecAbortRef.current = null;
        if (!captured) {
          setMascotState('idle');
          setTypingText('');
        }
      };
      rec.onend = () => {
        if (switchedToFallback) return;
        voiceRecAbortRef.current = null;
        setListening(false);
        if (!captured && latestTranscript) {
          captured = true;
          goPage('chat');
          handleSendChat(latestTranscript, null, { fromVoice: true });
          return;
        }
        if (!captured) {
          setTypingText('');
          setMascotState('idle');
        }
      };
      rec.start();
    } catch {
      startAudioRecorderDictation();
    }
  };

  // Compute dynamic compact ring state (syncs with live battery, music, pomo & accent)
  const ringState = useMemo(() => {
    const mode = config.ring_mode;
    const ringAccent = config.accent || '#7c5cff';
    const hasBat = effectivePower ? Boolean(effectivePower.hasBattery) : true;
    const pick = () => {
      if (mode === 'Water') return 'water';
      if (mode === 'To-do') return 'todo';
      if (mode === 'Off') return 'off';
      if (pomoRunning) return 'pomo';
      if (player.playing && player.durationSec > 0) return 'music';
      if (hasBat) return 'battery';
      if (config.water_ml > 0) return 'water';
      if (config.tasks.length > 0) return 'todo';
      return 'battery';
    };
    const kind = pick();
    if (kind === 'music') {
      return {
        value: player.positionSec / Math.max(1, player.durationSec),
        color: ringAccent,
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
        color: ringAccent,
      };
    }
    if (kind === 'water') {
      const goalMl = Math.max(100, Math.round(config.water_goal_l * 1000));
      return {
        value: config.water_ml / goalMl,
        color: ringAccent,
      };
    }
    if (kind === 'todo') {
      const done = config.tasks.filter((t) => t.d).length;
      return {
        value: config.tasks.length ? done / config.tasks.length : 0,
        color: ringAccent,
      };
    }
    if (kind === 'battery') {
      const pct = batteryPct ?? batteryMeta.percent;
      return {
        value: pct / 100,
        color:
          batteryMeta.isPlugged || batteryMeta.isCharging
            ? '#22c55e'
            : pct <= 20
            ? '#ef4444'
            : '#22d3ee',
      };
    }
    return { value: 0, color: ringAccent };
  }, [
    batteryMeta.isCharging,
    batteryMeta.isPlugged,
    batteryMeta.percent,
    batteryPct,
    config.accent,
    config.pomo_break,
    config.pomo_long,
    config.pomo_work,
    config.ring_mode,
    config.tasks,
    config.water_goal_l,
    config.water_ml,
    effectivePower,
    player.durationSec,
    player.playing,
    player.positionSec,
    pomoIsBreak,
    pomoLeft,
    pomoPhase,
    pomoRunning,
  ]);


  // Spontaneous gentle pose rotation during extended idle stillness (time-of-day, weather & fantasy rotation)
  useEffect(() => {
    if (
      config.mascot_mode !== 'auto' ||
      !config.animate ||
      !effectiveNotchVisible ||
      mascotSleeping ||
      nightMode ||
      player.playing ||
      pomoRunning ||
      mascotState !== 'idle' ||
      notchHovered ||
      expanded ||
      mascotBurstPose
    ) {
      return;
    }
    const hr = new Date().getHours();
    const isNightHour = hr >= 21 || hr < 6;
    const isRainy =
      typeof weatherMood.code === 'number' &&
      ((weatherMood.code >= 51 && weatherMood.code <= 67) ||
        (weatherMood.code >= 80 && weatherMood.code <= 99));
    const isCold =
      typeof weatherMood.temp === 'number' && weatherMood.temp <= 12;

    const sequence = isNightHour
      ? [
          's3_sit',
          's6_moon_sleep',
          's4_moon_crescent',
          's5_night_moon',
          's5_cloud_kitten',
          's6_blanket_kitten',
          's4_sunset_city',
          's5_winter_beanie',
        ]
      : isRainy
      ? [
          's3_sit',
          's3_raincoat',
          's6_rain_boba',
          's6_bubble_tea',
          's5_cup_heart',
          's5_wizard',
          's3_butterfly',
          's5_penguin_hug',
        ]
      : isCold
      ? [
          's3_sit',
          's5_winter_beanie',
          's6_winter_scarf',
          's5_cup_heart',
          's6_blanket_kitten',
          's6_bubble_tea',
          's5_penguin_hug',
          's6_dino_pajama',
        ]
      : [
          's3_sit',
          's6_bubble_tea',
          's6_dino_pajama',
          's5_penguin_hug',
          's5_wizard',
          's6_astronaut_rocket',
          's6_ninja_katana',
          's6_superhero',
          's6_flower_crown',
          's3_butterfly',
          's5_yarn',
          's3_box_uwu',
        ];
    let step = 0;
    const id = window.setInterval(() => {
      const stillMs = Date.now() - lastActivityRef.current;
      if (stillMs < 11000) return;
      step = (step + 1) % sequence.length;
      const next = sequence[step];
      setSpontaneousIdlePose(next === 'idle' ? null : next);
    }, 13500);
    return () => window.clearInterval(id);
  }, [
    config.animate,
    config.mascot_mode,
    expanded,
    mascotBurstPose,
    mascotSleeping,
    mascotState,
    nightMode,
    notchHovered,
    effectiveNotchVisible,
    player.playing,
    pomoRunning,
    weatherMood.code,
    weatherMood.temp,
  ]);

  // Smart Auto / Fixed Mascot Pose Resolver across all 139 official poses
  const resolvedMascotPose = useMemo(() => {
    if (mascotBurstPose) return mascotBurstPose;
    if (config.mascot_mode === 'fixed') {
      return config.mascot_fixed_pose || 'idle';
    }
    const hour = systemNow.getHours();
    const isNightHour = hour >= 22 || hour < 6;
    const isRainyWeather =
      typeof weatherMood.code === 'number' &&
      ((weatherMood.code >= 51 && weatherMood.code <= 67) ||
        (weatherMood.code >= 80 && weatherMood.code <= 99));
    const isColdWeather =
      typeof weatherMood.temp === 'number' && weatherMood.temp <= 11;

    if (config.mascot_react_music && player.playing) {
      if (activePage === 'music' && expanded) {
        return hour % 2 === 0 ? 's5_dj' : 's6_dj_sit';
      }
      return hour % 2 === 0 ? 's3_music' : 's4_music_side';
    }
    if (config.mascot_react_work && systemHardware?.chrome?.fullscreen) {
      return expanded ? 's5_gamer_focus' : 's3_vr_holo';
    }
    if (nightMode) {
      if (activePage === 'rest') return 's6_moon_sleep';
      return expanded ? 's4_moon_crescent' : 's5_night_moon';
    }
    if (config.mascot_react_sleep && mascotSleeping) {
      return isNightHour ? 's6_moon_sleep' : 's5_cloud_kitten';
    }
    if (config.mascot_react_sleep && activePage === 'rest') {
      if (restBreakActive) return 's3_yawn_stretch';
      return isNightHour ? 's6_blanket_kitten' : 's4_hoodie_dark';
    }
    if (config.mascot_react_work && translateActive) {
      return 's6_astronaut_rocket';
    }
    if (config.mascot_react_work && mascotState === 'think') {
      return 's4_curious';
    }
    if (
      config.mascot_react_work &&
      (restBreakActive || (pomoRunning && (pomoIsBreak || pomoPhase === 'long')))
    ) {
      if (restBreakActive) return 's3_yawn_stretch';
      return pomoPhase === 'long' ? 's6_lying_happy' : 's5_cup_heart';
    }
    const lowBattery =
      (systemHardware?.power?.hasBattery &&
        !systemHardware.power.pluggedIn &&
        systemHardware.power.percent <= 20) ||
      (batteryState?.hasBattery &&
        !batteryState?.pluggedIn &&
        batteryState?.percent <= 20);
    const wifiDisconnected =
      !browserOnline ||
      (systemHardware?.wifi ? !systemHardware.wifi.connected : false);
    if (lowBattery || wifiDisconnected) {
      return 'sad';
    }
    if (
      config.mascot_react_work &&
      (activePage === 'chat' ||
        activePage === 'tasks' ||
        activePage === 'pomo' ||
        pomoRunning ||
        textInputFocused)
    ) {
      if (activePage === 'chat') {
        return textInputFocused ? 's5_mecha' : 'hacker';
      }
      if (activePage === 'tasks') {
        return 's6_magic_book';
      }
      if (activePage === 'pomo' || pomoRunning) {
        return 's5_read_idea';
      }
      return 's4_laptop_idea';
    }
    if (isRainyWeather && !expanded && !notchHovered) {
      return hour % 2 === 0 ? 's3_raincoat' : 's6_rain_boba';
    }
    if (isColdWeather && !expanded && !notchHovered) {
      return hour % 2 === 0 ? 's5_winter_beanie' : 's6_winter_scarf';
    }
    if (!expanded && config.mascot_react_hover && notchHovered) {
      return 's3_box_uwu';
    }
    if (!expanded && minimalCompact) {
      return 's5_peek_cute';
    }
    if (spontaneousIdlePose) {
      return spontaneousIdlePose;
    }
    if (isNightHour) {
      return 's5_hoodie_think';
    }
    return 's3_sit';
  }, [
    activePage,
    batteryState?.hasBattery,
    batteryState?.percent,
    batteryState?.pluggedIn,
    browserOnline,
    config.mascot_fixed_pose,
    config.mascot_mode,
    config.mascot_react_hover,
    config.mascot_react_music,
    config.mascot_react_sleep,
    config.mascot_react_work,
    expanded,
    mascotBurstPose,
    mascotSleeping,
    mascotState,
    minimalCompact,
    nightMode,
    notchHovered,
    player.playing,
    pomoIsBreak,
    pomoPhase,
    pomoRunning,
    restBreakActive,
    spontaneousIdlePose,
    systemHardware?.chrome?.fullscreen,
    systemHardware?.power?.hasBattery,
    systemHardware?.power?.percent,
    systemHardware?.power?.pluggedIn,
    systemHardware?.wifi,
    systemNow,
    textInputFocused,
    translateActive,
    weatherMood.code,
    weatherMood.temp,
  ]);

  useEffect(() => {
    if (!isProtectedForeground) return;
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (isElectron && !expandedRef.current && !notchHoveredRef.current) {
      window.aenzoriaElectron?.setIgnoreMouseEvents(true, true);
    }
  }, [isElectron, isProtectedForeground]);

  // Hover enter/leave on Notch (requires >= 220ms inside compact capsule; disabled when Chrome/Spotify/external window is maximized at top)
  const topWindowBlockedRef = useRef(false);
  topWindowBlockedRef.current = Boolean(
    isProtectedForeground ||
      systemHardware?.chrome?.maximized ||
      systemHardware?.chrome?.fullscreen ||
      systemHardware?.chrome?.focused
  );

  const handleNotchMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!expanded && !isPointInsideNotchCard(e.clientX, e.clientY, 0)) return;
    notchHoveredRef.current = true;
    setNotchHovered(true);
    touchActivity();
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (
      config.mascot_mode === 'auto' &&
      config.mascot_react_hover &&
      !(config.mascot_react_music && player.playing)
    ) {
      const hoverGreetings = [
        'wave',
        's3_wave',
        'wink_heart',
        's4_wink_patita',
        'hoodie_wave',
        's5_penguin_hug',
        's6_bubble_tea',
        'box_surprise',
      ];
      const greetPose = hoverGreetings[hoverPoseAltRef.current % hoverGreetings.length];
      hoverPoseAltRef.current += 1;
      triggerMascotBurst(greetPose, 2400);
    }
    // En Electron el motor de Cursor Hit-Test (60 ms) en electron/main.cjs controla apertura/cierre
    if (isElectron) return;
    const hoverSuppressed = Date.now() < suppressHoverOpenUntilRef.current;
    if (
      config.open_mode === 'Hover' &&
      !expanded &&
      !topWindowBlockedRef.current &&
      !hoverSuppressed
    ) {
      if (hoverTimerRef.current) {
        window.clearTimeout(hoverTimerRef.current);
      }
      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        if (
          notchHoveredRef.current &&
          !topWindowBlockedRef.current &&
          Date.now() >= suppressHoverOpenUntilRef.current
        ) {
          setExpandedSynced(true);
        }
      }, 140);
    }
  };

  const handleNotchMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isElectron) return;
    if (!expanded && hoverTimerRef.current && !isPointInsideNotchCard(e.clientX, e.clientY)) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
      notchHoveredRef.current = false;
      setNotchHovered(false);
    }
  };

  const handleNotchMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPointerInteractingRef.current && e.buttons !== 0) return;
    isPointerInteractingRef.current = false;
    if (isElectron) {
      notchHoveredRef.current = false;
      setNotchHovered(false);
      return;
    }
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (
      expandedRef.current &&
      isPointInsideNotchCard(e.clientX, e.clientY, 18)
    ) {
      return;
    }
    notchHoveredRef.current = false;
    setNotchHovered(false);
    if (
      config.open_mode === 'Hover' &&
      config.auto_close &&
      expanded &&
      !pinnedOpen &&
      !settingsOpen &&
      !ocrOpen &&
      !pendingWorkspaceAction &&
      !isTextEditableElement(document.activeElement)
    ) {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        if (
          config.open_mode === 'Hover' &&
          config.auto_close &&
          !pinnedOpenRef.current &&
          !isPointerInteractingRef.current &&
          !notchHoveredRef.current
        ) {
          setExpandedSynced(false);
        }
      }, 220);
    }
  };

  const handleNotchWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (!expanded || enabledPages.length <= 1) return;
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('input[type="range"], [role="slider"]')) return;

      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      const now = Date.now();
      if (now - wheelNavCooldownRef.current < 240) return;

      if (absX >= 8 && absX >= absY) {
        wheelNavCooldownRef.current = now;
        if (e.deltaX > 0) handleNextPage();
        else handlePrevPage();
        return;
      }

      if (absY >= 10) {
        let cur: HTMLElement | null = targetEl;
        while (cur && cur !== e.currentTarget) {
          const style = window.getComputedStyle(cur);
          const scrollableY =
            (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
            cur.scrollHeight > cur.clientHeight + 2;
          if (scrollableY) return;
          cur = cur.parentElement;
        }
        wheelNavCooldownRef.current = now;
        if (e.deltaY > 0) handleNextPage();
        else handlePrevPage();
      }
    },
    [enabledPages.length, expanded, handleNextPage, handlePrevPage]
  );

  const alignmentClass =
    config.pos === 'Izquierda'
      ? 'justify-start pl-3'
      : config.pos === 'Derecha'
      ? 'justify-end pr-3'
      : 'justify-center';

  const targetWidth = expanded
    ? isElectron
      ? expandedTargetWidth
      : Math.min(expandedTargetWidth, Math.max(360, viewportWidth - 16))
    : compactTargetWidth;
  const targetHeight = expanded ? expandedTargetHeight : compactTargetHeight;

  const isFastAnim = config.anim_speed === 'Fast';
  const notchSpring = useMemo(
    () =>
      isFastAnim
        ? {
            type: 'spring' as const,
            stiffness: 580,
            damping: 32,
            mass: 0.56,
          }
        : {
            type: 'spring' as const,
            stiffness: 430,
            damping: 28,
            mass: 0.72,
          },
    [isFastAnim]
  );

  const pageVariants = useMemo(
    () => ({
      enter: (dir: number) => ({ opacity: 0, x: dir * 18, scale: 0.985 }),
      center: {
        opacity: 1,
        x: 0,
        scale: 1,
        transition: {
          duration: isFastAnim ? 0.14 : 0.2,
          ease: [0.22, 1, 0.36, 1] as const,
        },
      },
      exit: (dir: number) => ({
        opacity: 0,
        x: dir * -14,
        scale: 0.985,
        transition: { duration: 0.11, ease: 'easeOut' as const },
      }),
    }),
    [isFastAnim]
  );

  const minimalHide =
    config.minimal && !player.playing && !pomoRunning && !expanded;

  const pomoTotalSec =
    (pomoPhase === 'long'
      ? config.pomo_long
      : pomoIsBreak
      ? config.pomo_break
      : config.pomo_work) * 60;

  const surfaceTheme =
    config.surface_theme || (config.glass ? 'midnight' : 'obsidian');
  const cornerRoundness = config.corner_roundness || 'normal';
  const clampedNotchAlpha =
    Math.max(75, Math.min(100, config.opacity ?? 100)) / 100;
  const isClassicAttached =
    config.style === 'Classic' && (config.offset_y ?? 0) === 0;
  const expandedRadiusPx =
    cornerRoundness === 'compact'
      ? 22
      : cornerRoundness === 'ultra'
      ? 34
      : 28;
  const compactFloatingRadiusPx =
    cornerRoundness === 'compact' ? 14 : 9999;
  const compactClassicBottomRadiusPx =
    cornerRoundness === 'compact'
      ? 11
      : cornerRoundness === 'ultra'
      ? 20
      : 15;
  const glowBorderOn = config.notch_glow_border ?? true;
  const shadowOn = config.notch_shadow ?? false;
  const adaptivePlaying = surfaceTheme === 'adaptive' && Boolean(player.track);
  const notchBgColor = !expanded
    ? '#0A0A0D'
    : surfaceTheme === 'obsidian'
    ? '#050508'
    : surfaceTheme === 'adaptive'
    ? 'rgba(8, 8, 12, 0.94)'
    : 'rgba(10, 10, 15, 0.92)';
  const notchBgImage = !expanded
    ? 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0) 55%)'
    : adaptivePlaying
    ? `linear-gradient(165deg, rgba(255,255,255,0.065) 0%, rgba(255,255,255,0) 36%), radial-gradient(circle at 18% 22%, ${ambientColors.primary}26, transparent 56%), radial-gradient(circle at 82% 82%, ${ambientColors.secondary}1c, transparent 56%)`
    : 'linear-gradient(165deg, rgba(255,255,255,0.055) 0%, rgba(255,255,255,0.01) 42%, rgba(255,255,255,0.025) 100%)';
  const notchBorderColor = isClassicAttached && surfaceTheme === 'obsidian'
    ? 'transparent'
    : !expanded
    ? 'rgba(255, 255, 255, 0.12)'
    : adaptivePlaying && glowBorderOn
    ? `${ambientColors.primary}66`
    : 'rgba(255, 255, 255, 0.14)';
  const notchShadowValue =
    isElectron || (!shadowOn && !expanded)
      ? expanded
        ? 'inset 0 1px 0 rgba(255, 255, 255, 0.12), inset 0 -1px 0 rgba(255, 255, 255, 0.04)'
        : 'inset 0 1px 0 rgba(255, 255, 255, 0.1)'
      : expanded
      ? '0 26px 58px -14px rgba(0, 0, 0, 0.92), inset 0 1px 0 rgba(255, 255, 255, 0.16), inset 0 -1px 0 rgba(255, 255, 255, 0.04)'
      : '0 8px 20px -6px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.14)';

  return (
    <div
      className={`min-h-screen w-full relative flex flex-col overflow-hidden text-zinc-100 ${
        hasElectronAPI ? 'bg-transparent' : 'bg-[#07070b]'
      }`}
      style={
        hasElectronAPI
          ? { background: 'transparent', backgroundColor: 'transparent' }
          : undefined
      }
    >
      {/* Floating Dynamic Island Notch Container (pointer-events-none wrapper, respects visibility modes) */}
      {effectiveNotchVisible && (
        <div
          data-native-bounds={nativeBoundsExpanded ? 'expanded' : 'compact'}
          style={{
            marginTop: isElectron ? 0 : `${config.offset_y ?? 0}px`,
          }}
          className={`sticky top-0 z-40 w-full flex flex-col items-center pointer-events-none ${
            !isClassicAttached && (expanded || nativeBoundsExpanded)
              ? 'pt-2'
              : config.style === 'Floating'
              ? 'pt-1.5'
              : ''
          }`}
        >
          <div className={`w-full flex ${alignmentClass} pointer-events-none`}>
          <div className="relative inline-flex items-start pointer-events-none">
            {isClassicAttached && (
              <svg
                viewBox="0 0 10 10"
                className={`${
                  expanded ? 'w-[18px] h-[18px]' : 'w-[10px] h-[10px]'
                } shrink-0 pointer-events-none -mr-[0.5px] transition-all duration-200`}
                aria-hidden="true"
              >
                <path
                  d="M 0 0 L 10 0 L 10 10 C 10 3.5 6.5 0 0 0 Z"
                  fill={notchBgColor}
                />
              </svg>
            )}
          <motion.div
            ref={notchCardRef}
            onMouseEnter={handleNotchMouseEnter}
            onMouseMove={handleNotchMouseMove}
            onMouseLeave={handleNotchMouseLeave}
            onContextMenu={(e) => {
              if (!expanded) {
                e.preventDefault();
                setHapticMenuOpen((v) => !v);
              }
            }}
            onPointerDownCapture={(e) => {
              isPointerInteractingRef.current = true;
              touchActivity();
              if (closeTimerRef.current) {
                window.clearTimeout(closeTimerRef.current);
                closeTimerRef.current = null;
              }
              if (e.pointerType === 'touch' || e.pointerType === 'pen') {
                window.aenzoriaElectron?.setTouchActive?.(true);
              }
              if (
                isElectron &&
                !settingsOpen &&
                !ocrOpen &&
                !pendingWorkspaceAction
              ) {
                window.aenzoriaElectron?.setIgnoreMouseEvents(false, true, true);
              }
            }}
            onPointerDown={(e) => {
              const targetEl = e.target as HTMLElement | null;
              const isTouchPtr =
                e.pointerType === 'touch' || e.pointerType === 'pen';
              const startedInSliderOrInput = Boolean(
                targetEl?.closest(
                  'input, textarea, select, [role="slider"], .touch-slider'
                )
              );
              const startedInButton = Boolean(targetEl?.closest('button, a'));
              if (gestureRef.current?.longPressTimer) {
                window.clearTimeout(gestureRef.current.longPressTimer);
              }
              const startedInCompact = !expandedRef.current;
              let longPressTimer: number | null = null;
              if (startedInCompact && e.button <= 0) {
                setDragBounce({ x: 0, y: 0, scale: 0.96 });
                longPressTimer = window.setTimeout(() => {
                  if (gestureRef.current) {
                    gestureRef.current.longPressFired = true;
                    gestureRef.current.longPressTimer = null;
                  }
                  setDragBounce({ x: 0, y: 2, scale: 1.045 });
                  window.setTimeout(
                    () => setDragBounce({ x: 0, y: 0, scale: 1 }),
                    160
                  );
                  playChime(config.sounds, 'click');
                  setHapticMenuOpen(true);
                }, 380);
              }
              gestureRef.current = {
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                startTime: Date.now(),
                isTouch: isTouchPtr,
                startedInCompact,
                startedInInteractive: startedInSliderOrInput || startedInButton,
                startedInSliderOrInput,
                swipeAxis: null,
                longPressTimer,
                longPressFired: false,
                swiped: false,
              };
            }}
            onPointerMove={(e) => {
              const g = gestureRef.current;
              if (!g || g.pointerId !== e.pointerId) return;
              const dx = e.clientX - g.startX;
              const dy = e.clientY - g.startY;
              if (
                g.longPressTimer &&
                (Math.abs(dx) > 10 || Math.abs(dy) > 10)
              ) {
                window.clearTimeout(g.longPressTimer);
                g.longPressTimer = null;
                if (g.startedInCompact) {
                  setDragBounce({ x: 0, y: 0, scale: 1 });
                }
              }
              if (g.startedInInteractive || g.startedInSliderOrInput || g.longPressFired) return;
              if (expandedRef.current && !g.swiped) {
                const targetEl = e.target as HTMLElement | null;
                const scrollParent = targetEl?.closest('.ios-scroll-area') as
                  | HTMLElement
                  | null;
                const scrollAtTop = !scrollParent || scrollParent.scrollTop <= 2;

                if (!g.swipeAxis) {
                  if (Math.abs(dx) >= 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
                    g.swipeAxis = 'x';
                  } else if (
                    scrollAtTop &&
                    dy <= -10 &&
                    Math.abs(dy) > Math.abs(dx) * 1.15
                  ) {
                    g.swipeAxis = 'y';
                  }
                }

                if (g.swipeAxis === 'x') {
                  const activeIdx = enabledPages.indexOf(activePage);
                  const atStartEdge = dx > 0 && activeIdx <= 0;
                  const atEndEdge =
                    dx < 0 &&
                    (activeIdx === -1 || activeIdx >= enabledPages.length - 1);
                  const isEdgeRubber =
                    enabledPages.length <= 1 || atStartEdge || atEndEdge;
                  const nextX = isEdgeRubber
                    ? Math.sign(dx) *
                      Math.min(42, Math.pow(Math.abs(dx), 0.72) * 1.08)
                    : Math.max(-145, Math.min(145, dx * 0.85));
                  setPageSwipeX(nextX);
                  setDragBounce({
                    x: Math.max(-7, Math.min(7, nextX * 0.055)),
                    y: 0,
                    scale: 1,
                  });
                } else if (g.swipeAxis === 'y' && scrollAtTop) {
                  const pullY = Math.max(-44, Math.min(6, dy * 0.52));
                  setDragBounce({
                    x: 0,
                    y: pullY,
                    scale: Math.max(0.96, 1 + Math.min(0, pullY) * 0.0008),
                  });
                  if (dy <= -56) {
                    g.swiped = true;
                    setPageSwipeX(0);
                    setDragBounce({ x: 0, y: 0, scale: 1 });
                    setPinnedOpen(false);
                    setExpandedSynced(false);
                  }
                }
              }
            }}
            onPointerUp={(e) => {
              const g = gestureRef.current;
              gestureRef.current = null;
              if (g?.longPressTimer) {
                window.clearTimeout(g.longPressTimer);
              }
              if (g?.isTouch) {
                window.setTimeout(() => {
                  window.aenzoriaElectron?.setTouchActive?.(false);
                }, 260);
              }

              const dx = g ? e.clientX - g.startX : 0;
              const dy = g ? e.clientY - g.startY : 0;
              const dt = g ? Math.max(16, Date.now() - g.startTime) : 200;

              if (g && g.pointerId === e.pointerId && !g.swiped && !g.longPressFired) {
                if (g.swipeAxis === 'x' && enabledPages.length > 1) {
                  const activeIdx = enabledPages.indexOf(activePage);
                  const canGoNext = dx < 0 && activeIdx >= 0 && activeIdx < enabledPages.length - 1;
                  const canGoPrev = dx > 0 && activeIdx > 0;
                  const velX = Math.abs(dx) / dt;
                  if (
                    (Math.abs(dx) >= 44 || (velX >= 0.42 && Math.abs(dx) >= 22)) &&
                    (canGoNext || canGoPrev)
                  ) {
                    if (dx < 0) handleNextPage();
                    else handlePrevPage();
                  }
                } else if (g.swipeAxis === 'y' && (dy <= -28 || (dy <= -16 && Math.abs(dy) / dt >= 0.45))) {
                  setPinnedOpen(false);
                  setExpandedSynced(false);
                  playChime(config.sounds, 'click');
                }
              }

              setPageSwipeX(0);
              setDragBounce({ x: 0, y: 0, scale: 1 });

              if (!g || g.pointerId !== e.pointerId) return;
              if (g.longPressFired || g.swiped || g.swipeAxis) return;
              if (
                g.startedInCompact &&
                Math.abs(dx) <= 10 &&
                Math.abs(dy) <= 10 &&
                e.button <= 0
              ) {
                if (hapticMenuOpen) {
                  setHapticMenuOpen(false);
                  return;
                }
                tapHandledAtRef.current = Date.now();
                if (hoverTimerRef.current) {
                  window.clearTimeout(hoverTimerRef.current);
                  hoverTimerRef.current = null;
                }
                if (closeTimerRef.current) {
                  window.clearTimeout(closeTimerRef.current);
                  closeTimerRef.current = null;
                }
                if (
                  config.mascot_mode === 'auto' &&
                  config.mascot_react_hover &&
                  !(config.mascot_react_music && player.playing)
                ) {
                  triggerMascotBurst('wave', 2200);
                }
                window.aenzoriaElectron?.setWindowFocusable?.(true, true);
                setExpandedSynced(true);
              }
            }}
            onPointerCancel={() => {
              const g = gestureRef.current;
              gestureRef.current = null;
              setPageSwipeX(0);
              setDragBounce({ x: 0, y: 0, scale: 1 });
              if (g?.longPressTimer) {
                window.clearTimeout(g.longPressTimer);
              }
              window.setTimeout(() => {
                window.aenzoriaElectron?.setTouchActive?.(false);
              }, 200);
            }}
            onClickCapture={() => {
              touchActivity();
              if (closeTimerRef.current) {
                window.clearTimeout(closeTimerRef.current);
                closeTimerRef.current = null;
              }
            }}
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
              x: dragBounce.x,
              y: dragBounce.y,
              scale: dragBounce.scale,
              borderTopLeftRadius:
                isClassicAttached
                  ? 0
                  : expanded
                  ? expandedRadiusPx
                  : compactFloatingRadiusPx,
              borderTopRightRadius:
                isClassicAttached
                  ? 0
                  : expanded
                  ? expandedRadiusPx
                  : compactFloatingRadiusPx,
              borderBottomLeftRadius:
                !expanded && isClassicAttached
                  ? compactClassicBottomRadiusPx
                  : expanded
                  ? expandedRadiusPx
                  : compactFloatingRadiusPx,
              borderBottomRightRadius:
                !expanded && isClassicAttached
                  ? compactClassicBottomRadiusPx
                  : expanded
                  ? expandedRadiusPx
                  : compactFloatingRadiusPx,
            }}
            transition={notchSpring}
            onAnimationStart={() => setIsMorphing(true)}
            onAnimationComplete={() => {
              setIsMorphing(false);
              syncCardRectToElectron();
              if (!expandedRef.current) {
                if (collapseBoundsTimerRef.current) {
                  window.clearTimeout(collapseBoundsTimerRef.current);
                  collapseBoundsTimerRef.current = null;
                }
                setNativeBoundsExpanded(false);
                syncNativeBounds(false);
                if (
                  isElectron &&
                  !hapticMenuOpen &&
                  !settingsOpen &&
                  !ocrOpen &&
                  !pendingWorkspaceAction
                ) {
                  window.aenzoriaElectron?.setWindowFocusable?.(false);
                  if (!notchCardRef.current?.matches(':hover')) {
                    window.aenzoriaElectron?.setIgnoreMouseEvents(true, true);
                  }
                }
                window.aenzoriaElectron?.trimMemory?.();
              }
            }}
            className={`aenzoria-interactive pointer-events-auto overflow-hidden ${
              expanded ? 'backdrop-blur-2xl' : ''
            } border`}
            style={{
              transformOrigin: 'top center',
              willChange: isMorphing
                ? 'width, height, border-radius, transform'
                : 'transform',
              backgroundColor: notchBgColor,
              backgroundImage: notchBgImage,
              borderColor: notchBorderColor,
              borderTopWidth: isClassicAttached ? 0 : 1,
              borderWidth: isClassicAttached && surfaceTheme === 'obsidian' ? 0 : undefined,
              boxShadow: notchShadowValue,
            }}
          >
            <div className="relative w-full h-full">
              <AnimatePresence mode="wait" initial={false}>
                {!expanded ? (
                  <motion.div
                    key="notch-compact"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{
                      opacity: 1,
                      scale: 1,
                      transition: {
                        duration: isFastAnim ? 0.1 : 0.14,
                        ease: [0.32, 0.72, 0, 1],
                      },
                    }}
                    exit={{
                      opacity: 0,
                      scale: 0.96,
                      transition: { duration: 0.06, ease: 'easeOut' },
                    }}
                    onClick={() => {
                      if (Date.now() - tapHandledAtRef.current < 350) return;
                      if (hapticMenuOpen) {
                        setHapticMenuOpen(false);
                        return;
                      }
                      if (hoverTimerRef.current) {
                        window.clearTimeout(hoverTimerRef.current);
                        hoverTimerRef.current = null;
                      }
                      if (closeTimerRef.current) {
                        window.clearTimeout(closeTimerRef.current);
                        closeTimerRef.current = null;
                      }
                      if (
                        config.mascot_mode === 'auto' &&
                        config.mascot_react_hover &&
                        !(config.mascot_react_music && player.playing)
                      ) {
                        triggerMascotBurst('wave', 2200);
                      }
                      window.aenzoriaElectron?.setWindowFocusable?.(true, true);
                      setExpandedSynced(true);
                    }}
                    style={{
                      transformOrigin: 'top center',
                    }}
                    className="relative w-full h-full flex items-center justify-between px-2 cursor-pointer select-none overflow-hidden"
                  >
                {(player.playing || pomoRunning) && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full opacity-90 transition-opacity duration-300"
                    style={{
                      background: player.playing
                        ? `radial-gradient(circle at 12% 50%, ${ambientColors.primary}44 0%, transparent 46%), radial-gradient(circle at 88% 50%, ${ambientColors.secondary || '#22c55e'}36 0%, transparent 46%)`
                        : 'radial-gradient(circle at 88% 50%, rgba(34,197,94,0.28) 0%, transparent 46%)',
                    }}
                  />
                )}

                {isProtectedForeground && !expanded ? (
                  <div className="relative z-10 w-full flex items-center justify-between gap-1 overflow-visible">
                    <div
                      className={`shrink-0 flex items-center justify-start gap-1 ${
                        showCompactMusicPlayer && config.show_mascot ? 'w-[34px]' : 'w-[22px]'
                      }`}
                    >
                      {showCompactMusicPlayer ? (
                        config.show_mascot ? (
                          <>
                            <AenzoriaMascot
                              size={18}
                              pose={player.playing ? 's3_music' : resolvedMascotPose}
                              customPoses={config.mascot_custom_poses}
                              animate={(config.mascot_breathing || player.playing) && config.animate}
                              musicPlaying={player.playing}
                              musicColor={ambientColors.primary}
                              talking={mascotState === 'talk' || isGenerating}
                              eyesFollow={config.eyes_follow}
                              accent={config.accent}
                              compactEyes
                              paused={!effectiveNotchVisible}
                              powerSaver={isLowBatteryPowerSaver}
                              onPet={handlePetMascot}
                            />
                            <div
                              className="w-[15px] h-[15px] rounded-[4px] overflow-hidden shrink-0 flex items-center justify-center bg-[#171822] ring-1 ring-white/20"
                              style={{
                                boxShadow: player.playing
                                  ? `0 0 8px -1px ${ambientColors.primary}88`
                                  : undefined,
                              }}
                            >
                              {player.track?.artworkUrl ? (
                                <img
                                  src={player.track.artworkUrl}
                                  alt={player.track.title}
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Music2
                                  className="w-2.5 h-2.5"
                                  style={{ color: ambientColors.primary }}
                                />
                              )}
                            </div>
                          </>
                        ) : (
                          <div
                            className="w-[17px] h-[17px] rounded-[5px] overflow-hidden shrink-0 flex items-center justify-center bg-[#171822] ring-1 ring-white/15"
                            style={{
                              boxShadow: player.playing
                                ? `0 0 10px -2px ${ambientColors.primary}88`
                                : undefined,
                            }}
                          >
                            {player.track?.artworkUrl ? (
                              <img
                                src={player.track.artworkUrl}
                                alt={player.track.title}
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Music2
                                className="w-2.5 h-2.5"
                                style={{ color: ambientColors.primary }}
                              />
                            )}
                          </div>
                        )
                      ) : (
                        config.show_mascot && (
                          <AenzoriaMascot
                            size={18}
                            pose={resolvedMascotPose}
                            customPoses={config.mascot_custom_poses}
                            animate={(config.mascot_breathing || player.playing) && config.animate}
                            musicPlaying={player.playing}
                            musicColor={ambientColors.primary}
                            talking={mascotState === 'talk' || isGenerating}
                            eyesFollow={config.eyes_follow}
                            accent={config.accent}
                            compactEyes
                            paused={!effectiveNotchVisible}
                            powerSaver={isLowBatteryPowerSaver}
                            onPet={handlePetMascot}
                          />
                        )
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex items-center justify-center gap-1">
                      {config.show_clock && (
                        <span className="text-[11.5px] font-display font-bold text-white leading-none tracking-tight tabular-nums whitespace-nowrap shrink-0">
                          {clock}
                        </span>
                      )}
                      {(pomoRunning || restBreakActive) && (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full text-[8.5px] font-display font-bold tabular-nums leading-none border"
                          style={{
                            color: restBreakActive || pomoIsBreak ? '#d8b4fe' : '#ffb84d',
                            backgroundColor:
                              restBreakActive || pomoIsBreak
                                ? 'rgba(168, 85, 247, 0.2)'
                                : 'rgba(255, 149, 0, 0.2)',
                            borderColor:
                              restBreakActive || pomoIsBreak
                                ? 'rgba(168, 85, 247, 0.42)'
                                : 'rgba(255, 149, 0, 0.42)',
                          }}
                        >
                          {restBreakActive
                            ? `${restBreakLeft}s`
                            : `${String(Math.floor(pomoLeft / 60)).padStart(2, '0')}:${String(
                                pomoLeft % 60
                              ).padStart(2, '0')}`}
                        </span>
                      )}
                    </div>

                    <div
                      className={`shrink-0 flex items-center justify-end ${
                        showCompactMusicPlayer && config.show_mascot ? 'w-[34px]' : 'w-[22px]'
                      }`}
                    >
                      {showCompactMusicPlayer ? (
                        <AudioVisualizer
                          isPlaying={player.playing}
                          color="#ffffff"
                          secondaryColor="#ffffff"
                          volume={systemAudio.muted ? 0 : systemAudio.volume}
                          muted={systemAudio.muted}
                          size="header"
                          tintMode="white"
                        />
                      ) : config.ring_mode !== 'Off' ? (
                        <BatteryRing
                          compactBadge
                          percent={batteryPct ?? batteryMeta.percent}
                          charging={batteryMeta.isPlugged || batteryMeta.isCharging}
                          primaryColor={batteryMeta.primaryColor}
                          secondaryColor={batteryMeta.secondaryColor}
                          glowColor={batteryMeta.glowColor}
                          size={18}
                          strokeWidth={2.0}
                          reduceMotion={isLowBatteryPowerSaver}
                        />
                      ) : null}
                    </div>
                  </div>
                ) : minimalHide ? (
                  <div className="relative z-10 w-full flex items-center justify-center overflow-visible">
                    {config.show_mascot ? (
                      <AenzoriaMascot
                        size={24}
                        pose={resolvedMascotPose}
                        customPoses={config.mascot_custom_poses}
                        animate={(config.mascot_breathing || player.playing) && config.animate}
                        musicPlaying={player.playing}
                        musicColor={ambientColors.primary}
                        talking={mascotState === 'talk' || isGenerating}
                        eyesFollow={config.eyes_follow}
                        accent={config.accent}
                        compactEyes={notchHovered}
                        paused={!effectiveNotchVisible}
                        powerSaver={isLowBatteryPowerSaver}
                        onPet={handlePetMascot}
                      />
                    ) : config.show_clock ? (
                      <span className="text-[11.5px] font-display font-bold text-white leading-none tracking-tight tabular-nums">
                        {clock}
                      </span>
                    ) : (
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: config.accent }}
                      />
                    )}
                  </div>
                ) : (
                  <>
                    {/* Compact Element 1: Cat with Headphones + Mini Album Cover when Music plays, otherwise Animated Cat Mascot */}
                    <div
                      className={`relative z-10 shrink-0 flex items-center justify-start h-[26px] overflow-visible ${
                        showCompactMusicPlayer && config.show_mascot ? 'w-[34px] gap-1' : 'w-[22px]'
                      }`}
                    >
                      {showCompactMusicPlayer ? (
                        config.show_mascot ? (
                          <>
                            <AenzoriaMascot
                              size={18}
                              pose={player.playing ? 's3_music' : resolvedMascotPose}
                              customPoses={config.mascot_custom_poses}
                              animate={(config.mascot_breathing || player.playing) && config.animate}
                              musicPlaying={player.playing}
                              musicColor={ambientColors.primary}
                              talking={mascotState === 'talk' || isGenerating}
                              eyesFollow={config.eyes_follow}
                              accent={config.accent}
                              compactEyes={notchHovered}
                              paused={!effectiveNotchVisible}
                              powerSaver={isLowBatteryPowerSaver}
                              onPet={handlePetMascot}
                            />
                            <div
                              className="w-[15px] h-[15px] rounded-[4px] overflow-hidden shrink-0 flex items-center justify-center bg-[#171822] ring-1 ring-white/20"
                              title={`${player.track?.title || ''}${
                                player.track?.artist ? ` — ${player.track.artist}` : ''
                              }`}
                            >
                              {player.track?.artworkUrl ? (
                                <img
                                  src={player.track.artworkUrl}
                                  alt={player.track.title}
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Music2
                                  className="w-2.5 h-2.5"
                                  style={{ color: ambientColors.primary }}
                                />
                              )}
                            </div>
                          </>
                        ) : (
                          <div
                            className="w-[18px] h-[18px] rounded-[5px] overflow-hidden flex items-center justify-center bg-[#171822] ring-1 ring-white/15 transition-shadow duration-300"
                            style={{
                              boxShadow: player.playing
                                ? `0 4px 12px -2px ${ambientColors.primary}99`
                                : '0 2px 8px rgba(0,0,0,0.55)',
                            }}
                            title={`${player.track?.title || ''}${
                              player.track?.artist ? ` — ${player.track.artist}` : ''
                            }`}
                          >
                            {player.track?.artworkUrl ? (
                              <img
                                src={player.track.artworkUrl}
                                alt={player.track.title}
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Music2
                                className="w-2.5 h-2.5"
                                style={{ color: ambientColors.primary }}
                                strokeWidth={1.9}
                              />
                            )}
                          </div>
                        )
                      ) : (
                        config.show_mascot && (
                          <AenzoriaMascot
                            size={18}
                            pose={resolvedMascotPose}
                            customPoses={config.mascot_custom_poses}
                            animate={(config.mascot_breathing || player.playing) && config.animate}
                            musicPlaying={player.playing}
                            musicColor={ambientColors.primary}
                            talking={mascotState === 'talk' || isGenerating}
                            eyesFollow={config.eyes_follow}
                            accent={config.accent}
                            compactEyes={notchHovered}
                            paused={!effectiveNotchVisible}
                            powerSaver={isLowBatteryPowerSaver}
                            onPet={handlePetMascot}
                          />
                        )
                      )}
                    </div>

                    {/* Compact Element 2: Bold White HH:MM Clock + Live Activities (Pomodoro / 20-20-20 / Mic Waveform) */}
                    <div className="relative z-10 flex-1 min-w-0 flex items-center justify-center gap-1">
                      {config.show_clock && (
                        <span className="text-[11.5px] font-display font-bold text-white leading-none tracking-tight tabular-nums whitespace-nowrap shrink-0">
                          {clock}
                        </span>
                      )}
                      {(pomoRunning || restBreakActive) && (
                        <span
                          className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-full text-[8.5px] font-display font-bold tabular-nums leading-none border"
                          style={{
                            color: restBreakActive || pomoIsBreak ? '#d8b4fe' : '#ffb84d',
                            backgroundColor:
                              restBreakActive || pomoIsBreak
                                ? 'rgba(168, 85, 247, 0.2)'
                                : 'rgba(255, 149, 0, 0.2)',
                            borderColor:
                              restBreakActive || pomoIsBreak
                                ? 'rgba(168, 85, 247, 0.42)'
                                : 'rgba(255, 149, 0, 0.42)',
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full animate-pulse"
                            style={{
                              backgroundColor:
                                restBreakActive || pomoIsBreak ? '#c084fc' : '#ff9500',
                            }}
                          />
                          {restBreakActive
                            ? `${restBreakLeft}s`
                            : `${String(Math.floor(pomoLeft / 60)).padStart(2, '0')}:${String(
                                pomoLeft % 60
                              ).padStart(2, '0')}`}
                        </span>
                      )}
                      {listening && (
                        <span
                          aria-label="Grabando voz"
                          className="inline-flex items-center gap-[2px] h-3 px-1 rounded-full bg-[#ff4d6d]/20 border border-[#ff4d6d]/45"
                        >
                          {[0, 120, 240, 80].map((delay, idx) => (
                            <span
                              key={idx}
                              className="w-[2px] h-2 rounded-full bg-[#ff6b8b] ios-voice-wave-bar"
                              style={{ animationDelay: `${delay}ms` }}
                            />
                          ))}
                        </span>
                      )}
                    </div>

                    {/* Compact Element 3: 5 White Equalizer Bars when Music plays, otherwise Real Battery Ring (% + Green Lightning when Charging) */}
                    <div
                      className={`relative z-10 shrink-0 flex items-center justify-end ${
                        showCompactMusicPlayer && config.show_mascot ? 'w-[34px]' : 'w-[22px]'
                      }`}
                    >
                      {showCompactMusicPlayer ? (
                        <AudioVisualizer
                          isPlaying={player.playing}
                          color="#ffffff"
                          secondaryColor="#ffffff"
                          volume={systemAudio.muted ? 0 : systemAudio.volume}
                          muted={systemAudio.muted}
                          size="compact"
                          tintMode="white"
                        />
                      ) : config.ring_mode === 'Off' ? null : config.ring_mode === 'Water' ||
                        config.ring_mode === 'To-do' ? (
                        <RingProgress
                          value={ringState.value}
                          size={18}
                          strokeWidth={2.1}
                          color={ringState.color}
                        />
                      ) : (
                        <BatteryRing
                          compactBadge
                          percent={batteryPct ?? batteryMeta.percent}
                          charging={batteryMeta.isPlugged || batteryMeta.isCharging}
                          primaryColor={batteryMeta.primaryColor}
                          secondaryColor={batteryMeta.secondaryColor}
                          glowColor={batteryMeta.glowColor}
                          size={18}
                          strokeWidth={2.1}
                          reduceMotion={isLowBatteryPowerSaver}
                        />
                      )}
                    </div>
                  </>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="notch-expanded"
                initial={{ opacity: 0, scale: 0.96, y: -3 }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  y: 0,
                  transition: {
                    duration: isFastAnim ? 0.13 : 0.18,
                    ease: [0.22, 1, 0.36, 1],
                  },
                }}
                exit={{
                  opacity: 0,
                  scale: 0.96,
                  y: -2,
                  transition: { duration: 0.08, ease: 'easeOut' },
                }}
                style={{
                  transformOrigin: 'top center',
                }}
                className={`relative w-full h-full flex flex-col ${
                  activePage === 'music' ? 'px-2 pt-2.5 pb-1 gap-0.5' : 'px-2.5 pt-2 pb-1 gap-0.5'
                }`}
              >
                {activePage === 'chat' && (isGenerating || mascotState === 'think') && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-8 opacity-85 apple-ai-aurora"
                    style={{
                      WebkitMaskImage:
                        'linear-gradient(to top, #000, rgba(0,0,0,0.48) 38%, transparent 92%)',
                      maskImage:
                        'linear-gradient(to top, #000, rgba(0,0,0,0.48) 38%, transparent 92%)',
                    }}
                  />
                )}
                {/* Compact Expanded Header for non-music modules (Music integrates ring/date/time right beside the cover art) */}
                {activePage !== 'music' && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: {
                      duration: isFastAnim ? 0.14 : 0.19,
                      delay: isFastAnim ? 0.02 : 0.04,
                      ease: [0.22, 1, 0.36, 1],
                    },
                  }}
                  className="relative z-20 flex items-center justify-between gap-2 min-h-[24px] px-1 shrink-0"
                >
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    <span className="text-[12.5px] font-display font-semibold text-white tracking-[-0.015em] truncate shrink-0">
                      {activePage === 'chat' ? `Apple Intelligence` : PAGES_META[activePage]?.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0 overflow-visible">
                      {config.show_mascot ? (
                        <AenzoriaMascot
                          size={17}
                          pose={resolvedMascotPose}
                          customPoses={config.mascot_custom_poses}
                          animate={(config.mascot_breathing || player.playing) && config.animate}
                          musicPlaying={player.playing}
                          musicColor={ambientColors.primary}
                          talking={mascotState === 'talk' || isGenerating}
                          eyesFollow={config.eyes_follow}
                          accent={config.accent}
                          compactEyes={notchHovered}
                          paused={!effectiveNotchVisible}
                          powerSaver={isLowBatteryPowerSaver}
                          onPet={handlePetMascot}
                        />
                      ) : (
                        <img
                          src="assets/aenzoria_icono.png"
                          alt="AENZORIA"
                          className="w-3.5 h-3.5 rounded-md object-contain"
                        />
                      )}
                      {config.ring_mode !== 'Off' && (
                        <RingProgress
                          value={ringState.value}
                          size={14}
                          strokeWidth={2.1}
                          color={ringState.color}
                        />
                      )}
                    </div>
                    {config.show_clock && (
                      <div className="flex items-baseline gap-1 min-w-0 overflow-hidden">
                        <span className="text-[10.5px] font-medium text-white/55 truncate min-w-0">
                          {dateLabel}
                        </span>
                        <span className="text-[11px] font-display font-semibold text-white tabular-nums shrink-0">
                          {clock}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Discrete iOS 27 Liquid Glass Top-Right Quick Actions */}
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className="ios27-glass-pill flex items-center gap-0.5 rounded-full px-1 py-0.5 shrink-0"
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => goPage('chat')}
                      aria-label={`Ask ${config.name}`}
                      title={`Ask ${config.name} (Ctrl+Alt+Espacio)`}
                      className={`w-[20px] h-[20px] rounded-full border flex items-center justify-center shrink-0 p-0 transition-all active:scale-[0.9] cursor-pointer ${
                        activePage === 'chat'
                          ? 'bg-[#BF5AF2]/28 border-[#BF5AF2]/60 text-white shadow-[0_0_10px_rgba(191,90,242,0.45)]'
                          : 'text-white/65 border-transparent hover:text-white hover:bg-white/12'
                      }`}
                    >
                      <AppGlyphSvg
                        id="ask"
                        className="w-[12px] h-[12px] shrink-0"
                      />
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={handleMicClick}
                      aria-label="Dictado por voz"
                      title="Hablar con AENZORIA"
                      className={`w-[20px] h-[20px] rounded-full border flex items-center justify-center shrink-0 p-0 transition-all active:scale-[0.9] cursor-pointer ${
                        listening
                          ? 'bg-[#FF375F] border-white/40 text-white shadow-[0_0_12px_rgba(255,55,95,0.65)]'
                          : 'text-white/65 border-transparent hover:text-white hover:bg-white/12'
                      }`}
                    >
                      <Mic className="w-[12px] h-[12px]" strokeWidth={1.85} />
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => openSettingsTo('general')}
                      aria-label="Ajustes"
                      title="Ajustes"
                      className="w-[20px] h-[20px] rounded-full border border-transparent text-white/65 hover:text-white hover:bg-white/12 flex items-center justify-center shrink-0 p-0 transition-all active:scale-[0.9] cursor-pointer"
                    >
                      <Settings className="w-[12px] h-[12px]" strokeWidth={1.85} />
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => setPinnedOpen((p) => !p)}
                      aria-pressed={pinnedOpen}
                      aria-label={
                        pinnedOpen ? 'Desfijar notch' : 'Fijar notch abierto'
                      }
                      title={
                        pinnedOpen
                          ? 'Notch fijado abierto (clic para desfijar)'
                          : 'Fijar notch abierto'
                      }
                      className={`w-[20px] h-[20px] rounded-full border flex items-center justify-center shrink-0 p-0 transition-all active:scale-[0.9] cursor-pointer ${
                        pinnedOpen
                          ? 'bg-[#0A84FF]/30 border-[#64D2FF]/60 text-[#64D2FF] shadow-[0_0_10px_rgba(10,132,255,0.45)]'
                          : 'text-white/65 border-transparent hover:text-white hover:bg-white/12'
                      }`}
                    >
                      {pinnedOpen ? (
                        <Pin className="w-[11.5px] h-[11.5px]" strokeWidth={1.85} />
                      ) : (
                        <PinOff className="w-[11.5px] h-[11.5px]" strokeWidth={1.85} />
                      )}
                    </button>
                  </div>
                </motion.div>
                )}

                {/* Main Page Viewport with Subtle Edge Chevrons (< and >), Wheel & Swipe Navigation */}
                <div
                  onWheel={handleNotchWheel}
                  style={{ touchAction: 'pan-y' }}
                  className={`flex-1 min-h-0 overflow-hidden relative bg-transparent border-0 ${
                    activePage === 'music'
                      ? 'px-3.5 py-0'
                      : activePage === 'status'
                      ? 'px-3 py-0'
                      : 'px-3 py-0.5'
                  }`}
                >
                  {enabledPages.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePrevPage();
                        }}
                        aria-label="Página anterior"
                        title="Página anterior"
                        className="absolute left-0 top-1/2 -translate-y-1/2 z-20 w-3.5 h-7 rounded-full flex items-center justify-center text-zinc-400/75 hover:text-white transition-colors active:scale-90 cursor-pointer bg-transparent border-0"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNextPage();
                        }}
                        aria-label="Página siguiente"
                        title="Página siguiente"
                        className="absolute right-0 top-1/2 -translate-y-1/2 z-20 w-3.5 h-7 rounded-full flex items-center justify-center text-zinc-400/75 hover:text-white transition-colors active:scale-90 cursor-pointer bg-transparent border-0"
                      >
                        <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
                      </button>
                    </>
                  )}

                  <motion.div
                    className="relative w-full h-full"
                    animate={{ x: pageSwipeX }}
                    transition={
                      pageSwipeX !== 0
                        ? { type: 'tween', duration: 0 }
                        : { type: 'spring', stiffness: 480, damping: 32, mass: 0.68 }
                    }
                  >
                    <AnimatePresence initial={false} custom={pageSlideDir}>
                      <motion.div
                        key={activePage}
                        custom={pageSlideDir}
                        variants={pageVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        className="absolute inset-0 w-full h-full"
                      >
                    {activePage === 'music' && (
                      <MusicPage
                        tracks={player.tracks}
                        activeTrack={player.track}
                        lastTrack={player.lastTrack}
                        currentIndex={player.currentIndex}
                        playing={player.playing}
                        positionSec={player.positionSec}
                        durationSec={player.durationSec}
                        shuffle={player.shuffle}
                        repeat={player.repeat}
                        capabilities={player.capabilities}
                        volume={isElectron ? systemAudio.volume : player.volume}
                        muted={systemAudio.muted}
                        lyricsOn={config.lyrics_on}
                        lyricsData={lyricsData}
                        lyricsOffset={config.lyrics_offset}
                        ambientColors={ambientColors}
                        headerProps={{
                          showRing: config.ring_mode !== 'Off',
                          ringValue: ringState.value,
                          ringColor: ringState.color,
                          showClock: config.show_clock,
                          dateLabel,
                          clock,
                          showMascot: config.show_mascot,
                          mascotNode: config.show_mascot ? (
                            <AenzoriaMascot
                              size={20}
                              pose={resolvedMascotPose}
                              customPoses={config.mascot_custom_poses}
                              animate={(config.mascot_breathing || player.playing) && config.animate}
                              musicPlaying={player.playing}
                              musicColor={ambientColors.primary}
                              talking={mascotState === 'talk' || isGenerating}
                              eyesFollow={config.eyes_follow}
                              accent={config.accent}
                              compactEyes={notchHovered}
                              paused={!effectiveNotchVisible}
                              powerSaver={isLowBatteryPowerSaver}
                              onPet={handlePetMascot}
                            />
                          ) : undefined,
                          listening,
                          pinnedOpen,
                          onOpenChat: () => goPage('chat'),
                          onMicClick: handleMicClick,
                          onOpenSettings: () => openSettingsTo('general'),
                          onTogglePin: () => setPinnedOpen((p) => !p),
                        }}
                        onResumeLastTrack={player.resumeLastTrack}
                        spotifyConnected={player.spotifyConnected}
                        spotifySdkReady={player.spotifySdkReady}
                        spotifyBusy={spotifyAuthBusy}
                        smtcSpotifyActive={player.smtcSpotifyActive}
                        smtcChromeActive={player.smtcChromeActive}
                        smtcSourceLabel={player.smtcSourceLabel}
                        smtcSessions={player.smtcSessions}
                        activeSmtcSessionId={player.activeSmtcSessionId}
                        spotifyDeviceName={player.spotifyDeviceName}
                        onSelectSmtcSession={player.selectSmtcSession}
                        onChangeLyricsOffset={(nextOffset) =>
                          updateConfig({
                            ...config,
                            lyrics_offset: nextOffset,
                          })
                        }
                          onTogglePlay={player.togglePlay}
                          onPrev={player.prevTrack}
                          onNext={player.nextTrack}
                          onSeek={player.seek}
                          onVolumeChange={(v) => {
                            const clamped = Math.max(0, Math.min(100, Math.round(v)));
                            if (isElectron) {
                              setSystemAudio((prev) => ({
                                ...prev,
                                volume: clamped,
                                muted: clamped === 0,
                              }));
                            }
                            player.setVolume(clamped);
                            if (config.hud_volume) {
                              showHud(
                                'Volumen',
                                clamped,
                                '#ffffff',
                                clamped === 0 ? 'mute' : 'volume'
                              );
                            }
                          }}
                          onToggleMute={() => {
                            if (window.aenzoriaElectron?.toggleSystemMute) {
                              setSystemAudio((prev) => ({
                                ...prev,
                                muted: !prev.muted,
                              }));
                              window.aenzoriaElectron.toggleSystemMute().catch(() => {});
                              return;
                            }
                            if (player.volume > 0) {
                              prevMuteVolumeRef.current = player.volume;
                              player.setVolume(0);
                              setSystemAudio((prev) => ({ ...prev, muted: true }));
                              showHud('Volumen silenciado', 0, '#ffffff', 'mute');
                            } else {
                              const restore = prevMuteVolumeRef.current || 75;
                              player.setVolume(restore);
                              setSystemAudio((prev) => ({
                                ...prev,
                                volume: restore,
                                muted: false,
                              }));
                              showHud('Volumen', restore, '#ffffff', 'volume');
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
                          onPrevPage={handlePrevPage}
                          onNextPage={handleNextPage}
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
                          onSelectPhase={(ph, forceBreak) => {
                            setPomoRunning(false);
                            setPomoPhase(ph);
                            if (ph === 'long') {
                              setPomoIsBreak(true);
                              setPomoLeft(config.pomo_long * 60);
                            } else if (forceBreak) {
                              setPomoIsBreak(true);
                              setPomoLeft(config.pomo_break * 60);
                            } else {
                              setPomoIsBreak(false);
                              setPomoLeft(config.pomo_work * 60);
                            }
                          }}
                          onAdjustDuration={(deltaMin) => {
                            touchActivity();
                            if (pomoPhase === 'long') {
                              const nextLong = Math.max(1, Math.min(90, config.pomo_long + deltaMin));
                              updateConfig({ ...config, pomo_long: nextLong });
                              if (!pomoRunning) setPomoLeft(nextLong * 60);
                            } else if (pomoIsBreak) {
                              const nextBrk = Math.max(1, Math.min(60, config.pomo_break + deltaMin));
                              updateConfig({ ...config, pomo_break: nextBrk });
                              if (!pomoRunning) setPomoLeft(nextBrk * 60);
                            } else {
                              const nextWork = Math.max(1, Math.min(120, config.pomo_work + deltaMin));
                              updateConfig({ ...config, pomo_work: nextWork });
                              if (!pomoRunning) setPomoLeft(nextWork * 60);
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
                            if (window.aenzoriaElectron?.writeClipboardText) {
                              window.aenzoriaElectron.writeClipboardText(txt).catch(() => {
                                navigator.clipboard?.writeText(txt).catch(() => {});
                              });
                            } else {
                              navigator.clipboard?.writeText(txt).catch(() => {});
                            }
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
                          todayYmd={systemYmd}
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
                          isSpeaking={isSpeaking}
                          listening={listening}
                          expandedReading={chatReadingExpanded}
                          accent={config.accent}
                          assistantName={config.name}
                          inputRef={chatInputRef}
                          onSendMessage={handleSendChat}
                          onStopGeneration={handleStopGeneration}
                          onStopSpeech={handleStopSpeech}
                          onRegenerateLast={handleRegenerateLast}
                          onSpeakMessage={(t) => speakReply(t, true)}
                          onToggleMic={handleMicClick}
                          onOpenOcr={openOcrWithCapture}
                          onToggleExpandedReading={() =>
                            setChatReadingExpanded((v) => !v)
                          }
                          onTranslateActiveChange={setTranslateActive}
                          onClearChat={() => {
                            handleStopGeneration();
                            setMessages([
                              {
                                id: `msg-${Date.now()}-clr`,
                                role: 'assistant',
                                text: 'Chat limpiado.',
                                ts: formatSystemClock(),
                              },
                            ]);
                          }}
                        />
                      )}

                      {activePage === 'today' && (
                        <TodayPage
                          now={systemNow}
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
                          onToggleTask={handleToggleTask}
                          onAddDatedTask={handleAddTaskForDate}
                        />
                      )}

                      {activePage === 'status' && (
                        <WidgetsPage
                          now={systemNow}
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
                            setSystemHardware((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    brightness: { ...prev.brightness, value: val },
                                  }
                                : {
                                    brightness: { supported: true, value: val, mode: 'wmi' },
                                    wifi: {
                                      enabled: true,
                                      connected: false,
                                      ssid: '',
                                      signal: 0,
                                      ip: '',
                                      adapterName: 'Wi-Fi',
                                      networks: [],
                                    },
                                    bluetooth: {
                                      supported: true,
                                      enabled: false,
                                      devices: [],
                                    },
                                  }
                            );
                            window.aenzoriaElectron?.setSystemBrightness?.(val);
                          }}
                          onToggleWifi={(enabled) => {
                            setSystemHardware((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    wifi: {
                                      ...prev.wifi,
                                      enabled,
                                      connected: enabled ? prev.wifi.connected : false,
                                    },
                                  }
                                : {
                                    brightness: { supported: true, value: 80, mode: 'wmi' },
                                    wifi: {
                                      enabled,
                                      connected: false,
                                      ssid: '',
                                      signal: 0,
                                      ip: '',
                                      adapterName: 'Wi-Fi',
                                      networks: [],
                                    },
                                    bluetooth: {
                                      supported: true,
                                      enabled: false,
                                      devices: [],
                                    },
                                  }
                            );
                            window.aenzoriaElectron?.toggleWifi?.(enabled);
                            if (config.hud_wifi) {
                              showHud(
                                enabled ? 'Wi-Fi activado' : 'Wi-Fi desactivado',
                                undefined,
                                '#2f9bff',
                                'wifi'
                              );
                            }
                          }}
                          onScanWifi={() => {
                            if (window.aenzoriaElectron?.scanWifi) {
                              window.aenzoriaElectron.scanWifi();
                            }
                          }}
                          onConnectWifi={(ssid) => {
                            if (window.aenzoriaElectron?.connectWifi) {
                              window.aenzoriaElectron.connectWifi(ssid);
                            } else {
                              setSystemHardware((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      wifi: {
                                        ...prev.wifi,
                                        enabled: true,
                                        connected: true,
                                        ssid,
                                        signal:
                                          prev.wifi.networks.find((n) => n.ssid === ssid)?.signal ??
                                          92,
                                        networks: prev.wifi.networks.map((n) => ({
                                          ...n,
                                          connected: n.ssid === ssid,
                                        })),
                                      },
                                    }
                                  : prev
                              );
                            }
                            if (config.hud_wifi && ssid) {
                              showHud(`Wi-Fi · ${ssid}`, undefined, '#2f9bff', 'wifi');
                            }
                          }}
                          onToggleBluetooth={(enabled) => {
                            setSystemHardware((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    bluetooth: {
                                      ...prev.bluetooth,
                                      enabled,
                                      devices: enabled
                                        ? prev.bluetooth.devices
                                        : prev.bluetooth.devices.map((d) => ({
                                            ...d,
                                            connected: false,
                                          })),
                                    },
                                  }
                                : {
                                    brightness: { supported: true, value: 80, mode: 'wmi' },
                                    wifi: {
                                      enabled: true,
                                      connected: false,
                                      ssid: '',
                                      signal: 0,
                                      ip: '',
                                      adapterName: 'Wi-Fi',
                                      networks: [],
                                    },
                                    bluetooth: {
                                      supported: true,
                                      enabled,
                                      devices: [],
                                    },
                                  }
                            );
                            window.aenzoriaElectron?.toggleBluetooth?.(enabled);
                          }}
                          onToggleBluetoothDevice={(id, connect) => {
                            if (window.aenzoriaElectron?.toggleBluetoothDevice) {
                              window.aenzoriaElectron.toggleBluetoothDevice(
                                id,
                                connect
                              );
                            } else {
                              setSystemHardware((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      bluetooth: {
                                        ...prev.bluetooth,
                                        enabled: true,
                                        devices: prev.bluetooth.devices.map((d) =>
                                          d.id === id ? { ...d, connected: connect } : d
                                        ),
                                      },
                                    }
                                  : prev
                              );
                            }
                          }}
                          onRefreshHardware={() => {
                            window.aenzoriaElectron?.refreshSystemState?.(false);
                          }}
                        />
                      )}
                      </motion.div>
                    </AnimatePresence>
                  </motion.div>
                </div>

                {/* Bottom iPhone White Page Dots (• • • • •) or Icon Dock + Interactive Swipe-Up Handle */}
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: {
                      duration: isFastAnim ? 0.14 : 0.2,
                      delay: isFastAnim ? 0.03 : 0.06,
                      ease: [0.32, 0.72, 0, 1],
                    },
                  }}
                  style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
                  className="relative z-30 flex flex-col items-center justify-center shrink-0 gap-0.5 pointer-events-auto"
                >
                  {config.page_icons ? (
                    <div
                      onMouseLeave={() => setHoveredDockId(null)}
                      style={{
                        WebkitAppRegion: 'no-drag',
                      } as React.CSSProperties}
                      className="ios27-glass-dock relative inline-flex items-center justify-center max-w-full pointer-events-auto rounded-full gap-0.5 h-[26px] px-1"
                    >
                      {enabledPages.map((pid) => {
                          const meta = PAGES_META[pid];
                          const isActive = activePage === pid;
                          const isHovered = hoveredDockId === pid;
                          const dockAccent =
                            DOCK_ACCENT_COLORS[pid] || config.accent || meta.color;
                          const iconColor = isActive
                            ? dockAccent
                            : isHovered
                            ? '#FFFFFF'
                            : 'rgba(235, 235, 245, 0.56)';
                          return (
                            <motion.button
                              key={pid}
                              type="button"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                if (closeTimerRef.current) {
                                  window.clearTimeout(closeTimerRef.current);
                                  closeTimerRef.current = null;
                                }
                                if (isElectron && !settingsOpen && !ocrOpen && !pendingWorkspaceAction) {
                                  window.aenzoriaElectron?.setIgnoreMouseEvents(false);
                                }
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setHoveredDockId(null);
                                goPage(pid);
                              }}
                              onMouseEnter={() => setHoveredDockId(pid)}
                              onMouseLeave={() =>
                                setHoveredDockId((cur) => (cur === pid ? null : cur))
                              }
                              whileHover={{ y: -1, scale: 1.08 }}
                              whileTap={{ scale: 0.9 }}
                              transition={{
                                type: 'spring',
                                stiffness: 520,
                                damping: 28,
                              }}
                              style={
                                {
                                  color: iconColor,
                                  WebkitAppRegion: 'no-drag',
                                } as React.CSSProperties
                              }
                              aria-label={meta.label}
                              className="relative flex items-center justify-center cursor-pointer shrink-0 rounded-full transition-colors duration-150 pointer-events-auto w-[22px] h-[22px]"
                            >
                              {isActive && (
                                <motion.span
                                  layoutId="aenzoria-dock-active-pill"
                                  transition={{
                                    type: 'spring',
                                    stiffness: 520,
                                    damping: 32,
                                  }}
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-[1.5px] rounded-full"
                                  style={{
                                    background: `linear-gradient(180deg, rgba(255,255,255,0.22) 0%, ${dockAccent}34 100%)`,
                                    border: `1px solid ${dockAccent}70`,
                                    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.4), 0 0 12px ${dockAccent}48`,
                                  }}
                                />
                              )}
                              <AnimatePresence>
                                {isHovered && (
                                  <motion.span
                                    role="tooltip"
                                    initial={{ opacity: 0, y: 4, scale: 0.92 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 3, scale: 0.94 }}
                                    transition={{
                                      duration: 0.13,
                                      ease: [0.32, 0.72, 0, 1],
                                    }}
                                    className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-md bg-[#0b0c12]/95 border border-white/15 text-[10px] font-semibold text-white whitespace-nowrap shadow-[0_6px_16px_rgba(0,0,0,0.65)]"
                                  >
                                    {meta.label}
                                  </motion.span>
                                )}
                              </AnimatePresence>
                              <DockGlyphSvg
                                id={pid}
                                className="relative z-10 w-[13px] h-[13px] shrink-0"
                              />
                            </motion.button>
                          );
                        })}

                      <div className="w-[1px] h-3 bg-white/15 mx-0.5 shrink-0" />

                      <motion.button
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          if (closeTimerRef.current) {
                            window.clearTimeout(closeTimerRef.current);
                            closeTimerRef.current = null;
                          }
                          if (isElectron && !settingsOpen && !ocrOpen && !pendingWorkspaceAction) {
                            window.aenzoriaElectron?.setIgnoreMouseEvents(false);
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setHoveredDockId(null);
                          openSettingsTo('general');
                        }}
                        onMouseEnter={() => setHoveredDockId('settings')}
                        onMouseLeave={() =>
                          setHoveredDockId((cur) =>
                            cur === 'settings' ? null : cur
                          )
                        }
                        whileHover={{ y: -1, scale: 1.08 }}
                        whileTap={{ scale: 0.9 }}
                        transition={{
                          type: 'spring',
                          stiffness: 520,
                          damping: 28,
                        }}
                        style={
                          {
                            color: settingsOpen
                              ? '#FFFFFF'
                              : hoveredDockId === 'settings'
                              ? '#FFFFFF'
                              : '#8E8E98',
                            WebkitAppRegion: 'no-drag',
                          } as React.CSSProperties
                        }
                        aria-label="Ajustes"
                        className="relative flex items-center justify-center cursor-pointer shrink-0 rounded-full transition-colors duration-150 pointer-events-auto w-[22px] h-[22px]"
                      >
                        <AnimatePresence>
                          {hoveredDockId === 'settings' && (
                            <motion.span
                              role="tooltip"
                              initial={{ opacity: 0, y: 4, scale: 0.92 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 3, scale: 0.94 }}
                              transition={{
                                duration: 0.13,
                                ease: [0.32, 0.72, 0, 1],
                              }}
                              className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-md bg-[#0b0c12]/95 border border-white/15 text-[10px] font-semibold text-white whitespace-nowrap shadow-[0_6px_16px_rgba(0,0,0,0.65)]"
                            >
                              Ajustes
                            </motion.span>
                          )}
                        </AnimatePresence>
                        <DockGlyphSvg
                          id="settings"
                          className="relative z-10 w-[13px] h-[13px] shrink-0"
                        />
                      </motion.button>
                    </div>
                  ) : (
                    <div
                      onMouseLeave={() => setHoveredDockId(null)}
                      style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
                      className="relative inline-flex items-center justify-center gap-0.5 h-[14px] px-2 pointer-events-auto"
                    >
                      {enabledPages.map((pid) => {
                        const meta = PAGES_META[pid];
                        const isActive = activePage === pid;
                        const isHovered = hoveredDockId === pid;
                        return (
                          <button
                            key={pid}
                            type="button"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              if (closeTimerRef.current) {
                                window.clearTimeout(closeTimerRef.current);
                                closeTimerRef.current = null;
                              }
                              if (isElectron && !settingsOpen && !ocrOpen && !pendingWorkspaceAction) {
                                window.aenzoriaElectron?.setIgnoreMouseEvents(false);
                              }
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setHoveredDockId(null);
                              goPage(pid);
                            }}
                            onMouseEnter={() => setHoveredDockId(pid)}
                            onMouseLeave={() =>
                              setHoveredDockId((cur) => (cur === pid ? null : cur))
                            }
                            aria-label={meta.label}
                            title={meta.label}
                            className={`relative flex items-center justify-center h-[14px] cursor-pointer shrink-0 rounded-full pointer-events-auto bg-transparent p-0 focus:outline-none transition-all duration-200 ${
                              isActive ? 'w-[22px]' : 'w-[12px]'
                            }`}
                          >
                            <AnimatePresence>
                              {isHovered && (
                                <motion.span
                                  role="tooltip"
                                  initial={{ opacity: 0, y: 4, scale: 0.92 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: 3, scale: 0.94 }}
                                  transition={{
                                    duration: 0.12,
                                    ease: [0.32, 0.72, 0, 1],
                                  }}
                                  className="pointer-events-none absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-md bg-[#0b0c12]/95 border border-white/15 text-[10px] font-semibold text-white whitespace-nowrap shadow-md"
                                >
                                  {meta.label}
                                </motion.span>
                              )}
                            </AnimatePresence>
                            <span
                              className={`block rounded-full transition-all duration-200 ${
                                isActive
                                  ? 'w-[18px] h-[4.5px] bg-white'
                                  : isHovered
                                  ? 'w-[5px] h-[5px] bg-white/70'
                                  : 'w-[4px] h-[4px] bg-white/30'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )}
              </AnimatePresence>
            </div>
          </motion.div>
            {isClassicAttached && (
              <svg
                viewBox="0 0 10 10"
                className={`${
                  expanded ? 'w-[18px] h-[18px]' : 'w-[10px] h-[10px]'
                } shrink-0 pointer-events-none -ml-[0.5px] transition-all duration-200`}
                aria-hidden="true"
              >
                <path
                  d="M 0 0 L 10 0 C 3.5 0 0 3.5 0 10 Z"
                  fill={notchBgColor}
                />
              </svg>
            )}
          </div>
          </div>

          {/* iOS Haptic Touch Long-Press Contextual Menu (380 ms hold on compact capsule) */}
          <AnimatePresence>
            {hapticMenuOpen && !expanded && (
              <motion.div
                ref={hapticMenuRef}
                initial={{ opacity: 0, y: -8, scale: 0.92 }}
                animate={{ opacity: 1, y: 6, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.94 }}
                transition={{
                  type: 'spring',
                  stiffness: 520,
                  damping: 30,
                  mass: 0.65,
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="aenzoria-interactive pointer-events-auto w-[244px] rounded-2xl bg-[#10121c]/95 backdrop-blur-2xl border border-white/16 p-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.75)] flex flex-col gap-0.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    const nextPin = !pinnedOpen;
                    setPinnedOpen(nextPin);
                    setHapticMenuOpen(false);
                    if (nextPin) {
                      window.aenzoriaElectron?.setWindowFocusable?.(true, true);
                      setExpandedSynced(true);
                    }
                    showHud(
                      nextPin ? 'Notch fijado abierto' : 'Auto-cierre activo',
                      undefined,
                      '#a78bfa'
                    );
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl hover:bg-white/10 active:scale-[0.98] flex items-center justify-between text-left text-[12px] font-medium text-white transition-all cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    {pinnedOpen ? (
                      <PinOff className="w-4 h-4 text-[#a78bfa]" />
                    ) : (
                      <Pin className="w-4 h-4 text-[#a78bfa]" />
                    )}
                    {pinnedOpen ? 'Desfijar notch' : 'Fijar notch'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHapticMenuOpen(false);
                    if (window.aenzoriaElectron?.toggleSystemMute) {
                      window.aenzoriaElectron.toggleSystemMute().catch(() => {});
                    } else {
                      const nextMuted = !systemAudio.muted;
                      setSystemAudio((prev) => ({ ...prev, muted: nextMuted }));
                      showHud(
                        nextMuted ? 'Sonido silenciado' : 'Sonido activado',
                        nextMuted ? 0 : systemAudio.volume,
                        '#ffffff',
                        nextMuted ? 'mute' : 'volume'
                      );
                    }
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl hover:bg-white/10 active:scale-[0.98] flex items-center justify-between text-left text-[12px] font-medium text-white transition-all cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <VolumeX className="w-4 h-4 text-[#ff6b8b]" />
                    {systemAudio.muted ? 'Activar sonido PC' : 'Modo silencio PC'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHapticMenuOpen(false);
                    window.aenzoriaElectron?.setWindowFocusable?.(true, true);
                    goPage('chat');
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl hover:bg-white/10 active:scale-[0.98] flex items-center justify-between text-left text-[12px] font-medium text-white transition-all cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#7c5cff]" />
                    Abrir Ask {config.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHapticMenuOpen(false);
                    openSettingsTo('general');
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl hover:bg-white/10 active:scale-[0.98] flex items-center justify-between text-left text-[12px] font-medium text-white transition-all cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Settings className="w-4 h-4 text-zinc-300" />
                    Ajustes
                  </span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Spring Mini-HUD Pill (speaker / sun / animated battery ring + exact 0-100 readout) */}
      <AnimatePresence>
        {hud && (() => {
          const isBarMeter =
            hud.value !== undefined &&
            (hud.kind === 'volume' ||
              hud.kind === 'mute' ||
              hud.kind === 'brightness');
          const isBatteryHud = hud.kind === 'battery';
          const clampedVal =
            hud.value !== undefined
              ? Math.max(0, Math.min(100, Math.round(hud.value)))
              : batteryMeta.percent;
          const batColor = hud.color || batteryMeta.primaryColor;
          const batSecondary = hud.batterySecondaryColor || batteryMeta.secondaryColor;
          const batGlow = hud.batteryGlowColor || batteryMeta.glowColor;
          const batCharging =
            hud.batteryCharging !== undefined
              ? hud.batteryCharging
              : batteryMeta.isCharging;

          const renderHudIcon = () => {
            if (hud.kind === 'mute' || (hud.kind === 'volume' && clampedVal === 0)) {
              return <VolumeX className="w-4 h-4 text-zinc-400 shrink-0" />;
            }
            if (hud.kind === 'volume') {
              return clampedVal < 45 ? (
                <Volume1 className="w-4 h-4 text-white shrink-0" />
              ) : (
                <Volume2 className="w-4 h-4 text-white shrink-0" />
              );
            }
            if (hud.kind === 'brightness') {
              return <Sun className="w-4 h-4 text-white shrink-0" />;
            }
            if (hud.kind === 'wifi') {
              return <Wifi className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />;
            }
            if (hud.kind === 'bluetooth') {
              return <Bluetooth className="w-3.5 h-3.5 text-[#60a5fa] shrink-0" />;
            }
            if (hud.kind === 'battery') {
              return batCharging ? (
                <BatteryCharging className="w-3.5 h-3.5 text-[#10b981] shrink-0" />
              ) : (
                <Battery className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
              );
            }
            return null;
          };

          const compactHudTop =
            compactTargetHeight + (config.style === 'Floating' ? 12 : 7);

          return (
            <motion.div
              key="notch-hud"
              initial={{ opacity: 0, y: expanded ? 6 : -10, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: expanded ? 4 : -8, scale: 0.92 }}
              transition={{
                type: 'spring',
                stiffness: 480,
                damping: 32,
                mass: 0.7,
              }}
              style={expanded ? undefined : { top: compactHudTop }}
              className={`fixed z-50 pointer-events-none origin-top ${
                config.pos === 'Izquierda'
                  ? 'left-3'
                  : config.pos === 'Derecha'
                  ? 'right-3'
                  : 'left-1/2 -translate-x-1/2'
              } ${expanded ? 'top-[10px]' : ''}`}
            >
              {isBatteryHud ? (
                <div
                  className={`${
                    expanded ? 'w-[248px] px-3 py-1.5' : 'w-[272px] px-3.5 py-2'
                  } rounded-full border ${
                    isElectron || !config.glass || (config.glass_tint ?? 0) === 0
                      ? 'bg-[#06060a]'
                      : 'bg-[#050507]/95 backdrop-blur-xl'
                  } flex items-center gap-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.68)]`}
                  style={{ borderColor: `${batColor}66` }}
                >
                  <BatteryRing
                    percent={clampedVal}
                    charging={batCharging}
                    primaryColor={batColor}
                    secondaryColor={batSecondary}
                    glowColor={batGlow}
                    size={26}
                    strokeWidth={3}
                    showPercentInside={false}
                    reduceMotion={isLowBatteryPowerSaver}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-semibold text-white truncate tabular-nums">
                      {hud.text}
                    </div>
                  </div>
                  <span
                    className="text-[11px] font-display font-bold tabular-nums shrink-0"
                    style={{ color: batColor }}
                  >
                    {clampedVal}%
                  </span>
                </div>
              ) : isBarMeter ? (
                <div
                  className={`${
                    expanded ? 'w-[220px] px-3 py-1.5' : 'w-[244px] px-3.5 py-2'
                  } rounded-full border border-white/14 ${
                    isElectron || !config.glass || (config.glass_tint ?? 0) === 0
                      ? 'bg-[#06060a]'
                      : 'bg-[#050507]/95 backdrop-blur-xl'
                  } flex items-center gap-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.68)]`}
                >
                  {renderHudIcon()}
                  <div className="flex-1 h-1.5 rounded-full bg-white/18 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-white transition-[width] duration-100 ease-out"
                      style={{ width: `${clampedVal}%` }}
                    />
                  </div>
                  <span className="text-[12px] font-display font-bold text-white tabular-nums w-7 text-right shrink-0">
                    {clampedVal}
                  </span>
                </div>
              ) : (
                <div
                  className={`${
                    expanded ? 'w-[220px] px-3 py-1.5' : 'w-[258px] px-3.5 py-2'
                  } rounded-2xl border ${
                    isElectron || !config.glass || (config.glass_tint ?? 0) === 0
                      ? 'bg-[#06060a]'
                      : 'bg-[#050507]/95 backdrop-blur-xl shadow-xl'
                  }`}
                  style={{ borderColor: hud.color || 'rgba(255,255,255,0.16)' }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {renderHudIcon()}
                    <span className="text-[11px] font-semibold text-white truncate">
                      {hud.text}
                    </span>
                  </div>
                  {hud.value !== undefined && (
                    <div className="w-full h-1 rounded-full bg-white/18 mt-1.5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-white transition-[width] duration-150 ease-out"
                        style={{ width: `${clampedVal}%` }}
                      />
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* 15-Section Settings Window */}
      {settingsOpen && (
        <SettingsModal
          config={config}
          initialSection={settingsSection}
          activeMascotPose={resolvedMascotPose}
          googleUser={googleUser}
          googleTokenActive={googleTokenActive}
          googleAuthError={googleAuthError}
          smtcSpotifyActive={player.smtcSpotifyActive}
          spotifyDeviceName={player.spotifyDeviceName}
          initialSpotifyNotice={null}
          onGoogleLogin={handleGoogleLogin}
          onGoogleLogout={handleGoogleLogout}
          onSpotifyConnected={(profile) => {
            player.triggerSpotifyRefresh();
            if (profile) {
              announceSpotifyConnected(profile.display_name || profile.id);
            }
          }}
          onSyncSpotifyDevice={async (target) => {
            const res = await player.syncSpotifyDevice(target);
            showHud(res.message, undefined, '#1db954');
            return res;
          }}
          onUpdate={updateConfig}
          onClose={() => {
            setSettingsOpen(false);
            window.aenzoriaElectron?.trimMemory?.();
          }}
          onResetWater={handleResetWater}
          onTestHud={showHud}
          onOpenOcrModal={() => {
            setSettingsOpen(false);
            openOcrWithCapture();
          }}
          onPreviewMascotPose={(pid) => triggerMascotBurst(pid, 3200)}
          ambientPrimaryColor={ambientColors.primary}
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
