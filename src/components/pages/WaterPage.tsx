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

  return (
    <div className="flex items-center justify-between gap-4 h-full px-2 py-0.5">
      <div className="flex-1 flex flex-col justify-between h-full py-0.5 min-w-0">
        <div>
          <div className="text-[11.5px] font-display font-bold text-[#38bdf8] leading-tight">
            Water
          </div>
          <div className="text-[22px] font-display font-bold text-white tabular-nums leading-tight mt-0.5">
            {(waterMl / 1000).toFixed(1)} / {goalL.toFixed(1)} L
          </div>
          <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
            {pctInt}% · {remindersOn ? 'Reminders on' : 'Reminders off'}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDrink}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#2f9bff] hover:bg-[#2389e6] text-white transition-transform active:scale-[0.94] cursor-pointer whitespace-nowrap"
          >
            <CupSoda className="w-3.5 h-3.5" />
            + Add {bottleMl} ml
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Water Settings"
            aria-label="Water Settings"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 text-[11px] font-medium text-zinc-200 transition-all active:scale-[0.94] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            Settings
          </button>
        </div>
      </div>

      <div className="shrink-0">
        <RingProgress
          value={pct}
          size={98}
          strokeWidth={8}
          color="#2f9bff"
          label={`${pctInt}%`}
          sublabel={waterMl >= goalMl ? 'Goal!' : 'Hydration'}
        />
      </div>
    </div>
  );
};
