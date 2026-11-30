import React from 'react';
import { Eye, Moon, Play, RotateCcw, Sparkles } from 'lucide-react';
import { RingProgress } from '../RingProgress';

interface RestPageProps {
  restOn: boolean;
  restMin: number;
  nightMode: boolean;
  breakActive: boolean;
  breakSecondsLeft: number;
  sessionSecondsLeft: number;
  onToggleRestReminders: (next: boolean) => void;
  onChangeRestMin: (min: number) => void;
  onToggleNightMode: () => void;
  onStartEyeBreak: () => void;
  onResetEyeBreak: () => void;
}

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const RestPage: React.FC<RestPageProps> = ({
  restOn,
  restMin,
  nightMode,
  breakActive,
  breakSecondsLeft,
  sessionSecondsLeft,
  onToggleRestReminders,
  onChangeRestMin,
  onToggleNightMode,
  onStartEyeBreak,
  onResetEyeBreak,
}) => {
  const totalSec = breakActive ? 20 : Math.max(60, restMin * 60);
  const currentLeft = breakActive ? breakSecondsLeft : sessionSecondsLeft;
  const pct = breakActive
    ? 1 - currentLeft / 20
    : restOn
    ? 1 - currentLeft / totalSec
    : 0;

  return (
    <div className="flex items-center justify-between gap-4 h-full px-2 py-0.5">
      <div className="flex-1 flex flex-col justify-between h-full py-0.5 min-w-0">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl font-display font-bold text-white tabular-nums">
              {breakActive
                ? `00:${String(breakSecondsLeft).padStart(2, '0')}`
                : restOn
                ? fmtSec(sessionSecondsLeft)
                : `${restMin}:00`}
            </span>
            {nightMode && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-medium bg-[#818CF8]/20 text-[#818CF8]">
                <Moon className="w-2.5 h-2.5" />
                Noche
              </span>
            )}
          </div>
          <div className="text-[11px] text-zinc-400 truncate">
            {breakActive ? 'Mira a 6m por 20s' : `20-20-20 cada ${restMin}m`}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {[15, 20, 30, 45].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeRestMin(m)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                restMin === m
                  ? 'bg-[#818CF8]/25 text-[#c7d2fe]'
                  : 'bg-white/6 text-zinc-400 hover:text-white'
              }`}
            >
              {m}m
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {!breakActive ? (
            <button
              type="button"
              onClick={onStartEyeBreak}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#818CF8] hover:bg-[#6f7cf5] text-white cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3 h-3" />
              20s
            </button>
          ) : (
            <button
              type="button"
              onClick={onResetEyeBreak}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/10 hover:bg-white/16 text-white cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              Saltar
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleRestReminders(!restOn)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap ${
              restOn
                ? 'bg-[#818CF8]/20 text-[#c7d2fe]'
                : 'bg-white/6 text-zinc-400 hover:text-white'
            }`}
          >
            <Eye className="w-3 h-3" />
            {restOn ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={onToggleNightMode}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap ${
              nightMode
                ? 'bg-[#818CF8]/25 text-white'
                : 'bg-white/6 text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Noche
          </button>
        </div>
      </div>

      <div className="shrink-0">
        <RingProgress
          value={pct}
          size={104}
          strokeWidth={8}
          color="#818CF8"
          label={breakActive ? `${breakSecondsLeft}s` : nightMode ? 'Zzz' : `${restMin}m`}
          sublabel={breakActive ? 'Descansa' : '20-20-20'}
        />
      </div>
    </div>
  );
};
