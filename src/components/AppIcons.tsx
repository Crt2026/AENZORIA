import React, { useId } from 'react';
import { PageId } from '../types/aenzoria';

export type SettingsSectionId =
  | 'general'
  | 'display'
  | 'pages'
  | 'appearance'
  | 'mascot'
  | 'music'
  | 'notifications'
  | 'widgets'
  | 'ask'
  | 'todo'
  | 'pomodoro'
  | 'water'
  | 'shelf'
  | 'hud'
  | 'updates'
  | 'about';

export type AppIconId = SettingsSectionId | PageId | 'settings';

export interface AppIconTheme {
  color: string;
  gradient: string;
  secondaryGlow: string;
  glow: string;
  glowStrong: string;
}

export const APP_ICON_THEMES: Record<AppIconId, AppIconTheme> = {
  general: {
    color: '#94a3b8',
    gradient: 'linear-gradient(140deg, #94a3b8 0%, #475569 52%, #1e293b 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.34), transparent 58%)',
    glow: 'rgba(148, 163, 184, 0.36)',
    glowStrong: 'rgba(148, 163, 184, 0.62)',
  },
  settings: {
    color: '#94a3b8',
    gradient: 'linear-gradient(140deg, #94a3b8 0%, #475569 52%, #1e293b 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.34), transparent 58%)',
    glow: 'rgba(148, 163, 184, 0.36)',
    glowStrong: 'rgba(148, 163, 184, 0.62)',
  },
  display: {
    color: '#3b82f6',
    gradient: 'linear-gradient(140deg, #60a5fa 0%, #2563eb 52%, #1d4ed8 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(186,230,253,0.42), transparent 58%)',
    glow: 'rgba(59, 130, 246, 0.44)',
    glowStrong: 'rgba(59, 130, 246, 0.72)',
  },
  pages: {
    color: '#8b5cf6',
    gradient: 'linear-gradient(140deg, #c084fc 0%, #7c3aed 52%, #4c1d95 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(233,213,255,0.38), transparent 58%)',
    glow: 'rgba(139, 92, 246, 0.44)',
    glowStrong: 'rgba(139, 92, 246, 0.72)',
  },
  appearance: {
    color: '#ec4899',
    gradient: 'linear-gradient(140deg, #f472b6 0%, #db2777 52%, #9d174d 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(251,207,232,0.42), transparent 58%)',
    glow: 'rgba(236, 72, 153, 0.44)',
    glowStrong: 'rgba(236, 72, 153, 0.72)',
  },
  mascot: {
    color: '#a855f7',
    gradient: 'linear-gradient(140deg, #c084fc 0%, #9333ea 52%, #581c87 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(216,180,254,0.42), transparent 58%)',
    glow: 'rgba(168, 85, 247, 0.46)',
    glowStrong: 'rgba(168, 85, 247, 0.76)',
  },
  music: {
    color: '#ff4d6d',
    gradient: 'linear-gradient(140deg, #fb7185 0%, #e11d48 52%, #9f1239 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(254,205,211,0.42), transparent 58%)',
    glow: 'rgba(255, 77, 109, 0.46)',
    glowStrong: 'rgba(255, 77, 109, 0.76)',
  },
  notifications: {
    color: '#0ea5e9',
    gradient: 'linear-gradient(140deg, #38bdf8 0%, #0284c7 52%, #075985 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(186,230,253,0.44), transparent 58%)',
    glow: 'rgba(14, 165, 233, 0.44)',
    glowStrong: 'rgba(14, 165, 233, 0.72)',
  },
  widgets: {
    color: '#22c55e',
    gradient: 'linear-gradient(140deg, #4ade80 0%, #16a34a 52%, #14532d 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(187,247,208,0.42), transparent 58%)',
    glow: 'rgba(34, 197, 94, 0.44)',
    glowStrong: 'rgba(34, 197, 94, 0.72)',
  },
  status: {
    color: '#22c55e',
    gradient: 'linear-gradient(140deg, #4ade80 0%, #16a34a 52%, #14532d 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(187,247,208,0.42), transparent 58%)',
    glow: 'rgba(34, 197, 94, 0.44)',
    glowStrong: 'rgba(34, 197, 94, 0.72)',
  },
  ask: {
    color: '#7c5cff',
    gradient: 'linear-gradient(140deg, #a78bfa 0%, #7c3aed 50%, #0891b2 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(221,214,254,0.45), transparent 58%)',
    glow: 'rgba(124, 92, 255, 0.48)',
    glowStrong: 'rgba(124, 92, 255, 0.78)',
  },
  chat: {
    color: '#7c5cff',
    gradient: 'linear-gradient(140deg, #a78bfa 0%, #7c3aed 50%, #0891b2 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(221,214,254,0.45), transparent 58%)',
    glow: 'rgba(124, 92, 255, 0.48)',
    glowStrong: 'rgba(124, 92, 255, 0.78)',
  },
  todo: {
    color: '#10b981',
    gradient: 'linear-gradient(140deg, #34d399 0%, #059669 52%, #064e3b 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(167,243,208,0.42), transparent 58%)',
    glow: 'rgba(16, 185, 129, 0.44)',
    glowStrong: 'rgba(16, 185, 129, 0.72)',
  },
  tasks: {
    color: '#10b981',
    gradient: 'linear-gradient(140deg, #34d399 0%, #059669 52%, #064e3b 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(167,243,208,0.42), transparent 58%)',
    glow: 'rgba(16, 185, 129, 0.44)',
    glowStrong: 'rgba(16, 185, 129, 0.72)',
  },
  pomodoro: {
    color: '#6366f1',
    gradient: 'linear-gradient(140deg, #818cf8 0%, #4f46e5 52%, #312e81 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(199,210,254,0.42), transparent 58%)',
    glow: 'rgba(99, 102, 241, 0.46)',
    glowStrong: 'rgba(99, 102, 241, 0.74)',
  },
  pomo: {
    color: '#6366f1',
    gradient: 'linear-gradient(140deg, #818cf8 0%, #4f46e5 52%, #312e81 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(199,210,254,0.42), transparent 58%)',
    glow: 'rgba(99, 102, 241, 0.46)',
    glowStrong: 'rgba(99, 102, 241, 0.74)',
  },
  water: {
    color: '#38bdf8',
    gradient: 'linear-gradient(140deg, #38bdf8 0%, #0284c7 52%, #0c4a6e 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(186,230,253,0.46), transparent 58%)',
    glow: 'rgba(56, 189, 248, 0.46)',
    glowStrong: 'rgba(56, 189, 248, 0.74)',
  },
  shelf: {
    color: '#f59e0b',
    gradient: 'linear-gradient(140deg, #fbbf24 0%, #d97706 52%, #92400e 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(254,243,199,0.44), transparent 58%)',
    glow: 'rgba(245, 158, 11, 0.46)',
    glowStrong: 'rgba(245, 158, 11, 0.74)',
  },
  hud: {
    color: '#14b8a6',
    gradient: 'linear-gradient(140deg, #2dd4bf 0%, #0d9488 52%, #134e4a 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(153,246,228,0.42), transparent 58%)',
    glow: 'rgba(20, 184, 166, 0.44)',
    glowStrong: 'rgba(20, 184, 166, 0.72)',
  },
  updates: {
    color: '#10b981',
    gradient: 'linear-gradient(140deg, #34d399 0%, #10b981 52%, #047857 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(167,243,208,0.44), transparent 58%)',
    glow: 'rgba(16, 185, 129, 0.46)',
    glowStrong: 'rgba(16, 185, 129, 0.74)',
  },
  about: {
    color: '#94a3b8',
    gradient: 'linear-gradient(140deg, #cbd5e1 0%, #64748b 52%, #334155 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.40), transparent 58%)',
    glow: 'rgba(148, 163, 184, 0.36)',
    glowStrong: 'rgba(148, 163, 184, 0.62)',
  },
  rest: {
    color: '#818cf8',
    gradient: 'linear-gradient(140deg, #a5b4fc 0%, #6366f1 52%, #3730a3 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(224,231,255,0.42), transparent 58%)',
    glow: 'rgba(129, 140, 248, 0.46)',
    glowStrong: 'rgba(129, 140, 248, 0.74)',
  },
  today: {
    color: '#3b82f6',
    gradient: 'linear-gradient(140deg, #60a5fa 0%, #2563eb 52%, #1e3a8a 100%)',
    secondaryGlow: 'radial-gradient(circle at 22% 18%, rgba(191,219,254,0.42), transparent 58%)',
    glow: 'rgba(59, 130, 246, 0.46)',
    glowStrong: 'rgba(59, 130, 246, 0.74)',
  },
};

function normalizeIconId(id: AppIconId): AppIconId {
  switch (id) {
    case 'tasks':
      return 'todo';
    case 'pomo':
      return 'pomodoro';
    case 'chat':
      return 'ask';
    case 'status':
      return 'widgets';
    case 'settings':
      return 'general';
    default:
      return id;
  }
}

export const AppGlyphSvg: React.FC<{
  id: AppIconId;
  className?: string;
}> = ({ id, className = 'w-[18px] h-[18px]' }) => {
  const uid = useId().replace(/:/g, '');
  const canonical = normalizeIconId(id);
  const gSilver = `ag-silver-${uid}`;
  const gSoft = `ag-soft-${uid}`;
  const gAccent = `ag-accent-${uid}`;
  const gShadow = `ag-shadow-${uid}`;

  const renderGlyph = () => {
    switch (canonical) {
      case 'general':
        // Mechanical 3D metallic gear with luminous core
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="55%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>
              <radialGradient id={gAccent} cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#e0f2fe" />
                <stop offset="55%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#0284c7" />
              </radialGradient>
            </defs>
            <path
              d="M10.4 2.3h3.2l.55 2.15a6.8 6.8 0 0 1 1.65.68l1.9-1.15 2.26 2.26-1.15 1.9c.28.52.51 1.08.68 1.66L21.7 10.4v3.2l-2.2.55a6.8 6.8 0 0 1-.68 1.66l1.14 1.9-2.26 2.26-1.9-1.15c-.52.28-1.08.51-1.66.68l-.54 2.2h-3.2l-.55-2.2a6.8 6.8 0 0 1-1.66-.68l-1.9 1.15-2.26-2.26 1.15-1.9a6.8 6.8 0 0 1-.68-1.66L2.3 13.6v-3.2l2.2-.55a6.8 6.8 0 0 1 .68-1.66l-1.15-1.9L6.3 4.03l1.9 1.15c.52-.28 1.08-.51 1.65-.68L10.4 2.3Z"
              fill={`url(#${gSilver})`}
            />
            <circle cx="12" cy="12" r="4.6" fill="#0f172a" fillOpacity="0.42" />
            <circle cx="12" cy="12" r="3.6" fill={`url(#${gAccent})`} />
            <circle cx="11" cy="11" r="1.2" fill="#ffffff" fillOpacity="0.72" />
          </>
        );

      case 'display':
        // Apple Studio Display with glowing cyan-blue screen
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
              <linearGradient id={gAccent} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7dd3fc" />
                <stop offset="48%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#1e3a8a" />
              </linearGradient>
            </defs>
            <rect
              x="2.5"
              y="3.5"
              width="19"
              height="13"
              rx="2.6"
              fill={`url(#${gSilver})`}
            />
            <rect
              x="3.9"
              y="4.9"
              width="16.2"
              height="10.2"
              rx="1.5"
              fill={`url(#${gAccent})`}
            />
            <path
              d="M4.2 5.2h10.5L6.5 14.8H4.2a.8.8 0 0 1-.8-.8V6a.8.8 0 0 1 .8-.8Z"
              fill="#ffffff"
              fillOpacity="0.24"
            />
            <rect x="10.2" y="16.3" width="3.6" height="2.6" rx="0.6" fill="#e2e8f0" />
            <rect x="7.5" y="18.7" width="9" height="1.8" rx="0.9" fill="#ffffff" />
          </>
        );

      case 'pages':
        // Stacked glass cards in perspective
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#ddd6fe" />
              </linearGradient>
              <linearGradient id={gSoft} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#c4b5fd" stopOpacity="0.48" />
              </linearGradient>
            </defs>
            <path
              d="M4.5 15.8 12 19.6l7.5-3.8c.5-.25.5-.95 0-1.2L12 10.8 4.5 14.6c-.5.25-.5.95 0 1.2Z"
              fill="#e9d5ff"
              fillOpacity="0.52"
            />
            <path
              d="M4.5 12.2 12 16l7.5-3.8c.5-.25.5-.95 0-1.2L12 7.2 4.5 11c-.5.25-.5.95 0 1.2Z"
              fill={`url(#${gSoft})`}
            />
            <path
              d="M4.5 8.6 12 12.4l7.5-3.8c.5-.25.5-.95 0-1.2L12 3.6 4.5 7.4c-.5.25-.5.95 0 1.2Z"
              fill={`url(#${gSilver})`}
            />
            <path
              d="M6.8 7.8 12 5.1l5.2 2.7"
              stroke="#ffffff"
              strokeWidth="0.9"
              strokeOpacity="0.7"
              strokeLinecap="round"
              fill="none"
            />
          </>
        );

      case 'appearance':
        // Artist palette with glossy glowing paint droplets
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="70%" stopColor="#fce7f3" />
                <stop offset="100%" stopColor="#f9a8d4" />
              </linearGradient>
            </defs>
            <path
              d="M12 3.1c-4.95 0-8.9 3.72-8.9 8.5 0 4.32 3.3 7.75 7.42 8.2 1.28.14 2.1-.88 1.85-2.06-.2-.96.46-1.84 1.44-1.84h1.76c2.9 0 5.33-2.24 5.33-5.15C20.9 6.38 16.95 3.1 12 3.1Z"
              fill={`url(#${gSilver})`}
            />
            <circle cx="8.1" cy="9.2" r="1.55" fill="#38bdf8" />
            <circle cx="11.9" cy="6.9" r="1.55" fill="#fbbf24" />
            <circle cx="15.8" cy="8.9" r="1.5" fill="#34d399" />
            <circle cx="7.4" cy="13.2" r="1.45" fill="#a855f7" />
            <circle cx="15.4" cy="13.5" r="1.75" fill="#831843" fillOpacity="0.45" />
          </>
        );

      case 'mascot':
        // Neon AENZORIA kitty silhouette with glowing ears & cyan eyes
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#2e1065" />
                <stop offset="55%" stopColor="#1e1b4b" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
              <linearGradient id={gAccent} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f0abfc" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>
            <path
              d="M5.2 4.2 9.4 7.1a8.2 8.2 0 0 1 5.2 0l4.2-2.9c.5-.35 1.18.06 1.1.68l-.55 4.45c.46.88.72 1.88.72 2.95 0 3.92-3.58 6.92-8.07 6.92s-8.07-3-8.07-6.92c0-1.07.26-2.07.72-2.95L4.1 4.88c-.08-.62.6-1.03 1.1-.68Z"
              fill={`url(#${gSilver})`}
              stroke="#ffffff"
              strokeWidth="1.05"
              strokeOpacity="0.88"
            />
            <path d="M5.7 5.9 8.1 7.6 6.2 9.1Z" fill={`url(#${gAccent})`} fillOpacity="0.92" />
            <path d="M18.3 5.9 15.9 7.6 17.8 9.1Z" fill={`url(#${gAccent})`} fillOpacity="0.92" />
            <ellipse cx="9.2" cy="12.5" rx="1.45" ry="1.8" fill="#22d3ee" />
            <ellipse cx="14.8" cy="12.5" rx="1.45" ry="1.8" fill="#22d3ee" />
            <circle cx="8.85" cy="11.85" r="0.52" fill="#ffffff" />
            <circle cx="14.45" cy="11.85" r="0.52" fill="#ffffff" />
            <path
              d="M11.2 14.7c.45.45 1.15.45 1.6 0"
              stroke="#f472b6"
              strokeWidth="1.2"
              strokeLinecap="round"
              fill="none"
            />
          </>
        );

      case 'music':
        // Double 3D glowing musical note + soft soundwaves
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#ffe4e6" />
                <stop offset="100%" stopColor="#fda4af" />
              </linearGradient>
            </defs>
            <path
              d="M19.3 6.5c.85 1.25.85 2.9 0 4.15"
              stroke="#ffffff"
              strokeWidth="1.3"
              strokeOpacity="0.55"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M9.4 5.4c0-.66.44-1.24 1.08-1.42l6.2-1.72a1.35 1.35 0 0 1 1.72 1.3v9.78c0 1.74-1.46 3.12-3.2 3.12-1.56 0-2.78-1.08-2.78-2.46 0-1.46 1.3-2.55 3.04-2.55.44 0 .85.07 1.22.2V6.6l-5.56 1.54v7.78c0 1.74-1.46 3.12-3.2 3.12-1.56 0-2.78-1.08-2.78-2.46 0-1.46 1.3-2.55 3.04-2.55.44 0 .85.07 1.22.2V5.4Z"
              fill={`url(#${gSilver})`}
            />
          </>
        );

      case 'notifications':
        // 3D Bell with clapper and luminous indicator dot
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#e0f2fe" />
                <stop offset="100%" stopColor="#7dd3fc" />
              </linearGradient>
            </defs>
            <path
              d="M12 3a1.3 1.3 0 0 1 1.3 1.22c2.88.55 4.8 3 4.8 6.13v3.08l1.35 1.84a.85.85 0 0 1-.69 1.36H5.24a.85.85 0 0 1-.69-1.36L5.9 13.43v-3.08c0-3.13 1.92-5.58 4.8-6.13A1.3 1.3 0 0 1 12 3Z"
              fill={`url(#${gSilver})`}
            />
            <path
              d="M9.6 17.4a2.45 2.45 0 0 0 4.8 0h-4.8Z"
              fill="#e0f2fe"
              fillOpacity="0.92"
            />
            <circle cx="17.8" cy="6.2" r="2.75" fill="#fb7185" stroke="#ffffff" strokeWidth="1.15" />
          </>
        );

      case 'widgets':
        // Control Center style 3D bento grid
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#dcfce7" />
              </linearGradient>
              <linearGradient id={gSoft} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
                <stop offset="100%" stopColor="#86efac" stopOpacity="0.62" />
              </linearGradient>
            </defs>
            <rect x="3.5" y="3.5" width="7.6" height="9.4" rx="2.3" fill={`url(#${gSilver})`} />
            <rect x="12.9" y="3.5" width="7.6" height="5.5" rx="2.1" fill={`url(#${gSoft})`} />
            <rect x="3.5" y="14.7" width="7.6" height="5.8" rx="2.1" fill={`url(#${gSoft})`} />
            <rect x="12.9" y="10.8" width="7.6" height="9.7" rx="2.3" fill={`url(#${gSilver})`} />
          </>
        );

      case 'ask':
        // 4-point AI sparkles with violet-cyan luster
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="52%" stopColor="#e9d5ff" />
                <stop offset="100%" stopColor="#67e8f9" />
              </linearGradient>
            </defs>
            <path
              d="M11 3.2c.36 0 .67.23.77.58l1.16 4.02a1.6 1.6 0 0 0 1.07 1.07l4.02 1.16a.8.8 0 0 1 0 1.54l-4.02 1.16a1.6 1.6 0 0 0-1.07 1.07l-1.16 4.02a.8.8 0 0 1-1.54 0l-1.16-4.02a1.6 1.6 0 0 0-1.07-1.07L3.98 11.57a.8.8 0 0 1 0-1.54l4.02-1.16a1.6 1.6 0 0 0 1.07-1.07l1.16-4.02c.1-.35.41-.58.77-.58Z"
              fill={`url(#${gSilver})`}
            />
            <path
              d="M17.8 3.6c.2 0 .37.13.43.32l.42 1.38c.09.28.31.5.59.59l1.38.42a.45.45 0 0 1 0 .86l-1.38.42c-.28.09-.5.31-.59.59l-.42 1.38a.45.45 0 0 1-.86 0l-.42-1.38a.9.9 0 0 0-.59-.59l-1.38-.42a.45.45 0 0 1 0-.86l1.38-.42c.28-.09.5-.31.59-.59l.42-1.38c.06-.19.23-.32.43-.32Z"
              fill="#67e8f9"
            />
            <circle cx="17.2" cy="17.4" r="1.45" fill="#ffffff" fillOpacity="0.9" />
          </>
        );

      case 'todo':
        // Rounded 3D tile card with embossed checkmark
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#d1fae5" />
              </linearGradient>
            </defs>
            <rect x="3.5" y="3.5" width="17" height="17" rx="4.6" fill={`url(#${gSilver})`} />
            <path
              d="M8 12.2l2.8 2.9 5.5-5.9"
              stroke="#059669"
              strokeWidth="2.55"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </>
        );

      case 'pomodoro':
        // 3D Stopwatch with active wedge & crisp hand
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#c7d2fe" />
              </linearGradient>
            </defs>
            <rect x="9.6" y="2.4" width="4.8" height="2" rx="1" fill="#ffffff" />
            <path d="M17.3 5.2l1.6 1.5" stroke="#e0e7ff" strokeWidth="1.9" strokeLinecap="round" />
            <circle cx="12" cy="13" r="7.6" fill={`url(#${gSilver})`} />
            <circle cx="12" cy="13" r="5.6" fill="#312e81" fillOpacity="0.32" />
            <path d="M12 13V8.4a4.6 4.6 0 0 1 4.1 2.55L12 13Z" fill="#38bdf8" fillOpacity="0.88" />
            <path
              d="M12 13V9.1M12 13l2.9 1.6"
              stroke="#ffffff"
              strokeWidth="1.8"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="12" cy="13" r="1.25" fill="#ffffff" />
          </>
        );

      case 'water':
        // Crystalline 3D water drop with specular highlight
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="20%" y1="0%" x2="85%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#e0f2fe" />
                <stop offset="100%" stopColor="#7dd3fc" />
              </linearGradient>
            </defs>
            <path
              d="M12 2.8c.45 0 6.5 7.05 6.5 11.45A6.5 6.5 0 0 1 5.5 14.25C5.5 9.85 11.55 2.8 12 2.8Z"
              fill={`url(#${gSilver})`}
            />
            <path
              d="M8.6 13.8c0 1.85 1.38 3.25 3.35 3.35"
              stroke="#0284c7"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
            />
            <ellipse
              cx="9.5"
              cy="11.2"
              rx="1.15"
              ry="2.2"
              transform="rotate(-18 9.5 11.2)"
              fill="#ffffff"
              fillOpacity="0.92"
            />
          </>
        );

      case 'shelf':
        // 3D Magnetic tray / shelf with frosted card
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#fde68a" />
              </linearGradient>
            </defs>
            <rect x="6.3" y="3.4" width="11.4" height="7.4" rx="1.8" fill="#ffffff" fillOpacity="0.65" />
            <path
              d="M4.3 9.5 6 5.6c.22-.5.72-.8 1.26-.8h9.48c.54 0 1.04.3 1.26.8l1.7 3.9v8.1a2.4 2.4 0 0 1-2.4 2.4H6.7a2.4 2.4 0 0 1-2.4-2.4V9.5Z"
              fill={`url(#${gSilver})`}
              fillOpacity="0.34"
            />
            <path
              d="M3.6 12.2h4.7a1.1 1.1 0 0 1 .95.55 3.15 3.15 0 0 0 5.5 0 1.1 1.1 0 0 1 .95-.55h4.7v5.5A2.3 2.3 0 0 1 18.1 20H5.9a2.3 2.3 0 0 1-2.3-2.3v-5.5Z"
              fill={`url(#${gSilver})`}
            />
          </>
        );

      case 'hud':
        // Illuminated control sliders with glowing knobs
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#99f6e4" />
              </linearGradient>
            </defs>
            <rect x="3.2" y="6.6" width="17.6" height="2.8" rx="1.4" fill="#ffffff" fillOpacity="0.36" />
            <rect x="3.2" y="6.6" width="10.2" height="2.8" rx="1.4" fill={`url(#${gSilver})`} />
            <circle cx="14.2" cy="8" r="2.75" fill="#ffffff" />
            <circle cx="14.2" cy="8" r="1.15" fill="#0d9488" />

            <rect x="3.2" y="14.6" width="17.6" height="2.8" rx="1.4" fill="#ffffff" fillOpacity="0.36" />
            <rect x="3.2" y="14.6" width="6.2" height="2.8" rx="1.4" fill={`url(#${gSilver})`} />
            <circle cx="9.2" cy="16" r="2.75" fill="#ffffff" />
            <circle cx="9.2" cy="16" r="1.15" fill="#0d9488" />
          </>
        );

      case 'updates':
        // 3D Cloud / download arrow with progress ring
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#a7f3d0" />
              </linearGradient>
            </defs>
            <circle
              cx="12"
              cy="12"
              r="8.4"
              stroke="#ffffff"
              strokeOpacity="0.28"
              strokeWidth="2"
              fill="none"
            />
            <path
              d="M12 3.6a8.4 8.4 0 1 1-7.25 4.18"
              stroke={`url(#${gSilver})`}
              strokeWidth="2.15"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M12 7.3a1.1 1.1 0 0 1 1.1 1.1v4.2l1.45-1.42a1.05 1.05 0 1 1 1.48 1.5l-3.25 3.18a1.1 1.1 0 0 1-1.56 0l-3.25-3.18a1.05 1.05 0 1 1 1.48-1.5l1.45 1.42V8.4A1.1 1.1 0 0 1 12 7.3Z"
              fill="#ffffff"
            />
          </>
        );

      case 'about':
        // Frosted circular "i" insignia
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
                <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.82" />
              </linearGradient>
            </defs>
            <circle
              cx="12"
              cy="12"
              r="8.6"
              fill="#ffffff"
              fillOpacity="0.2"
              stroke={`url(#${gSilver})`}
              strokeWidth="1.5"
            />
            <circle cx="12" cy="7.8" r="1.35" fill="#ffffff" />
            <rect x="10.75" y="10.6" width="2.5" height="6.2" rx="1.25" fill="#ffffff" />
          </>
        );

      case 'rest':
        // 3D Frosted crescent moon & stars
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#c7d2fe" />
              </linearGradient>
            </defs>
            <path
              d="M13.6 3.7a7.8 7.8 0 1 0 6.7 11.75 6.4 6.4 0 0 1-6.7-11.75Z"
              fill={`url(#${gSilver})`}
            />
            <path
              d="M17.5 4.8l.45 1.25 1.25.45-1.25.45-.45 1.25-.45-1.25-1.25-.45 1.25-.45.45-1.25Z"
              fill="#ffffff"
            />
            <circle cx="18.8" cy="10.2" r="1" fill="#e0e7ff" />
          </>
        );

      case 'today':
        // macOS style 3D Calendar tile
        return (
          <>
            <defs>
              <linearGradient id={gSilver} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#dbeafe" />
              </linearGradient>
            </defs>
            <rect x="3.6" y="4.8" width="16.8" height="15.4" rx="3.4" fill={`url(#${gSilver})`} />
            <path
              d="M3.6 8.2a3.4 3.4 0 0 1 3.4-3.4h10a3.4 3.4 0 0 1 3.4 3.4v1.7H3.6V8.2Z"
              fill="#ef4444"
            />
            <rect x="7.4" y="2.9" width="2" height="3.3" rx="1" fill="#ffffff" />
            <rect x="14.6" y="2.9" width="2" height="3.3" rx="1" fill="#ffffff" />
            <rect x="7.2" y="12.2" width="3.2" height="2.4" rx="0.8" fill="#2563eb" />
            <rect x="11.6" y="12.2" width="5.2" height="2.4" rx="0.8" fill="#93c5fd" />
            <rect x="7.2" y="15.6" width="9.6" height="2.2" rx="0.8" fill="#bfdbfe" />
          </>
        );

      default:
        return (
          <circle cx="12" cy="12" r="6" fill="#ffffff" fillOpacity="0.9" />
        );
    }
  };

  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <g filter={`url(#${gShadow})`}>
        <defs>
          <filter id={gShadow} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="1.2"
              stdDeviation="1.15"
              floodColor="#020617"
              floodOpacity="0.38"
            />
          </filter>
        </defs>
        {renderGlyph()}
      </g>
    </svg>
  );
};

export type AppIconSquircleSize = 'sm' | 'dock' | 'settings' | 'header' | 'card';

const SIZE_CLASSES: Record<
  AppIconSquircleSize,
  { box: string; glyph: string }
> = {
  sm: { box: 'w-6 h-6 rounded-[7.5px]', glyph: 'w-3.5 h-3.5' },
  dock: { box: 'w-7 h-7 rounded-[9px]', glyph: 'w-[17px] h-[17px]' },
  settings: { box: 'w-8 h-8 rounded-[10px]', glyph: 'w-[19px] h-[19px]' },
  header: { box: 'w-8 h-8 rounded-[10px]', glyph: 'w-[19px] h-[19px]' },
  card: { box: 'w-9 h-9 rounded-[11px]', glyph: 'w-[21px] h-[21px]' },
};

export const AppIconSquircle: React.FC<{
  id: AppIconId;
  size?: AppIconSquircleSize;
  active?: boolean;
  hovered?: boolean;
  className?: string;
}> = ({
  id,
  size = 'settings',
  active = false,
  hovered = false,
  className = '',
}) => {
  const theme = APP_ICON_THEMES[id] || APP_ICON_THEMES.general;
  const dims = SIZE_CLASSES[size];
  const emphasized = active || hovered;

  return (
    <span
      className={`relative overflow-hidden inline-flex items-center justify-center shrink-0 transition-[transform,box-shadow,filter] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${dims.box} ${className}`}
      style={{
        backgroundImage: `${theme.secondaryGlow}, ${theme.gradient}`,
        border: '1px solid rgba(255, 255, 255, 0.28)',
        boxShadow: emphasized
          ? `0 6px 16px -2px ${theme.glowStrong}, 0 0 12px ${theme.glow}, inset 0 1px 1px rgba(255,255,255,0.45), inset 0 -1.5px 2px rgba(0,0,0,0.28)`
          : `0 4px 10px -2px ${theme.glow}, inset 0 1px 1px rgba(255,255,255,0.35), inset 0 -1.5px 2px rgba(0,0,0,0.24)`,
      }}
    >
      {/* Top Apple Sequoia Glass Curved Reflection */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-[1px] inset-x-0 h-[52%] rounded-b-[45%] bg-gradient-to-b from-white/32 via-white/10 to-transparent"
      />
      {/* Subtle Bottom Rim Highlight */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[2px] bottom-0 h-[1px] bg-white/20 rounded-full"
      />
      <AppGlyphSvg id={id} className={`relative z-10 ${dims.glyph} shrink-0`} />
    </span>
  );
};

export const DOCK_ACCENT_COLORS: Record<PageId | 'settings', string> = {
  music: '#FF3B6B',
  pomo: '#FF9F1C',
  water: '#38BDF8',
  shelf: '#F59E0B',
  tasks: '#22C55E',
  rest: '#818CF8',
  today: '#3B82F6',
  status: '#2DD4BF',
  chat: '#9D7BFF',
  settings: '#FFFFFF',
};

export const DockGlyphSvg: React.FC<{
  id: PageId | 'settings' | 'general';
  className?: string;
}> = ({ id, className = 'w-4 h-4' }) => {
  const renderMinimalGlyph = () => {
    switch (id) {
      case 'music':
        return (
          <path
            d="M9.6 5.3c0-.64.43-1.2 1.05-1.37l6.1-1.68a1.3 1.3 0 0 1 1.65 1.26v9.7c0 1.68-1.4 3.02-3.08 3.02-1.5 0-2.68-1.05-2.68-2.38 0-1.4 1.25-2.46 2.92-2.46.42 0 .82.06 1.18.18V6.3l-5.48 1.52v7.66c0 1.68-1.4 3.02-3.08 3.02-1.5 0-2.68-1.05-2.68-2.38 0-1.4 1.25-2.46 2.92-2.46.42 0 .82.06 1.18.18V5.3Z"
            fill="currentColor"
          />
        );
      case 'pomo':
        return (
          <>
            <rect x="9.8" y="2.4" width="4.4" height="1.7" rx="0.85" fill="currentColor" />
            <path
              d="M17.2 5.3l1.3 1.25"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
            <circle
              cx="12"
              cy="13.1"
              r="7.1"
              stroke="currentColor"
              strokeWidth="1.85"
              fill="currentColor"
              fillOpacity="0.16"
            />
            <path
              d="M12 9.4v3.7l2.6 1.45"
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'water':
        return (
          <path
            d="M12 3.1c.4 0 6 6.75 6 10.95a6 6 0 1 1-12 0C6 9.85 11.6 3.1 12 3.1Zm-2.1 8.55a.75.75 0 0 0-1.42-.48 5.2 5.2 0 0 0-.23 2.75.75.75 0 0 0 1.48-.24 3.7 3.7 0 0 1 .17-2.03Z"
            fill="currentColor"
            fillRule="evenodd"
            clipRule="evenodd"
          />
        );
      case 'shelf':
        return (
          <path
            d="M5.7 4.4h12.6c.78 0 1.48.46 1.78 1.18l1.42 3.4v8.22a2.4 2.4 0 0 1-2.4 2.4H4.9a2.4 2.4 0 0 1-2.4-2.4V8.98l1.42-3.4A1.92 1.92 0 0 1 5.7 4.4Zm-.95 5.4v2h3.45c.43 0 .83.24 1.02.63a2.95 2.95 0 0 0 5.56 0c.19-.39.59-.63 1.02-.63h3.45v-2l-1.2-2.9a.55.55 0 0 0-.5-.34H6.45a.55.55 0 0 0-.5.34L4.75 9.8Z"
            fill="currentColor"
          />
        );
      case 'tasks':
        return (
          <path
            d="M6.4 3.5h11.2A2.9 2.9 0 0 1 20.5 6.4v11.2a2.9 2.9 0 0 1-2.9 2.9H6.4a2.9 2.9 0 0 1-2.9-2.9V6.4a2.9 2.9 0 0 1 2.9-2.9Zm9.88 5.52a.95.95 0 0 0-1.36-.04l-4.18 4.35-1.7-1.72a.95.95 0 1 0-1.36 1.34l2.4 2.42a.95.95 0 0 0 1.36-.01l4.86-5.04a.95.95 0 0 0-.02-1.3Z"
            fill="currentColor"
            fillRule="evenodd"
            clipRule="evenodd"
          />
        );
      case 'rest':
        return (
          <>
            <path
              d="M13.5 3.8a7.6 7.6 0 1 0 6.5 11.45 6.15 6.15 0 0 1-6.5-11.45Z"
              fill="currentColor"
            />
            <path
              d="M17.5 5l.42 1.15 1.15.42-1.15.42-.42 1.15-.42-1.15-1.15-.42 1.15-.42.42-1.15Z"
              fill="currentColor"
            />
          </>
        );
      case 'today':
        return (
          <path
            d="M7.5 2.7a.85.85 0 0 1 .85.85v1.05h7.3V3.55a.85.85 0 1 1 1.7 0V4.6h.85a2.6 2.6 0 0 1 2.6 2.6v10.6a2.6 2.6 0 0 1-2.6 2.6H5.8a2.6 2.6 0 0 1-2.6-2.6V7.2a2.6 2.6 0 0 1 2.6-2.6h.85V3.55a.85.85 0 0 1 .85-.85Zm-2.6 6.8v8.3c0 .5.4.9.9.9h12.4c.5 0 .9-.4.9-.9V9.5H4.9Zm2.3 2.5h3v2.3h-3V12Z"
            fill="currentColor"
            fillRule="evenodd"
            clipRule="evenodd"
          />
        );
      case 'status':
        return (
          <>
            <rect x="3.5" y="3.5" width="7.4" height="9.2" rx="2.1" fill="currentColor" />
            <rect x="13.1" y="3.5" width="7.4" height="5.4" rx="1.9" fill="currentColor" fillOpacity="0.82" />
            <rect x="3.5" y="14.9" width="7.4" height="5.6" rx="1.9" fill="currentColor" fillOpacity="0.82" />
            <rect x="13.1" y="11.1" width="7.4" height="9.4" rx="2.1" fill="currentColor" />
          </>
        );
      case 'chat':
        return (
          <>
            <path
              d="M11 3.3c.33 0 .62.21.72.53l1.08 3.74c.14.47.51.84.98.98l3.74 1.08a.75.75 0 0 1 0 1.44l-3.74 1.08a1.5 1.5 0 0 0-.98.98l-1.08 3.74a.75.75 0 0 1-1.44 0l-1.08-3.74a1.5 1.5 0 0 0-.98-.98l-3.74-1.08a.75.75 0 0 1 0-1.44l3.74-1.08a1.5 1.5 0 0 0 .98-.98l1.08-3.74c.1-.32.39-.53.72-.53Z"
              fill="currentColor"
            />
            <path
              d="M18 3.9c.18 0 .34.12.39.29l.38 1.25c.08.25.27.45.52.52l1.25.38a.4.4 0 0 1 0 .78l-1.25.38a.82.82 0 0 0-.52.52l-.38 1.25a.4.4 0 0 1-.78 0l-.38-1.25a.82.82 0 0 0-.52-.52l-1.25-.38a.4.4 0 0 1 0-.78l1.25-.38a.82.82 0 0 0 .52-.52l.38-1.25c.05-.17.21-.29.39-.29Z"
              fill="currentColor"
              fillOpacity="0.86"
            />
          </>
        );
      case 'settings':
      case 'general':
        return (
          <path
            d="M10.45 2.5h3.1l.52 2.08c.55.16 1.08.38 1.58.65l1.83-1.1 2.18 2.18-1.1 1.83c.27.5.49 1.03.65 1.58l2.08.52v3.1l-2.08.52c-.16.55-.38 1.08-.65 1.58l1.1 1.83-2.18 2.18-1.83-1.1c-.5.27-1.03.49-1.58.65l-.52 2.08h-3.1l-.52-2.08a6.6 6.6 0 0 1-1.58-.65l-1.83 1.1-2.18-2.18 1.1-1.83a6.6 6.6 0 0 1-.65-1.58L2.5 13.55v-3.1l2.08-.52c.16-.55.38-1.08.65-1.58l-1.1-1.83 2.18-2.18 1.83 1.1c.5-.27 1.03-.49 1.58-.65L10.45 2.5ZM12 8.75a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5Z"
            fill="currentColor"
            fillRule="evenodd"
            clipRule="evenodd"
          />
        );
    }
  };

  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      {renderMinimalGlyph()}
    </svg>
  );
};

export const SectionIconSvg: React.FC<{
  id: SettingsSectionId;
  className?: string;
}> = ({ id, className = 'w-4 h-4' }) => <AppGlyphSvg id={id} className={className} />;

export const PageIconSvg: React.FC<{
  id: PageId;
  className?: string;
}> = ({ id, className = 'w-4 h-4' }) => <AppGlyphSvg id={id} className={className} />;
