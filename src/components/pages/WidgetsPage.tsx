import React, { useEffect, useState } from 'react';
import {
  Battery,
  BatteryCharging,
  Bluetooth,
  Cable,
  Calendar,
  Clock,
  CloudSun,
  Droplets,
  Flame,
  Globe,
  MousePointer,
  RefreshCw,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AenzoriaConfig, WORLD_CITIES } from '../../types/aenzoria';
import { CalendarEventItem } from '../../services/googleWorkspace';
import { SystemAudioState, SystemHardwareState } from '../../types/electron';

interface WidgetsPageProps {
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
}

interface BatteryInfo {
  level: number;
  charging: boolean;
}

interface WeatherInfo {
  temp: number;
  wind: number;
}

function cityTime(tz: string, now: Date): string {
  try {
    return now.toLocaleTimeString('en-US', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return '--:--';
  }
}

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
}) => {
  const [battery, setBattery] = useState<BatteryInfo | null>(null);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [now, setNow] = useState(() => new Date());
  const [showWifiList, setShowWifiList] = useState(false);
  const isElectron =
    typeof window !== 'undefined' && Boolean(window.aenzoriaElectron?.isElectron);

  // Minute-aligned timer instead of 1s polling (zero wasted wakeups)
  useEffect(() => {
    let timer: number;
    const scheduleNext = () => {
      const msToNextMin = (60 - new Date().getSeconds()) * 1000 + 50;
      timer = window.setTimeout(() => {
        setNow(new Date());
        scheduleNext();
      }, msToNextMin);
    };
    scheduleNext();
    return () => window.clearTimeout(timer);
  }, []);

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
    const update = () => {
      if (disposed || !batRef) return;
      setBattery({
        level: Math.round(batRef.level * 100),
        charging: batRef.charging,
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
      })
      .catch(() => {});
    return () => {
      disposed = true;
      if (batRef) {
        batRef.removeEventListener('levelchange', update);
        batRef.removeEventListener('chargingchange', update);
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
          setWeather({
            temp: Math.round(d.current.temperature_2m),
            wind: Math.round(d.current.wind_speed_10m),
          });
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
    const diff = target.getTime() - now.getTime();
    return Number.isFinite(diff) ? Math.max(0, Math.ceil(diff / 86400000)) : 0;
  })();

  const activeCards: React.ReactNode[] = [];

  if (config.widgets.week) {
    activeCards.push(
      <div
        key="week"
        className="rounded-xl bg-[#15161f] border border-white/8 p-3 flex flex-col gap-1.5"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-zinc-300">
          <Calendar className="w-3.5 h-3.5 text-[#34c759]" />
          THIS WEEK
        </div>
        {calendarEvents.length === 0 && pendingTasks.length === 0 ? (
          <p className="text-xs text-zinc-500">Sin eventos próximos.</p>
        ) : (
          <ul className="space-y-1 text-xs text-zinc-300">
            {calendarEvents.slice(0, 2).map((ev) => (
              <li key={ev.id} className="truncate text-[#7dd3fc]">
                · {ev.summary}
              </li>
            ))}
            {pendingTasks.map((t) => (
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

  const winPower = systemHardware?.power;
  const resolvedPower = winPower
    ? {
        hasBattery: winPower.hasBattery,
        level: winPower.percent,
        charging: winPower.charging,
        remainingSec: winPower.remainingSec,
      }
    : battery
    ? {
        hasBattery: true,
        level: battery.level,
        charging: battery.charging,
        remainingSec: -1,
      }
    : null;

  if (config.widgets.battery) {
    activeCards.push(
      <div
        key="battery"
        className="rounded-xl bg-[#15161f] border border-white/8 p-3 flex flex-col gap-1"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-zinc-300">
          {resolvedPower?.charging ? (
            <BatteryCharging className="w-3.5 h-3.5 text-[#34c759]" />
          ) : (
            <Battery className="w-3.5 h-3.5 text-[#f5a623]" />
          )}
          {resolvedPower?.hasBattery === false ? 'ENERGÍA PC' : 'BATTERY'}
        </div>
        <p className="text-lg font-display font-bold text-white tabular-nums">
          {resolvedPower
            ? resolvedPower.hasBattery
              ? `${resolvedPower.level}%`
              : 'AC Power'
            : 'AC Power'}
        </p>
        <p className="text-[11px] text-zinc-400">
          {resolvedPower
            ? !resolvedPower.hasBattery
              ? 'Conectado a corriente'
              : resolvedPower.charging
              ? 'Cargando · conectado'
              : resolvedPower.remainingSec > 0
              ? `En batería · ~${Math.round(resolvedPower.remainingSec / 60)} min`
              : 'Usando batería'
            : `CPU ${navigator.hardwareConcurrency || '—'} núcleos`}
        </p>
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
            {cityTime(config.world_city_1, now)}
          </span>
        </div>
        <div className="text-xs font-mono-tabular text-zinc-400 flex justify-between">
          <span>{c2}</span>
          <span>{cityTime(config.world_city_2, now)}</span>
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

  return (
    <div className="flex flex-col h-full gap-2 px-1 py-0.5 overflow-y-auto">
      {/* Windows Hardware Control Center: Volume, Brightness, Wi-Fi & Bluetooth */}
      <div className="grid grid-cols-2 gap-2 shrink-0">
        {/* Master Audio & Brightness */}
        <div className="rounded-xl bg-[#151621] border border-white/12 p-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              title={systemAudio.muted ? 'Activar sonido' : 'Silenciar'}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-zinc-200 hover:text-white cursor-pointer active:scale-[0.92] transition-transform"
            >
              {systemAudio.muted ? (
                <VolumeX className="w-3.5 h-3.5 text-red-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#7c5cff]" />
              )}
              VOLUMEN {systemAudio.muted ? '(MUTE)' : `${systemAudio.volume}%`}
            </button>
            {!isElectron && (
              <span className="text-[10px] text-zinc-500">App Audio</span>
            )}
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={systemAudio.volume}
            onChange={(e) => onSetVolume(Number(e.target.value))}
            aria-label="Volumen maestro"
            className="w-full h-1.5 accent-[#7c5cff] cursor-pointer"
          />

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-zinc-200">
              <Sun className="w-3.5 h-3.5 text-[#f5a623]" />
              BRILLO {brightness ? `${brightness.value}%` : '—'}
            </span>
            {brightness && !brightness.supported && (
              <span className="text-[10px] text-zinc-500">Monitor externo</span>
            )}
          </div>
          <input
            type="range"
            min={0}
            max={100}
            disabled={!brightness?.supported}
            value={brightness?.value ?? 100}
            onChange={(e) => onSetBrightness(Number(e.target.value))}
            aria-label="Brillo de pantalla"
            className="w-full h-1.5 accent-[#f5a623] cursor-pointer disabled:opacity-40"
          />
        </div>

        {/* Wi-Fi / WLAN & Bluetooth Quick Controls */}
        <div className="rounded-xl bg-[#151621] border border-white/12 p-2 space-y-1.5">
          {/* Wi-Fi row */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !showWifiList;
                setShowWifiList(next);
                if (next) onScanWifi();
              }}
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
            >
              {wifi?.enabled ? (
                <Wifi className="w-3.5 h-3.5 text-[#2f9bff] shrink-0" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {wifi?.connected
                    ? `${wifi.ssid} (${wifi.signal}%)`
                    : wifi?.enabled
                    ? 'Wi-Fi activo'
                    : 'Wi-Fi'}
                </div>
                <div className="text-[10px] text-zinc-400 truncate font-mono-tabular">
                  {wifi?.ip ? `IP ${wifi.ip}` : wifi?.adapterName || 'Adaptador WLAN'}
                </div>
              </div>
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onScanWifi}
                title="Buscar redes cercanas"
                className="p-1 rounded-md bg-white/6 hover:bg-white/12 text-zinc-300 cursor-pointer active:scale-[0.92]"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onToggleWifi(!(wifi?.enabled ?? true))}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer active:scale-[0.92] ${
                  wifi?.enabled
                    ? 'bg-[#2f9bff] text-white'
                    : 'bg-white/8 text-zinc-300'
                }`}
              >
                {wifi?.enabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {showWifiList && wifi?.networks && wifi.networks.length > 0 && (
            <div className="max-h-20 overflow-y-auto space-y-1 pt-1 border-t border-white/6">
              {wifi.networks.slice(0, 5).map((net) => (
                <button
                  key={net.ssid}
                  type="button"
                  onClick={() => onConnectWifi(net.ssid)}
                  className="w-full flex items-center justify-between px-2 py-1 rounded bg-white/[0.04] hover:bg-white/10 text-[11px] text-zinc-200 cursor-pointer"
                >
                  <span className="truncate">{net.ssid}</span>
                  <span className="text-[10px] text-zinc-400 font-mono-tabular shrink-0">
                    {net.connected ? 'Conectada' : `${net.signal}%`}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Ethernet / LAN row */}
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/6">
            <div className="flex items-center gap-2 min-w-0">
              <Cable
                className={`w-3.5 h-3.5 shrink-0 ${
                  lan?.connected ? 'text-[#22c55e]' : 'text-zinc-500'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {lan?.connected
                    ? `LAN · ${lan.adapterName || 'Ethernet'}`
                    : 'LAN / Ethernet'}
                </div>
                <div className="text-[10px] text-zinc-400 truncate font-mono-tabular">
                  {lan?.connected
                    ? `${lan.ip}${lan.speedMbps ? ` · ${lan.speedMbps} Mbps` : ''}`
                    : 'Cable desconectado'}
                </div>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${
                lan?.connected
                  ? 'bg-[#22c55e]/20 text-[#34c759]'
                  : 'bg-white/6 text-zinc-500'
              }`}
            >
              {lan?.connected ? 'ON' : 'OFF'}
            </span>
          </div>

          {/* Bluetooth row */}
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/6">
            <div className="flex items-center gap-2 min-w-0">
              <Bluetooth
                className={`w-3.5 h-3.5 shrink-0 ${
                  bt?.enabled ? 'text-[#60a5fa]' : 'text-zinc-500'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  Bluetooth
                </div>
                <div className="text-[10px] text-zinc-400 truncate">
                  {bt?.devices?.length
                    ? `${bt.devices.filter((d) => d.connected).length} conectado(s)`
                    : bt?.enabled
                    ? 'Sin dispositivos emparejados'
                    : 'Apagado'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleBluetooth(!(bt?.enabled ?? false))}
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer active:scale-[0.92] shrink-0 ${
                bt?.enabled
                  ? 'bg-[#3b82f6] text-white'
                  : 'bg-white/8 text-zinc-300'
              }`}
            >
              {bt?.enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {bt?.devices && bt.devices.length > 0 && (
            <div className="max-h-20 overflow-y-auto space-y-1 pt-1">
              {bt.devices.slice(0, 4).map((dev) => (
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
                      onClick={() =>
                        onToggleBluetoothDevice(dev.id, !dev.connected)
                      }
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium cursor-pointer active:scale-[0.92] ${
                        dev.connected
                          ? 'bg-[#34c759]/20 text-[#34c759]'
                          : 'bg-white/8 text-zinc-300 hover:bg-white/14'
                      }`}
                    >
                      {dev.connected ? 'Desconectar' : 'Conectar'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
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
