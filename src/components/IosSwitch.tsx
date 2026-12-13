import React, { useState } from 'react';
import { motion } from 'motion/react';

export interface IosSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel?: string;
  accentColor?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
}

export const IosSwitch: React.FC<IosSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
  accentColor = '#34c759',
  disabled = false,
  size = 'md',
}) => {
  const [pressed, setPressed] = useState(false);

  const trackW = size === 'sm' ? 40 : 46;
  const trackH = size === 'sm' ? 24 : 28;
  const knobSize = size === 'sm' ? 18 : 22;
  const pad = 3;
  const travel = trackW - knobSize - pad * 2;
  const knobStretch = pressed ? 4 : 0;
  const knobX = checked ? travel - knobStretch : 0;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onPointerDown={() => {
        if (!disabled) setPressed(true);
      }}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      style={{ touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}
      className={`relative inline-flex items-center justify-center min-h-[38px] min-w-[48px] shrink-0 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/35 rounded-full ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <span
        className="relative inline-flex items-center rounded-full border transition-all duration-200"
        style={{
          width: trackW,
          height: trackH,
          padding: pad,
          backgroundColor: checked ? accentColor : 'rgba(255, 255, 255, 0.14)',
          backgroundImage: checked
            ? 'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 60%)'
            : 'linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.02) 100%)',
          borderColor: checked ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.18)',
          boxShadow: checked
            ? `inset 0 1px 0 rgba(255,255,255,0.38), 0 0 14px -2px ${accentColor}77`
            : 'inset 0 1px 2px rgba(0,0,0,0.45), inset 0 -1px 0 rgba(255,255,255,0.08)',
        }}
      >
        <motion.span
          aria-hidden="true"
          animate={{
            x: knobX,
            width: knobSize + knobStretch,
          }}
          transition={{
            type: 'spring',
            stiffness: 560,
            damping: 32,
            mass: 0.6,
          }}
          className="block rounded-full bg-white"
          style={{
            height: knobSize,
            backgroundImage:
              'linear-gradient(180deg, #ffffff 0%, rgba(240,242,248,0.96) 100%)',
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,0.9), 0 3px 8px rgba(0, 0, 0, 0.4), 0 1px 2px rgba(0, 0, 0, 0.24)',
          }}
        />
      </span>
    </button>
  );
};
