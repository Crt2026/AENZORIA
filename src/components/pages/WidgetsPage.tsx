import React, { useEffect, useRef, useState } from 'react';
import {
  Bluetooth,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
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
import { AenzoriaConfig } from '../../types/aenzoria';
import { CalendarEventItem } from '../../services/googleWorkspace';
import {
  PowerBatteryInfo,
  SystemAudioState,
  SystemHardwareState,
} from '../../types/electron';
import { getBatteryVisualMeta } from '../../utils/battery';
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

const MarqueeText: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className = '' }) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLSpanElement | null>(null);
  const [overflowPx, setOverflowPx] = useState(0);

  useEffect(() => {
    const measure = () => {
      const vp = viewportRef.current;
      const tr = trackRef.current;
      if (!vp || !tr) return;
      const diff = Math.ceil(tr.scrollWidth - vp.clientWidth);
      setOverflowPx(diff > 2 ? diff : 0);
    };

    measure();
    const raf = window.requestAnimationFrame(measure);
    const vp = viewportRef.current;
    let ro: ResizeObserver | null = null;
    if (vp && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(vp);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [text]);

  const isOverflow = overflowPx > 2;
  const dist = isOverflow ? -(overflowPx + 6) : 0;
  const durationSec = isOverflow
    ? Math.max(4.5, Math.min(14, (overflowPx + 6) * 0.085 + 3.2))
    : 0;

  return (
    <div
      ref={viewportRef}
      className={`widgets-marquee-viewport ${
        isOverflow ? 'widgets-marquee-viewport--overflow' : ''
      }`}
    >
      <span
        ref={trackRef}
        className={`widgets-marquee-track ${
          isOverflow ? 'widgets-marquee-track--animate' : ''
        } ${className}`}
        style={
          isOverflow
            ? ({
                '--marquee-dist': `${dist}px`,
                '--marquee-duration': `${durationSec.toFixed(2)}s`,
              } as React.CSSProperties)
            : undefined
        }
      >
        {text}
      </span>
    </div>
  );
};

export const WidgetsPage: React.FC<WidgetsPageProps> = ({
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
  const [activeDrawer, setActiveDrawer] = useState<QuickDrawerKind>(null);
  const [busyBtId, setBusyBtId] = useState<string | null>(null);
  const [localBrightness, setLocalBrightness] = useState<number>(
    systemHardware?.brightness?.value ?? 80
  );
  const [localVolume, setLocalVolume] = useState<number>(() =>
    systemAudio.muted
      ? 0
      : Math.max(0, Math.min(100, Math.round(systemAudio.volume)))
  );
  const [brightnessDragging, setBrightnessDragging] = useState(false);
  const [volumeDragging, setVolumeDragging] = useState(false);
  const volDragUntilRef = useRef<number>(0);
  const brightDragUntilRef = useRef<number>(0);
  const lastVolEmitRef = useRef<number>(0);
  const lastBrightEmitRef = useRef<number>(0);

  const isElectron =
    typeof window !== 'undefined' && Boolean(window.aenzoriaElectron?.isElectron);

  useEffect(() => {
    window.aenzoriaElectron?.refreshSystemState?.(false).catch(() => {});
  }, []);

  useEffect(() => {
    if (Date.now() < brightDragUntilRef.current) return;
    if (typeof systemHardware?.brightness?.value === 'number') {
      setLocalBrightness(
        Math.max(0, Math.min(100, Math.round(systemHardware.brightness.value)))
      );
    }
  }, [systemHardware?.brightness?.value]);

  useEffect(() => {
    if (Date.now() < volDragUntilRef.current) return;
    setLocalVolume(
      systemAudio.muted
        ? 0
        : Math.max(0, Math.min(100, Math.round(systemAudio.volume)))
    );
  }, [systemAudio.volume, systemAudio.muted]);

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

  const pendingTasks = config.tasks.filter((t) => !t.d);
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

  const wifi = systemHardware?.wifi;
  const lan = systemHardware?.lan;
  const bt = systemHardware?.bluetooth;

  const appleBlue = '#0A84FF';
  const activeTileText = '#ffffff';
  const activeTileDivider = 'rgba(255, 255, 255, 0.24)';

  const wifiOn = Boolean(wifi?.enabled ?? wifi?.connected);
  const wifiLabel = wifi?.connected
    ? wifi.ssid || wifi.adapterName || 'Wi-Fi'
    : wifiOn
    ? 'Wi-Fi'
    : 'Apagado';

  const connectedBt = bt?.devices?.filter((d) => d.connected) ?? [];
  const btOn = Boolean(bt?.enabled);
  const btTitle =
    connectedBt.length > 0
      ? connectedBt.map((d) => d.name).join(', ')
      : btOn
      ? bt?.supported === false
        ? 'No disponible'
        : 'Bluetooth'
      : 'Apagado';

  const displayBrightness = Math.max(
    0,
    Math.min(100, Math.round(localBrightness))
  );
  const displayVolume = localVolume;

  const pctFromPointer = (el: HTMLElement, clientX: number): number => {
    const rect = el.getBoundingClientRect();
    const ratio = (clientX - rect.left) / Math.max(1, rect.width);
    return Math.max(0, Math.min(100, Math.round(ratio * 100)));
  };

  const commitBrightness = (val: number, force = false) => {
    brightDragUntilRef.current = Date.now() + 450;
    setLocalBrightness(val);
    const nowTs = Date.now();
    if (force || nowTs - lastBrightEmitRef.current >= 45) {
      lastBrightEmitRef.current = nowTs;
      onSetBrightness(val);
    }
  };

  const commitVolume = (val: number, force = false) => {
    volDragUntilRef.current = Date.now() + 450;
    setLocalVolume(val);
    const nowTs = Date.now();
    if (force || nowTs - lastVolEmitRef.current >= 40) {
      lastVolEmitRef.current = nowTs;
      onSetVolume(val);
    }
  };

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
      if (next === 'audio' || next === 'bluetooth') {
        onRefreshHardware?.();
        window.aenzoriaElectron?.refreshSystemState?.(false).catch(() => {});
      }
      return next;
    });
  };

  const refreshAllHardware = () => {
    onRefreshHardware?.();
    window.aenzoriaElectron?.refreshSystemState?.(false).catch(() => {});
  };

  const batteryStatusText = !resolvedPower
    ? 'Detectando...'
    : !batMeta.hasBattery
    ? 'Corriente AC'
    : batMeta.isFull
    ? 'Carga completa'
    : batMeta.isCharging
    ? 'Cargando'
    : 'Con batería';

  const batteryStatusColor = !resolvedPower
    ? '#8e8e93'
    : batMeta.isCharging || batMeta.isFull || !batMeta.hasBattery
    ? '#30D158'
    : batMeta.percent < 15
    ? '#FF3B30'
    : batMeta.percent < 30
    ? '#FF9F0A'
    : '#f5f5f7';

  const daySummaryLine = (() => {
    const parts: string[] = [];
    if (calendarEvents.length > 0) {
      parts.push(calendarEvents[0].summary);
    } else if (pendingTasks.length > 0) {
      parts.push(`${pendingTasks.length} pendiente(s) · ${pendingTasks[0].t}`);
    } else {
      parts.push('Todo listo hoy');
    }
    if (weather) parts.push(`${weather.temp}°C`);
    else if (lan?.connected) parts.push(`LAN ${lan.speedMbps || 'OK'}`);
    return parts.join(' · ');
  })();

  return (
    <div className="h-full min-h-0 flex items-stretch gap-2 px-0.5 py-0.5 overflow-hidden">
      {/* Columna izquierda: iOS 27 Liquid Glass Control Center (Wi-Fi, Bluetooth, Brillo, Volumen) */}
      <div className="ios27-glass-card flex-1 min-w-0 h-full min-h-0 flex flex-col justify-between gap-1 rounded-[16px] px-2 py-1.5 overflow-hidden">
        {activeDrawer ? (
          <div className="flex flex-col h-full min-h-0 gap-1">
            <div className="flex items-center justify-between gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-white/85 hover:text-white cursor-pointer bg-transparent p-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>
                  {activeDrawer === 'wifi'
                    ? 'Redes Wi-Fi'
                    : activeDrawer === 'bluetooth'
                    ? 'Bluetooth'
                    : 'Salida audio'}
                </span>
              </button>

              <div className="flex items-center gap-1">
                {activeDrawer === 'wifi' && (
                  <button
                    type="button"
                    onClick={onScanWifi}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0A84FF]/20 hover:bg-[#0A84FF]/30 border border-[#0A84FF]/35 text-[9.5px] text-white cursor-pointer"
                  >
                    <RefreshCw className="w-2.5 h-2.5" />
                    Buscar
                  </button>
                )}
                {activeDrawer === 'audio' && isElectron && (
                  <button
                    type="button"
                    onClick={() => window.aenzoriaElectron?.launchApp?.('sndvol')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0A84FF]/20 hover:bg-[#0A84FF]/30 border border-[#0A84FF]/35 text-[9.5px] text-white cursor-pointer"
                  >
                    <SlidersHorizontal className="w-2.5 h-2.5" />
                    Mezclador
                  </button>
                )}
                {isElectron && (
                  <button
                    type="button"
                    onClick={() =>
                      window.aenzoriaElectron?.launchApp?.(
                        activeDrawer === 'wifi'
                          ? 'wifi'
                          : activeDrawer === 'bluetooth'
                          ? 'bluetooth'
                          : 'sound'
                      )
                    }
                    title="Abrir en Windows"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/8 hover:bg-white/14 text-[9.5px] text-zinc-200 cursor-pointer"
                  >
                    <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="ios-scroll-area flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
              {activeDrawer === 'wifi' &&
                (wifi?.networks && wifi.networks.length > 0 ? (
                  wifi.networks.slice(0, 8).map((net) => (
                    <button
                      key={net.ssid}
                      type="button"
                      onClick={() => onConnectWifi(net.ssid)}
                      title={net.ssid}
                      className={`w-full min-h-[26px] flex items-center justify-between gap-2 px-2 py-1 rounded-xl text-[10.5px] text-white cursor-pointer transition-colors ${
                        net.connected
                          ? 'bg-[#0A84FF]/22 border border-[#0A84FF]/40'
                          : 'bg-[#2c2c2e]/80 hover:bg-[#3a3a3c]'
                      }`}
                    >
                      <MarqueeText text={net.ssid} className="font-medium text-left" />
                      <span className="text-[9.5px] text-white/75 font-mono-tabular shrink-0">
                        {net.connected ? 'Conectada' : `${net.signal}%`}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-[10px] text-white/50 py-2">
                    {!isElectron
                      ? 'La lista de redes Wi-Fi reales requiere la app de escritorio Windows.'
                      : wifiOn
                      ? 'Sin otras redes detectadas.'
                      : 'Activa el Wi-Fi para ver redes.'}
                  </p>
                ))}

              {activeDrawer === 'bluetooth' &&
                (bt?.devices && bt.devices.length > 0 ? (
                  bt.devices.slice(0, 8).map((dev) => (
                    <div
                      key={dev.id}
                      title={dev.name}
                      className={`min-h-[26px] flex items-center justify-between gap-1.5 px-2 py-1 rounded-xl text-[10.5px] ${
                        dev.connected
                          ? 'bg-[#0A84FF]/20 border border-[#0A84FF]/35'
                          : 'bg-[#2c2c2e]/80'
                      }`}
                    >
                      <MarqueeText
                        text={
                          typeof dev.battery === 'number'
                            ? `${dev.name} (${dev.battery}%)`
                            : dev.name
                        }
                        className="text-white font-medium"
                      />
                      <button
                        type="button"
                        disabled={busyBtId === dev.id}
                        onClick={() => {
                          setBusyBtId(dev.id);
                          onToggleBluetoothDevice(dev.id, !dev.connected);
                          window.setTimeout(() => setBusyBtId(null), 1200);
                        }}
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-medium cursor-pointer disabled:opacity-60 shrink-0 ${
                          dev.connected
                            ? 'bg-[#30D158]/22 text-[#30D158]'
                            : 'bg-white/12 text-white hover:bg-white/20'
                        }`}
                      >
                        {busyBtId === dev.id
                          ? '...'
                          : dev.connected
                          ? 'Desconectar'
                          : 'Conectar'}
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-[10px] text-white/50 py-2">
                    {!isElectron
                      ? 'El control Bluetooth real de Windows requiere la app de escritorio.'
                      : btOn
                      ? 'Sin dispositivos emparejados.'
                      : 'Enciende Bluetooth para conectar.'}
                  </p>
                ))}

              {activeDrawer === 'audio' &&
                (systemAudio.outputs && systemAudio.outputs.length > 0 ? (
                  systemAudio.outputs.map((out) => (
                    <button
                      key={out.id}
                      type="button"
                      title={out.name}
                      onClick={() => {
                        window.aenzoriaElectron?.setAudioOutput?.(out.id);
                      }}
                      className={`w-full min-h-[26px] flex items-center justify-between gap-1.5 px-2 py-1 rounded-xl text-[10.5px] text-left cursor-pointer transition-colors ${
                        out.active
                          ? 'bg-[#0A84FF]/22 border border-[#0A84FF]/40 text-white font-medium'
                          : 'bg-[#2c2c2e]/80 text-white/75 hover:bg-[#3a3a3c] hover:text-white'
                      }`}
                    >
                      <MarqueeText text={out.name} className="text-left" />
                      {out.active && (
                        <span className="text-[9px] text-[#30D158] shrink-0">
                          Activo
                        </span>
                      )}
                    </button>
                  ))
                ) : (
                  <div className="py-2">
                    <MarqueeText
                      text={systemAudio.outputName || 'Altavoces del sistema'}
                      className="text-[10px] text-zinc-300"
                    />
                  </div>
                ))}
            </div>
          </div>
        ) : (
          <>
            {/* Fila superior: Wi-Fi + Bluetooth estilo iOS 27 Liquid Glass */}
            <div className="grid grid-cols-2 gap-1.5 shrink-0">
              <div
                className="flex items-stretch rounded-full overflow-hidden transition-all h-[32px]"
                style={
                  wifiOn
                    ? {
                        backgroundColor: appleBlue,
                        backgroundImage:
                          'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 68%)',
                        color: activeTileText,
                        border: '1px solid rgba(255,255,255,0.28)',
                        boxShadow:
                          'inset 0 1px 0 rgba(255,255,255,0.42), 0 6px 14px -4px rgba(10,132,255,0.55)',
                      }
                    : {
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        backgroundImage:
                          'linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 100%)',
                        color: '#f5f5f7',
                        border: '1px solid rgba(255, 255, 255, 0.14)',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16)',
                      }
                }
              >
                <button
                  type="button"
                  onClick={() => onToggleWifi(!wifiOn)}
                  title={`${wifiOn ? 'Desactivar Wi-Fi' : 'Activar Wi-Fi'} (${wifiLabel})`}
                  className="flex-1 min-w-0 flex items-center gap-1.5 px-2.5 text-left cursor-pointer hover:brightness-105 active:scale-[0.98] transition-all"
                >
                  {wifiOn ? (
                    <Wifi className="w-3.5 h-3.5 shrink-0" strokeWidth={2.1} />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5 shrink-0 opacity-60" strokeWidth={2} />
                  )}
                  <MarqueeText
                    text={wifiLabel}
                    className="text-[10px] font-semibold leading-tight"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => toggleDrawer('wifi')}
                  aria-label="Ver redes Wi-Fi cercanas"
                  className="w-[22px] shrink-0 flex items-center justify-center cursor-pointer hover:bg-black/15 transition-colors"
                  style={{
                    borderLeft: `1px solid ${
                      wifiOn ? activeTileDivider : 'rgba(255,255,255,0.1)'
                    }`,
                  }}
                >
                  <ChevronRight className="w-3 h-3" strokeWidth={2.1} />
                </button>
              </div>

              <div
                className="flex items-stretch rounded-full overflow-hidden transition-all h-[32px]"
                style={
                  btOn
                    ? {
                        backgroundColor: appleBlue,
                        backgroundImage:
                          'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 68%)',
                        color: activeTileText,
                        border: '1px solid rgba(255,255,255,0.28)',
                        boxShadow:
                          'inset 0 1px 0 rgba(255,255,255,0.42), 0 6px 14px -4px rgba(10,132,255,0.55)',
                      }
                    : {
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        backgroundImage:
                          'linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 100%)',
                        color: '#f5f5f7',
                        border: '1px solid rgba(255, 255, 255, 0.14)',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16)',
                      }
                }
              >
                <button
                  type="button"
                  onClick={() => onToggleBluetooth(!btOn)}
                  title={`${btOn ? 'Apagar Bluetooth' : 'Encender Bluetooth'} (${btTitle})`}
                  className="flex-1 min-w-0 flex items-center gap-1.5 px-2.5 text-left cursor-pointer hover:brightness-105 active:scale-[0.98] transition-all"
                >
                  <Bluetooth
                    className={`w-3.5 h-3.5 shrink-0 ${btOn ? '' : 'opacity-60'}`}
                    strokeWidth={2.1}
                  />
                  <MarqueeText
                    text={btTitle}
                    className="text-[10px] font-semibold leading-tight"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => toggleDrawer('bluetooth')}
                  aria-label="Ver dispositivos Bluetooth"
                  className="w-[22px] shrink-0 flex items-center justify-center cursor-pointer hover:bg-black/15 transition-colors"
                  style={{
                    borderLeft: `1px solid ${
                      btOn ? activeTileDivider : 'rgba(255,255,255,0.1)'
                    }`,
                  }}
                >
                  <ChevronRight className="w-3 h-3" strokeWidth={2.1} />
                </button>
              </div>
            </div>

            {/* Sliders iOS 18 Control Center (cápsula blanca sólida sobre riel oscuro) */}
            <div className="flex flex-col gap-1 shrink-0">
              <div className="flex items-center gap-1.5 h-[22px]">
                <button
                  type="button"
                  onClick={() => {
                    if (isElectron) {
                      window.aenzoriaElectron?.launchApp?.('display');
                    } else {
                      commitBrightness(displayBrightness >= 95 ? 50 : 100, true);
                    }
                  }}
                  title="Brillo de pantalla"
                  aria-label="Brillo de pantalla"
                  className="w-[22px] h-[22px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 active:scale-90 hover:text-white transition-all cursor-pointer shrink-0"
                >
                  <Sun className="w-3.5 h-3.5" strokeWidth={2} />
                </button>

                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Control deslizante de brillo"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={displayBrightness}
                  data-dragging={brightnessDragging ? 'true' : 'false'}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setBrightnessDragging(true);
                    commitBrightness(pctFromPointer(e.currentTarget, e.clientX), true);
                  }}
                  onPointerMove={(e) => {
                    if (!brightnessDragging) return;
                    e.stopPropagation();
                    commitBrightness(pctFromPointer(e.currentTarget, e.clientX), false);
                  }}
                  onPointerUp={(e) => {
                    if (!brightnessDragging) return;
                    e.stopPropagation();
                    setBrightnessDragging(false);
                    commitBrightness(pctFromPointer(e.currentTarget, e.clientX), true);
                  }}
                  onPointerCancel={() => setBrightnessDragging(false)}
                  className="touch-slider flex-1 h-[22px] flex items-center cursor-pointer"
                >
                  <div
                    className="relative w-full h-[13px] rounded-full bg-white/[0.14] border border-white/[0.1] overflow-hidden"
                    style={{ boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.42)' }}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-75 ease-out"
                      style={{
                        width: `${displayBrightness}%`,
                        background:
                          'linear-gradient(180deg, #ffffff 0%, rgba(235,238,245,0.92) 100%)',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.9)',
                      }}
                    />
                  </div>
                </div>

                <span className="w-7 text-right text-[9.5px] font-mono-tabular font-semibold text-white/85 shrink-0">
                  {displayBrightness}%
                </span>
              </div>

              <div className="flex items-center gap-1.5 h-[22px]">
                <button
                  type="button"
                  onClick={onToggleMute}
                  title={systemAudio.muted ? 'Activar sonido' : 'Silenciar'}
                  aria-label={systemAudio.muted ? 'Activar sonido' : 'Silenciar'}
                  className={`w-[22px] h-[22px] rounded-full flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0 ${
                    systemAudio.muted || displayVolume === 0
                      ? 'text-[#FF375F] bg-[#FF375F]/18'
                      : 'text-white/80 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <SpeakerIcon className="w-3.5 h-3.5" strokeWidth={2} />
                </button>

                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Control deslizante de volumen maestro"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={displayVolume}
                  data-dragging={volumeDragging ? 'true' : 'false'}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setVolumeDragging(true);
                    commitVolume(pctFromPointer(e.currentTarget, e.clientX), true);
                  }}
                  onPointerMove={(e) => {
                    if (!volumeDragging) return;
                    e.stopPropagation();
                    commitVolume(pctFromPointer(e.currentTarget, e.clientX), false);
                  }}
                  onPointerUp={(e) => {
                    if (!volumeDragging) return;
                    e.stopPropagation();
                    setVolumeDragging(false);
                    commitVolume(pctFromPointer(e.currentTarget, e.clientX), true);
                  }}
                  onPointerCancel={() => setVolumeDragging(false)}
                  className="touch-slider flex-1 h-[22px] flex items-center cursor-pointer"
                >
                  <div
                    className="relative w-full h-[13px] rounded-full bg-white/[0.14] border border-white/[0.1] overflow-hidden"
                    style={{ boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.42)' }}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-75 ease-out"
                      style={{
                        width: `${displayVolume}%`,
                        background:
                          'linear-gradient(180deg, #ffffff 0%, rgba(235,238,245,0.92) 100%)',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.9)',
                      }}
                    />
                  </div>
                </div>

                <span className="w-7 text-right text-[9.5px] font-mono-tabular font-semibold text-white/85 shrink-0">
                  {displayVolume}%
                </span>

                <button
                  type="button"
                  onClick={() => toggleDrawer('audio')}
                  title="Salidas de audio"
                  aria-label="Seleccionar salida de audio"
                  className="w-[18px] h-[22px] rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/12 cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-2.5 h-2.5" strokeWidth={2} />
                </button>
              </div>
            </div>

            {/* Línea inferior del día */}
            <div className="px-0.5 leading-none shrink-0 flex items-center">
              <MarqueeText
                text={daySummaryLine}
                className="text-[9.5px] text-white/50"
              />
            </div>
          </>
        )}
      </div>

      {/* Columna derecha: Tarjeta Batería estilo iOS 27 Liquid Glass */}
      <div
        className="ios27-glass-card w-[120px] shrink-0 h-full rounded-[16px] px-2.5 py-1.5 flex flex-col justify-between overflow-hidden"
        style={{
          backgroundImage: `radial-gradient(circle at 30% 25%, ${batMeta.primaryColor}1c, transparent 62%)`,
        }}
      >
        <div className="flex items-center justify-between gap-1 shrink-0">
          <span className="text-[10.5px] font-semibold text-white/75 tracking-tight">
            Batería
          </span>
          <button
            type="button"
            onClick={refreshAllHardware}
            title="Actualizar batería y sistema"
            aria-label="Actualizar batería"
            className="w-4 h-4 rounded-full flex items-center justify-center text-white/45 hover:text-white hover:bg-white/10 active:rotate-90 transition-all cursor-pointer shrink-0"
          >
            <RefreshCw className="w-2.5 h-2.5" strokeWidth={2} />
          </button>
        </div>

        <div className="flex items-center gap-2 my-auto">
          <BatteryRing
            percent={batMeta.hasBattery ? batMeta.percent : 100}
            charging={batMeta.isCharging}
            primaryColor={batMeta.primaryColor}
            secondaryColor={batMeta.secondaryColor}
            glowColor={batMeta.glowColor}
            showPercentInside={false}
            size={36}
            strokeWidth={3.5}
          />
          <div className="min-w-0 flex-1 leading-none">
            <div className="text-[19px] font-display font-bold text-white tabular-nums tracking-tight">
              {batMeta.hasBattery ? `${batMeta.percent}%` : 'AC'}
            </div>
          </div>
        </div>

        <div className="space-y-0.5 min-w-0 shrink-0">
          <div
            className="flex items-center gap-1 min-w-0"
            style={{ color: batteryStatusColor }}
          >
            {batMeta.isCharging && (
              <Zap
                className="w-2.5 h-2.5 shrink-0"
                style={{ color: batMeta.secondaryColor }}
              />
            )}
            <MarqueeText
              text={batteryStatusText}
              className="text-[10px] font-semibold"
            />
          </div>
          <div className="flex items-center min-w-0">
            <MarqueeText
              text={batMeta.timeLabel}
              className="text-[9px] text-white/45 tabular-nums leading-tight"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
