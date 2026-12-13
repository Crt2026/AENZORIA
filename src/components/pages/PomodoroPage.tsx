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
  const accentColor = phase === 'long' || isBreak ? '#30D158' : '#FF9F0A';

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
      ? 'Descanso largo · 4/4'
      : isBreak
      ? `Descanso · ${phase}/4`
      : `Enfoque · ${phase}/4`;

  const statusText = running
    ? isBreak
      ? `${currentTargetMin} min descanso`
      : `${currentTargetMin} min enfoque`
    : `${currentTargetMin} min listo`;

  const stageItems: Array<{
    key: string;
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      key: '1-focus',
      label: '1 Enfoque',
      active: !isBreak && (phase === 1 || phase === 2),
      onClick: () => onSelectPhase(1, false),
    },
    {
      key: '2-short',
      label: '2 Corto',
      active: isBreak && phase !== 'long',
      onClick: () =>
        onSelectPhase(typeof phase === 'number' ? phase : 1, true),
    },
    {
      key: '3-focus',
      label: '3 Enfoque',
      active: !isBreak && (phase === 3 || phase === 4),
      onClick: () => onSelectPhase(3, false),
    },
    {
      key: '4-long',
      label: '4 Largo',
      active: phase === 'long',
      onClick: () => onSelectPhase('long', true),
    },
  ];

  return (
    <div className="flex items-stretch justify-between gap-2.5 h-full px-1 py-0.5">
      {/* Left Column: iOS 27 Liquid Glass Apple Clock Countdown */}
      <div
        className="ios27-glass-card w-[132px] shrink-0 rounded-[16px] px-2.5 py-2 flex flex-col justify-between relative overflow-hidden"
        style={{
          backgroundImage: `radial-gradient(circle at 18% 12%, ${accentColor}26, transparent 62%)`,
        }}
      >
        <div className="text-[10.5px] font-semibold text-white/65 tabular-nums truncate">
          {phaseLabel}
        </div>

        <div className="space-y-1.5 my-auto">
          <div className="text-[28px] font-display font-bold text-white leading-none tracking-tight tabular-nums">
            {formatted}
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/[0.12] border border-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: accentColor,
                boxShadow: `0 0 8px ${accentColor}88`,
              }}
            />
          </div>
        </div>

        <div className="text-[10px] font-medium text-white/55 tabular-nums truncate">
          {statusText}
        </div>
      </div>

      {/* Right Column: iOS 27 Liquid Glass Stepper + Capsules + Segmented Control */}
      <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5 gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-medium text-white/60">
            Esta ronda
          </span>
          <div className="ios27-glass-pill inline-flex items-center gap-0.5 rounded-full p-0.5">
            <button
              type="button"
              onClick={() => onAdjustDuration?.(-1)}
              aria-label="Restar 1 minuto"
              className="w-6 h-5 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/[0.14] cursor-pointer active:scale-90 transition-colors"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="text-[10.5px] font-mono-tabular font-semibold text-white min-w-[42px] text-center">
              {currentTargetMin} min
            </span>
            <button
              type="button"
              onClick={() => onAdjustDuration?.(1)}
              aria-label="Sumar 1 minuto"
              className="w-6 h-5 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/[0.14] cursor-pointer active:scale-90 transition-colors"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggle}
            className="ios27-specular-btn flex-1 min-h-[29px] inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold text-black transition-transform active:scale-[0.95] cursor-pointer"
            style={{
              backgroundColor: accentColor,
              backgroundImage:
                'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 60%)',
            }}
          >
            {running ? (
              <Pause className="w-3 h-3 fill-current" />
            ) : (
              <Play className="w-3 h-3 fill-current" />
            )}
            {running ? 'Pausar' : 'Iniciar'}
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="Reiniciar temporizador"
            title="Reiniciar"
            className="ios27-glass-control min-h-[29px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-medium text-white transition-all active:scale-[0.95] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reiniciar
          </button>
        </div>

        <div className="ios27-glass-pill grid grid-cols-4 gap-0.5 p-0.5 rounded-full">
          {stageItems.map((st) => (
            <button
              key={st.key}
              type="button"
              onClick={st.onClick}
              className={`min-h-[24px] px-1 py-0.5 rounded-full text-[9.5px] font-semibold transition-all active:scale-[0.94] cursor-pointer truncate ${
                st.active
                  ? 'text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
                  : 'text-white/60 hover:text-white'
              }`}
              style={
                st.active
                  ? {
                      backgroundColor: accentColor,
                      backgroundImage:
                        'linear-gradient(180deg, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0) 70%)',
                    }
                  : undefined
              }
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5 px-0.5">
          <div className="flex items-center gap-1.5" aria-label="Progreso de rondas">
            {[1, 2, 3, 4].map((step) => {
              const currentNum = phase === 'long' ? 4 : phase;
              const isCurrent = phase !== 'long' && currentNum === step;
              const isCompleted =
                phase === 'long' || currentNum > step;
              return (
                <span
                  key={step}
                  className={`block rounded-full transition-all ${
                    isCurrent
                      ? 'w-3.5 h-1.5'
                      : 'w-1.5 h-1.5'
                  }`}
                  style={{
                    backgroundColor:
                      isCurrent || isCompleted
                        ? accentColor
                        : 'rgba(255, 255, 255, 0.22)',
                  }}
                />
              );
            })}
          </div>
          <div className="text-[9.5px] text-white/50 font-mono-tabular leading-none truncate">
            {totalH} h {totalM} min · 4 sesiones
          </div>
        </div>
      </div>
    </div>
  );
};
