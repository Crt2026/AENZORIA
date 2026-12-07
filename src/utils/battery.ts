import { PowerBatteryInfo } from '../types/electron';

export interface BatteryVisualMeta {
  percent: number;
  hasBattery: boolean;
  isPlugged: boolean;
  isCharging: boolean;
  isFull: boolean;
  isLow: boolean;
  batterySaver: boolean;
  powerMode: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  statusLabel: string;
  timeLabel: string;
}

export function formatBatteryEta(
  seconds: number | undefined | null,
  kind: 'remaining' | 'toFull'
): string | null {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0 || seconds >= 356400) {
    return null;
  }
  const totalMin = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;

  let span = '';
  if (hours > 0 && mins > 0) {
    span = `~${hours} h ${mins} min`;
  } else if (hours > 0) {
    span = `~${hours} h`;
  } else {
    span = `${mins} min`;
  }

  return kind === 'toFull' ? `${span} para carga completa` : `${span} restantes`;
}

export function getBatteryVisualMeta(
  power: PowerBatteryInfo | null | undefined
): BatteryVisualMeta {
  const hasBattery = power ? power.hasBattery : true;
  const percent = Math.max(0, Math.min(100, Math.round(power?.percent ?? 100)));
  const isPlugged = Boolean(power?.pluggedIn ?? power?.charging);
  const isFull = Boolean(
    hasBattery && (power?.fullyCharged ?? (isPlugged && percent >= 100))
  );
  const isCharging = Boolean(
    hasBattery && !isFull && (power?.activelyCharging ?? (isPlugged && percent < 100))
  );
  const batterySaver = Boolean(power?.batterySaver);
  const isLow = Boolean(hasBattery && !isPlugged && percent <= 20);
  const powerMode = power?.powerMode || (batterySaver ? 'Eficiencia energética' : 'Equilibrado');

  let primaryColor = '#22c55e';
  let secondaryColor = '#4ade80';
  let glowColor = 'rgba(34, 197, 94, 0.34)';

  if (!hasBattery || isFull) {
    primaryColor = '#22c55e';
    secondaryColor = '#34d399';
    glowColor = 'rgba(34, 197, 94, 0.36)';
  } else if (isCharging) {
    // Bright emerald -> cyan pulse while charging
    primaryColor = '#10b981';
    secondaryColor = '#22d3ee';
    glowColor = 'rgba(34, 211, 238, 0.45)';
  } else if (percent <= 20) {
    primaryColor = '#ef4444';
    secondaryColor = '#f87171';
    glowColor = 'rgba(239, 68, 68, 0.42)';
  } else if (percent <= 40) {
    primaryColor = '#f59e0b';
    secondaryColor = '#fb923c';
    glowColor = 'rgba(245, 158, 11, 0.38)';
  }

  let statusLabel = `${percent}% · En batería`;
  if (!power) {
    statusLabel = 'Detectando energía...';
  } else if (!hasBattery) {
    statusLabel = 'Corriente AC conectada';
  } else if (isFull) {
    statusLabel = `${percent}% · Carga completa`;
  } else if (isCharging) {
    statusLabel = `${percent}% · Cargando ⚡`;
  } else if (batterySaver) {
    statusLabel = `${percent}% · Ahorro activo`;
  }

  let timeLabel = 'Calculando tiempo restante...';
  if (!power) {
    timeLabel = `CPU ${navigator.hardwareConcurrency || '—'} núcleos`;
  } else if (!hasBattery) {
    timeLabel = 'Alimentación continua sin batería';
  } else if (isFull) {
    timeLabel = 'Batería cargada al 100%';
  } else if (isCharging) {
    timeLabel =
      formatBatteryEta(power.timeToFullSec, 'toFull') ||
      'Cargando batería en corriente AC';
  } else if (isPlugged) {
    timeLabel = 'Conectado a corriente';
  } else {
    timeLabel =
      formatBatteryEta(power.remainingSec, 'remaining') ||
      'Estimando autonomía restante';
  }

  return {
    percent,
    hasBattery,
    isPlugged,
    isCharging,
    isFull,
    isLow,
    batterySaver,
    powerMode,
    primaryColor,
    secondaryColor,
    glowColor,
    statusLabel,
    timeLabel,
  };
}
