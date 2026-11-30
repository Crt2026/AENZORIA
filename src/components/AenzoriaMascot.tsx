import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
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
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState(false);
  const [petBounce, setPetBounce] = useState(false);
  const [petBurstKey, setPetBurstKey] = useState(0);
  const [blinking, setBlinking] = useState(false);

  const resolved = useMemo(
    () => resolveMascotPose(pose, customPoses),
    [pose, customPoses]
  );

  const isSmiling =
    petBounce ||
    hovered ||
    pose === 'wave' ||
    pose === 'heart' ||
    pose === 'playful';
  const isSleeping = pose === 'sleep';
  const showVisorEyesOverlay =
    eyesFollow && resolved.id === 'idle' && !isSleeping;
  const showHappyArcs =
    resolved.isBuiltin &&
    resolved.id === 'idle' &&
    (hovered || petBounce) &&
    !isSleeping;
  const showTalkingMouth =
    resolved.isBuiltin &&
    talking &&
    !isSleeping &&
    resolved.id !== 'gaming' &&
    resolved.id !== 'surprised';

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
            t3 = window.setTimeout(() => setBlinking(false), 115);
          }, 120);
        }
      }, 130);
    }, 3100);
    return () => {
      window.clearInterval(interval);
      if (t1) window.clearTimeout(t1);
      if (t2) window.clearTimeout(t2);
      if (t3) window.clearTimeout(t3);
    };
  }, [showVisorEyesOverlay, showHappyArcs]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPetBounce(true);
    setPetBurstKey((k) => k + 1);
    window.setTimeout(() => setPetBounce(false), 620);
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

  const tiltX = eyesFollow && !isSleeping ? look.x * (paused ? 1.5 : 3.2) : 0;
  const tiltY = eyesFollow && !isSleeping ? look.y * (paused ? 1.1 : 2.1) : 0;
  const rotDeg =
    (eyesFollow && !isSleeping ? look.x * (paused ? 3.5 : 6.5) : 0) +
    (hovered && !petBounce ? 5 : 0);

  const maxEyeShiftX = Math.max(1.2, size * 0.048);
  const maxEyeShiftY = Math.max(0.9, size * 0.036);
  const eyeShiftX = eyesFollow && !isSleeping ? look.x * maxEyeShiftX : 0;
  const eyeShiftY = eyesFollow && !isSleeping ? look.y * maxEyeShiftY : 0;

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
      className="relative shrink-0 select-none cursor-pointer flex items-center justify-center active:scale-[0.86]"
      style={{
        width: size,
        height: size,
        transform: `translate3d(${tiltX.toFixed(2)}px, ${(
          tiltY - (hovered ? 2 : 0)
        ).toFixed(2)}px, 0) rotate(${rotDeg.toFixed(1)}deg) scale(${
          petBounce ? 1.2 : hovered ? 1.1 : 1
        })`,
        transition: 'transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        willChange: paused ? 'auto' : 'transform',
      }}
    >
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
              : 'opacity-70'
          }`}
          style={{
            background: `radial-gradient(circle, ${auraColor}90 0%, transparent 72%)`,
          }}
        />
      )}

      {/* Expanding shockwave ring when petted or changing pose */}
      {animate && !paused && petBurstKey > 0 && (
        <span
          key={`ripple-${petBurstKey}`}
          aria-hidden="true"
          className="absolute inset-0.5 rounded-full pointer-events-none border-2 animate-aenzoria-ripple"
          style={{ borderColor: auraColor }}
        />
      )}

      {/* Elastic spring pop wrapper on pose transition or pet */}
      <motion.div
        key={`${resolved.id}-${petBurstKey}`}
        initial={animate ? { scale: 0.7, rotate: -9, y: 5 } : false}
        animate={{
          scale: animate ? [0.7, 1.16, 0.94, 1] : 1,
          rotate: animate ? [-9, 5, -2.5, 0] : 0,
          y: 0,
        }}
        transition={{
          duration: 0.5,
          times: [0, 0.45, 0.76, 1],
          ease: [0.34, 1.56, 0.64, 1],
        }}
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
                      'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.45) 50%, transparent 100%)',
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
                    'linear-gradient(90deg, transparent 0%, rgba(56,189,248,0.65) 50%, transparent 100%)',
                }}
              />
            </div>
          )}

          {/* Live cursor-tracking & blinking/happy-arc cyan eyes centered on idle.png visor */}
          {showVisorEyesOverlay && (
            <div className="absolute inset-0 pointer-events-none">
              <span
                className="absolute rounded-full"
                style={{
                  left: '26%',
                  top: '40.5%',
                  width: '15%',
                  height: '22%',
                  background: '#04060d',
                  boxShadow: '0 0 4px 2px #04060d',
                }}
              />
              <span
                className="absolute rounded-full"
                style={{
                  left: '55%',
                  top: '40.5%',
                  width: '15%',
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
                      left: '28%',
                      top: '44%',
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
                      left: '57%',
                      top: '44%',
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
                    className="absolute rounded-full transition-transform duration-100 ease-out"
                    style={{
                      left: '29.5%',
                      top: '43.5%',
                      width: '8.2%',
                      height: '16%',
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
                  />
                  <span
                    className="absolute rounded-full transition-transform duration-100 ease-out"
                    style={{
                      left: '58.5%',
                      top: '43.5%',
                      width: '8.2%',
                      height: '16%',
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
                  />
                </>
              )}
            </div>
          )}

          {/* Live animated talking mouth inside visor when speaking / streaming */}
          {showTalkingMouth && (
            <div className="absolute inset-0 pointer-events-none">
              <span
                className="absolute rounded-full"
                style={{
                  left: '41%',
                  top: '53.5%',
                  width: '15%',
                  height: '10%',
                  background: '#04060d',
                  boxShadow: '0 0 3px 1.5px #04060d',
                }}
              />
              <span
                className="absolute rounded-full animate-aenzoria-mouth"
                style={{
                  left: '44%',
                  top: '55%',
                  width: '9%',
                  height: '7.2%',
                  background:
                    'linear-gradient(180deg, #cffafe 0%, #38bdf8 100%)',
                  boxShadow: '0 0 6px rgba(56,189,248,0.95)',
                }}
              />
            </div>
          )}

          {/* Expressive pose particles & live micro-visualizers */}
          {animate && !paused && size >= 20 && (
            <>
              {isMusicBeat && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-1 text-[10px] font-bold text-[#1db954] pointer-events-none animate-aenzoria-glyph drop-shadow"
                  >
                    ♪
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 left-0 text-[9px] font-bold text-[#38bdf8] pointer-events-none animate-aenzoria-glyph drop-shadow"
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
                    className="absolute -top-1 right-0 text-[9px] font-bold text-[#c4b5fd] pointer-events-none animate-aenzoria-glyph"
                  >
                    z
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 right-2 text-[10px] font-bold text-[#a78bfa] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '550ms' }}
                  >
                    Z
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-2.5 right-4 text-[8px] font-bold text-[#818cf8] pointer-events-none animate-aenzoria-glyph"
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
                    className="absolute -top-1.5 -right-0.5 text-[10px] text-[#f472b6] pointer-events-none animate-aenzoria-glyph"
                  >
                    ♥
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 left-0 text-[9px] text-[#fb7185] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '380ms' }}
                  >
                    ♥
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-2.5 right-2 text-[8px] text-[#38bdf8] pointer-events-none animate-aenzoria-glyph"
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
                    className="absolute -top-1.5 -right-0.5 text-[10px] font-bold text-[#38bdf8] pointer-events-none animate-aenzoria-glyph"
                  >
                    ✦
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-0 text-[9px] font-bold text-[#a855f7] pointer-events-none animate-aenzoria-glyph"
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
                    className="absolute -top-1.5 -right-0.5 text-[10px] font-bold text-[#f472b6] pointer-events-none animate-aenzoria-glyph"
                  >
                    ★
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-0 text-[8px] font-bold text-[#38bdf8] pointer-events-none animate-aenzoria-glyph"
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
                    className="absolute -top-2 -right-0.5 text-[11px] font-bold text-[#fbbf24] pointer-events-none animate-aenzoria-glyph"
                  >
                    ✦
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 left-0 text-[9px] font-bold text-[#fde68a] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '450ms' }}
                  >
                    ✦
                  </span>
                </>
              )}

              {(pose === 'curious' || pose === 'think') && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-0.5 text-[11px] font-bold text-[#a78bfa] pointer-events-none animate-aenzoria-glyph"
                >
                  ?
                </span>
              )}

              {pose === 'surprised' && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-0.5 text-[11px] font-bold text-[#fb923c] pointer-events-none animate-aenzoria-glyph"
                  >
                    !
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-0 text-[10px] font-bold text-[#fbbf24] pointer-events-none animate-aenzoria-glyph"
                    style={{ animationDelay: '350ms' }}
                  >
                    !
                  </span>
                </>
              )}

              {pose === 'laptop' && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 inset-x-1 h-1.5 rounded-full bg-[#38bdf8]/45 blur-[3px] pointer-events-none animate-aenzoria-aura"
                />
              )}

              {isSmiling && pose === 'idle' && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-0.5 text-[9px] font-bold text-[#67e8f9] pointer-events-none animate-aenzoria-glyph"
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
