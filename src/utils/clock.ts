import { useCallback, useEffect, useRef, useState } from 'react';

const WEEKDAYS_SHORT = ['do,', 'lu,', 'ma,', 'mi,', 'ju,', 'vi,', 'sá,'];
const MONTHS_SHORT = [
  'ene.',
  'feb.',
  'mar.',
  'abr.',
  'may.',
  'jun.',
  'jul.',
  'ago.',
  'sep.',
  'oct.',
  'nov.',
  'dic.',
];

interface OsTimeConfig {
  hour12: boolean | null;
  zeroPad: boolean;
  tzOffsetMin: number | null;
}

const osTimeConfig: OsTimeConfig = {
  hour12: null,
  zeroPad: true,
  tzOffsetMin: null,
};

export function getEffectiveLocalDate(base: Date = new Date()): Date {
  if (osTimeConfig.tzOffsetMin === null) return base;
  // JS getTimezoneOffset() has opposite sign to .NET TimeZoneInfo.GetUtcOffset()
  const deltaMin = osTimeConfig.tzOffsetMin + base.getTimezoneOffset();
  if (deltaMin === 0) return base;
  return new Date(base.getTime() + deltaMin * 60000);
}

export function formatLocalTime24(date: Date = getEffectiveLocalDate()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatSystemClock(date: Date = getEffectiveLocalDate()): string {
  const mm = String(date.getMinutes()).padStart(2, '0');
  if (osTimeConfig.hour12 === true) {
    const h12 = date.getHours() % 12 || 12;
    const hh = osTimeConfig.zeroPad ? String(h12).padStart(2, '0') : String(h12);
    return `${hh}:${mm}`;
  }
  if (osTimeConfig.hour12 === false) {
    const h24 = date.getHours();
    const hh = osTimeConfig.zeroPad ? String(h24).padStart(2, '0') : String(h24);
    return `${hh}:${mm}`;
  }
  const localized = date
    .toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
    .replace(/\s*(a\.?\s*m\.?|p\.?\s*m\.?|am|pm)\s*$/i, '')
    .trim();
  return localized || formatLocalTime24(date);
}

export function formatLocalDateHeader(date: Date = getEffectiveLocalDate()): string {
  const dd = String(date.getDate()).padStart(2, '0');
  return `${WEEKDAYS_SHORT[date.getDay()]} ${dd} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatLocalYmd(date: Date = getEffectiveLocalDate()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatWorldClock(tz: string, date: Date = new Date()): string {
  try {
    const opts: Intl.DateTimeFormatOptions = {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
    };
    if (osTimeConfig.hour12 !== null) {
      opts.hour12 = osTimeConfig.hour12;
    }
    return new Intl.DateTimeFormat([], opts)
      .format(date)
      .replace(/\s*(a\.?\s*m\.?|p\.?\s*m\.?|am|pm)\s*$/i, '')
      .trim();
  } catch {
    return '--:--';
  }
}

export function getEventLocalYmd(start?: string | null): string {
  if (!start) return '';
  if (!start.includes('T')) return start.slice(0, 10);
  const parsed = new Date(start);
  if (Number.isNaN(parsed.getTime())) return start.slice(0, 10);
  return formatLocalYmd(getEffectiveLocalDate(parsed));
}

export function getEventLocalTime(start?: string | null): string {
  if (!start || !start.includes('T')) return 'Día';
  const parsed = new Date(start);
  if (Number.isNaN(parsed.getTime())) return start.slice(11, 16);
  return formatSystemClock(getEffectiveLocalDate(parsed));
}

export interface SystemClockState {
  now: Date;
  clock: string;
  clock24: string;
  dateLabel: string;
  ymd: string;
  resyncNow: () => void;
}

export function useSystemClock(
  onTick?: (now: Date, ymd: string) => void
): SystemClockState {
  const [snap, setSnap] = useState<{
    now: Date;
    clock: string;
    clock24: string;
    dateLabel: string;
    ymd: string;
  }>(() => {
    const d = getEffectiveLocalDate();
    return {
      now: d,
      clock: formatSystemClock(d),
      clock24: formatLocalTime24(d),
      dateLabel: formatLocalDateHeader(d),
      ymd: formatLocalYmd(d),
    };
  });

  const lastSigRef = useRef(
    `${snap.clock}|${snap.clock24}|${snap.dateLabel}|${snap.ymd}|${String(osTimeConfig.hour12)}|${String(osTimeConfig.zeroPad)}`
  );
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  const checkAndUpdate = useCallback((force = false) => {
    const d = getEffectiveLocalDate();
    const nextClock = formatSystemClock(d);
    const nextClock24 = formatLocalTime24(d);
    const nextDateLabel = formatLocalDateHeader(d);
    const nextYmd = formatLocalYmd(d);
    const nextSig = `${nextClock}|${nextClock24}|${nextDateLabel}|${nextYmd}|${String(osTimeConfig.hour12)}|${String(osTimeConfig.zeroPad)}`;
    if (force || nextSig !== lastSigRef.current) {
      lastSigRef.current = nextSig;
      setSnap({
        now: d,
        clock: nextClock,
        clock24: nextClock24,
        dateLabel: nextDateLabel,
        ymd: nextYmd,
      });
      onTickRef.current?.(d, nextYmd);
    }
  }, []);

  const resyncNow = useCallback(() => {
    checkAndUpdate(true);
  }, [checkAndUpdate]);

  useEffect(() => {
    checkAndUpdate(false);
    // 250ms lightweight precision poll: 0 extra renders until minute/format actually flips,
    // keeping minute transitions locked to Windows 11 taskbar without 60s timer drift.
    const id = window.setInterval(() => {
      checkAndUpdate(false);
    }, 250);

    const handleSystemResync = () => checkAndUpdate(true);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkAndUpdate(true);
      }
    };

    window.addEventListener('focus', handleSystemResync);
    window.addEventListener('online', handleSystemResync);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const unsubElectronTime = window.aenzoriaElectron?.onTimeSync?.((cfg) => {
      if (cfg) {
        if (typeof cfg.hour12 === 'boolean') osTimeConfig.hour12 = cfg.hour12;
        if (typeof cfg.zeroPad === 'boolean') osTimeConfig.zeroPad = cfg.zeroPad;
        if (typeof cfg.tzOffsetMin === 'number') osTimeConfig.tzOffsetMin = cfg.tzOffsetMin;
      }
      checkAndUpdate(true);
    });

    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', handleSystemResync);
      window.removeEventListener('online', handleSystemResync);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      unsubElectronTime?.();
    };
  }, [checkAndUpdate]);

  return {
    ...snap,
    resyncNow,
  };
}
