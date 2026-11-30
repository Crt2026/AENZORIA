import React from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { RingProgress } from '../RingProgress';

export type PomoPhase = 1 | 2 | 3 | 4 | 'long';

interface PomodoroPageProps {
  phase: PomoPhase;
  isBreak: boolean;
  secondsLeft: number;
  totalSeconds: number;
  running: boolean;
  workMinutes: number;
  breakMinutes: number;
  longBreakMinutes: number;
  onToggle: () => void;
  onReset: () => void;
  onSelectPhase: (phase: PomoPhase) => void;
}

export const PomodoroPage: React.FC<PomodoroPageProps> = ({
  phase,
  isBreak,
  secondsLeft,
  totalSeconds,
  running,
  workMinutes,
  breakMinutes,
  longBreakMinutes,
  onToggle,
  onReset,
  onSelectPhase,
}) => {
  const m = Math.floor(secondsLeft / 60);
  const s = secondsLeft % 60;
  const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  const progress = totalSeconds > 0 ? 1 - secondsLeft / totalSeconds : 0;
  const ringColor = phase === 'long' || isBreak ? '#20b2a0' : '#8a6cf0';

  const totalCycleMinutes = workMinutes * 4 + breakMinutes * 3 + longBreakMinutes;
  const totalH = Math.floor(totalCycleMinutes / 60);
  const totalM = totalCycleMinutes % 60;

  const phaseLabel =
    phase === 'long'
      ? 'Long break'
      : isBreak
      ? `Short break · ${phase} of 4`
      : `Focus · ${phase} of 4`;

  return (
    <div className="flex items-center justify-between gap-4 h-full px-2 py-0.5">
      <div className="flex flex-col items-center justify-center shrink-0">
        <RingProgress
          value={progress}
          size={104}
          strokeWidth={7}
          color={ringColor}
          label={formatted}
          sublabel={running ? (isBreak ? 'Break' : 'Focus') : 'Ready'}
        />
      </div>

      <div className="flex-1 flex flex-col justify-between h-full py-0.5 min-w-0">
        <div>
          <div className="text-[11px] font-medium text-zinc-400">
            {phaseLabel}
          </div>
          <div className="text-[11px] text-zinc-500 font-mono-tabular">
            {totalH}h {totalM}m · 4 sessions
          </div>
        </div>

        {/* Phase Selector 1 · 2 · 3 · 4 · Long */}
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#161722] border border-white/8 w-fit">
          {([1, 2, 3, 4, 'long'] as PomoPhase[]).map((p) => {
            const active = phase === p;
            return (
              <button
                key={String(p)}
                type="button"
                onClick={() => onSelectPhase(p)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-all active:scale-[0.92] cursor-pointer whitespace-nowrap ${
                  active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
                style={active ? { backgroundColor: ringColor } : undefined}
              >
                {p === 'long' ? 'Long' : p}
              </button>
            );
          })}
        </div>

        {/* Start & Reset */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggle}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white transition-transform active:scale-[0.94] cursor-pointer"
            style={{ backgroundColor: ringColor }}
          >
            {running ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            {running ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="Reiniciar Pomodoro"
            title="Reset"
            className="p-1.5 rounded-xl bg-white/8 hover:bg-white/14 text-zinc-200 transition-all active:scale-[0.94] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
