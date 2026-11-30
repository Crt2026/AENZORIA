import React from 'react';
import { Droplets, Settings } from 'lucide-react';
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
      <div className="flex-1 flex flex-col justify-center gap-2.5 min-w-0">
        <div>
          <div className="text-xl font-display font-bold text-white tabular-nums">
            {(waterMl / 1000).toFixed(1)} / {goalL.toFixed(1)} L
          </div>
          <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
            Today · {pctInt}% · {remindersOn ? 'Reminders on' : 'Reminders off'}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDrink}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#2f9bff] hover:bg-[#2389e6] text-white transition-transform active:scale-[0.94] cursor-pointer whitespace-nowrap"
          >
            <Droplets className="w-3.5 h-3.5" />
            Drink (+{bottleMl} ml)
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Water Settings"
            aria-label="Water Settings"
            className="inline-flex items-center justify-center p-1.5 rounded-xl bg-white/8 hover:bg-white/14 text-zinc-200 transition-all active:scale-[0.94] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="shrink-0">
        <RingProgress
          value={pct}
          size={104}
          strokeWidth={8}
          color="#2f9bff"
          label={`${pctInt}%`}
          sublabel={waterMl >= goalMl ? 'Goal!' : 'Hydration'}
        />
      </div>
    </div>
  );
};
