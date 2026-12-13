import React from 'react';

export interface AudioVisualizerProps {
  isPlaying: boolean;
  color?: string;
  secondaryColor?: string;
  volume?: number;
  muted?: boolean;
  size?: 'compact' | 'header' | 'card';
  tintMode?: 'white' | 'tinted' | 'album';
  className?: string;
  title?: string;
}

// 5-bar Dynamic Island profile: center bars taller than outer ends
const BAR_PROFILES = [
  { shape: 0.58, anim: 'aenzoriaDiWaveA', dur: '0.78s', delay: '-0.12s' },
  { shape: 0.84, anim: 'aenzoriaDiWaveB', dur: '0.62s', delay: '-0.34s' },
  { shape: 1.0, anim: 'aenzoriaDiWaveC', dur: '0.54s', delay: '-0.19s' },
  { shape: 0.82, anim: 'aenzoriaDiWaveB', dur: '0.68s', delay: '-0.48s' },
  { shape: 0.56, anim: 'aenzoriaDiWaveA', dur: '0.82s', delay: '-0.27s' },
] as const;

const SIZE_CONFIG = {
  compact: { height: 15, barWidth: 2.5, gap: 2.5 },
  header: { height: 14, barWidth: 2.25, gap: 2.5 },
  card: { height: 17, barWidth: 2.75, gap: 3 },
} as const;

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  isPlaying,
  color = '#ffffff',
  secondaryColor,
  volume = 80,
  muted = false,
  size = 'compact',
  tintMode = 'tinted',
  className = '',
  title,
}) => {
  const dims = SIZE_CONFIG[size];
  const clampedVol = Math.max(0, Math.min(100, Number.isFinite(volume) ? volume : 80));
  const volumeScale =
    muted || clampedVol === 0 ? 0.34 : 0.46 + (clampedVol / 100) * 0.54;

  return (
    <span
      role="img"
      aria-label={
        title || (isPlaying ? 'Audio reproduciéndose' : 'Audio en pausa')
      }
      title={title || (isPlaying ? 'Reproduciendo en vivo' : 'En pausa')}
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{
        height: `${dims.height}px`,
        gap: `${dims.gap}px`,
      }}
    >
      {BAR_PROFILES.map((bar, idx) => {
        const activeHeightRatio = bar.shape * volumeScale;
        const pausedHeightRatio = bar.shape * 0.62;
        const barAccent = idx % 2 === 1 && secondaryColor ? secondaryColor : color;
        const resolvedColor =
          tintMode === 'white'
            ? '#ffffff'
            : tintMode === 'album'
            ? barAccent
            : `color-mix(in srgb, #ffffff 70%, ${barAccent} 30%)`;

        return (
          <span
            key={idx}
            className="h-full inline-flex items-center justify-center"
            style={{
              width: `${dims.barWidth}px`,
              transform: `scaleY(${isPlaying ? activeHeightRatio : pausedHeightRatio})`,
              transformOrigin: 'center',
              transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
            }}
          >
            <i
              className={`block w-full h-full rounded-full ${
                isPlaying ? 'aenzoria-eq-bar--playing' : 'aenzoria-eq-bar--paused'
              }`}
              style={{
                backgroundColor: resolvedColor,
                boxShadow:
                  isPlaying && tintMode !== 'white'
                    ? `0 0 6px ${barAccent}55`
                    : undefined,
                animationName: isPlaying ? bar.anim : 'none',
                animationDuration: isPlaying ? bar.dur : undefined,
                animationDelay: isPlaying ? bar.delay : undefined,
                opacity: isPlaying ? 1 : 0.72,
              }}
            />
          </span>
        );
      })}
    </span>
  );
};
