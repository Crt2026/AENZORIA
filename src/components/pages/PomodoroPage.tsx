import React from 'react';
import { Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';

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
  onSelectPhase: (phase: PomoPhase, forceBreak?: boolean) => void;
  onAdjustDuration?: (deltaMin: number) => void;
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
  onAdjustDuration,
}) => {
  const m = Math.floor(secondsLeft / 60);
  const s = secondsLeft % 60;
  const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  const progress =
    totalSeconds > 0
      ? Math.min(1, Math.max(0, 1 - secondsLeft / totalSeconds))
      : 0;
  const accentColor = phase === 'long' || isBreak ? '#20b2a0' : '#8a6cf0';

  const currentTargetMin =
    phase === 'long'
      ? longBreakMinutes
      : isBreak
      ? breakMinutes
      : workMinutes;

  const totalCycleMinutes =
    workMinutes * 4 + breakMinutes * 3 + longBreakMinutes;
  const totalH = Math.floor(totalCycleMinutes / 60);
  const totalM = totalCycleMinutes % 60;

  const phaseLabel =
    phase === 'long'
      ? 'Long · 4 of 4'
      : isBreak
      ? `Short · ${phase} of 4`
      : `Focus · ${phase} of 4`;

  const statusText = running
    ? isBreak
      ? `${currentTargetMin} min Break`
      : `${currentTargetMin} min Focus`
    : `${currentTargetMin} min Ready`;

  const stageItems: Array<{
    key: string;
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      key: '1-focus',
      label: '1 Focus',
      active: !isBreak && (phase === 1 || phase === 2),
      onClick: () => onSelectPhase(1, false),
    },
    {
      key: '2-short',
      label: '2 Short',
      active: isBreak && phase !== 'long',
      onClick: () =>
        onSelectPhase(typeof phase === 'number' ? phase : 1, true),
    },
    {
      key: '3-focus',
      label: '3 Focus',
      active: !isBreak && (phase === 3 || phase === 4),
      onClick: () => onSelectPhase(3, false),
    },
    {
      key: '4-long',
      label: '4 Long',
      active: phase === 'long',
      onClick: () => onSelectPhase('long', true),
    },
  ];

  return (
    <div className="flex items-stretch justify-between gap-4 h-full px-1.5 py-0.5">
      {/* Left Column: Title, Phase, Big Clock, Ready State */}
      <div className="w-[136px] shrink-0 flex flex-col justify-between py-0.5">
        <div>
          <div className="text-[12.5px] font-display font-bold text-white leading-tight">
            Pomodoro
          </div>
          <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
            {phaseLabel}
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-[31px] font-display font-bold text-white leading-none tracking-tight tabular-nums">
            {formatted}
          </div>
          <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: accentColor,
              }}
            />
          </div>
        </div>

        <div className="text-[10.5px] font-medium text-zinc-400 tabular-nums">
          {statusText}
        </div>
      </div>

      {/* Right Column: This round + Stepper + Start/Reset + Stage Pills + Summary */}
      <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-zinc-400">
            This round
          </span>
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#161722] border border-white/10 px-1.5 py-0.5">
            <button
              type="button"
              onClick={() => onAdjustDuration?.(-1)}
              aria-label="Restar 1 minuto"
              className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer active:scale-90"
            >
              <Minus className="w-2.5 h-2.5" />
            </button>
            <span className="text-[11px] font-mono-tabular font-semibold text-white min-w-[44px] text-center">
              {currentTargetMin} min
            </span>
            <button
              type="button"
              onClick={() => onAdjustDuration?.(1)}
              aria-label="Sumar 1 minuto"
              className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer active:scale-90"
            >
              <Plus className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggle}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white transition-transform active:scale-[0.94] cursor-pointer"
            style={{ backgroundColor: accentColor }}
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 text-[11px] font-medium text-zinc-200 transition-all active:scale-[0.94] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-[#161722] border border-white/8">
          {stageItems.map((st) => (
            <button
              key={st.key}
              type="button"
              onClick={st.onClick}
              className={`px-1 py-0.5 rounded-md text-[10px] font-semibold transition-all active:scale-[0.93] cursor-pointer truncate ${
                st.active
                  ? 'text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              style={st.active ? { backgroundColor: accentColor } : undefined}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="text-[10.5px] text-zinc-500 font-mono-tabular text-right">
          {totalH} h {totalM} min · 4 sessions
        </div>
      </div>
    </div>
  );
};
