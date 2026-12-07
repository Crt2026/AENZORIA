import React from 'react';

interface RingProgressProps {
  value: number; // 0..1
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  sublabel?: string;
}

export const RingProgress: React.FC<RingProgressProps> = React.memo(({
  value,
  size = 32,
  strokeWidth = 3.5,
  color = '#7c5cff',
  label,
  sublabel,
}) => {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped);
  const isComplete = clamped >= 0.999;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 transition-transform duration-300"
      style={{
        width: size,
        height: size,
        filter: isComplete ? `drop-shadow(0 0 8px ${color}99)` : undefined,
      }}
    >
      {isComplete && (
        <span
          className="absolute inset-0 rounded-full animate-ping opacity-25 pointer-events-none"
          style={{ backgroundColor: color, animationDuration: '2.2s' }}
        />
      )}
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition:
              'stroke-dashoffset 480ms cubic-bezier(0.22, 1, 0.36, 1), stroke 260ms ease',
          }}
        />
      </svg>
      {(label || sublabel) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
          {label && (
            <span
              className="font-display font-bold text-white tabular-nums leading-none"
              style={{ fontSize: size > 120 ? 30 : 11 }}
            >
              {label}
            </span>
          )}
          {sublabel && (
            <span
              className="text-zinc-400 mt-1 truncate max-w-full"
              style={{ fontSize: size > 120 ? 12 : 9 }}
            >
              {sublabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
});
