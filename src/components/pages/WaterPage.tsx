import React from 'react';
import { CupSoda, Settings } from 'lucide-react';
import { RingProgress } from '../RingProgress';

interface WaterPageProps {
  waterMl: number;
  goalL: number;
  bottleMl: number;
  remindersOn: boolean;
  onDrink: () => void;
  onOpenSettings: () => void;
}

export const WaterPage: React.FC<WaterPageProps> = ({
  waterMl,
  goalL,
  bottleMl,
  remindersOn,
  onDrink,
  onOpenSettings,
}) => {
  const goalMl = Math.max(100, Math.round(goalL * 1000));
  const pct = Math.min(1, waterMl / goalMl);
  const pctInt = Math.round(pct * 100);
  const safeBottle = Math.max(50, bottleMl || 250);
  const glassesDone = Math.floor(waterMl / safeBottle);
  const glassesGoal = Math.max(1, Math.ceil(goalMl / safeBottle));

  return (
    <div className="flex items-stretch justify-between gap-2.5 h-full px-1 py-0.5">
      <div
        className="ios27-glass-card flex-1 min-w-0 rounded-[16px] px-3 py-2 flex flex-col justify-between relative overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(circle at 15% 15%, rgba(50, 173, 230, 0.22), transparent 62%)',
        }}
      >
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-[22px] font-display font-bold text-white tabular-nums leading-tight">
              {(waterMl / 1000).toFixed(1)} / {goalL.toFixed(1)} L
            </div>
            <span className="text-[10px] font-semibold text-[#64D2FF] tabular-nums">
              {glassesDone}/{glassesGoal} vasos
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/[0.12] border border-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${pctInt}%`,
                background: 'linear-gradient(90deg, #32ADE6, #64D2FF)',
                boxShadow: '0 0 10px rgba(50, 173, 230, 0.55)',
              }}
            />
          </div>
          <div className="text-[10px] text-white/55 truncate">
            {remindersOn ? 'Recordatorios activos' : 'Recordatorios apagados'}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onDrink}
            className="ios27-specular-btn min-h-[29px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-semibold bg-[#32ADE6] hover:bg-[#4ec0f3] text-black transition-transform active:scale-[0.95] cursor-pointer whitespace-nowrap"
            style={{
              backgroundImage:
                'linear-gradient(180deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0) 65%)',
            }}
          >
            <CupSoda className="w-3.5 h-3.5" />
            + {safeBottle} ml
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Ajustes de hidratación"
            aria-label="Ajustes de hidratación"
            className="ios27-glass-control min-h-[29px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-medium text-white transition-all active:scale-[0.95] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            Ajustes
          </button>
        </div>
      </div>

      <div className="ios27-glass-card shrink-0 rounded-[16px] px-2.5 flex items-center justify-center">
        <RingProgress
          value={pct}
          size={82}
          strokeWidth={7}
          color="#32ADE6"
          label={`${pctInt}%`}
          sublabel={waterMl >= goalMl ? '¡Meta!' : 'Hidratación'}
        />
      </div>
    </div>
  );
};
