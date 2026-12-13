import { AenzoriaConfig, DEFAULT_CONFIG, DEFAULT_PAGE_IDS } from '../types/aenzoria';

const CFG_KEY = 'aenzoria_cfg_v131';
const CHAT_KEY = 'aenzoria_chat_v131';
const CLIP_KEY = 'aenzoria_clip_v131';

export function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function mergeConfig(parsed: Partial<AenzoriaConfig>): AenzoriaConfig {
  const merged: AenzoriaConfig = {
    ...DEFAULT_CONFIG,
    ...parsed,
    widgets: {
      ...DEFAULT_CONFIG.widgets,
      ...(parsed.widgets || {}),
    },
    mascot_custom_poses: Array.isArray(parsed.mascot_custom_poses)
      ? parsed.mascot_custom_poses
      : DEFAULT_CONFIG.mascot_custom_poses,
  };

  const existingIds = new Set((merged.pages || []).map((p) => p.id));
  const hadRest = existingIds.has('rest');
  let pages = [...(merged.pages || [])].filter((p) =>
    DEFAULT_PAGE_IDS.includes(p.id)
  );
  if (!hadRest) {
    const tasksIdx = pages.findIndex((p) => p.id === 'tasks');
    const insertAt = tasksIdx >= 0 ? tasksIdx + 1 : 5;
    pages.splice(insertAt, 0, { id: 'rest', on: true });
  }
  for (const id of DEFAULT_PAGE_IDS) {
    if (!pages.some((p) => p.id === id)) {
      pages.push({ id, on: true });
    }
  }
  merged.pages = pages;

  const today = todayKey();
  if (merged.water_day !== today) {
    merged.water_day = today;
    merged.water_ml = 0;
    merged.pomo_focus_min_today = 0;
    merged.pomo_sessions_today = 0;
  }

  if (!parsed._solidBlackMigrated) {
    merged.glass = false;
    merged.glass_tint = 0;
    merged.opacity = 100;
    merged._solidBlackMigrated = true;
  }

  if (!parsed._cleanPlayerMigrated) {
    merged.lyrics_on = false;
    merged._cleanPlayerMigrated = true;
  }

  if (!parsed._dock9Migrated) {
    merged.page_icons = true;
    const legacyTail = ['today', 'status', 'chat'];
    const currentTail = merged.pages.slice(-3).map((p) => p.id);
    const isLegacyOrder =
      merged.pages.length === 9 &&
      legacyTail.every((id, idx) => currentTail[idx] === id);
    if (isLegacyOrder) {
      const enabledById = new Map(merged.pages.map((p) => [p.id, p.on]));
      merged.pages = DEFAULT_PAGE_IDS.map((id) => ({
        id,
        on: id === 'chat' ? true : enabledById.get(id) ?? true,
      }));
    } else {
      merged.pages = merged.pages.map((p) =>
        p.id === 'chat' ? { ...p, on: true } : p
      );
    }
    if (
      (parsed.water_ml ?? 0) === 0 &&
      parsed.water_on === false &&
      parsed.water_goal_l === 1.5 &&
      parsed.water_bottle_ml === 500
    ) {
      merged.water_on = true;
      merged.water_goal_l = 2;
      merged.water_bottle_ml = 250;
    }
    merged._dock9Migrated = true;
  }

  if (!parsed._hoverCloseMigrated) {
    if (parsed.auto_close === false && parsed.close_ms === 900) {
      merged.auto_close = true;
      merged.close_ms = 300;
    }
    merged._hoverCloseMigrated = true;
  }

  if (!parsed._iosDotsDefaultMigrated) {
    merged.page_icons = false;
    merged.open_mode = 'Click';
    merged.notch_shadow = false;
    merged._iosDotsDefaultMigrated = true;
  }

  if (!parsed._videoLayoutMigrated) {
    merged.style = 'Classic';
    merged.offset_y = 0;
    merged.surface_theme = 'obsidian';
    merged.glass = false;
    merged.glass_tint = 0;
    merged.opacity = 100;
    merged.page_icons = false;
    merged.open_mode = 'Hover';
    merged.auto_close = true;
    merged.close_ms = 220;
    merged.notch_shadow = false;
    merged._videoLayoutMigrated = true;
    merged._nusaHoverMigrated = true;
  }

  if (!parsed._nusaHoverMigrated) {
    merged.open_mode = 'Hover';
    merged.auto_close = true;
    merged.close_ms = 220;
    merged._nusaHoverMigrated = true;
  }

  if (!parsed._nusaDockV2Migrated) {
    merged.page_icons = true;
    const enabledById = new Map(merged.pages.map((p) => [p.id, p.on]));
    merged.pages = DEFAULT_PAGE_IDS.map((id) => ({
      id,
      on: enabledById.get(id) ?? true,
    }));
    merged._nusaDockV2Migrated = true;
  }

  if (!parsed._nusaCompact85Migrated) {
    merged.notch_scale = '85%';
    merged.open_mode = 'Hover';
    merged.auto_close = true;
    merged.close_ms = 220;
    merged._nusaCompact85Migrated = true;
  }

  if (!parsed._nusaCleanDotsV3Migrated) {
    merged.style = 'Classic';
    merged.offset_y = 0;
    merged.surface_theme = 'obsidian';
    merged.notch_shadow = false;
    merged._nusaCleanDotsV3Migrated = true;
  }

  if (!parsed._nusaDockIconsV4Migrated) {
    merged.page_icons = true;
    merged._nusaDockIconsV4Migrated = true;
  }

  if (!merged.spotify_client_id || !merged.spotify_client_id.trim()) {
    merged.spotify_client_id = DEFAULT_CONFIG.spotify_client_id;
  }

  if (typeof merged.offset_y !== 'number' || !Number.isFinite(merged.offset_y)) {
    merged.offset_y = DEFAULT_CONFIG.offset_y;
  } else {
    merged.offset_y = Math.max(0, Math.min(40, Math.round(merged.offset_y)));
  }

  if (
    merged.visibility_mode !== 'always' &&
    merged.visibility_mode !== 'maximized_safe' &&
    merged.visibility_mode !== 'desktop_only'
  ) {
    merged.visibility_mode = DEFAULT_CONFIG.visibility_mode;
  }

  if (
    parsed.surface_theme !== 'obsidian' &&
    parsed.surface_theme !== 'midnight' &&
    parsed.surface_theme !== 'adaptive'
  ) {
    merged.surface_theme = merged.glass ? 'midnight' : 'obsidian';
  }

  if (
    merged.corner_roundness !== 'compact' &&
    merged.corner_roundness !== 'normal' &&
    merged.corner_roundness !== 'ultra'
  ) {
    merged.corner_roundness = DEFAULT_CONFIG.corner_roundness;
  }

  if (typeof merged.notch_glow_border !== 'boolean') {
    merged.notch_glow_border = DEFAULT_CONFIG.notch_glow_border;
  }

  if (typeof merged.notch_shadow !== 'boolean') {
    merged.notch_shadow = DEFAULT_CONFIG.notch_shadow;
  }

  if (typeof merged.opacity !== 'number' || !Number.isFinite(merged.opacity)) {
    merged.opacity = DEFAULT_CONFIG.opacity;
  } else {
    merged.opacity = Math.max(75, Math.min(100, Math.round(merged.opacity)));
  }

  return merged;
}

export function loadConfig(): AenzoriaConfig {
  try {
    const raw = localStorage.getItem(CFG_KEY);
    if (!raw) {
      return {
        ...DEFAULT_CONFIG,
        water_day: todayKey(),
        _solidBlackMigrated: true,
        _cleanPlayerMigrated: true,
        _dock9Migrated: true,
        _hoverCloseMigrated: true,
        _iosDotsDefaultMigrated: true,
        _videoLayoutMigrated: true,
        _nusaHoverMigrated: true,
        _nusaDockV2Migrated: true,
        _nusaCompact85Migrated: true,
        _nusaCleanDotsV3Migrated: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<AenzoriaConfig>;
    return mergeConfig(parsed);
  } catch {
    return {
      ...DEFAULT_CONFIG,
      water_day: todayKey(),
      _solidBlackMigrated: true,
      _cleanPlayerMigrated: true,
      _dock9Migrated: true,
      _hoverCloseMigrated: true,
      _iosDotsDefaultMigrated: true,
      _videoLayoutMigrated: true,
      _nusaHoverMigrated: true,
      _nusaDockV2Migrated: true,
      _nusaCompact85Migrated: true,
      _nusaCleanDotsV3Migrated: true,
    };
  }
}

let serverSaveTimer: number | null = null;

export function saveConfig(cfg: AenzoriaConfig): void {
  try {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }

  if (typeof window !== 'undefined') {
    if (serverSaveTimer) window.clearTimeout(serverSaveTimer);
    serverSaveTimer = window.setTimeout(() => {
      fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      }).catch(() => {});
    }, 250);
  }
}

export async function fetchServerConfig(): Promise<AenzoriaConfig | null> {
  try {
    const res = await fetch('/api/config');
    if (!res.ok) return null;
    const parsed = (await res.json()) as Partial<AenzoriaConfig>;
    if (!parsed || typeof parsed !== 'object' || Object.keys(parsed).length === 0) {
      return null;
    }
    return mergeConfig(parsed);
  } catch {
    return null;
  }
}

export function loadChatHistory<T>(): T[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChatHistory<T>(msgs: T[]): void {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(msgs.slice(-40)));
  } catch {
    // ignore
  }
}

export function loadClipboardHistory(remember: boolean): string[] {
  if (!remember) return [];
  try {
    const raw = localStorage.getItem(CLIP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveClipboardHistory(items: string[], remember: boolean): void {
  try {
    if (!remember) {
      localStorage.removeItem(CLIP_KEY);
      return;
    }
    localStorage.setItem(CLIP_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function playChime(
  enabled = true,
  kind: 'notify' | 'done' | 'click' | 'pet' = 'notify'
): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes =
      kind === 'done'
        ? [523.25, 659.25, 783.99]
        : kind === 'pet'
        ? [659.25, 880, 1046.5]
        : kind === 'click'
        ? [620]
        : [587.33, 880];

    const peakGain = kind === 'pet' ? 0.045 : 0.08;
    const stepSec = kind === 'pet' ? 0.065 : 0.09;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * stepSec);
      gain.gain.setValueAtTime(0.0001, now + idx * stepSec);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + idx * stepSec + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * stepSec + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * stepSec);
      osc.stop(now + idx * stepSec + 0.27);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // ignore audio errors
  }
}

export interface LrcLine {
  time: number;
  text: string;
}

export function parseLrc(lrcText: string): LrcLine[] {
  const out: LrcLine[] = [];
  for (const line of (lrcText || '').split(/\r?\n/)) {
    const m = line.trim().match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
    if (!m) continue;
    const t = parseInt(m[1], 10) * 60 + parseFloat(m[2]);
    out.push({ time: t, text: m[3].trim() });
  }
  out.sort((a, b) => a.time - b.time);
  return out;
}

export function getLrcAt(
  lines: LrcLine[],
  sec: number
): { current: string; next: string; index: number } {
  let index = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= sec) {
      index = i;
    } else {
      break;
    }
  }
  return {
    current: index >= 0 ? lines[index].text : '',
    next: index + 1 < lines.length ? lines[index + 1].text : '',
    index,
  };
}
