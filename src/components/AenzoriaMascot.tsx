import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import {
  BUILTIN_MASCOT_POSES,
  CustomMascotPose,
} from '../types/aenzoria';

interface AenzoriaMascotProps {
  size?: number;
  pose?: string;
  customPoses?: CustomMascotPose[];
  animate?: boolean;
  paused?: boolean;
  compactEyes?: boolean;
  musicPlaying?: boolean;
  musicColor?: string;
  talking?: boolean;
  eyesFollow?: boolean;
  accent?: string;
  powerSaver?: boolean;
  onPet?: () => void;
  title?: string;
}

interface BurstParticle {
  id: number;
  glyph: string;
  color: string;
  bx: number;
  by: number;
  delay: number;
}

interface BlinkEyeSpec {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rot?: number;
}

/**
 * Pixel-calibrated open-eye boxes (in % of the 360x360 sprite canvas)
 * measured directly from the cleaned transparent sprites so #060812 eyelids
 * cover only open cyan eyes during the 3-5s blink without ever duplicating eyes.
 */
const POSE_BLINK_EYES: Record<string, BlinkEyeSpec[]> = {
  idle: [
    { cx: 35.28, cy: 53.06, w: 8.06, h: 13.61 },
    { cx: 63.47, cy: 52.22, w: 7.78, h: 13.61 },
  ],
  wave: [{ cx: 32.36, cy: 54.86, w: 7.78, h: 11.67 }],
  peek: [
    { cx: 35.28, cy: 68.33, w: 9.72, h: 13.61 },
    { cx: 62.92, cy: 61.94, w: 9.44, h: 13.61 },
  ],
  surprised: [
    { cx: 42.08, cy: 46.53, w: 7.22, h: 11.67 },
    { cx: 64.03, cy: 46.53, w: 7.22, h: 11.67 },
  ],
  box: [
    { cx: 40.14, cy: 47.5, w: 7.78, h: 10.83 },
    { cx: 62.92, cy: 44.86, w: 8.33, h: 11.11 },
  ],
  laptop: [
    { cx: 43.47, cy: 49.03, w: 5.56, h: 7.22 },
    { cx: 64.44, cy: 49.44, w: 3.06, h: 6.39 },
  ],
  butterfly: [
    { cx: 52.22, cy: 47.92, w: 8.06, h: 11.11 },
    { cx: 67.22, cy: 41.39, w: 4.17, h: 8.61 },
  ],
  sad: [
    { cx: 48.19, cy: 62.36, w: 10.0, h: 10.56, rot: -10 },
    { cx: 69.86, cy: 53.47, w: 8.33, h: 10.0, rot: -10 },
  ],
  pawsup: [
    { cx: 34.44, cy: 52.92, w: 8.06, h: 12.78 },
    { cx: 60.83, cy: 49.31, w: 7.5, h: 12.78 },
  ],
  wink_heart: [{ cx: 34.31, cy: 53.06, w: 7.78, h: 11.39 }],
  box_surprise: [
    { cx: 37.36, cy: 50.56, w: 8.33, h: 7.5 },
    { cx: 58.47, cy: 45.0, w: 7.78, h: 8.61 },
  ],
  hoodie_wave: [{ cx: 36.11, cy: 57.64, w: 8.06, h: 11.11 }],
  curious: [
    { cx: 51.39, cy: 37.5, w: 7.5, h: 10.83, rot: -8 },
    { cx: 68.47, cy: 28.06, w: 7.22, h: 9.17, rot: -8 },
  ],
  puppy_hearts: [
    { cx: 32.36, cy: 58.33, w: 11.11, h: 11.39 },
    { cx: 56.39, cy: 52.78, w: 10.83, h: 10.83 },
  ],
  read_idea: [
    { cx: 42.92, cy: 50.69, w: 6.67, h: 8.33 },
    { cx: 66.94, cy: 48.61, w: 5.83, h: 8.06 },
  ],
  astronaut: [
    { cx: 54.31, cy: 40.14, w: 6.67, h: 7.78 },
    { cx: 69.86, cy: 45.0, w: 5.56, h: 7.5 },
  ],
  hacker: [
    { cx: 46.53, cy: 48.61, w: 7.78, h: 8.61 },
    { cx: 67.5, cy: 48.33, w: 6.94, h: 8.06 },
  ],
  idea: [{ cx: 38.06, cy: 54.17, w: 6.94, h: 9.72 }],
  s3_sit: [
    { cx: 47.64, cy: 48.47, w: 7.22, h: 12.78 },
    { cx: 72.22, cy: 46.67, w: 6.94, h: 12.5 },
  ],
  s3_wave: [{ cx: 36.11, cy: 53.75, w: 8.06, h: 11.11 }],
  s3_peek: [
    { cx: 39.44, cy: 63.75, w: 9.17, h: 12.78 },
    { cx: 66.67, cy: 59.17, w: 8.61, h: 12.5 },
  ],
  s3_read_book: [
    { cx: 41.25, cy: 50.28, w: 6.11, h: 8.06 },
    { cx: 62.64, cy: 47.92, w: 5.0, h: 7.22 },
  ],
  s5_peek_cute: [
    { cx: 38.61, cy: 55.0, w: 9.72, h: 9.17 },
    { cx: 59.58, cy: 56.94, w: 10.0, h: 9.17 },
  ],
  s5_read_idea: [
    { cx: 42.36, cy: 53.61, w: 5.56, h: 5.83 },
    { cx: 61.25, cy: 51.11, w: 4.44, h: 5.28 },
  ],
  s6_magic_book: [
    { cx: 42.5, cy: 50.28, w: 5.83, h: 6.39 },
    { cx: 63.33, cy: 47.36, w: 5.28, h: 6.11 },
  ],
};

const SLEEP_POSES = new Set([
  'sleep',
  'deep_sleep',
  'sleep_heart',
  's3_cloud_sleep',
  's4_cloud_nap',
  's4_belly_sleep',
  's4_moon_crescent',
  's5_cloud_kitten',
  's5_nap_kitten',
  's6_cloud_sleep',
  's6_blanket_kitten',
  's6_moon_sleep',
]);

const ROUNDED_SCENE_POSES = new Set([
  'moon',
  's3_night_moon',
  's4_sunset_city',
  's5_night_moon',
  's6_moon_sleep',
]);

export interface ResolvedMascotPose {
  id: string;
  label: string;
  src: string;
  isBuiltin: boolean;
  isGif?: boolean;
  bgRemoved?: boolean;
  bgMode?: 'transparent' | 'dark' | 'light';
  eyeOverlay?: boolean;
}

export function resolveMascotPose(
  poseId: string,
  customPoses: CustomMascotPose[] = []
): ResolvedMascotPose {
  if (poseId === 'idea') {
    const readIdea = BUILTIN_MASCOT_POSES.find((p) => p.id === 'read_idea');
    if (readIdea) return { ...readIdea, isBuiltin: true };
  }
  if (poseId === 'inlove') {
    const puppy = BUILTIN_MASCOT_POSES.find((p) => p.id === 'puppy_hearts');
    if (puppy) return { ...puppy, isBuiltin: true };
  }
  const builtin = BUILTIN_MASCOT_POSES.find((p) => p.id === poseId);
  if (builtin) return { ...builtin, isBuiltin: true };
  const custom = customPoses.find((c) => c.id === poseId);
  if (custom) {
    return {
      id: custom.id,
      label: custom.label,
      src: custom.src,
      isBuiltin: false,
      isGif: custom.isGif,
      bgRemoved: custom.bgRemoved,
      bgMode: custom.bgMode,
      eyeOverlay: custom.eyeOverlay,
    };
  }
  return { ...BUILTIN_MASCOT_POSES[0], isBuiltin: true };
}

const DECODED_POSE_SRCS = new Set<string>();
const PENDING_POSE_DECODES = new Map<string, Promise<void>>();
let builtinPosesPreloadQueued = false;

function preloadAndDecodePoseSrc(src: string): Promise<void> {
  if (!src || typeof window === 'undefined') return Promise.resolve();
  if (DECODED_POSE_SRCS.has(src)) return Promise.resolve();
  const pending = PENDING_POSE_DECODES.get(src);
  if (pending) return pending;
  const promise = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    const done = () => {
      DECODED_POSE_SRCS.add(src);
      PENDING_POSE_DECODES.delete(src);
      resolve();
    };
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else {
        done();
      }
    };
    img.onerror = done;
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else {
        done();
      }
    }
  });
  PENDING_POSE_DECODES.set(src, promise);
  return promise;
}

function ensureBuiltinPosesPreloaded() {
  if (builtinPosesPreloadQueued || typeof window === 'undefined') return;
  builtinPosesPreloadQueued = true;
  const run = () => {
    for (const pose of BUILTIN_MASCOT_POSES) {
      preloadAndDecodePoseSrc(pose.src);
    }
  };
  const ric = (
    window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }
  ).requestIdleCallback;
  if (typeof ric === 'function') {
    ric(run, { timeout: 1000 });
  } else {
    window.setTimeout(run, 150);
  }
}

export const AenzoriaMascot: React.FC<AenzoriaMascotProps> = React.memo(({
  size = 44,
  pose = 'idle',
  customPoses = [],
  animate = true,
  paused = false,
  compactEyes = false,
  musicPlaying = false,
  musicColor,
  talking = false,
  eyesFollow = true,
  accent = '#7c5cff',
  powerSaver = false,
  onPet,
  title,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const springControls = useAnimationControls();
  const particleIdRef = useRef(0);
  const petTimerRef = useRef<number | null>(null);
  const comboTimerRef = useRef<number | null>(null);
  const idleReturnTimerRef = useRef<number | null>(null);
  const crossfadeTimerRef = useRef<number | null>(null);
  const petComboRef = useRef(0);
  const firstRenderRef = useRef(true);

  // 60 FPS Lerp Refs (zero React re-renders per mouse frame)
  const targetLookRef = useRef({ x: 0, y: 0 });
  const currentLookRef = useRef({ x: 0, y: 0 });
  const rafIdRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);

  const [hovered, setHovered] = useState(false);
  const [petBounce, setPetBounce] = useState(false);
  const [petBurstKey, setPetBurstKey] = useState(0);
  const [blinkActive, setBlinkActive] = useState(false);
  const [particles, setParticles] = useState<BurstParticle[]>([]);

  const resolved = useMemo(
    () => resolveMascotPose(pose, customPoses),
    [pose, customPoses]
  );

  const [committedPose, setCommittedPose] = useState<ResolvedMascotPose>(resolved);

  useEffect(() => {
    ensureBuiltinPosesPreloaded();
  }, []);

  const displayPose = useMemo<ResolvedMascotPose>(() => {
    if (DECODED_POSE_SRCS.has(resolved.src)) {
      return resolved;
    }
    return committedPose;
  }, [committedPose, resolved]);

  const blinkEyes = useMemo<BlinkEyeSpec[]>(() => {
    if (!displayPose.isBuiltin) return [];
    return POSE_BLINK_EYES[displayPose.id] || [];
  }, [displayPose.isBuiltin, displayPose.id]);

  const [outgoingSprite, setOutgoingSprite] = useState<{
    id: number;
    src: string;
    label: string;
  } | null>(null);
  const outgoingSeqRef = useRef(0);
  const prevDisplayedRef = useRef<{ id: string; src: string; label: string }>({
    id: displayPose.id,
    src: displayPose.src,
    label: displayPose.label,
  });

  const hoveredRef = useRef(false);
  const petBounceRef = useRef(false);
  const pausedRef = useRef(paused);
  const eyesFollowRef = useRef(eyesFollow);
  const isSleepingRef = useRef(false);

  hoveredRef.current = hovered;
  petBounceRef.current = petBounce;
  pausedRef.current = paused;
  eyesFollowRef.current = eyesFollow;

  const isSleeping = SLEEP_POSES.has(displayPose.id);
  const isMoonScene =
    displayPose.isBuiltin && ROUNDED_SCENE_POSES.has(displayPose.id);
  isSleepingRef.current = isSleeping;

  const applyGpuTransform = useCallback((lx: number, ly: number) => {
    const el = containerRef.current;
    if (!el) return;
    const activeFollow = eyesFollowRef.current && !isSleepingRef.current;
    const isHov = hoveredRef.current;
    const isPet = petBounceRef.current;
    const isPaused = pausedRef.current;

    // Restrained 60 FPS cursor tilt + slight parallax so ears & paws never clip
    const tiltX = activeFollow ? lx * (isPaused ? 0.6 : 1.55) : 0;
    const tiltY = activeFollow ? ly * (isPaused ? 0.45 : 1.05) : 0;
    const rotDeg =
      (activeFollow ? lx * (isPaused ? 1.5 : 3.4) : 0) +
      (isHov && !isPet ? 1.8 : 0);
    const tilt3dX = activeFollow ? -ly * (isPaused ? 2.0 : 4.5) : 0;
    const tilt3dY = activeFollow ? lx * (isPaused ? 2.5 : 5.8) : 0;
    const scale = isPet ? 1.055 : isHov ? 1.035 : 1;

    el.style.transform = `perspective(260px) translate3d(${tiltX.toFixed(2)}px, ${(
      tiltY - (isHov ? 0.8 : 0)
    ).toFixed(2)}px, 0) rotateX(${tilt3dX.toFixed(1)}deg) rotateY(${tilt3dY.toFixed(
      1
    )}deg) rotate(${rotDeg.toFixed(1)}deg) scale(${scale})`;
  }, []);

  const stopLerpLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    lastFrameTsRef.current = 0;
  }, []);

  const ensureLerpLoop = useCallback(() => {
    if (rafIdRef.current !== null) return;
    if (pausedRef.current || !eyesFollowRef.current || isSleepingRef.current) {
      currentLookRef.current = { x: 0, y: 0 };
      targetLookRef.current = { x: 0, y: 0 };
      applyGpuTransform(0, 0);
      return;
    }

    const tick = (ts: number) => {
      rafIdRef.current = null;
      if (pausedRef.current || !eyesFollowRef.current || isSleepingRef.current) {
        currentLookRef.current = { x: 0, y: 0 };
        applyGpuTransform(0, 0);
        lastFrameTsRef.current = 0;
        return;
      }

      const prevTs = lastFrameTsRef.current || ts;
      const dt = Math.min(0.05, Math.max(0.004, (ts - prevTs) / 1000));
      lastFrameTsRef.current = ts;

      const alpha = 1 - Math.exp(-12.5 * dt);
      const cur = currentLookRef.current;
      const tgt = targetLookRef.current;
      const dx = tgt.x - cur.x;
      const dy = tgt.y - cur.y;

      if (Math.abs(dx) < 0.003 && Math.abs(dy) < 0.003) {
        cur.x = tgt.x;
        cur.y = tgt.y;
        applyGpuTransform(cur.x, cur.y);
        lastFrameTsRef.current = 0;
        return;
      }

      cur.x += dx * alpha;
      cur.y += dy * alpha;
      applyGpuTransform(cur.x, cur.y);
      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
  }, [applyGpuTransform]);

  useEffect(() => {
    applyGpuTransform(currentLookRef.current.x, currentLookRef.current.y);
  }, [hovered, petBounce, paused, eyesFollow, isSleeping, applyGpuTransform]);

  // Pre-decode incoming pose before committing so base sprite never flashes invisible
  useEffect(() => {
    let cancelled = false;
    if (DECODED_POSE_SRCS.has(resolved.src)) {
      setCommittedPose(resolved);
      return;
    }
    preloadAndDecodePoseSrc(resolved.src).then(() => {
      if (!cancelled) {
        setCommittedPose(resolved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [resolved]);

  // Smooth crossfade + subtle elastic bounce on pose transition
  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      prevDisplayedRef.current = {
        id: displayPose.id,
        src: displayPose.src,
        label: displayPose.label,
      };
      return;
    }

    const prev = prevDisplayedRef.current;
    if (prev.src !== displayPose.src) {
      outgoingSeqRef.current += 1;
      setOutgoingSprite({
        id: outgoingSeqRef.current,
        src: prev.src,
        label: prev.label,
      });
      if (crossfadeTimerRef.current) {
        window.clearTimeout(crossfadeTimerRef.current);
      }
      crossfadeTimerRef.current = window.setTimeout(() => {
        setOutgoingSprite(null);
      }, 175);
    }
    prevDisplayedRef.current = {
      id: displayPose.id,
      src: displayPose.src,
      label: displayPose.label,
    };

    if (!animate || paused) return;
    springControls.start({
      scale: [0.96, 1.035, 0.992, 1],
      rotate: [-2.2, 1.4, -0.5, 0],
      y: [1.0, -1.4, 0.3, 0],
      transition: {
        duration: 0.3,
        times: [0, 0.44, 0.76, 1],
        ease: [0.22, 1, 0.36, 1],
      },
    });
  }, [displayPose.id, displayPose.src, displayPose.label, animate, paused, springControls]);

  // Global cursor tracking: Electron screen cursor + DOM mousemove -> smooth 60 FPS lerp
  useEffect(() => {
    if (!eyesFollow || isSleeping || paused || (powerSaver && !hovered)) {
      targetLookRef.current = { x: 0, y: 0 };
      if (!paused) ensureLerpLoop();
      else stopLerpLoop();
      return () => {
        if (idleReturnTimerRef.current) {
          window.clearTimeout(idleReturnTimerRef.current);
          idleReturnTimerRef.current = null;
        }
      };
    }

    const scheduleCenterReturn = () => {
      if (idleReturnTimerRef.current) {
        window.clearTimeout(idleReturnTimerRef.current);
      }
      idleReturnTimerRef.current = window.setTimeout(() => {
        idleReturnTimerRef.current = null;
        if (!hoveredRef.current) {
          targetLookRef.current = { x: 0, y: 0 };
          ensureLerpLoop();
        }
      }, 2000);
    };

    const setTargetPoint = (nx: number, ny: number) => {
      targetLookRef.current = { x: nx, y: ny };
      ensureLerpLoop();
      scheduleCenterReturn();
    };

    const electron = window.aenzoriaElectron;
    let unsubElectron: (() => void) | undefined;

    if (electron?.isElectron && compactEyes && !powerSaver) {
      electron.setCursorTracking?.(true);
      unsubElectron = electron.onCursorMove?.((pt) => {
        setTargetPoint(pt.nx, pt.ny);
      });
    }

    const onMove = (e: MouseEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const clamped = Math.min(1, dist / 220);
      setTargetPoint((dx / dist) * clamped, (dy / dist) * clamped);
    };

    window.addEventListener('mousemove', onMove, { passive: true });

    return () => {
      unsubElectron?.();
      if (electron?.isElectron && compactEyes && !powerSaver) {
        electron.setCursorTracking?.(false);
      }
      window.removeEventListener('mousemove', onMove);
      if (idleReturnTimerRef.current) {
        window.clearTimeout(idleReturnTimerRef.current);
        idleReturnTimerRef.current = null;
      }
    };
  }, [compactEyes, ensureLerpLoop, eyesFollow, hovered, isSleeping, paused, powerSaver, stopLerpLoop]);

  // Natural #060812 eyelid blink every 3.0–5.0s on open-eye poses (with occasional double blink)
  useEffect(() => {
    if (!animate || paused || powerSaver || blinkEyes.length === 0) {
      setBlinkActive(false);
      return;
    }
    let nextBlinkTimer: number | null = null;
    let openTimer: number | null = null;
    let secondTimer: number | null = null;
    let cancelled = false;

    const scheduleNext = () => {
      if (cancelled) return;
      const delay = 3000 + Math.round(Math.random() * 2000);
      nextBlinkTimer = window.setTimeout(() => {
        if (cancelled) return;
        setBlinkActive(true);
        openTimer = window.setTimeout(() => {
          if (cancelled) return;
          setBlinkActive(false);
          if (Math.random() < 0.28) {
            secondTimer = window.setTimeout(() => {
              if (cancelled) return;
              setBlinkActive(true);
              openTimer = window.setTimeout(() => {
                if (!cancelled) {
                  setBlinkActive(false);
                  scheduleNext();
                }
              }, 115);
            }, 130);
          } else {
            scheduleNext();
          }
        }, 125);
      }, delay);
    };

    scheduleNext();

    return () => {
      cancelled = true;
      if (nextBlinkTimer) window.clearTimeout(nextBlinkTimer);
      if (openTimer) window.clearTimeout(openTimer);
      if (secondTimer) window.clearTimeout(secondTimer);
    };
  }, [animate, paused, powerSaver, blinkEyes.length, displayPose.id]);

  useEffect(() => {
    return () => {
      stopLerpLoop();
      if (petTimerRef.current) window.clearTimeout(petTimerRef.current);
      if (comboTimerRef.current) window.clearTimeout(comboTimerRef.current);
      if (idleReturnTimerRef.current) window.clearTimeout(idleReturnTimerRef.current);
      if (crossfadeTimerRef.current) window.clearTimeout(crossfadeTimerRef.current);
    };
  }, [stopLerpLoop]);

  const spawnPetParticles = (color: string, comboCount = 1) => {
    const base = particleIdRef.current;
    const specs: BurstParticle[] = [
      { id: base + 1, glyph: '♥', color: '#f472b6', bx: -10, by: -14, delay: 0 },
      { id: base + 2, glyph: '✦', color, bx: 10, by: -15, delay: 45 },
      { id: base + 3, glyph: '♥', color: '#fb7185', bx: 4, by: -18, delay: 90 },
    ];
    if (comboCount >= 2) {
      specs.push(
        { id: base + 4, glyph: '★', color: '#fbbf24', bx: -12, by: -9, delay: 65 },
        { id: base + 5, glyph: '♪', color: '#38bdf8', bx: 12, by: -10, delay: 105 }
      );
    }
    particleIdRef.current += specs.length + 1;
    setParticles((prev) => [...prev.slice(-8), ...specs]);
    window.setTimeout(() => {
      const ids = new Set(specs.map((s) => s.id));
      setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 820);
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPetBounce(true);
    setPetBurstKey((k) => k + 1);
    petComboRef.current += 1;
    if (comboTimerRef.current) window.clearTimeout(comboTimerRef.current);
    comboTimerRef.current = window.setTimeout(() => {
      petComboRef.current = 0;
    }, 1400);

    if (animate && !paused) {
      spawnPetParticles(accent, petComboRef.current);
      springControls.start({
        scale: [1, 1.09, 0.94, 1.03, 1],
        rotate: [0, -4.2, 3.4, -1.2, 0],
        y: [0, 1.2, -2.5, 0.5, 0],
        transition: {
          duration: 0.44,
          times: [0, 0.2, 0.52, 0.8, 1],
          ease: [0.22, 1, 0.36, 1],
        },
      });
    }
    if (petTimerRef.current) window.clearTimeout(petTimerRef.current);
    petTimerRef.current = window.setTimeout(() => setPetBounce(false), 650);
    onPet?.();
  };

  const isMusicBeat =
    animate &&
    !paused &&
    !powerSaver &&
    (displayPose.id === 'music' ||
      displayPose.id === 'dj' ||
      displayPose.id === 's3_music' ||
      displayPose.id === 's4_music_side' ||
      displayPose.id === 's5_dj' ||
      displayPose.id === 's6_music' ||
      displayPose.id === 's6_dj_sit' ||
      musicPlaying);

  const motionClass =
    !animate || paused || (powerSaver && !hovered && !petBounce && !talking)
      ? ''
      : talking
      ? 'animate-aenzoria-talk'
      : isMusicBeat
      ? 'animate-aenzoria-music'
      : isSleeping
      ? 'animate-aenzoria-sleep'
      : displayPose.id === 'blanket' ||
        displayPose.id === 'moon' ||
        displayPose.id === 'cup' ||
        displayPose.id === 'starhug' ||
        displayPose.id === 's3_hoodie_blue' ||
        displayPose.id === 's3_raincoat' ||
        displayPose.id === 's3_night_moon' ||
        displayPose.id === 's4_cup' ||
        displayPose.id === 's4_hoodie_dark' ||
        displayPose.id === 's4_purple_hoodie' ||
        displayPose.id === 's4_sunset_city' ||
        displayPose.id === 's5_cup_heart' ||
        displayPose.id === 's5_hoodie_think' ||
        displayPose.id === 's5_winter_beanie' ||
        displayPose.id === 's5_night_moon' ||
        displayPose.id === 's6_rain_boba' ||
        displayPose.id === 's6_winter_scarf' ||
        displayPose.id === 's6_bubble_tea' ||
        displayPose.id === 's6_jar_lights'
      ? 'animate-aenzoria-calm'
      : displayPose.id === 'astronaut' ||
        displayPose.id === 's3_astronaut' ||
        displayPose.id === 's4_astronaut_planets' ||
        displayPose.id === 's5_astronaut_wave' ||
        displayPose.id === 's5_angel_float' ||
        displayPose.id === 's5_bubble' ||
        displayPose.id === 's6_astronaut_rocket' ||
        displayPose.id === 's6_witch_broom' ||
        displayPose.id === 's6_mermaid' ||
        displayPose.id === 's6_superhero'
      ? 'animate-aenzoria-astronaut'
      : displayPose.id === 'heart' ||
        displayPose.id === 'wink_heart' ||
        displayPose.id === 's3_heart' ||
        displayPose.id === 's4_big_heart' ||
        displayPose.id === 's5_bow_heart' ||
        displayPose.id === 's6_bow_heart' ||
        displayPose.id === 's6_bat_heart'
      ? 'animate-aenzoria-heart'
      : displayPose.id === 'stretch' || displayPose.id === 's3_yawn_stretch'
      ? 'animate-aenzoria-stretch'
      : displayPose.id === 'celebrate' ||
        displayPose.id === 'celebrate_stars' ||
        displayPose.id === 'crown' ||
        displayPose.id === 'crown_glow' ||
        displayPose.id === 's3_crown_happy' ||
        displayPose.id === 's3_happy_hearts' ||
        displayPose.id === 's4_king_cyan' ||
        displayPose.id === 's5_emperor' ||
        displayPose.id === 's6_king_cushion' ||
        displayPose.id === 's6_christmas'
      ? 'animate-aenzoria-celebrate'
      : displayPose.id === 'puppy_hearts' ||
        displayPose.id === 'scarf' ||
        displayPose.id === 's4_cute_eyes' ||
        displayPose.id === 's4_pink_bow' ||
        displayPose.id === 's5_penguin_hug' ||
        displayPose.id === 's6_penguin_hug' ||
        displayPose.id === 's6_flower_crown' ||
        displayPose.id === 's6_lying_happy'
      ? 'animate-aenzoria-inlove'
      : displayPose.id === 'sad'
      ? 'animate-aenzoria-sad'
      : displayPose.id === 'peek' ||
        displayPose.id === 'box' ||
        displayPose.id === 'box_surprise' ||
        displayPose.id === 's3_peek' ||
        displayPose.id === 's3_box_uwu' ||
        displayPose.id === 's4_box_surprise' ||
        displayPose.id === 's4_peek_edge' ||
        displayPose.id === 's5_box_hearts' ||
        displayPose.id === 's5_peek_cute' ||
        displayPose.id === 's6_box'
      ? 'animate-aenzoria-peek'
      : displayPose.id === 'run' ||
        displayPose.id === 's3_run_fast' ||
        displayPose.id === 's4_dash_fast' ||
        displayPose.id === 's6_ninja_katana' ||
        displayPose.id === 's6_soccer'
      ? 'animate-aenzoria-run'
      : displayPose.id === 'curious' ||
        displayPose.id === 'butterfly' ||
        displayPose.id === 's3_butterfly' ||
        displayPose.id === 's4_curious'
      ? 'animate-aenzoria-curious'
      : displayPose.id === 'gaming' ||
        displayPose.id === 'controller' ||
        displayPose.id === 'cool' ||
        displayPose.id === 's3_vr_holo' ||
        displayPose.id === 's3_gamer_pro' ||
        displayPose.id === 's4_pixel_glasses' ||
        displayPose.id === 's4_vr_holo' ||
        displayPose.id === 's4_black_cap' ||
        displayPose.id === 's5_cool_pixels' ||
        displayPose.id === 's5_gamer_focus' ||
        displayPose.id === 's5_ninja_blue' ||
        displayPose.id === 's6_cool_gold' ||
        displayPose.id === 's6_vr_holo'
      ? 'animate-aenzoria-gaming'
      : displayPose.id === 'surprised'
      ? 'animate-aenzoria-surprised'
      : displayPose.id === 'laptop' ||
        displayPose.id === 'hacker' ||
        displayPose.id === 'read_idea' ||
        displayPose.id === 's3_read_book' ||
        displayPose.id === 's4_laptop_idea' ||
        displayPose.id === 's5_mecha' ||
        displayPose.id === 's5_read_idea' ||
        displayPose.id === 's6_magic_book' ||
        displayPose.id === 's6_tablet' ||
        displayPose.id === 's6_glasses_backpack'
      ? 'animate-aenzoria-focus'
      : displayPose.id === 'playful' ||
        displayPose.id === 'proud' ||
        displayPose.id === 's5_yarn' ||
        displayPose.id === 's6_dino_pajama'
      ? 'animate-aenzoria-playful'
      : displayPose.id === 'wave' ||
        displayPose.id === 'hoodie_wave' ||
        displayPose.id === 'backpack' ||
        displayPose.id === 's3_wave' ||
        displayPose.id === 's4_wink_patita' ||
        displayPose.id === 's5_wink_z'
      ? 'animate-aenzoria-hop'
      : 'animate-aenzoria-breathe';

  const auraColor =
    displayPose.id === 'heart' ||
    displayPose.id === 'puppy_hearts' ||
    displayPose.id === 'wink_heart' ||
    displayPose.id === 'sleep_heart' ||
    displayPose.id === 's3_heart' ||
    displayPose.id === 's3_happy_hearts' ||
    displayPose.id === 's4_pink_bow' ||
    displayPose.id === 's4_big_heart' ||
    displayPose.id === 's5_bow_heart' ||
    displayPose.id === 's5_penguin_hug' ||
    displayPose.id === 's6_bow_heart' ||
    displayPose.id === 's6_bat_heart' ||
    displayPose.id === 's6_penguin_hug' ||
    displayPose.id === 's6_flower_crown' ||
    petBounce
      ? '#ec4899'
      : displayPose.id === 'celebrate' ||
        displayPose.id === 'celebrate_stars' ||
        displayPose.id === 'crown' ||
        displayPose.id === 'crown_glow' ||
        displayPose.id === 'starhug' ||
        displayPose.id === 's3_star_hug' ||
        displayPose.id === 's3_crown_happy' ||
        displayPose.id === 's3_raincoat' ||
        displayPose.id === 's4_king_cyan' ||
        displayPose.id === 's4_bright_star' ||
        displayPose.id === 's4_angel_halo' ||
        displayPose.id === 's5_emperor' ||
        displayPose.id === 's5_angel_star' ||
        displayPose.id === 's5_angel_float' ||
        displayPose.id === 's6_king_cushion' ||
        displayPose.id === 's6_cool_gold' ||
        displayPose.id === 's6_angel_star' ||
        displayPose.id === 's6_rain_boba' ||
        displayPose.id === 's6_jar_lights' ||
        displayPose.id === 's6_christmas'
      ? '#fbbf24'
      : displayPose.id === 'gaming' ||
        displayPose.id === 'controller' ||
        displayPose.id === 'cool' ||
        displayPose.id === 's3_vr_holo' ||
        displayPose.id === 's3_gamer_pro' ||
        displayPose.id === 's4_pixel_glasses' ||
        displayPose.id === 's4_vr_holo' ||
        displayPose.id === 's5_cool_pixels' ||
        displayPose.id === 's5_gamer_focus' ||
        displayPose.id === 's5_mecha' ||
        displayPose.id === 's6_vr_holo' ||
        displayPose.id === 's6_mermaid'
      ? '#06b6d4'
      : displayPose.id === 'surprised' ||
        displayPose.id === 'box_surprise' ||
        displayPose.id === 's4_sunset_city' ||
        displayPose.id === 's6_witch_broom'
      ? '#fb923c'
      : displayPose.id === 'sad' ||
        displayPose.id === 'moon' ||
        displayPose.id === 'astronaut' ||
        displayPose.id === 's3_astronaut' ||
        displayPose.id === 's3_night_moon' ||
        displayPose.id === 's4_astronaut_planets' ||
        displayPose.id === 's4_moon_crescent' ||
        displayPose.id === 's5_wizard' ||
        displayPose.id === 's5_bat_devil' ||
        displayPose.id === 's5_night_moon' ||
        displayPose.id === 's6_astronaut_rocket' ||
        displayPose.id === 's6_moon_sleep'
      ? '#8b5cf6'
      : displayPose.id === 'run' ||
        displayPose.id === 'peek' ||
        displayPose.id === 'laptop' ||
        displayPose.id === 'hacker' ||
        displayPose.id === 'read_idea' ||
        displayPose.id === 'cup' ||
        displayPose.id === 's3_read_book' ||
        displayPose.id === 's4_laptop_idea' ||
        displayPose.id === 's5_read_idea' ||
        displayPose.id === 's5_winter_beanie' ||
        displayPose.id === 's6_magic_book' ||
        displayPose.id === 's6_tablet' ||
        displayPose.id === 's6_winter_scarf' ||
        displayPose.id === 's6_glasses_backpack'
      ? '#38bdf8'
      : isMusicBeat
      ? musicColor || '#1db954'
      : accent;

  const spriteBlendStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (displayPose.isBuiltin || !displayPose.bgRemoved) return undefined;
    if (displayPose.bgMode === 'dark') {
      return {
        mixBlendMode: 'lighten',
        WebkitMaskImage:
          'radial-gradient(ellipse 88% 88% at 50% 50%, #000 66%, transparent 98%)',
        maskImage:
          'radial-gradient(ellipse 88% 88% at 50% 50%, #000 66%, transparent 98%)',
      };
    }
    if (displayPose.bgMode === 'light') {
      return {
        WebkitMaskImage:
          'radial-gradient(circle at 50% 50%, #000 58%, rgba(0,0,0,0.82) 72%, transparent 96%)',
        maskImage:
          'radial-gradient(circle at 50% 50%, #000 58%, rgba(0,0,0,0.82) 72%, transparent 96%)',
      };
    }
    return undefined;
  }, [displayPose.isBuiltin, displayPose.bgRemoved, displayPose.bgMode]);

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      onMouseEnter={() => {
        setHovered(true);
        if (animate && !paused && size >= 28) {
          spawnPetParticles(accent, 1);
        }
      }}
      onMouseLeave={() => setHovered(false)}
      role="button"
      tabIndex={0}
      title={title || `AENZORIA · ${displayPose.label} (clic para acariciar)`}
      aria-label={`Mascota AENZORIA (${displayPose.label})`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick(e as unknown as React.MouseEvent);
        }
      }}
      className="relative shrink-0 select-none cursor-pointer flex items-center justify-center overflow-visible"
      style={{
        width: size,
        height: size,
        willChange: paused ? 'auto' : 'transform',
      }}
    >
      {/* Subtle floating pose aura (strictly radial color glow, never a dark box) */}
      {animate && !paused && !powerSaver && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 rounded-full pointer-events-none blur-[6px] animate-aenzoria-aura ${
            isMusicBeat ||
            displayPose.id === 'heart' ||
            displayPose.id === 'puppy_hearts' ||
            displayPose.id === 'celebrate' ||
            displayPose.id === 'celebrate_stars' ||
            displayPose.id === 'gaming' ||
            displayPose.id === 'astronaut' ||
            hovered ||
            talking ||
            petBounce
              ? 'opacity-80'
              : 'opacity-45'
          }`}
          style={{
            background: `radial-gradient(circle, ${auraColor}66 0%, transparent 68%)`,
          }}
        />
      )}

      {/* Continuous voice / music halo ring */}
      {animate && !paused && !powerSaver && (isMusicBeat || talking) && (
        <span
          aria-hidden="true"
          className="absolute inset-1 rounded-full pointer-events-none border animate-aenzoria-beatring"
          style={{ borderColor: `${auraColor}78` }}
        />
      )}

      {/* Expanding shockwave ring when petted */}
      {animate && !paused && petBurstKey > 0 && (
        <span
          key={`ripple-${petBurstKey}`}
          aria-hidden="true"
          className="absolute inset-0.5 rounded-full pointer-events-none border-2 animate-aenzoria-ripple"
          style={{ borderColor: auraColor }}
        />
      )}

      {/* Radial burst particles when hovering / petting */}
      {animate &&
        !paused &&
        particles.map((pt) => (
          <span
            key={pt.id}
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[9px] font-bold pointer-events-none animate-aenzoria-particle"
            style={
              {
                color: pt.color,
                animationDelay: `${pt.delay}ms`,
                '--bx': `${pt.bx}px`,
                '--by': `${pt.by}px`,
              } as React.CSSProperties
            }
          >
            {pt.glyph}
          </span>
        ))}

      {/* Persistent spring wrapper */}
      <motion.div
        animate={springControls}
        className="relative w-full h-full flex items-center justify-center overflow-visible"
      >
        <div
          className={`relative w-full h-full flex items-center justify-center overflow-visible ${motionClass} ${
            isMoonScene ? 'rounded-[18%]' : ''
          }`}
        >
          {/* Base HD transparent sprite: ALWAYS mounted at opacity: 1, zero dark box or duplicated eyes */}
          <img
            src={displayPose.src}
            alt={`AENZORIA ${displayPose.label}`}
            draggable={false}
            decoding="sync"
            style={{
              opacity: 1,
              ...spriteBlendStyle,
            }}
            className="relative w-full h-full object-contain pointer-events-none select-none"
          />

          {/* Outgoing sprite soft dissolve layer ON TOP so base sprite stays 100% solid */}
          {outgoingSprite && (
            <motion.img
              key={`out-${outgoingSprite.id}`}
              src={outgoingSprite.src}
              alt=""
              aria-hidden="true"
              draggable={false}
              initial={{ opacity: 0.72, scale: 1 }}
              animate={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
            />
          )}

          {/* Pixel-calibrated #060812 eyelids active ONLY during brief 3-5s blink */}
          {animate &&
            !paused &&
            !powerSaver &&
            blinkEyes.map((eye, idx) => (
              <span
                key={`blink-${displayPose.id}-${idx}`}
                aria-hidden="true"
                className="absolute rounded-full pointer-events-none flex items-center justify-center origin-center"
                style={{
                  left: `${eye.cx - eye.w * 0.62}%`,
                  top: `${eye.cy - eye.h * 0.6}%`,
                  width: `${eye.w * 1.24}%`,
                  height: `${eye.h * 1.2}%`,
                  backgroundColor: '#060812',
                  boxShadow: '0 0 2px 1.5px #060812',
                  opacity: blinkActive ? 1 : 0,
                  transform: `${eye.rot ? `rotate(${eye.rot}deg) ` : ''}scaleY(${
                    blinkActive ? 1.04 : 0.08
                  })`,
                  transition:
                    'transform 75ms cubic-bezier(0.4, 0, 0.2, 1), opacity 45ms ease',
                }}
              >
                <svg viewBox="0 0 24 12" className="w-[82%] h-[60%]" fill="none">
                  <path
                    d="M3 6.5Q12 10 21 6.5"
                    stroke="#38bdf8"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            ))}

          {/* VR / Gaming Neon Pulsing Visor Sweep */}
          {animate && !paused && !powerSaver && (displayPose.id === 'gaming' || displayPose.id === 'cool') && (
            <div
              aria-hidden="true"
              className="absolute overflow-hidden pointer-events-none"
              style={{
                left: '22%',
                top: '35%',
                width: '54%',
                height: '28%',
                borderRadius: '14px',
              }}
            >
              <div
                className="w-[36%] h-[160%] -top-[30%] absolute animate-aenzoria-sheen"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(56,189,248,0.65) 50%, rgba(232,121,249,0.5) 75%, transparent 100%)',
                }}
              />
            </div>
          )}

          {/* Expressive pose particles & micro-visualizers (kept inside safe radius) */}
          {animate && !paused && !powerSaver && size >= 24 && (
            <>
              {isMusicBeat && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 right-0 text-[8.5px] font-bold pointer-events-none animate-aenzoria-glyph"
                    style={{ color: musicColor || '#1db954' }}
                  >
                    ♪
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0.5 right-0 flex items-end gap-[1.5px] h-2 pointer-events-none"
                  >
                    <span
                      className="w-[1.5px] h-full rounded-full animate-aenzoria-eq"
                      style={{
                        backgroundColor: musicColor || '#1db954',
                        animationDelay: '0ms',
                      }}
                    />
                    <span
                      className="w-[1.5px] h-full rounded-full bg-[#4ade80] animate-aenzoria-eq"
                      style={{ animationDelay: '150ms' }}
                    />
                    <span
                      className="w-[1.5px] h-full rounded-full bg-[#38bdf8] animate-aenzoria-eq"
                      style={{ animationDelay: '300ms' }}
                    />
                  </span>
                </>
              )}

              {(isSleeping || displayPose.id === 'blanket') && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 right-0.5 text-[8.5px] font-bold text-[#c4b5fd] pointer-events-none animate-aenzoria-glyph"
                  >
                    z
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute top-0 right-2 text-[9.5px] font-bold text-[#a78bfa] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '550ms' }}
                  >
                    Z
                  </span>
                </>
              )}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
});
