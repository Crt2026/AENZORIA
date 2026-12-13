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
  const isLow = Boolean(hasBattery && !isPlugged && percent < 15);
  const powerMode = power?.powerMode || (batterySaver ? 'Eficiencia energética' : 'Equilibrado');

  let primaryColor = '#22c55e';
  let secondaryColor = '#4ade80';
  let glowColor = 'rgba(34, 197, 94, 0.36)';

  if (!hasBattery || isFull) {
    primaryColor = '#22c55e';
    secondaryColor = '#34d399';
    glowColor = 'rgba(34, 197, 94, 0.36)';
  } else if (isCharging) {
    primaryColor = '#22c55e';
    secondaryColor = '#34d399';
    glowColor = 'rgba(34, 197, 94, 0.48)';
  } else if (percent < 15) {
    primaryColor = '#ef4444';
    secondaryColor = '#f87171';
    glowColor = 'rgba(239, 68, 68, 0.46)';
  } else if (percent < 30) {
    primaryColor = '#f97316';
    secondaryColor = '#fb923c';
    glowColor = 'rgba(249, 115, 22, 0.42)';
  }

  let statusLabel = `${percent}% · Con batería`;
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
      'Cargando en corriente AC';
  } else if (isPlugged) {
    timeLabel = 'Conectado a corriente';
  } else {
    timeLabel =
      formatBatteryEta(power.remainingSec, 'remaining') ||
      'Estimando tiempo restante...';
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
