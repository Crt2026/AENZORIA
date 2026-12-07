export type NeuralVoiceId =
  | 'es-CL-CatalinaNeural'
  | 'es-MX-DaliaNeural'
  | 'es-ES-ElviraNeural';

export const NEURAL_VOICE_OPTIONS: Array<{
  id: NeuralVoiceId;
  label: string;
}> = [
  { id: 'es-CL-CatalinaNeural', label: 'Catalina · Chile (Femenina natural)' },
  { id: 'es-MX-DaliaNeural', label: 'Dalia · México (Femenina natural)' },
  { id: 'es-ES-ElviraNeural', label: 'Elvira · España (Femenina natural)' },
];

export function cleanTextForSpeech(raw: string, maxChars = 1100): string {
  let text = String(raw || '');
  // Replace complete or trailing unclosed code blocks with natural phrase
  text = text.replace(/```[\s\S]*?```/g, ', te dejé el código listo en el chat. ');
  text = text.replace(/```[\s\S]*$/g, ', te dejé el código listo en el chat. ');
  // Replace Markdown tables so TTS never reads pipes or dashes aloud
  text = text.replace(/(?:^|\n)\s*\|[^\n]+\|\s*(?:\n\s*\|[^\n]+\|\s*)+/g, ', te dejé la tabla lista en el chat. ');
  // Clean inline code, Markdown images/links, and URLs
  text = text.replace(/`([^`]+)`/g, '$1');
  text = text.replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1');
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1');
  text = text.replace(/https?:\/\/\S+/gi, '');
  // Turn Markdown headings & bullet items into smooth natural pauses
  text = text.replace(/^#{1,6}\s+(.+)$/gm, '$1. ');
  text = text.replace(/^\s*(?:[-*•]|\d+\.)\s+/gm, ', ');
  // Strip remaining Markdown symbols & emojis
  text = text.replace(/[*_~>|`#]/g, '');
  text = text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');
  // Natural speech pauses on line breaks, semicolons, colons, dashes
  text = text.replace(/\s*[;:]\s*/g, ', ');
  text = text.replace(/\s*[—–]\s*/g, ', ');
  text = text.replace(/\n+/g, '. ');
  // Clean punctuation spacing and duplicate pauses
  text = text.replace(/\s+/g, ' ').trim();
  text = text.replace(/([.!?])\s*,+/g, '$1');
  text = text.replace(/,\s*([.!?])/g, '$1');
  text = text.replace(/,{2,}/g, ',');
  text = text.replace(/\.{2,}/g, '.');
  text = text.replace(/^[,.\s]+/, '').trim();

  if (text.length > maxChars) {
    const slice = text.slice(0, maxChars);
    const lastStop = Math.max(
      slice.lastIndexOf('. '),
      slice.lastIndexOf('! '),
      slice.lastIndexOf('? ')
    );
    text = lastStop > 120 ? slice.slice(0, lastStop + 1) : `${slice.trim()}...`;
  }
  return text;
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeWebFallbackTimer: number | null = null;
let activeEndHandler: (() => void) | null = null;
let speechGeneration = 0;

function cleanupAudioOnly() {
  if (activeWebFallbackTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeWebFallbackTimer);
    activeWebFallbackTimer = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.onended = null;
      activeAudioEl.onerror = null;
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    try {
      URL.revokeObjectURL(activeAudioUrl);
    } catch {
      // ignore
    }
    activeAudioUrl = null;
  }
}

export function stopActiveSpeech() {
  speechGeneration += 1;
  cleanupAudioOnly();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (activeEndHandler) {
    const fn = activeEndHandler;
    activeEndHandler = null;
    try {
      fn();
    } catch {
      // ignore
    }
  }
}

function pickBestSpanishFemaleVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const spanish = voices.filter((v) => /^es\b/i.test(v.lang));
  if (!spanish.length) return null;

  const preferredMatchers = [
    /catalina/i,
    /dalia/i,
    /elvira/i,
    /sabina/i,
    /helena/i,
    /laura/i,
    /paulina/i,
    /paloma/i,
    /monica|mónica/i,
    /sofia|sofía/i,
    /lucia|lucía/i,
    /google español/i,
    /natural/i,
  ];
  for (const rx of preferredMatchers) {
    const hit = spanish.find((v) => rx.test(v.name));
    if (hit) return hit;
  }
  return spanish.find((v) => /es-CL|es-MX|es-ES/i.test(v.lang)) || spanish[0];
}

function speakWithWebSpeech(
  cleanedText: string,
  gen: number,
  onStart?: () => void,
  onEnd?: () => void
) {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    gen !== speechGeneration
  ) {
    onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleanedText);
    const picked = pickBestSpanishFemaleVoice();
    if (picked) {
      utter.voice = picked;
      utter.lang = picked.lang;
    } else {
      utter.lang = 'es-CL';
    }
    utter.rate = 1.02;
    utter.pitch = 1.0;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (activeWebFallbackTimer !== null) {
        window.clearTimeout(activeWebFallbackTimer);
        activeWebFallbackTimer = null;
      }
      if (activeEndHandler === finish) activeEndHandler = null;
      onEnd?.();
    };
    activeEndHandler = finish;
    utter.onstart = () => {
      if (gen === speechGeneration) onStart?.();
    };
    utter.onend = finish;
    utter.onerror = finish;

    const estMs = Math.min(28000, Math.max(3200, cleanedText.length * 78));
    activeWebFallbackTimer = window.setTimeout(finish, estMs);
    onStart?.();
    window.speechSynthesis.speak(utter);
  } catch {
    onEnd?.();
  }
}

function playAudioBlob(
  blob: Blob,
  gen: number,
  onStart?: () => void,
  onEnd?: () => void
): Promise<boolean> {
  return new Promise((resolve) => {
    if (gen !== speechGeneration || typeof Audio === 'undefined') {
      resolve(false);
      return;
    }
    cleanupAudioOnly();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    activeAudioUrl = url;
    activeAudioEl = audio;

    let finished = false;
    const finish = (ok: boolean) => {
      if (finished) return;
      finished = true;
      cleanupAudioOnly();
      if (activeEndHandler) activeEndHandler = null;
      onEnd?.();
      resolve(ok);
    };

    activeEndHandler = () => {
      if (!finished) {
        finished = true;
        cleanupAudioOnly();
      }
      onEnd?.();
    };

    audio.onplay = () => {
      if (gen === speechGeneration) onStart?.();
    };
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);

    audio
      .play()
      .then(() => {
        if (gen === speechGeneration) onStart?.();
      })
      .catch(() => {
        finish(false);
      });
  });
}

export async function speakNaturalVoice(options: {
  text: string;
  voice?: string;
  rate?: string;
  maxChars?: number;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<void> {
  const cleaned = cleanTextForSpeech(options.text, options.maxChars ?? 1100);
  if (!cleaned) {
    options.onEnd?.();
    return;
  }

  stopActiveSpeech();
  const gen = speechGeneration;
  const voice = options.voice || 'es-CL-CatalinaNeural';
  const rate = options.rate || '+2%';

  // 1) Try Electron native Edge Neural TTS IPC
  if (typeof window !== 'undefined' && window.aenzoriaElectron?.ttsSynthesize) {
    try {
      const res = await window.aenzoriaElectron.ttsSynthesize({
        text: cleaned,
        voice,
        rate,
      });
      if (gen !== speechGeneration) return;
      if (res?.ok && res.audioBase64) {
        const binStr = atob(res.audioBase64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i += 1) {
          bytes[i] = binStr.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: res.mimeType || 'audio/mpeg' });
        const played = await playAudioBlob(blob, gen, options.onStart, options.onEnd);
        if (played || gen !== speechGeneration) return;
      }
    } catch {
      // fall through to HTTP / Web Speech fallback
    }
  }

  // 2) Try Express /api/tts Edge Neural TTS endpoint (Web / Dev server)
  if (
    typeof window !== 'undefined' &&
    window.location.protocol !== 'file:' &&
    gen === speechGeneration
  ) {
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 5500);
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleaned, voice, rate }),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      if (gen !== speechGeneration) return;
      if (res.ok) {
        const blob = await res.blob();
        if (blob.size > 200) {
          const played = await playAudioBlob(blob, gen, options.onStart, options.onEnd);
          if (played || gen !== speechGeneration) return;
        }
      }
    } catch {
      // fall through to Web Speech API
    }
  }

  if (gen !== speechGeneration) return;
  // 3) Offline / Fallback to Web Speech API Spanish female voice
  speakWithWebSpeech(cleaned, gen, options.onStart, options.onEnd);
}
