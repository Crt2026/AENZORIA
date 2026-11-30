import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  talking?: boolean;
  eyesFollow?: boolean;
  accent?: string;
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

type IdleBehavior = 'none' | 'glanceLeft' | 'glanceRight' | 'squint' | 'wink' | 'hop';

export function resolveMascotPose(
  poseId: string,
  customPoses: CustomMascotPose[] = []
): { id: string; label: string; src: string; isBuiltin: boolean } {
  const builtin = BUILTIN_MASCOT_POSES.find((p) => p.id === poseId);
  if (builtin) return { ...builtin, isBuiltin: true };
  const custom = customPoses.find((c) => c.id === poseId);
  if (custom) {
    return {
      id: custom.id,
      label: custom.label,
      src: custom.src,
      isBuiltin: false,
    };
  }
  return { ...BUILTIN_MASCOT_POSES[0], isBuiltin: true };
}

export const AenzoriaMascot: React.FC<AenzoriaMascotProps> = ({
  size = 44,
  pose = 'idle',
  customPoses = [],
  animate = true,
  paused = false,
  compactEyes = false,
  musicPlaying = false,
  talking = false,
  eyesFollow = true,
  accent = '#7c5cff',
  onPet,
  title,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const springControls = useAnimationControls();
  const particleIdRef = useRef(0);
  const petTimerRef = useRef<number | null>(null);
  const comboTimerRef = useRef<number | null>(null);
  const petComboRef = useRef(0);
  const firstRenderRef = useRef(true);

  const [look, setLook] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState(false);
  const [petBounce, setPetBounce] = useState(false);
  const [petBurstKey, setPetBurstKey] = useState(0);
  const [blinking, setBlinking] = useState(false);
  const [idleBehavior, setIdleBehavior] = useState<IdleBehavior>('none');
  const [particles, setParticles] = useState<BurstParticle[]>([]);

  const resolved = useMemo(
    () => resolveMascotPose(pose, customPoses),
    [pose, customPoses]
  );

  const isSmiling =
    petBounce ||
    hovered ||
    idleBehavior === 'squint' ||
    idleBehavior === 'wink' ||
    pose === 'wave' ||
    pose === 'heart' ||
    pose === 'playful';
  const isSleeping = pose === 'sleep';
  const showVisorEyesOverlay =
    eyesFollow && resolved.isBuiltin && resolved.id === 'idle' && !isSleeping;
  const showHappyArcs =
    resolved.isBuiltin &&
    resolved.id === 'idle' &&
    (hovered || petBounce || idleBehavior === 'squint') &&
    !isSleeping;
  const showWinkEye =
    resolved.isBuiltin &&
    resolved.id === 'idle' &&
    idleBehavior === 'wink' &&
    !hovered &&
    !petBounce &&
    !isSleeping;
  const showTalkingMouth =
    resolved.isBuiltin &&
    talking &&
    !isSleeping &&
    resolved.id !== 'gaming' &&
    resolved.id !== 'surprised';

  // Smooth spring pop on pose transition WITHOUT unmounting the sprite image
  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    if (!animate || paused) return;
    springControls.start({
      scale: [0.84, 1.14, 0.95, 1],
      rotate: [-6, 4, -2, 0],
      y: [3, -4, 1, 0],
      transition: {
        duration: 0.44,
        times: [0, 0.42, 0.74, 1],
        ease: [0.34, 1.56, 0.64, 1],
      },
    });
  }, [resolved.id, animate, paused, springControls]);

  // Global cursor tracking: Electron native screen cursor + DOM mousemove
  useEffect(() => {
    if (!eyesFollow || isSleeping) {
      setLook({ x: 0, y: 0 });
      return;
    }

    const electron = window.aenzoriaElectron;
    let unsubElectron: (() => void) | undefined;

    if (electron?.isElectron && compactEyes) {
      electron.setCursorTracking?.(true);
      unsubElectron = electron.onCursorMove?.((pt) => {
        setLook({ x: pt.nx, y: pt.ny });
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
      const clamped = Math.min(1, dist / 240);
      setLook({
        x: (dx / dist) * clamped,
        y: (dy / dist) * clamped,
      });
    };

    if (!paused || !electron?.isElectron) {
      window.addEventListener('mousemove', onMove, { passive: true });
    }

    return () => {
      unsubElectron?.();
      if (electron?.isElectron && compactEyes) {
        electron.setCursorTracking?.(false);
      }
      window.removeEventListener('mousemove', onMove);
    };
  }, [compactEyes, eyesFollow, isSleeping, paused]);

  // Natural periodic eye blink (occasional crisp double-blink)
  useEffect(() => {
    if (!showVisorEyesOverlay || showHappyArcs) return;
    let t1: number | null = null;
    let t2: number | null = null;
    let t3: number | null = null;
    let tick = 0;
    const interval = window.setInterval(() => {
      tick += 1;
      setBlinking(true);
      t1 = window.setTimeout(() => {
        setBlinking(false);
        if (tick % 3 === 0) {
          t2 = window.setTimeout(() => {
            setBlinking(true);
            t3 = window.setTimeout(() => setBlinking(false), 110);
          }, 115);
        }
      }, 125);
    }, 2900);
    return () => {
      window.clearInterval(interval);
      if (t1) window.clearTimeout(t1);
      if (t2) window.clearTimeout(t2);
      if (t3) window.clearTimeout(t3);
    };
  }, [showVisorEyesOverlay, showHappyArcs]);

  // Autonomous subtle living idle life (periodic glance, squint, or joyful micro-hop)
  useEffect(() => {
    if (
      !animate ||
      paused ||
      resolved.id !== 'idle' ||
      hovered ||
      petBounce ||
      talking ||
      musicPlaying
    ) {
      setIdleBehavior('none');
      return;
    }

    const cycle: IdleBehavior[] = [
      'glanceLeft',
      'wink',
      'glanceRight',
      'squint',
      'hop',
    ];
    let step = 0;
    let clearTimer: number | null = null;

    const timer = window.setInterval(() => {
      const next = cycle[step % cycle.length];
      step += 1;
      setIdleBehavior(next);
      clearTimer = window.setTimeout(() => {
        setIdleBehavior('none');
      }, next === 'hop' ? 680 : 1080);
    }, 4100);

    return () => {
      window.clearInterval(timer);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [animate, paused, resolved.id, hovered, petBounce, talking, musicPlaying]);

  useEffect(() => {
    return () => {
      if (petTimerRef.current) window.clearTimeout(petTimerRef.current);
      if (comboTimerRef.current) window.clearTimeout(comboTimerRef.current);
    };
  }, []);

  const spawnPetParticles = (color: string, comboCount = 1) => {
    const base = particleIdRef.current;
    const specs: BurstParticle[] = [
      { id: base + 1, glyph: '♥', color: '#f472b6', bx: -12, by: -18, delay: 0 },
      { id: base + 2, glyph: '✦', color, bx: 13, by: -19, delay: 45 },
      { id: base + 3, glyph: '♥', color: '#fb7185', bx: 5, by: -24, delay: 90 },
      { id: base + 4, glyph: '✧', color: '#67e8f9', bx: -4, by: -22, delay: 120 },
    ];
    if (comboCount >= 2) {
      specs.push(
        { id: base + 5, glyph: '★', color: '#fbbf24', bx: -15, by: -11, delay: 65 },
        { id: base + 6, glyph: '♪', color: '#38bdf8', bx: 15, by: -12, delay: 105 }
      );
    }
    particleIdRef.current += specs.length + 1;
    setParticles((prev) => [...prev.slice(-10), ...specs]);
    window.setTimeout(() => {
      const ids = new Set(specs.map((s) => s.id));
      setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 840);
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
        scale: [1, 1.24, 0.86, 1.08, 1],
        rotate: [0, -6, 5, -2, 0],
        y: [0, 3, -6, 1, 0],
        transition: {
          duration: 0.52,
          times: [0, 0.2, 0.52, 0.8, 1],
          ease: [0.34, 1.56, 0.64, 1],
        },
      });
    }
    if (petTimerRef.current) window.clearTimeout(petTimerRef.current);
    petTimerRef.current = window.setTimeout(() => setPetBounce(false), 680);
    onPet?.();
  };

  const isMusicBeat = animate && !paused && (pose === 'music' || musicPlaying);

  const motionClass =
    !animate || paused
      ? ''
      : talking
      ? 'animate-aenzoria-talk'
      : isMusicBeat
      ? 'animate-aenzoria-music'
      : idleBehavior === 'hop'
      ? 'animate-aenzoria-microhop'
      : pose === 'sleep'
      ? 'animate-aenzoria-sleep'
      : pose === 'heart'
      ? 'animate-aenzoria-heart'
      : pose === 'idea'
      ? 'animate-aenzoria-idea'
      : pose === 'curious' || pose === 'think'
      ? 'animate-aenzoria-curious'
      : pose === 'gaming'
      ? 'animate-aenzoria-gaming'
      : pose === 'surprised'
      ? 'animate-aenzoria-surprised'
      : pose === 'laptop'
      ? 'animate-aenzoria-focus'
      : pose === 'playful'
      ? 'animate-aenzoria-playful'
      : pose === 'wave'
      ? 'animate-aenzoria-hop'
      : 'animate-aenzoria-breathe';

  const autoLookX =
    idleBehavior === 'glanceLeft'
      ? -0.78
      : idleBehavior === 'glanceRight'
      ? 0.78
      : 0;
  const effLookX =
    Math.abs(look.x) > 0.08 ? look.x : autoLookX;
  const effLookY =
    Math.abs(look.y) > 0.08 ? look.y : idleBehavior !== 'none' ? -0.15 : 0;

  const tiltX = eyesFollow && !isSleeping ? effLookX * (paused ? 1.4 : 3.0) : 0;
  const tiltY = eyesFollow && !isSleeping ? effLookY * (paused ? 1.0 : 2.0) : 0;
  const rotDeg =
    (eyesFollow && !isSleeping ? effLookX * (paused ? 3.2 : 6.0) : 0) +
    (hovered && !petBounce ? 4.5 : 0);
  const tilt3dX = eyesFollow && !isSleeping ? -effLookY * (paused ? 4 : 8) : 0;
  const tilt3dY = eyesFollow && !isSleeping ? effLookX * (paused ? 5 : 10) : 0;

  const maxEyeShiftX = Math.max(1.2, size * 0.048);
  const maxEyeShiftY = Math.max(0.9, size * 0.036);
  const eyeShiftX = eyesFollow && !isSleeping ? effLookX * maxEyeShiftX : 0;
  const eyeShiftY = eyesFollow && !isSleeping ? effLookY * maxEyeShiftY : 0;

  const auraColor =
    pose === 'heart' || petBounce
      ? '#ec4899'
      : pose === 'idea'
      ? '#f59e0b'
      : pose === 'gaming'
      ? '#06b6d4'
      : pose === 'surprised'
      ? '#fb923c'
      : pose === 'laptop'
      ? '#38bdf8'
      : isMusicBeat
      ? '#1db954'
      : accent;

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      role="button"
      tabIndex={0}
      title={title || `AENZORIA · ${resolved.label} (clic para acariciar)`}
      aria-label={`Mascota AENZORIA (${resolved.label})`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick(e as unknown as React.MouseEvent);
        }
      }}
      className="relative shrink-0 select-none cursor-pointer flex items-center justify-center"
      style={{
        width: size,
        height: size,
        transform: `perspective(240px) translate3d(${tiltX.toFixed(2)}px, ${(
          tiltY - (hovered ? 2 : 0)
        ).toFixed(2)}px, 0) rotateX(${tilt3dX.toFixed(
          1
        )}deg) rotateY(${tilt3dY.toFixed(1)}deg) rotate(${rotDeg.toFixed(
          1
        )}deg) scale(${petBounce ? 1.12 : hovered ? 1.09 : 1})`,
        transition: 'transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        willChange: paused ? 'auto' : 'transform',
      }}
    >
      {/* Grounded soft contact shadow under paws */}
      {animate && !paused && size >= 24 && (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 w-[62%] h-[10%] rounded-full bg-black/55 blur-[2px] pointer-events-none animate-aenzoria-shadow"
        />
      )}

      {/* Dynamic pulsing aura glow matching active pose / music beat / hover */}
      {animate && !paused && (
        <div
          className={`absolute inset-0 rounded-full pointer-events-none blur-md animate-aenzoria-aura ${
            isMusicBeat ||
            pose === 'heart' ||
            pose === 'idea' ||
            hovered ||
            talking ||
            petBounce
              ? 'opacity-100'
              : 'opacity-75'
          }`}
          style={{
            background: `radial-gradient(circle, ${auraColor}95 0%, transparent 72%)`,
          }}
        />
      )}

      {/* Subtle continuous stereo/voice beat halo ring when playing music or speaking */}
      {animate && !paused && (isMusicBeat || talking) && (
        <span
          aria-hidden="true"
          className="absolute inset-0.5 rounded-full pointer-events-none border animate-aenzoria-beatring"
          style={{ borderColor: `${auraColor}80` }}
        />
      )}

      {/* Expanding shockwave ring when petted */}
      {animate && !paused && petBurstKey > 0 && (
        <span
          key={`ripple-${petBurstKey}`}
          aria-hidden="true"
          className="absolute inset-0 rounded-full pointer-events-none border-2 animate-aenzoria-ripple"
          style={{ borderColor: auraColor }}
        />
      )}

      {/* Radial burst particles spawned when petting */}
      {animate &&
        !paused &&
        particles.map((pt) => (
          <span
            key={pt.id}
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-bold pointer-events-none animate-aenzoria-particle drop-shadow"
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

      {/* Persistent spring wrapper (animates smoothly without unmounting sprite) */}
      <motion.div
        animate={springControls}
        className="relative w-full h-full flex items-center justify-center"
      >
        <div
          className={`relative w-full h-full flex items-center justify-center ${motionClass}`}
        >
          <img
            src={resolved.src}
            alt={`AENZORIA ${resolved.label}`}
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.52)]"
          />

          {/* Silky OLED Visor Glass Specular Sheen */}
          {animate &&
            !paused &&
            resolved.isBuiltin &&
            resolved.id !== 'gaming' && (
              <div
                aria-hidden="true"
                className="absolute overflow-hidden pointer-events-none"
                style={{
                  left: '14%',
                  top: '30%',
                  width: '72%',
                  height: '38%',
                  borderRadius: '44% 44% 48% 48%',
                }}
              >
                <div
                  className="w-[38%] h-[160%] -top-[30%] absolute animate-aenzoria-sheen"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.48) 50%, transparent 100%)',
                  }}
                />
              </div>
            )}

          {/* VR Headset Laser Scanline Sweep on Gaming Pose */}
          {animate && !paused && resolved.id === 'gaming' && (
            <div
              aria-hidden="true"
              className="absolute overflow-hidden pointer-events-none"
              style={{
                left: '9%',
                top: '28%',
                width: '78%',
                height: '34%',
                borderRadius: '18px',
              }}
            >
              <div
                className="w-[36%] h-[160%] -top-[30%] absolute animate-aenzoria-sheen"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(56,189,248,0.7) 50%, rgba(232,121,249,0.55) 75%, transparent 100%)',
                }}
              />
            </div>
          )}

          {/* Live cursor-tracking & blinking/happy-arc/wink cyan eyes aligned to idle.png visor */}
          {showVisorEyesOverlay && (
            <div className="absolute inset-0 pointer-events-none">
              <span
                className="absolute rounded-full"
                style={{
                  left: '27.5%',
                  top: '42.5%',
                  width: '14%',
                  height: '22%',
                  background: '#04060d',
                  boxShadow: '0 0 4px 2px #04060d',
                }}
              />
              <span
                className="absolute rounded-full"
                style={{
                  left: '56.5%',
                  top: '42.5%',
                  width: '14%',
                  height: '22%',
                  background: '#04060d',
                  boxShadow: '0 0 4px 2px #04060d',
                }}
              />

              {showHappyArcs ? (
                <>
                  <svg
                    viewBox="0 0 24 16"
                    className="absolute"
                    style={{
                      left: '29%',
                      top: '45%',
                      width: '11%',
                      height: '13%',
                      filter: 'drop-shadow(0 0 4px rgba(56,189,248,0.95))',
                    }}
                    aria-hidden="true"
                  >
                    <path
                      d="M3 13 C6 4, 18 4, 21 13"
                      fill="none"
                      stroke="#67e8f9"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </svg>
                  <svg
                    viewBox="0 0 24 16"
                    className="absolute"
                    style={{
                      left: '58%',
                      top: '45%',
                      width: '11%',
                      height: '13%',
                      filter: 'drop-shadow(0 0 4px rgba(56,189,248,0.95))',
                    }}
                    aria-hidden="true"
                  >
                    <path
                      d="M3 13 C6 4, 18 4, 21 13"
                      fill="none"
                      stroke="#67e8f9"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </svg>
                </>
              ) : (
                <>
                  <span
                    className="absolute rounded-full transition-transform duration-100 ease-out flex items-start justify-end p-[1px]"
                    style={{
                      left: '30.2%',
                      top: '45.2%',
                      width: '8.5%',
                      height: '16.5%',
                      background:
                        'linear-gradient(180deg, #cffafe 0%, #38bdf8 55%, #0ea5e9 100%)',
                      boxShadow: hovered
                        ? '0 0 9px rgba(56,189,248,1)'
                        : '0 0 6px rgba(56,189,248,0.95)',
                      transform: `translate3d(${eyeShiftX.toFixed(
                        2
                      )}px, ${eyeShiftY.toFixed(2)}px, 0) scaleY(${
                        blinking ? 0.1 : 1
                      })`,
                    }}
                  >
                    <span className="w-[45%] h-[32%] rounded-full bg-white/85" />
                  </span>

                  {showWinkEye ? (
                    <svg
                      viewBox="0 0 20 20"
                      className="absolute"
                      style={{
                        left: '57.5%',
                        top: '44.5%',
                        width: '11.5%',
                        height: '17%',
                        filter: 'drop-shadow(0 0 4px rgba(56,189,248,0.95))',
                      }}
                      aria-hidden="true"
                    >
                      <path
                        d="M15 4 L5 10 L15 16"
                        fill="none"
                        stroke="#67e8f9"
                        strokeWidth="3.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <span
                      className="absolute rounded-full transition-transform duration-100 ease-out flex items-start justify-end p-[1px]"
                      style={{
                        left: '59.2%',
                        top: '45.2%',
                        width: '8.5%',
                        height: '16.5%',
                        background:
                          'linear-gradient(180deg, #cffafe 0%, #38bdf8 55%, #0ea5e9 100%)',
                        boxShadow: hovered
                          ? '0 0 9px rgba(56,189,248,1)'
                          : '0 0 6px rgba(56,189,248,0.95)',
                        transform: `translate3d(${eyeShiftX.toFixed(
                          2
                        )}px, ${eyeShiftY.toFixed(2)}px, 0) scaleY(${
                          blinking ? 0.1 : 1
                        })`,
                      }}
                    >
                      <span className="w-[45%] h-[32%] rounded-full bg-white/85" />
                    </span>
                  )}
                </>
              )}
            </div>
          )}

          {/* Live 3-bar neon voice equalizer mouth inside visor when speaking / streaming */}
          {showTalkingMouth && (
            <div className="absolute inset-0 pointer-events-none">
              <span
                className="absolute rounded-full"
                style={{
                  left: '41.5%',
                  top: '51.5%',
                  width: '16%',
                  height: '11%',
                  background: '#04060d',
                  boxShadow: '0 0 3px 1.5px #04060d',
                }}
              />
              <span
                className="absolute flex items-center justify-center gap-[12%]"
                style={{
                  left: '43%',
                  top: '52.5%',
                  width: '13%',
                  height: '9%',
                }}
              >
                <span
                  className="w-[24%] h-full rounded-full animate-aenzoria-voicebar"
                  style={{
                    background: 'linear-gradient(180deg, #cffafe 0%, #38bdf8 100%)',
                    boxShadow: '0 0 5px rgba(56,189,248,0.95)',
                    animationDelay: '0ms',
                  }}
                />
                <span
                  className="w-[24%] h-full rounded-full animate-aenzoria-voicebar"
                  style={{
                    background: 'linear-gradient(180deg, #e0f2fe 0%, #67e8f9 100%)',
                    boxShadow: '0 0 6px rgba(103,232,249,1)',
                    animationDelay: '95ms',
                  }}
                />
                <span
                  className="w-[24%] h-full rounded-full animate-aenzoria-voicebar"
                  style={{
                    background: 'linear-gradient(180deg, #cffafe 0%, #38bdf8 100%)',
                    boxShadow: '0 0 5px rgba(56,189,248,0.95)',
                    animationDelay: '185ms',
                  }}
                />
              </span>
            </div>
          )}

          {/* Expressive pose particles & live micro-visualizers */}
          {animate && !paused && size >= 20 && (
            <>
              {isMusicBeat && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1 text-[10px] font-bold text-[#1db954] pointer-events-none animate-aenzoria-glyph drop-shadow"
                  >
                    ♪
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-0 text-[9px] font-bold text-[#38bdf8] pointer-events-none animate-aenzoria-glyph drop-shadow"
                    style={{ animationDelay: '520ms' }}
                  >
                    ♫
                  </span>
                  {size >= 24 && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-1 flex items-end gap-[1.5px] h-3 pointer-events-none"
                    >
                      <span
                        className="w-[2px] h-full rounded-full bg-[#1db954] animate-aenzoria-eq"
                        style={{ animationDelay: '0ms' }}
                      />
                      <span
                        className="w-[2px] h-full rounded-full bg-[#4ade80] animate-aenzoria-eq"
                        style={{ animationDelay: '150ms' }}
                      />
                      <span
                        className="w-[2px] h-full rounded-full bg-[#38bdf8] animate-aenzoria-eq"
                        style={{ animationDelay: '300ms' }}
                      />
                      <span
                        className="w-[2px] h-full rounded-full bg-[#1db954] animate-aenzoria-eq"
                        style={{ animationDelay: '420ms' }}
                      />
                    </span>
                  )}
                </>
              )}

              {pose === 'sleep' && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 right-0 text-[9px] font-bold text-[#c4b5fd] pointer-events-none animate-aenzoria-glyph"
                  >
                    z
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 right-2 text-[10px] font-bold text-[#a78bfa] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '550ms' }}
                  >
                    Z
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 right-4 text-[8px] font-bold text-[#818cf8] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '1100ms' }}
                  >
                    z
                  </span>
                </>
              )}

              {(pose === 'heart' || petBounce) && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-0.5 text-[10px] text-[#f472b6] pointer-events-none animate-aenzoria-glyph"
                  >
                    ♥
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-0 text-[9px] text-[#fb7185] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '380ms' }}
                  >
                    ♥
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 right-2 text-[8px] text-[#38bdf8] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '760ms' }}
                  >
                    ✦
                  </span>
                </>
              )}

              {pose === 'wave' && !petBounce && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-0.5 text-[10px] font-bold text-[#38bdf8] pointer-events-none animate-aenzoria-glyph"
                  >
                    ✦
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 left-0 text-[9px] font-bold text-[#a855f7] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '520ms' }}
                  >
                    ✧
                  </span>
                </>
              )}

              {pose === 'playful' && !petBounce && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-0.5 text-[10px] font-bold text-[#f472b6] pointer-events-none animate-aenzoria-glyph"
                  >
                    ★
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 left-0 text-[8px] font-bold text-[#38bdf8] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '480ms' }}
                  >
                    ✦
                  </span>
                </>
              )}

              {pose === 'idea' && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-0.5 text-[11px] font-bold text-[#fbbf24] pointer-events-none animate-aenzoria-glyph"
                  >
                    ✦
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-0 text-[9px] font-bold text-[#fde68a] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '450ms' }}
                  >
                    ✦
                  </span>
                </>
              )}

              {(pose === 'curious' || pose === 'think') && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-0.5 text-[11px] font-bold text-[#a78bfa] pointer-events-none animate-aenzoria-glyph"
                >
                  ?
                </span>
              )}

              {pose === 'surprised' && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-0.5 text-[11px] font-bold text-[#fb923c] pointer-events-none animate-aenzoria-glyph"
                  >
                    !
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 left-0 text-[10px] font-bold text-[#fbbf24] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '350ms' }}
                  >
                    !
                  </span>
                </>
              )}

              {pose === 'laptop' && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 inset-x-1 h-1.5 rounded-full bg-[#38bdf8]/50 blur-[3px] pointer-events-none animate-aenzoria-aura"
                />
              )}

              {isSmiling && pose === 'idle' && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-0.5 text-[9px] font-bold text-[#67e8f9] pointer-events-none animate-aenzoria-glyph"
                >
                  ✦
                </span>
              )}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};

