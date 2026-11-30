import React from 'react';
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
  | 'about';

interface IconSvgProps {
  className?: string;
}

export const SectionIconSvg: React.FC<{
  id: SettingsSectionId;
  className?: string;
}> = ({ id, className = 'w-4 h-4' }) => {
  switch (id) {
    case 'general':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="5" width="18" height="2.4" rx="1.2" fill="currentColor" fillOpacity="0.35" />
          <rect x="3" y="10.8" width="18" height="2.4" rx="1.2" fill="currentColor" fillOpacity="0.35" />
          <rect x="3" y="16.6" width="18" height="2.4" rx="1.2" fill="currentColor" fillOpacity="0.35" />
          <rect x="3" y="5" width="7" height="2.4" rx="1.2" fill="currentColor" />
          <rect x="3" y="10.8" width="13.5" height="2.4" rx="1.2" fill="currentColor" />
          <rect x="3" y="16.6" width="9.5" height="2.4" rx="1.2" fill="currentColor" />
          <circle cx="9.5" cy="6.2" r="2.3" fill="currentColor" />
          <circle cx="15.8" cy="12" r="2.3" fill="currentColor" />
          <circle cx="11.5" cy="17.8" r="2.3" fill="currentColor" />
        </svg>
      );

    case 'display':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="2.5" y="4" width="19" height="12.5" rx="2.6" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.7" />
          <rect x="8.5" y="4.8" width="7" height="1.8" rx="0.9" fill="currentColor" />
          <path d="M5 13.5C7.2 10.5 10.5 9 13.5 10.8C15.5 12 17.5 10.6 19 8.5V14.5H5V13.5Z" fill="currentColor" fillOpacity="0.55" />
          <path d="M9.5 19.5H14.5M12 16.5V19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'pages':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="6.5" y="3.5" width="14" height="10" rx="2.5" fill="currentColor" fillOpacity="0.32" />
          <rect x="4.5" y="6.8" width="15" height="10.5" rx="2.5" fill="currentColor" fillOpacity="0.58" />
          <rect x="3" y="10" width="16" height="10.5" rx="2.6" fill="currentColor" />
          <rect x="5.5" y="13.2" width="6.5" height="1.8" rx="0.9" fill="#4c1d95" fillOpacity="0.85" />
          <circle cx="15.5" cy="14.1" r="1.3" fill="#4c1d95" fillOpacity="0.85" />
        </svg>
      );

    case 'appearance':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3.2C7 3.2 3.2 6.8 3.2 11.4C3.2 14.9 5.6 17.2 8.2 17.2C9.4 17.2 10.1 17.8 10.1 18.8C10.1 20 11 20.8 12.4 20.8C17.4 20.8 20.8 17 20.8 12C20.8 7 17 3.2 12 3.2Z"
            fill="currentColor"
            fillOpacity="0.92"
          />
          <circle cx="8" cy="10" r="1.5" fill="#f43f5e" />
          <circle cx="11.5" cy="7.2" r="1.5" fill="#f59e0b" />
          <circle cx="15.8" cy="8.5" r="1.5" fill="#3b82f6" />
          <circle cx="16.4" cy="13" r="1.5" fill="#10b981" />
          <circle cx="13.2" cy="16.5" r="1.3" fill="#db2777" fillOpacity="0.45" />
        </svg>
      );

    case 'mascot':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M5.2 9.5L4.4 4.2L9.2 6.8C10.1 6.5 11 6.4 12 6.4C13 6.4 13.9 6.5 14.8 6.8L19.6 4.2L18.8 9.5C19.8 10.7 20.4 12.2 20.4 13.8C20.4 17.8 16.8 20.2 12 20.2C7.2 20.2 3.6 17.8 3.6 13.8C3.6 12.2 4.2 10.7 5.2 9.5Z"
            fill="currentColor"
            fillOpacity="0.95"
          />
          <rect x="6.1" y="10.4" width="11.8" height="6.2" rx="3.1" fill="#1e1b4b" />
          <circle cx="9.4" cy="13.5" r="1.35" fill="#38bdf8" />
          <circle cx="14.6" cy="13.5" r="1.35" fill="#38bdf8" />
          <path d="M11.3 15.2H12.7" stroke="#c4b5fd" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );

    case 'music':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="10.5" cy="13" r="7.2" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="10.5" cy="13" r="2.3" fill="currentColor" />
          <path
            d="M14.5 13V5.4L20.5 4V11.2"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="19" cy="12" r="2" fill="currentColor" />
        </svg>
      );

    case 'notifications':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M11.5 4.2C8.4 4.2 6.2 6.5 6.2 9.8V13.4L4.4 16.2C4.1 16.7 4.4 17.3 5 17.3H18C18.6 17.3 18.9 16.7 18.6 16.2L16.8 13.4V9.8C16.8 6.5 14.6 4.2 11.5 4.2Z"
            fill="currentColor"
            fillOpacity="0.92"
          />
          <path d="M9.6 18.4C10 19.4 10.7 20 11.5 20C12.3 20 13 19.4 13.4 18.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="17.8" cy="6.4" r="3.1" fill="#fb7185" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );

    case 'widgets':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="3.5" width="7.8" height="7.8" rx="2.2" fill="currentColor" />
          <rect x="12.8" y="3.5" width="7.7" height="7.8" rx="2.2" fill="currentColor" fillOpacity="0.45" />
          <rect x="3.5" y="12.8" width="7.8" height="7.7" rx="2.2" fill="currentColor" fillOpacity="0.55" />
          <rect x="12.8" y="12.8" width="7.7" height="7.7" rx="2.2" fill="currentColor" fillOpacity="0.9" />
          <circle cx="16.65" cy="7.4" r="1.4" fill="currentColor" />
        </svg>
      );

    case 'ask':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M11 3L13.1 8.9L19 11L13.1 13.1L11 19L8.9 13.1L3 11L8.9 8.9L11 3Z"
            fill="currentColor"
          />
          <path
            d="M18.5 14.2L19.4 16.6L21.8 17.5L19.4 18.4L18.5 20.8L17.6 18.4L15.2 17.5L17.6 16.6L18.5 14.2Z"
            fill="currentColor"
            fillOpacity="0.85"
          />
          <circle cx="18.2" cy="5.8" r="1.3" fill="currentColor" fillOpacity="0.7" />
        </svg>
      );

    case 'todo':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="3.5" width="16" height="17" rx="3.2" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7.3 9.2L8.9 10.8L11.7 7.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="13.2" y="8.5" width="4.4" height="1.8" rx="0.9" fill="currentColor" />
          <path d="M7.3 14.8L8.9 16.4L11.7 13.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="13.2" y="14.1" width="4.4" height="1.8" rx="0.9" fill="currentColor" fillOpacity="0.75" />
        </svg>
      );

    case 'pomodoro':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M9.5 3H14.5M12 3V5.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="13" r="7.5" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.7" />
          <path d="M12 5.5A7.5 7.5 0 0 1 19.5 13H12V5.5Z" fill="currentColor" fillOpacity="0.55" />
          <path d="M12 9V13.2L15 15" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'water':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3.2C12 3.2 5.6 10.4 5.6 14.6C5.6 18.2 8.4 20.8 12 20.8C15.6 20.8 18.4 18.2 18.4 14.6C18.4 10.4 12 3.2 12 3.2Z"
            fill="currentColor"
            fillOpacity="0.92"
          />
          <path
            d="M9.4 15.2C9.4 16.7 10.5 17.8 12 18"
            stroke="#0284c7"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M14.3 12C15 13.1 15.4 14.2 15.2 15.4"
            stroke="#38bdf8"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'shelf':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="4" width="12" height="8" rx="1.8" fill="currentColor" fillOpacity="0.48" />
          <rect x="7.8" y="6.5" width="8.4" height="1.5" rx="0.75" fill="currentColor" />
          <path
            d="M3.5 12.2H7.6L9.1 14.5H14.9L16.4 12.2H20.5V17.6C20.5 19.1 19.3 20.3 17.8 20.3H6.2C4.7 20.3 3.5 19.1 3.5 17.6V12.2Z"
            fill="currentColor"
            fillOpacity="0.95"
          />
        </svg>
      );

    case 'hud':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="5" width="18" height="6.2" rx="3.1" fill="currentColor" />
          <circle cx="6.8" cy="8.1" r="1.4" fill="#0f766e" />
          <rect x="9.8" y="7.2" width="7.6" height="1.8" rx="0.9" fill="#0f766e" fillOpacity="0.6" />
          <path
            d="M4.5 16.8V15.2M8.2 18V14M12 19V13M15.8 18V14M19.5 16.8V15.2"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'about':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="12" cy="8.2" r="1.35" fill="currentColor" />
          <path d="M12 11.4V16.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
};

export const PageIconSvg: React.FC<{
  id: PageId;
  className?: string;
  color?: string;
}> = ({ id, className = 'w-3.5 h-3.5', color }) => {
  const style = color ? { color } : undefined;
  switch (id) {
    case 'music':
      return (
        <span style={style} className="inline-flex items-center justify-center">
          <SectionIconSvg id="music" className={className} />
        </span>
      );
    case 'pomo':
      return (
        <span style={style} className="inline-flex items-center justify-center">
          <SectionIconSvg id="pomodoro" className={className} />
        </span>
      );
    case 'water':
      return (
        <span style={style} className="inline-flex items-center justify-center">
          <SectionIconSvg id="water" className={className} />
        </span>
      );
    case 'shelf':
      return (
        <span style={style} className="inline-flex items-center justify-center">
          <SectionIconSvg id="shelf" className={className} />
        </span>
      );
    case 'tasks':
      return (
        <span style={style} className="inline-flex items-center justify-center">
          <SectionIconSvg id="todo" className={className} />
        </span>
      );
    case 'status':
      return (
        <span style={style} className="inline-flex items-center justify-center">
          <SectionIconSvg id="widgets" className={className} />
        </span>
      );
    case 'chat':
      return (
        <span style={style} className="inline-flex items-center justify-center">
          <SectionIconSvg id="ask" className={className} />
        </span>
      );
    case 'rest':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} style={style} aria-hidden="true">
          <path
            d="M15.2 4.3C10.9 4.8 7.5 8.5 7.5 13C7.5 17.8 11.4 21.3 16 20.5C17.8 20.2 19.3 19.3 20.4 18C18.7 18.6 16.7 18.4 15.1 17.4C12.3 15.6 11.4 11.9 13.1 9C14 7.4 15.5 6.3 17.2 5.9C16.6 5.2 15.9 4.7 15.2 4.3Z"
            fill="currentColor"
          />
          <circle cx="18" cy="7.5" r="1.2" fill="currentColor" fillOpacity="0.8" />
          <circle cx="20" cy="11.2" r="0.9" fill="currentColor" fillOpacity="0.65" />
        </svg>
      );
    case 'today':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} style={style} aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.6" />
          <path d="M3.5 9.8H20.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M8 3.2V6.4M16 3.2V6.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="7" y="12.5" width="3.6" height="3.6" rx="1" fill="currentColor" />
          <rect x="12.8" y="12.5" width="4.2" height="1.6" rx="0.8" fill="currentColor" fillOpacity="0.7" />
          <rect x="12.8" y="15.2" width="3" height="1.4" rx="0.7" fill="currentColor" fillOpacity="0.5" />
        </svg>
      );
  }
};
