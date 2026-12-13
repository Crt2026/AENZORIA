import React from 'react';
import { Eye, Moon, Play, RotateCcw, Sparkles } from 'lucide-react';
import { RingProgress } from '../RingProgress';
import { IosSwitch } from '../IosSwitch';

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
    <div className="flex items-stretch justify-between gap-2.5 h-full px-1 py-0.5">
      <div
        className="ios27-glass-card flex-1 min-w-0 rounded-[16px] px-3 py-2 flex flex-col justify-between relative overflow-hidden"
        style={{
          backgroundImage: nightMode
            ? 'radial-gradient(circle at 18% 18%, rgba(94, 92, 230, 0.34), transparent 64%)'
            : 'radial-gradient(circle at 18% 18%, rgba(94, 92, 230, 0.18), transparent 60%)',
        }}
      >
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-[20px] font-display font-bold text-white tabular-nums leading-tight">
              {breakActive
                ? `00:${String(breakSecondsLeft).padStart(2, '0')}`
                : restOn
                ? fmtSec(sessionSecondsLeft)
                : `${restMin}:00`}
            </span>
            {nightMode && (
              <Moon className="w-3.5 h-3.5 text-[#8E8CF8] shrink-0" />
            )}
          </div>
          <div className="text-[10.5px] text-white/55 truncate">
            {breakActive
              ? 'Mira a 6m por 20s'
              : nightMode
              ? `Modo noche · 20-20-20 cada ${restMin}m`
              : `20-20-20 cada ${restMin}m`}
          </div>
        </div>

        <div className="ios27-glass-pill inline-flex items-center gap-0.5 p-0.5 rounded-full w-fit">
          {[15, 20, 30, 45].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeRestMin(m)}
              className={`min-h-[24px] px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
                restMin === m
                  ? 'bg-[#5E5CE6] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_10px_rgba(94,92,230,0.45)]'
                  : 'text-white/60 hover:text-white'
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
              className="ios27-specular-btn min-h-[28px] inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10.5px] font-semibold bg-[#5E5CE6] hover:bg-[#6e6cf0] text-white cursor-pointer whitespace-nowrap active:scale-95 transition-all"
              style={{
                backgroundImage:
                  'linear-gradient(180deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0) 65%)',
              }}
            >
              <Play className="w-3 h-3 fill-current" />
              20s
            </button>
          ) : (
            <button
              type="button"
              onClick={onResetEyeBreak}
              className="ios27-glass-control min-h-[28px] inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10.5px] font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              Saltar
            </button>
          )}
          <div className="ios27-glass-pill inline-flex items-center gap-1 px-1.5 min-h-[28px] rounded-full">
            <Eye className="w-3 h-3 text-[#8E8CF8] shrink-0" />
            <IosSwitch
              checked={restOn}
              onChange={onToggleRestReminders}
              size="sm"
              ariaLabel="Recordatorios de descanso visual 20-20-20"
              accentColor="#5E5CE6"
            />
          </div>
          <button
            type="button"
            onClick={onToggleNightMode}
            className={`min-h-[28px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold cursor-pointer whitespace-nowrap transition-all ${
              nightMode
                ? 'ios27-specular-btn bg-[#5E5CE6] text-white border border-white/25'
                : 'ios27-glass-control text-white/75 hover:text-white'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Noche
          </button>
        </div>
      </div>

      <div className="ios27-glass-card shrink-0 rounded-[16px] px-2.5 flex items-center justify-center">
        <RingProgress
          value={pct}
          size={84}
          strokeWidth={7}
          color="#5E5CE6"
          label={breakActive ? `${breakSecondsLeft}s` : nightMode ? 'Zzz' : `${restMin}m`}
          sublabel={breakActive ? 'Descansa' : '20-20-20'}
        />
      </div>
    </div>
  );
};
