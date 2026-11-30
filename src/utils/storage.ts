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
    pages = pages.map((p) => (p.id === 'chat' ? { ...p, on: false } : p));
  }
  for (const id of DEFAULT_PAGE_IDS) {
    if (!pages.some((p) => p.id === id)) {
      pages.push({ id, on: id !== 'chat' });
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

  return merged;
}

export function loadConfig(): AenzoriaConfig {
  try {
    const raw = localStorage.getItem(CFG_KEY);
    if (!raw) return { ...DEFAULT_CONFIG, water_day: todayKey() };
    const parsed = JSON.parse(raw) as Partial<AenzoriaConfig>;
    return mergeConfig(parsed);
  } catch {
    return { ...DEFAULT_CONFIG, water_day: todayKey() };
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
  kind: 'notify' | 'done' | 'click' = 'notify'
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
        : kind === 'click'
        ? [620]
        : [587.33, 880];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.28);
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
