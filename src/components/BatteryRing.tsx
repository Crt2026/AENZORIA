import React, { useId } from 'react';
import { Zap } from 'lucide-react';

interface BatteryRingProps {
  percent: number;
  charging?: boolean;
  primaryColor: string;
  secondaryColor?: string;
  glowColor?: string;
  size?: number;
  strokeWidth?: number;
  showPercentInside?: boolean;
  compactBadge?: boolean;
  reduceMotion?: boolean;
}

export const BatteryRing: React.FC<BatteryRingProps> = React.memo(
  ({
    percent,
    charging = false,
    primaryColor,
    secondaryColor = primaryColor,
    glowColor = 'rgba(34, 197, 94, 0.35)',
    size = 56,
    strokeWidth = 5,
    showPercentInside = true,
    compactBadge = false,
    reduceMotion = false,
  }) => {
    const gradId = useId();
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    const radius = (size - strokeWidth * 2) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - clamped / 100);
    const isHudCompact = size <= 32;

    const isGreenCharging =
      primaryColor.toLowerCase() === '#22c55e' ||
      primaryColor.toLowerCase() === '#4ade80' ||
      primaryColor.toLowerCase() === '#10b981';
    const boltColor = isGreenCharging ? '#4ade80' : '#22d3ee';

    return (
      <div
        className="relative inline-flex items-center justify-center shrink-0 select-none"
        style={{ width: size, height: size }}
      >
        {/* 60 FPS GPU-composited charging pulse halo */}
        {charging && !reduceMotion && (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full pointer-events-none animate-battery-charge-pulse"
            style={{
              background: `radial-gradient(circle, ${glowColor} 0%, transparent 70%)`,
            }}
          />
        )}

        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={primaryColor} />
              <stop offset="100%" stopColor={secondaryColor} />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{
              transition:
                'stroke-dashoffset 420ms cubic-bezier(0.22, 1, 0.36, 1), stroke 220ms ease',
            }}
          />
        </svg>

        {compactBadge ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none leading-none">
            {charging && (
              <Zap
                className="w-[8px] h-[8px] -mb-[1px]"
                style={{ color: boltColor, fill: boltColor }}
                aria-hidden="true"
              />
            )}
            <span
              className={`font-display font-bold tabular-nums tracking-tighter ${
                charging
                  ? 'text-[7.5px] text-[#dcfce7]'
                  : clamped < 15
                  ? 'text-[8px] text-red-200'
                  : clamped < 30
                  ? 'text-[8px] text-orange-200'
                  : 'text-[8px] text-white'
              }`}
            >
              {clamped}%
            </span>
          </div>
        ) : showPercentInside ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none leading-none">
            {charging && (
              <Zap
                className="w-2.5 h-2.5 mb-0.5"
                style={{ color: boltColor, fill: boltColor }}
                aria-hidden="true"
              />
            )}
            <span
              className={`font-display font-bold text-white tabular-nums tracking-tight ${
                charging ? 'text-[12.5px]' : 'text-[14px]'
              }`}
            >
              {clamped}%
            </span>
          </div>
        ) : !showPercentInside && charging ? (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Zap
              className={isHudCompact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'}
              style={{ color: boltColor, fill: boltColor }}
              aria-hidden="true"
            />
          </div>
        ) : null}
      </div>
    );
  }
);
