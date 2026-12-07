import React, { useEffect, useState } from 'react';
import {
  Battery,
  BatteryCharging,
  Bluetooth,
  Cable,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  CloudSun,
  Droplets,
  ExternalLink,
  Flame,
  Globe,
  MousePointer,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Volume1,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { AenzoriaConfig, WORLD_CITIES } from '../../types/aenzoria';
import { CalendarEventItem } from '../../services/googleWorkspace';
import {
  PowerBatteryInfo,
  SystemAudioState,
  SystemHardwareState,
} from '../../types/electron';
import { getBatteryVisualMeta } from '../../utils/battery';
import { formatSystemClock, formatWorldClock } from '../../utils/clock';
import { BatteryRing } from '../BatteryRing';

interface WidgetsPageProps {
  now?: Date;
  config: AenzoriaConfig;
  calendarEvents: CalendarEventItem[];
  systemAudio: SystemAudioState;
  systemHardware: SystemHardwareState | null;
  onSetVolume: (val: number) => void;
  onToggleMute: () => void;
  onSetBrightness: (val: number) => void;
  onToggleWifi: (enabled: boolean) => void;
  onScanWifi: () => void;
  onConnectWifi: (ssid: string) => void;
  onToggleBluetooth: (enabled: boolean) => void;
  onToggleBluetoothDevice: (id: string, connect: boolean) => void;
  onRefreshHardware?: () => void;
}

interface BatteryInfo {
  level: number;
  charging: boolean;
  remainingSec: number;
  timeToFullSec: number;
}

interface WeatherInfo {
  temp: number;
  wind: number;
}

type QuickDrawerKind = 'wifi' | 'bluetooth' | 'audio' | null;

export const WidgetsPage: React.FC<WidgetsPageProps> = ({
  now: externalNow,
  config,
  calendarEvents,
  systemAudio,
  systemHardware,
  onSetVolume,
  onToggleMute,
  onSetBrightness,
  onToggleWifi,
  onScanWifi,
  onConnectWifi,
  onToggleBluetooth,
  onToggleBluetoothDevice,
  onRefreshHardware,
}) => {
  const [battery, setBattery] = useState<BatteryInfo | null>(null);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [fallbackNow, setFallbackNow] = useState(() => new Date());
  const now = externalNow ?? fallbackNow;
  const [activeDrawer, setActiveDrawer] = useState<QuickDrawerKind>(null);
  const [busyBtId, setBusyBtId] = useState<string | null>(null);
  const [localBrightness, setLocalBrightness] = useState<number>(
    systemHardware?.brightness?.value ?? 80
  );

  const isElectron =
    typeof window !== 'undefined' && Boolean(window.aenzoriaElectron?.isElectron);

  useEffect(() => {
    window.aenzoriaElectron?.refreshSystemState?.(false).catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof systemHardware?.brightness?.value === 'number') {
      setLocalBrightness(
        Math.max(0, Math.min(100, Math.round(systemHardware.brightness.value)))
      );
    }
  }, [systemHardware?.brightness?.value]);

  // 250ms fallback check only if parent didn't pass externalNow
  useEffect(() => {
    if (externalNow) return;
    let lastStr = formatSystemClock(new Date());
    const id = window.setInterval(() => {
      const cur = new Date();
      const nextStr = formatSystemClock(cur);
      if (nextStr !== lastStr) {
        lastStr = nextStr;
        setFallbackNow(cur);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [externalNow]);

  useEffect(() => {
    if (!config.widgets.mouse) return;
    const onMove = (e: MouseEvent) => {
      setMousePos({ x: Math.round(e.clientX), y: Math.round(e.clientY) });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [config.widgets.mouse]);

  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        chargingTime: number;
        dischargingTime: number;
        addEventListener: (ev: string, fn: () => void) => void;
        removeEventListener: (ev: string, fn: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return;
    let disposed = false;
    let batRef: {
      level: number;
      charging: boolean;
      chargingTime: number;
      dischargingTime: number;
      addEventListener: (ev: string, fn: () => void) => void;
      removeEventListener: (ev: string, fn: () => void) => void;
    } | null = null;
    const update = () => {
      if (disposed || !batRef) return;
      const pct = Math.round(batRef.level * 100);
      const remSec =
        !batRef.charging &&
        Number.isFinite(batRef.dischargingTime) &&
        batRef.dischargingTime > 0
          ? Math.round(batRef.dischargingTime)
          : -1;
      const fullSec =
        batRef.charging &&
        Number.isFinite(batRef.chargingTime) &&
        batRef.chargingTime > 0
          ? Math.round(batRef.chargingTime)
          : -1;
      setBattery({
        level: pct,
        charging: batRef.charging,
        remainingSec: remSec,
        timeToFullSec: fullSec,
      });
    };
    nav
      .getBattery()
      .then((b) => {
        if (disposed) return;
        batRef = b;
        update();
        b.addEventListener('levelchange', update);
        b.addEventListener('chargingchange', update);
        b.addEventListener('chargingtimechange', update);
        b.addEventListener('dischargingtimechange', update);
      })
      .catch(() => {});
    return () => {
      disposed = true;
      if (batRef) {
        batRef.removeEventListener('levelchange', update);
        batRef.removeEventListener('chargingchange', update);
        batRef.removeEventListener('chargingtimechange', update);
        batRef.removeEventListener('dischargingtimechange', update);
      }
    };
  }, []);

  useEffect(() => {
    if (!config.widgets.weather) return;
    const url =
      typeof window !== 'undefined' && window.location.protocol === 'file:'
        ? 'https://api.open-meteo.com/v1/forecast?latitude=-33.4489&longitude=-70.6693&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto'
        : '/api/weather';
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.current) {
          const info = {
            temp: Math.round(d.current.temperature_2m),
            wind: Math.round(d.current.wind_speed_10m),
            code: Number(d.current.weather_code ?? 0),
            ts: Date.now(),
          };
          setWeather({ temp: info.temp, wind: info.wind });
          try {
            window.localStorage.setItem(
              'aenzoria_weather_cache',
              JSON.stringify(info)
            );
            window.dispatchEvent(
              new CustomEvent('aenzoria-weather-update', { detail: info })
            );
          } catch {
            // ignore storage quota errors
          }
        }
      })
      .catch(() => {});
  }, [config.widgets.weather]);

  const pendingTasks = config.tasks.filter((t) => !t.d).slice(0, 3);
  const goalMl = Math.max(100, Math.round(config.water_goal_l * 1000));
  const c1 =
    WORLD_CITIES.find((c) => c.id === config.world_city_1)?.label || 'City 1';
  const c2 =
    WORLD_CITIES.find((c) => c.id === config.world_city_2)?.label || 'City 2';

  const daysLeft = (() => {
    if (!config.countdown_date) return 0;
    const target = new Date(`${config.countdown_date}T00:00:00`);
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    const diff = target.getTime() - todayStart.getTime();
    return Number.isFinite(diff) ? Math.max(0, Math.round(diff / 86400000)) : 0;
  })();

  const winPower = systemHardware?.power;
  const resolvedPower: PowerBatteryInfo | null = winPower
    ? winPower
    : battery
    ? {
        hasBattery: true,
        percent: battery.level,
        charging: battery.charging,
        pluggedIn: battery.charging,
        activelyCharging: battery.charging && battery.level < 100,
        fullyCharged: battery.charging && battery.level >= 100,
        batterySaver: false,
        remainingSec: battery.remainingSec,
        timeToFullSec: battery.timeToFullSec,
        powerMode: 'Equilibrado',
      }
    : null;

  const batMeta = getBatteryVisualMeta(resolvedPower);

  const activeCards: React.ReactNode[] = [];

  if (config.widgets.week) {
    const startOffset =
      config.week_start === 'Monday'
        ? (now.getDay() + 6) % 7
        : now.getDay();
    const weekStartDate = new Date(now);
    weekStartDate.setDate(now.getDate() - startOffset);
    const weekLetters =
      config.week_start === 'Monday'
        ? ['L', 'M', 'X', 'J', 'V', 'S', 'D']
        : ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(weekStartDate);
      dt.setDate(weekStartDate.getDate() + i);
      return {
        label: weekLetters[i],
        num: dt.getDate(),
        isToday: dt.toDateString() === now.toDateString(),
      };
    });

    activeCards.push(
      <div
        key="week"
        className="rounded-xl bg-[#15161f] border border-white/8 p-2.5 flex flex-col justify-between gap-1.5"
      >
        <div className="flex items-center justify-between gap-1.5 text-[10.5px] font-bold tracking-wide text-zinc-300">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#2f9bff]" />
            THIS WEEK
          </span>
        </div>
        <div className="grid grid-cols-7 gap-0.5 text-center">
          {weekDays.map((d, idx) => (
            <div key={idx} className="flex flex-col items-center gap-0.5">
              <span className="text-[8.5px] text-zinc-500 font-semibold">
                {d.label}
              </span>
              <span
                className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-mono-tabular ${
                  d.isToday
                    ? 'bg-[#2f9bff] text-white font-bold'
                    : 'text-zinc-300'
                }`}
              >
                {d.num}
              </span>
            </div>
          ))}
        </div>
        {calendarEvents.length === 0 && pendingTasks.length === 0 ? (
          <p className="text-[10.5px] text-zinc-400">All done today</p>
        ) : (
          <ul className="space-y-0.5 text-[10.5px] text-zinc-300">
            {calendarEvents.slice(0, 1).map((ev) => (
              <li key={ev.id} className="truncate text-[#7dd3fc]">
                · {ev.summary}
              </li>
            ))}
            {pendingTasks.slice(0, 1).map((t) => (
              <li key={t.id} className="truncate">
                · {t.due ? `${t.due.slice(11, 16)} ` : ''}
                {t.t}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (config.widgets.battery) {
    activeCards.push(
      <div
        key="battery"
        className="col-span-2 rounded-xl bg-[#15161f] border border-white/10 p-2.5 flex items-center gap-3"
      >
        <div className="shrink-0 flex items-center justify-center">
          <BatteryRing
            percent={batMeta.hasBattery ? batMeta.percent : 100}
            charging={batMeta.isCharging}
            primaryColor={batMeta.primaryColor}
            secondaryColor={batMeta.secondaryColor}
            glowColor={batMeta.glowColor}
            size={56}
            strokeWidth={5}
            showPercentInside
          />
        </div>

        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
          <div className="flex items-center justify-between gap-2 text-[10.5px] font-medium text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200 truncate">
              {batMeta.isCharging ? (
                <BatteryCharging
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: batMeta.secondaryColor }}
                />
              ) : (
                <Battery
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: batMeta.primaryColor }}
                />
              )}
              <span>{batMeta.hasBattery ? 'Batería' : 'Energía PC'}</span>
            </span>
            {resolvedPower && (
              <span className="text-[10px] text-zinc-400 truncate shrink-0">
                {batMeta.powerMode}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            {batMeta.isCharging && (
              <Zap
                className="w-3.5 h-3.5 shrink-0 animate-pulse"
                style={{ color: batMeta.secondaryColor }}
              />
            )}
            <p
              className={`text-[12.5px] font-display font-bold truncate ${
                batMeta.isCharging
                  ? 'bg-gradient-to-r from-[#34d399] to-[#22d3ee] bg-clip-text text-transparent'
                  : 'text-white'
              }`}
            >
              {batMeta.statusLabel}
            </p>
          </div>

          <p className="text-[11px] text-zinc-400 tabular-nums truncate">
            {batMeta.timeLabel}
          </p>
        </div>
      </div>
    );
  }

  if (config.widgets.water) {
    activeCards.push(
      <div
        key="water"
        className="rounded-xl bg-[#15161f] border border-white/8 p-3 flex flex-col gap-1.5"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-zinc-300">
          <Droplets className="w-3.5 h-3.5 text-[#2f9bff]" />
          WATER
        </div>
        <p className="text-sm font-mono-tabular font-semibold text-white">
          {(config.water_ml / 1000).toFixed(1)} / {config.water_goal_l.toFixed(1)}{' '}
          L
        </p>
        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-[#2f9bff] rounded-full"
            style={{
              width: `${Math.min(100, (config.water_ml / goalMl) * 100)}%`,
            }}
          />
        </div>
      </div>
    );
  }

  if (config.widgets.focus_today) {
    activeCards.push(
      <div
        key="focus"
        className="rounded-xl bg-[#15161f] border border-white/8 p-3 flex flex-col gap-1"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-zinc-300">
          <Flame className="w-3.5 h-3.5 text-[#8a6cf0]" />
          FOCUS TODAY
        </div>
        <p className="text-lg font-display font-bold text-white tabular-nums">
          {config.pomo_focus_min_today} min
        </p>
        <p className="text-[11px] text-zinc-400 tabular-nums">
          {config.pomo_sessions_today} sesión(es) completadas
        </p>
      </div>
    );
  }

  if (config.widgets.worldclock) {
    activeCards.push(
      <div
        key="worldclock"
        className="rounded-xl bg-[#15161f] border border-white/8 p-3 flex flex-col gap-1"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-zinc-300">
          <Globe className="w-3.5 h-3.5 text-[#7c5cff]" />
          WORLD CLOCK
        </div>
        <div className="text-xs font-mono-tabular text-zinc-200 flex justify-between">
          <span>{c1}</span>
          <span className="font-semibold text-white">
            {formatWorldClock(config.world_city_1, now)}
          </span>
        </div>
        <div className="text-xs font-mono-tabular text-zinc-400 flex justify-between">
          <span>{c2}</span>
          <span>{formatWorldClock(config.world_city_2, now)}</span>
        </div>
      </div>
    );
  }

  if (config.widgets.weather) {
    activeCards.push(
      <div
        key="weather"
        className="rounded-xl bg-[#15161f] border border-white/8 p-3 flex flex-col gap-1"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-zinc-300">
          <CloudSun className="w-3.5 h-3.5 text-[#f5a623]" />
          WEATHER
        </div>
        <p className="text-lg font-display font-bold text-white tabular-nums">
          {weather ? `${weather.temp}°C` : '—'}
        </p>
        <p className="text-[11px] text-zinc-300 font-mono-tabular">
          {weather ? `Viento ${weather.wind} km/h` : 'Sin datos de clima'}
        </p>
      </div>
    );
  }

  if (config.widgets.countdown) {
    activeCards.push(
      <div
        key="countdown"
        className="rounded-xl bg-[#15161f] border border-white/8 p-3 flex flex-col gap-1"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-zinc-300">
          <Clock className="w-3.5 h-3.5 text-[#ec4899]" />
          COUNTDOWN
        </div>
        <p className="text-lg font-display font-bold text-white tabular-nums">
          {daysLeft} días
        </p>
        <p className="text-[11px] text-zinc-400 truncate">
          para {config.countdown_title || config.countdown_date}
        </p>
      </div>
    );
  }

  if (config.widgets.mouse) {
    activeCards.push(
      <div
        key="mouse"
        className="rounded-xl bg-[#15161f] border border-white/8 p-3 flex flex-col gap-1"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-zinc-300">
          <MousePointer className="w-3.5 h-3.5 text-zinc-300" />
          MOUSE
        </div>
        <p className="text-sm font-mono-tabular font-semibold text-white">
          X {mousePos.x} · Y {mousePos.y}
        </p>
        <p className="text-[11px] text-zinc-400">Posición en tiempo real</p>
      </div>
    );
  }

  const wifi = systemHardware?.wifi;
  const lan = systemHardware?.lan;
  const bt = systemHardware?.bluetooth;
  const brightness = systemHardware?.brightness;

  const accent = config.accent || '#60a5fa';
  const isLightAccent = accent.toLowerCase() === '#f4f4f8';
  const activeTileText = isLightAccent ? '#09090d' : '#ffffff';
  const activeTileSub = isLightAccent
    ? 'rgba(9, 9, 13, 0.72)'
    : 'rgba(255, 255, 255, 0.8)';
  const activeTileDivider = isLightAccent
    ? 'rgba(9, 9, 13, 0.16)'
    : 'rgba(255, 255, 255, 0.22)';

  const wifiOn = Boolean(wifi?.enabled ?? wifi?.connected);
  const wifiLabel = wifi?.connected
    ? wifi.ssid || wifi.adapterName || 'Wi-Fi conectado'
    : wifiOn
    ? 'Sin conexión'
    : 'Desactivado';
  const wifiSub = wifi?.connected
    ? wifi.signal > 0
      ? `Wi-Fi · ${wifi.signal}%`
      : 'Wi-Fi · Conectado'
    : wifiOn
    ? 'Disponible'
    : 'Wi-Fi';

  const connectedBt = bt?.devices?.filter((d) => d.connected) ?? [];
  const btOn = Boolean(bt?.enabled);
  const btTitle =
    connectedBt.length > 0
      ? connectedBt.length === 1
        ? connectedBt[0].name
        : `${connectedBt[0].name} +${connectedBt.length - 1}`
      : btOn
      ? 'Activado'
      : 'Apagado';
  const btSub =
    connectedBt.length > 0 && connectedBt[0].battery !== null
      ? `Bluetooth · ${connectedBt[0].battery}%`
      : btOn
      ? 'Bluetooth'
      : 'Desactivado';

  const hasBattery = Boolean(resolvedPower?.hasBattery);
  const thirdTileActive = hasBattery
    ? batMeta.isCharging || batMeta.percent > 20
    : Boolean(lan?.connected);
  const thirdTileTitle = hasBattery
    ? `${batMeta.percent}%`
    : lan?.connected
    ? 'Cable conectado'
    : 'Ethernet LAN';
  const thirdTileSub = hasBattery
    ? lan?.connected
      ? `LAN ${lan.speedMbps ? `${lan.speedMbps}M` : 'OK'} · ${
          batMeta.isCharging ? 'Cargando ⚡' : 'En batería'
        }`
      : batMeta.isCharging
      ? 'Cargando ⚡'
      : 'En batería'
    : lan?.connected
    ? lan.speedMbps
      ? `${lan.speedMbps} Mbps`
      : lan.ip || 'Conectado'
    : 'Cable desconectado';

  const displayBrightness = Math.max(
    0,
    Math.min(100, Math.round(brightness?.value ?? localBrightness))
  );
  const displayVolume = systemAudio.muted
    ? 0
    : Math.max(0, Math.min(100, Math.round(systemAudio.volume)));
  const SpeakerIcon =
    systemAudio.muted || displayVolume === 0
      ? VolumeX
      : displayVolume < 45
      ? Volume1
      : Volume2;

  const toggleDrawer = (kind: QuickDrawerKind) => {
    setActiveDrawer((cur) => {
      const next = cur === kind ? null : kind;
      if (next === 'wifi') onScanWifi();
      if (next === 'audio') {
        onRefreshHardware?.();
        window.aenzoriaElectron?.refreshSystemState?.(false).catch(() => {});
      }
      return next;
    });
  };

  return (
    <div className="flex flex-col h-full gap-2 px-1 py-0.5 overflow-y-auto">
      {/* Windows 11 Quick Settings Dark Mica / Acrylic Panel */}
      <div
        className="shrink-0 p-2.5 flex flex-col gap-2"
        style={{
          backgroundColor: 'rgba(28, 28, 36, 0.78)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          border: '1px solid rgba(255, 255, 255, 0.09)',
          borderRadius: '12px',
          boxShadow:
            '0 10px 28px -10px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        }}
      >
        {/* Top Row: 3 Windows 11 Split / Status Tiles */}
        <div className="grid grid-cols-3 gap-1.5">
          {/* 1. Wi-Fi Split Tile */}
          <div
            className="flex items-stretch rounded-[10px] overflow-hidden transition-all h-[46px]"
            style={
              wifiOn
                ? {
                    backgroundColor: accent,
                    color: activeTileText,
                    border: '1px solid rgba(255,255,255,0.14)',
                    boxShadow: `0 6px 16px -8px ${accent}99`,
                  }
                : {
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    color: '#e4e4e7',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                  }
            }
          >
            <button
              type="button"
              onClick={() => onToggleWifi(!wifiOn)}
              title={wifiOn ? 'Desactivar Wi-Fi' : 'Activar Wi-Fi'}
              className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-left cursor-pointer hover:brightness-105 active:scale-[0.98] transition-all"
            >
              {wifiOn ? (
                <Wifi className="w-4 h-4 shrink-0" strokeWidth={1.9} />
              ) : (
                <WifiOff
                  className="w-4 h-4 shrink-0 opacity-65"
                  strokeWidth={1.9}
                />
              )}
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-semibold truncate">
                  {wifiLabel}
                </div>
                <div
                  className="text-[9.5px] truncate font-mono-tabular"
                  style={{
                    color: wifiOn ? activeTileSub : 'rgba(161, 161, 170, 0.85)',
                  }}
                >
                  {wifiSub}
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => toggleDrawer('wifi')}
              aria-label="Ver redes Wi-Fi cercanas"
              title="Redes Wi-Fi disponibles"
              className="w-7 shrink-0 flex items-center justify-center cursor-pointer hover:bg-black/15 active:bg-black/25 transition-colors"
              style={{
                borderLeft: `1px solid ${
                  wifiOn ? activeTileDivider : 'rgba(255,255,255,0.08)'
                }`,
              }}
            >
              {activeDrawer === 'wifi' ? (
                <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
              )}
            </button>
          </div>

          {/* 2. Bluetooth Split Tile */}
          <div
            className="flex items-stretch rounded-[10px] overflow-hidden transition-all h-[46px]"
            style={
              btOn
                ? {
                    backgroundColor: accent,
                    color: activeTileText,
                    border: '1px solid rgba(255,255,255,0.14)',
                    boxShadow: `0 6px 16px -8px ${accent}99`,
                  }
                : {
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    color: '#e4e4e7',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                  }
            }
          >
            <button
              type="button"
              onClick={() => onToggleBluetooth(!btOn)}
              title={btOn ? 'Apagar Bluetooth' : 'Encender Bluetooth'}
              className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-left cursor-pointer hover:brightness-105 active:scale-[0.98] transition-all"
            >
              <Bluetooth
                className={`w-4 h-4 shrink-0 ${btOn ? '' : 'opacity-65'}`}
                strokeWidth={1.9}
              />
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-semibold truncate">
                  {btTitle}
                </div>
                <div
                  className="text-[9.5px] truncate font-mono-tabular"
                  style={{
                    color: btOn ? activeTileSub : 'rgba(161, 161, 170, 0.85)',
                  }}
                >
                  {btSub}
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => toggleDrawer('bluetooth')}
              aria-label="Ver dispositivos Bluetooth"
              title="Dispositivos Bluetooth"
              className="w-7 shrink-0 flex items-center justify-center cursor-pointer hover:bg-black/15 active:bg-black/25 transition-colors"
              style={{
                borderLeft: `1px solid ${
                  btOn ? activeTileDivider : 'rgba(255,255,255,0.08)'
                }`,
              }}
            >
              {activeDrawer === 'bluetooth' ? (
                <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
              )}
            </button>
          </div>

          {/* 3. Battery / LAN Ethernet Dynamic Status Tile */}
          <button
            type="button"
            onClick={() => {
              onRefreshHardware?.();
              window.aenzoriaElectron?.refreshSystemState?.(false).catch(() => {});
            }}
            title="Actualizar estado de batería y red cableada"
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-[10px] text-left transition-all h-[46px] cursor-pointer hover:brightness-110 active:scale-[0.98]"
            style={{
              backgroundColor: thirdTileActive
                ? 'rgba(255, 255, 255, 0.1)'
                : 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.09)',
            }}
          >
            {hasBattery ? (
              batMeta.isCharging ? (
                <BatteryCharging
                  className="w-4 h-4 shrink-0"
                  style={{ color: batMeta.secondaryColor }}
                  strokeWidth={1.9}
                />
              ) : (
                <Battery
                  className="w-4 h-4 shrink-0"
                  style={{ color: batMeta.primaryColor }}
                  strokeWidth={1.9}
                />
              )
            ) : (
              <Cable
                className="w-4 h-4 shrink-0"
                style={{ color: lan?.connected ? '#22c55e' : '#71717a' }}
                strokeWidth={1.9}
              />
            )}
            <div className="min-w-0 leading-tight flex-1">
              <div className="text-[11px] font-semibold text-white truncate tabular-nums">
                {thirdTileTitle}
              </div>
              <div className="text-[9.5px] text-zinc-400 truncate tabular-nums">
                {thirdTileSub}
              </div>
            </div>
          </button>
        </div>

        {/* Expandable Inline Quick-Settings Tray (Wi-Fi / Bluetooth / Audio Outputs) */}
        {activeDrawer === 'wifi' && (
          <div className="rounded-[9px] bg-black/30 border border-white/8 p-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold text-zinc-300">
                Redes Wi-Fi cercanas
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onScanWifi}
                  title="Escanear redes"
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/8 hover:bg-white/14 text-[10px] text-zinc-200 cursor-pointer"
                >
                  <RefreshCw className="w-2.5 h-2.5" />
                  <span>Buscar</span>
                </button>
                {isElectron && (
                  <button
                    type="button"
                    onClick={() => window.aenzoriaElectron?.launchApp?.('wifi')}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/8 hover:bg-white/14 text-[10px] text-zinc-200 cursor-pointer"
                  >
                    <ExternalLink className="w-2.5 h-2.5" />
                    <span>Ajustes de red</span>
                  </button>
                )}
              </div>
            </div>
            {wifi?.networks && wifi.networks.length > 0 ? (
              <div className="max-h-20 overflow-y-auto space-y-1">
                {wifi.networks.slice(0, 6).map((net) => (
                  <button
                    key={net.ssid}
                    type="button"
                    onClick={() => onConnectWifi(net.ssid)}
                    className="w-full flex items-center justify-between px-2 py-1 rounded bg-white/[0.04] hover:bg-white/10 text-[11px] text-zinc-100 cursor-pointer"
                  >
                    <span className="truncate font-medium">{net.ssid}</span>
                    <span className="text-[10px] text-zinc-400 font-mono-tabular shrink-0">
                      {net.connected ? 'Conectada' : `${net.signal}%`}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[10.5px] text-zinc-400">
                {wifiOn
                  ? 'No se detectaron otras redes disponibles.'
                  : 'Activa el Wi-Fi para ver redes cercanas.'}
              </p>
            )}
          </div>
        )}

        {activeDrawer === 'bluetooth' && (
          <div className="rounded-[9px] bg-black/30 border border-white/8 p-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold text-zinc-300">
                Dispositivos Bluetooth
              </span>
              {isElectron && (
                <button
                  type="button"
                  onClick={() => window.aenzoriaElectron?.launchApp?.('bluetooth')}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/8 hover:bg-white/14 text-[10px] text-zinc-200 cursor-pointer"
                >
                  <ExternalLink className="w-2.5 h-2.5" />
                  <span>Emparejar en Windows</span>
                </button>
              )}
            </div>
            {bt?.devices && bt.devices.length > 0 ? (
              <div className="max-h-20 overflow-y-auto space-y-1">
                {bt.devices.slice(0, 6).map((dev) => (
                  <div
                    key={dev.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white/[0.04] text-[11px]"
                  >
                    <span className="text-zinc-200 truncate">{dev.name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {dev.battery !== null && (
                        <span className="text-[10px] font-mono-tabular text-[#34c759]">
                          {dev.battery}%
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={busyBtId === dev.id}
                        onClick={() => {
                          setBusyBtId(dev.id);
                          onToggleBluetoothDevice(dev.id, !dev.connected);
                          window.setTimeout(() => setBusyBtId(null), 1200);
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium cursor-pointer disabled:opacity-60 ${
                          dev.connected
                            ? 'bg-[#34c759]/20 text-[#34c759]'
                            : 'bg-white/10 text-zinc-200 hover:bg-white/18'
                        }`}
                      >
                        {busyBtId === dev.id
                          ? '...'
                          : dev.connected
                          ? 'Desconectar'
                          : 'Conectar'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[10.5px] text-zinc-400">
                {btOn
                  ? 'Sin dispositivos emparejados detectados.'
                  : 'Enciende Bluetooth para conectar dispositivos.'}
              </p>
            )}
          </div>
        )}

        {activeDrawer === 'audio' && (
          <div className="rounded-[9px] bg-black/30 border border-white/8 p-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold text-zinc-300">
                Salida de audio
              </span>
              <div className="flex items-center gap-1.5">
                {isElectron && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        window.aenzoriaElectron?.launchApp?.('sndvol')
                      }
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/8 hover:bg-white/14 text-[10px] text-zinc-200 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-2.5 h-2.5" />
                      <span>Mezclador</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        window.aenzoriaElectron?.launchApp?.('sound')
                      }
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/8 hover:bg-white/14 text-[10px] text-zinc-200 cursor-pointer"
                    >
                      <ExternalLink className="w-2.5 h-2.5" />
                      <span>Sonido</span>
                    </button>
                  </>
                )}
              </div>
            </div>
            {systemAudio.outputs && systemAudio.outputs.length > 0 ? (
              <div className="max-h-20 overflow-y-auto space-y-1">
                {systemAudio.outputs.map((out) => (
                  <button
                    key={out.id}
                    type="button"
                    onClick={() => {
                      window.aenzoriaElectron?.setAudioOutput?.(out.id);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded text-[11px] text-left cursor-pointer transition-colors ${
                      out.active
                        ? 'bg-white/12 text-white font-medium'
                        : 'bg-white/[0.03] text-zinc-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="truncate">{out.name}</span>
                    {out.active ? (
                      <span
                        className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded shrink-0"
                        style={{
                          backgroundColor: `${accent}33`,
                          color: isLightAccent ? '#ffffff' : accent,
                        }}
                      >
                        Activo
                      </span>
                    ) : (
                      <span className="text-[9.5px] text-zinc-400 shrink-0">
                        Elegir
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[10.5px] text-zinc-300 truncate">
                {systemAudio.outputName ||
                  (isElectron
                    ? 'Altavoces del sistema (Windows Core Audio)'
                    : 'Audio de la aplicación')}
              </p>
            )}
          </div>
        )}

        {/* Bottom Row: 2 Windows 11 Sliders (Brightness + Master Volume) */}
        <div className="grid grid-cols-1 gap-1.5 pt-0.5">
          {/* Brightness Slider */}
          <div className="flex items-center gap-2.5 h-7 px-1">
            <button
              type="button"
              onClick={() => {
                if (isElectron) {
                  window.aenzoriaElectron?.launchApp?.('display');
                } else {
                  const next = displayBrightness >= 95 ? 50 : 100;
                  setLocalBrightness(next);
                  onSetBrightness(next);
                }
              }}
              title="Brillo de pantalla (clic para ajustes de pantalla)"
              aria-label="Brillo de pantalla"
              className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <Sun className="w-4 h-4" strokeWidth={1.85} />
            </button>

            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={displayBrightness}
              onChange={(e) => {
                const val = Number(e.target.value);
                setLocalBrightness(val);
                onSetBrightness(val);
              }}
              aria-label="Control deslizante de brillo"
              className="flex-1 win11-slider"
              style={
                {
                  '--slider-accent': accent,
                  background: `linear-gradient(to right, ${accent} ${displayBrightness}%, rgba(255, 255, 255, 0.16) ${displayBrightness}%)`,
                } as React.CSSProperties
              }
            />

            <span className="w-8 text-right text-[11px] font-mono-tabular font-semibold text-zinc-200 whitespace-nowrap shrink-0">
              {displayBrightness}%
            </span>
          </div>

          {/* Master Volume Slider */}
          <div className="flex items-center gap-2.5 h-7 px-1">
            <button
              type="button"
              onClick={onToggleMute}
              title={systemAudio.muted ? 'Activar sonido' : 'Silenciar'}
              aria-label={systemAudio.muted ? 'Activar sonido' : 'Silenciar'}
              className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                systemAudio.muted || displayVolume === 0
                  ? 'text-rose-400 bg-rose-500/15 hover:bg-rose-500/25'
                  : 'text-zinc-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <SpeakerIcon className="w-4 h-4" strokeWidth={1.85} />
            </button>

            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={displayVolume}
              onChange={(e) => onSetVolume(Number(e.target.value))}
              aria-label="Control deslizante de volumen maestro"
              className="flex-1 win11-slider"
              style={
                {
                  '--slider-accent': accent,
                  background: `linear-gradient(to right, ${accent} ${displayVolume}%, rgba(255, 255, 255, 0.16) ${displayVolume}%)`,
                } as React.CSSProperties
              }
            />

            <span className="w-8 text-right text-[11px] font-mono-tabular font-semibold text-zinc-200 whitespace-nowrap shrink-0">
              {displayVolume}%
            </span>

            <button
              type="button"
              onClick={() => toggleDrawer('audio')}
              title="Salidas de audio y mezclador de volumen"
              aria-label="Seleccionar salida de audio o abrir mezclador"
              className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                activeDrawer === 'audio'
                  ? 'bg-white/14 text-white'
                  : 'text-zinc-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              {activeDrawer === 'audio' ? (
                <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Classic Widget Cards */}
      {activeCards.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {activeCards}
        </div>
      )}
    </div>
  );
};
