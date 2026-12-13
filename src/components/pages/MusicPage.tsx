import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Disc3,
  Loader2,
  Minus,
  Music,
  Pin,
  PinOff,
  Plus,
} from 'lucide-react';
import { TrackItem } from '../../types/aenzoria';
import { SmtcCapabilities, SmtcSessionSummary } from '../../types/electron';
import { LyricsSyncData } from '../../hooks/useLyricsSync';
import { DominantColors } from '../../utils/colorExtract';
import { AudioVisualizer } from '../AudioVisualizer';
import { RingProgress } from '../RingProgress';

export interface MusicHeaderProps {
  showRing?: boolean;
  ringValue?: number;
  ringColor?: string;
  showClock?: boolean;
  dateLabel?: string;
  clock?: string;
  showMascot?: boolean;
  mascotNode?: React.ReactNode;
  listening?: boolean;
  pinnedOpen?: boolean;
  onOpenChat?: () => void;
  onMicClick?: () => void;
  onOpenSettings?: () => void;
  onTogglePin?: () => void;
}

interface MusicPageProps {
  tracks: TrackItem[];
  activeTrack: TrackItem | null;
  lastTrack?: TrackItem | null;
  currentIndex: number;
  playing: boolean;
  positionSec: number;
  durationSec: number;
  shuffle?: boolean;
  repeat?: boolean;
  capabilities?: SmtcCapabilities;
  volume: number;
  muted?: boolean;
  lyricsOn: boolean;
  lyricsOffset?: number;
  lyricsData: LyricsSyncData;
  ambientColors: DominantColors;
  spotifyConnected?: boolean;
  spotifySdkReady?: boolean;
  spotifyBusy?: boolean;
  smtcSpotifyActive?: boolean;
  smtcChromeActive?: boolean;
  smtcSourceLabel?: string;
  smtcSessions?: SmtcSessionSummary[];
  activeSmtcSessionId?: string;
  spotifyDeviceName?: string | null;
  spotifyNotice?: string | null;
  spotifySuccessBanner?: string | null;
  onDismissSpotifyBanner?: () => void;
  onTogglePlay: () => void;
  onResumeLastTrack?: () => Promise<void> | void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute?: () => void;
  onToggleShuffle?: () => void;
  onToggleRepeat?: () => void;
  onToggleLyricsPanel: () => void;
  onChangeLyricsOffset?: (nextOffset: number) => void;
  onSelectSmtcSession?: (appId: string) => void;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  onConnectSpotify?: () => void;
  onPlaySpotifyUri?: (uri: string) => Promise<void> | void;
  onOpenSpotify?: (uri?: string) => void;
  onSyncSpotifyDevice?: (
    target: 'notch' | 'desktop'
  ) => Promise<{ ok: boolean; deviceName?: string; message: string }>;
  headerProps?: MusicHeaderProps;
}

const PLACEHOLDER_META = new Set([
  'windows media',
  'google chrome',
  'biblioteca local',
  'spotify desktop',
  'spotify desktop pc',
  'reproductor pc',
  'archivo local',
]);

function fmtTime2(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

const SpotifyGlyph: React.FC<{ className?: string }> = ({ className = 'w-2.5 h-2.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm4.59 14.42a.62.62 0 0 1-.86.2c-2.35-1.44-5.32-1.76-8.81-.96a.62.62 0 0 1-.28-1.22c3.82-.87 7.1-.5 9.75 1.12a.62.62 0 0 1 .2.86zm1.22-2.73a.78.78 0 0 1-1.07.26c-2.69-1.65-6.79-2.13-9.97-1.17a.78.78 0 1 1-.45-1.5c3.64-1.1 8.16-.57 11.24 1.32a.78.78 0 0 1 .25 1.09zm.11-2.84c-3.23-1.92-8.56-2.1-11.64-1.16a.94.94 0 1 1-.55-1.79c3.54-1.08 9.43-.87 13.15 1.34a.94.94 0 0 1-.96 1.61z" />
  </svg>
);

const YoutubeMusicGlyph: React.FC<{ className?: string }> = ({ className = 'w-2.5 h-2.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 16.5a6.5 6.5 0 1 1 6.5-6.5 6.51 6.51 0 0 1-6.5 6.5zm-2-9.5v6l5.2-3-5.2-3z" />
  </svg>
);

/* Apple Music / Nusa minimal transport glyphs matching reference image */
const LyricsQuotesGlyph: React.FC<{ className?: string }> = ({ className = 'w-[17px] h-[17px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M7.2 4.5h9.6A3.2 3.2 0 0 1 20 7.7v6.6a3.2 3.2 0 0 1-3.2 3.2h-4.6l-3.4 2.75c-.45.36-1.1.04-1.1-.54V17.5H7.2A3.2 3.2 0 0 1 4 14.3V7.7a3.2 3.2 0 0 1 3.2-3.2Z"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path
      d="M9.4 9.5a1.05 1.05 0 1 1 0 2.1c.1 1.05-.45 1.7-1.15 2.05m5.45-4.15a1.05 1.05 0 1 1 0 2.1c.1 1.05-.45 1.7-1.15 2.05"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="9.45" cy="10.4" r="1.05" fill="currentColor" />
    <circle cx="13.75" cy="10.4" r="1.05" fill="currentColor" />
  </svg>
);

const PrevSolidGlyph: React.FC<{ className?: string }> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M11.6 18.2a1.1 1.1 0 0 1-1.78.87L2.6 13.06a1.35 1.35 0 0 1 0-2.12l7.22-6.01A1.1 1.1 0 0 1 11.6 5.8v12.4Zm9.6 0a1.1 1.1 0 0 1-1.78.87l-7.22-6.01a1.35 1.35 0 0 1 0-2.12l7.22-6.01A1.1 1.1 0 0 1 21.2 5.8v12.4Z" />
  </svg>
);

const NextSolidGlyph: React.FC<{ className?: string }> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12.4 5.8a1.1 1.1 0 0 1 1.78-.87l7.22 6.01a1.35 1.35 0 0 1 0 2.12l-7.22 6.01a1.1 1.1 0 0 1-1.78-.87V5.8Zm-9.6 0a1.1 1.1 0 0 1 1.78-.87l7.22 6.01a1.35 1.35 0 0 1 0 2.12l-7.22 6.01a1.1 1.1 0 0 1-1.78-.87V5.8Z" />
  </svg>
);

const PlaySolidGlyph: React.FC<{ className?: string }> = ({ className = 'w-[17px] h-[17px]' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M6.8 4.9a1.3 1.3 0 0 1 1.98-1.1l10.65 6.8a1.65 1.65 0 0 1 0 2.8L8.78 20.2A1.3 1.3 0 0 1 6.8 19.1V4.9Z" />
  </svg>
);

const PauseSolidGlyph: React.FC<{ className?: string }> = ({ className = 'w-[17px] h-[17px]' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="6" y="4.5" width="4.4" height="15" rx="1.6" />
    <rect x="13.6" y="4.5" width="4.4" height="15" rx="1.6" />
  </svg>
);

const SpeakerSolidGlyph: React.FC<{
  level: number;
  muted: boolean;
  className?: string;
}> = ({ level, muted, className = 'w-[16px] h-[16px]' }) => {
  const isMuted = muted || level <= 0;
  const showSecondArc = !isMuted && level >= 55;
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M11.1 5.3a.95.95 0 0 0-1.57-.72L5.55 8.1H3.2A1.4 1.4 0 0 0 1.8 9.5v5a1.4 1.4 0 0 0 1.4 1.4h2.35l3.98 3.52a.95.95 0 0 0 1.57-.72V5.3Z"
        fill="currentColor"
      />
      {isMuted ? (
        <path
          d="m16 9.5 4.2 5m0-5-4.2 5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <>
          <path
            d="M14.7 9.1a4.2 4.2 0 0 1 0 5.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {showSecondArc && (
            <path
              d="M17.6 6.7a7.5 7.5 0 0 1 0 10.6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}
        </>
      )}
    </svg>
  );
};

export const MusicPage: React.FC<MusicPageProps> = React.memo(({
  tracks,
  activeTrack,
  currentIndex,
  playing,
  positionSec,
  durationSec,
  capabilities,
  volume,
  muted = false,
  lyricsOn,
  lyricsOffset = 0.3,
  lyricsData,
  ambientColors,
  smtcSpotifyActive = false,
  smtcChromeActive = false,
  smtcSourceLabel = '',
  smtcSessions = [],
  activeSmtcSessionId = '',
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleLyricsPanel,
  onChangeLyricsOffset,
  onSelectSmtcSession,
  headerProps,
}) => {
  const track = activeTrack || tracks[currentIndex] || tracks[0] || null;
  const hasTrack = Boolean(track?.title);

  const lyricsScrollRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLParagraphElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const scrubberThumbRef = useRef<HTMLSpanElement | null>(null);
  const elapsedTextRef = useRef<HTMLSpanElement | null>(null);
  const remainingTextRef = useRef<HTMLSpanElement | null>(null);
  const seekBarRef = useRef<HTMLDivElement | null>(null);
  const progressAnchorRef = useRef<{ pos: number; ts: number }>({
    pos: positionSec,
    ts: typeof performance !== 'undefined' ? performance.now() : 0,
  });

  const [scrubSec, setScrubSec] = useState<number | null>(null);
  const [hoverSeek, setHoverSeek] = useState<{ sec: number; pct: number } | null>(null);
  const [volHovered, setVolHovered] = useState(false);
  const [volSliding, setVolSliding] = useState(false);
  const [trackSwipeX, setTrackSwipeX] = useState(0);
  const [artworkBroken, setArtworkBroken] = useState(false);

  const trackSwipeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    swiping: boolean;
  } | null>(null);

  const sourceSwipeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    swiping: boolean;
  } | null>(null);
  const sourceSwipeDidSwipeRef = useRef(false);

  useEffect(() => {
    setScrubSec(null);
    setHoverSeek(null);
    setArtworkBroken(false);
  }, [track?.id, track?.title, track?.artworkUrl]);

  useEffect(() => {
    progressAnchorRef.current = {
      pos: positionSec,
      ts: performance.now(),
    };
  }, [positionSec, track?.id, track?.title]);

  const hasKnownDuration = hasTrack && durationSec > 0;
  const canPlayPause = hasTrack && (capabilities?.canPlayPause ?? true);
  const canPrev = hasTrack && (capabilities?.canPrev ?? true);
  const canNext = hasTrack && (capabilities?.canNext ?? true);
  const canSeek = hasKnownDuration && (capabilities?.canSeek ?? true);

  // Smooth 60 FPS GPU-composited progress bar + synchronized elapsed/remaining counters
  useEffect(() => {
    const el = progressFillRef.current;
    if (!hasTrack || !playing || scrubSec !== null) return;
    let rafId = 0;
    let lastWholeSec = -1;
    const step = (now: number) => {
      const anchor = progressAnchorRef.current;
      const elapsedDelta = Math.max(0, (now - anchor.ts) / 1000);
      const rawPos = Math.max(0, anchor.pos + elapsedDelta);
      const livePos = durationSec > 0 ? Math.min(durationSec, rawPos) : rawPos;

      if (durationSec > 0) {
        const ratio = Math.min(1, Math.max(0, livePos / durationSec));
        if (el) {
          el.style.transform = `scaleX(${ratio.toFixed(5)})`;
        }
        if (scrubberThumbRef.current) {
          scrubberThumbRef.current.style.left = `${(ratio * 100).toFixed(3)}%`;
        }
      }

      const wholeSec = Math.floor(livePos);
      if (wholeSec !== lastWholeSec) {
        lastWholeSec = wholeSec;
        if (elapsedTextRef.current) {
          elapsedTextRef.current.textContent = fmtTime2(livePos);
        }
        if (remainingTextRef.current && durationSec > 0) {
          remainingTextRef.current.textContent = `-${fmtTime2(Math.max(0, durationSec - livePos))}`;
        }
      }

      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [durationSec, hasTrack, playing, scrubSec]);

  useEffect(() => {
    if (lyricsScrollRef.current) {
      lyricsScrollRef.current.scrollTop = 0;
    }
  }, [track?.title, track?.artist, lyricsOn]);

  // Smoothly auto-center active karaoke line inside the Lyrics panel
  useEffect(() => {
    const container = lyricsScrollRef.current;
    const activeEl = activeLineRef.current;
    if (
      !lyricsOn ||
      lyricsData.lrcLines.length === 0 ||
      lyricsData.activeIndex < 0 ||
      !container ||
      !activeEl
    ) {
      return;
    }
    const targetTop =
      activeEl.offsetTop -
      container.clientHeight / 2 +
      activeEl.clientHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  }, [lyricsData.activeIndex, lyricsData.lrcLines.length, lyricsOn]);

  const accentPrimary = hasTrack
    ? ambientColors.primary || track?.coverColor || '#22c55e'
    : '#71717a';
  const accentSecondary = hasTrack
    ? ambientColors.secondary || '#3a7ad0'
    : '#52525b';

  const effectivePosSec = hasTrack
    ? scrubSec !== null
      ? scrubSec
      : positionSec
    : 0;
  const progressPct = hasKnownDuration
    ? Math.min(100, Math.max(0, (effectivePosSec / durationSec) * 100))
    : 0;
  const remainingSec = hasKnownDuration
    ? Math.max(0, durationSec - effectivePosSec)
    : 0;
  const displayVol = muted ? 0 : Math.max(0, Math.min(100, volume));
  const scrubberExpanded = canSeek && (scrubSec !== null || hoverSeek !== null);

  const tooltipSec =
    scrubSec !== null
      ? scrubSec
      : hoverSeek !== null
      ? hoverSeek.sec
      : null;
  const tooltipPct =
    scrubSec !== null
      ? progressPct
      : hoverSeek !== null
      ? hoverSeek.pct
      : progressPct;

  const sourceDisplayLabel = smtcSpotifyActive
    ? 'Spotify'
    : smtcChromeActive
    ? 'Chrome'
    : smtcSourceLabel || (track?.source === 'local' ? 'Archivo local' : '');

  const handleSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSeek || !seekBarRef.current) return;
    const rect = seekBarRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverSeek({
      sec: ratio * durationSec,
      pct: ratio * 100,
    });
  };

  const adjustOffset = (delta: number) => {
    if (!onChangeLyricsOffset) return;
    const next = Math.max(-5, Math.min(5, Math.round((lyricsOffset + delta) * 10) / 10));
    onChangeLyricsOffset(next);
  };

  const formattedOffset =
    lyricsOffset === 0
      ? '0.0s'
      : `${lyricsOffset > 0 ? '+' : ''}${lyricsOffset.toFixed(1)}s`;

  const handlePrimaryPlayPause = () => {
    if (!canPlayPause) return;
    onTogglePlay();
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasTrack) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement)?.closest('button, input')) return;
    trackSwipeRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      swiping: false,
    };
  };

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const cur = trackSwipeRef.current;
    if (!cur || cur.pointerId !== e.pointerId) return;
    const dx = e.clientX - cur.startX;
    const dy = e.clientY - cur.startY;
    if (!cur.swiping && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      cur.swiping = true;
    }
    if (cur.swiping) {
      e.stopPropagation();
      setTrackSwipeX(Math.max(-34, Math.min(34, dx * 0.45)));
    }
  };

  const handleTrackPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const cur = trackSwipeRef.current;
    if (!cur || cur.pointerId !== e.pointerId) return;
    const dx = e.clientX - cur.startX;
    const dy = e.clientY - cur.startY;
    const wasSwiping = cur.swiping;
    trackSwipeRef.current = null;
    setTrackSwipeX(0);
    if (wasSwiping || (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2)) {
      e.stopPropagation();
      if (dx < 0 && canNext) onNext();
      else if (dx > 0 && canPrev) onPrev();
    }
  };

  const renderSourceCornerBadge = () => {
    if (!hasTrack) return null;
    if (smtcSpotifyActive) {
      return (
        <span
          title="Spotify"
          className="absolute -bottom-1 -right-1 w-[17px] h-[17px] rounded-full bg-[#1db954] text-black flex items-center justify-center ring-2 ring-[#0a0a0d] shadow-md"
        >
          <SpotifyGlyph className="w-2.5 h-2.5" />
        </span>
      );
    }
    if (smtcChromeActive) {
      return (
        <span
          title="Chrome"
          className="absolute -bottom-1 -right-1 w-[17px] h-[17px] rounded-full bg-[#18181f] text-zinc-100 flex items-center justify-center ring-2 ring-[#0a0a0d] border border-white/15 shadow-md"
        >
          <YoutubeMusicGlyph className="w-2.5 h-2.5" />
        </span>
      );
    }
    if (!sourceDisplayLabel) return null;
    return (
      <span
        title={sourceDisplayLabel}
        className="absolute -bottom-1 -right-1 w-[17px] h-[17px] rounded-full bg-[#18181f] text-zinc-200 flex items-center justify-center ring-2 ring-[#0a0a0d] border border-white/15 shadow-md"
      >
        <Disc3 className="w-2.5 h-2.5" strokeWidth={1.85} />
      </span>
    );
  };

  const cleanArtist =
    track?.artist && !PLACEHOLDER_META.has(track.artist.trim().toLowerCase())
      ? track.artist.trim()
      : '';
  const cleanAlbum =
    track?.album && !PLACEHOLDER_META.has(track.album.trim().toLowerCase())
      ? track.album.trim()
      : '';
  const albumSubtitle = hasTrack
    ? [cleanArtist, cleanAlbum].filter(Boolean).join(' · ')
    : '';

  const liveSessions = smtcSessions.slice(0, 6);
  const resolvedSourceIndex = liveSessions.findIndex(
    (sess) =>
      sess.id === activeSmtcSessionId ||
      (!activeSmtcSessionId && sess.label === sourceDisplayLabel)
  );
  const activeSourceIdx = resolvedSourceIndex >= 0 ? resolvedSourceIndex : 0;
  const hasMultipleSources = liveSessions.length > 1;

  const switchSourceByStep = (delta: 1 | -1) => {
    if (!hasMultipleSources || !onSelectSmtcSession) return;
    const nextIdx =
      (activeSourceIdx + delta + liveSessions.length) % liveSessions.length;
    const nextSess = liveSessions[nextIdx];
    if (nextSess) {
      onSelectSmtcSession(nextSess.id);
    }
  };

  const handleSourcePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    sourceSwipeDidSwipeRef.current = false;
    if (!hasMultipleSources) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    sourceSwipeRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      swiping: false,
    };
  };

  const handleSourcePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const cur = sourceSwipeRef.current;
    if (!cur || cur.pointerId !== e.pointerId) return;
    const dx = e.clientX - cur.startX;
    const dy = e.clientY - cur.startY;
    if (!cur.swiping && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      cur.swiping = true;
      sourceSwipeDidSwipeRef.current = true;
    }
    if (cur.swiping) {
      e.stopPropagation();
    }
  };

  const handleSourcePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const cur = sourceSwipeRef.current;
    if (!cur || cur.pointerId !== e.pointerId) return;
    const dx = e.clientX - cur.startX;
    const dy = e.clientY - cur.startY;
    sourceSwipeRef.current = null;
    if (Math.abs(dx) >= 18 && Math.abs(dx) > Math.abs(dy)) {
      e.stopPropagation();
      sourceSwipeDidSwipeRef.current = true;
      switchSourceByStep(dx < 0 ? 1 : -1);
      window.setTimeout(() => {
        sourceSwipeDidSwipeRef.current = false;
      }, 120);
    }
  };

  const playerControlsColumn = (
    <div
      className={`h-full min-h-0 flex flex-col justify-between relative z-10 ${
        lyricsOn ? 'w-[260px] shrink-0 py-0.5 px-0.5' : 'w-full py-0.5 px-1'
      }`}
    >
      {/* Upper Section: Square Cover Art + Source Dots on Left, Ring/Date/Time + Visualizer/Pin + Title/Subtitle on Right */}
      <div
        className={`flex items-start min-w-0 ${
          lyricsOn ? 'gap-2.5' : 'gap-3'
        }`}
      >
        {/* Left: Square Rounded Album Artwork + Interactive Source Switcher Dots Below */}
        <div className="shrink-0 flex flex-col items-center">
          <div
            onPointerDown={handleTrackPointerDown}
            onPointerMove={handleTrackPointerMove}
            onPointerUp={handleTrackPointerEnd}
            onPointerCancel={handleTrackPointerEnd}
            title={
              hasTrack
                ? 'Desliza a la izquierda o derecha para cambiar de canción'
                : undefined
            }
            style={{
              transform:
                trackSwipeX !== 0
                  ? `translate3d(${trackSwipeX}px, 0, 0)`
                  : undefined,
              transition:
                trackSwipeX === 0
                  ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'none',
              touchAction: 'pan-y',
            }}
            className={`relative shrink-0 ${
              hasTrack ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          >
            {hasTrack && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-1.5 rounded-[18px] blur-md transition-opacity duration-500 ${
                  playing ? 'music-ambient-glow opacity-55' : 'opacity-18'
                }`}
                style={{
                  background: `radial-gradient(circle at 35% 35%, ${accentPrimary}, ${accentSecondary} 75%, transparent)`,
                }}
              />
            )}

            {hasTrack ? (
              <motion.div
                animate={{ scale: playing ? 1.02 : 0.985 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className={`relative overflow-hidden bg-[#1c1c1e] flex items-center justify-center ${
                  lyricsOn
                    ? 'w-[56px] h-[56px] rounded-[13px]'
                    : 'w-[64px] h-[64px] rounded-[15px]'
                }`}
                style={{
                  boxShadow: playing
                    ? `0 10px 22px -6px ${accentPrimary}90, inset 0 1px 0 rgba(255,255,255,0.34), 0 0 0 1px ${accentPrimary}55`
                    : '0 6px 14px -4px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255,255,255,0.22), 0 0 0 1px rgba(255, 255, 255, 0.16)',
                }}
              >
                {track?.artworkUrl && !artworkBroken ? (
                  <img
                    src={track.artworkUrl}
                    alt={track.title}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setArtworkBroken(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{
                      background: `linear-gradient(135deg, ${accentPrimary}44 0%, ${accentSecondary}36 100%)`,
                    }}
                  >
                    <Music
                      className={
                        lyricsOn
                          ? 'w-5 h-5 text-white/85'
                          : 'w-6 h-6 text-white/85'
                      }
                      strokeWidth={1.75}
                    />
                  </div>
                )}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[inherit]"
                  style={{
                    background:
                      'linear-gradient(155deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 42%)',
                  }}
                />
              </motion.div>
            ) : (
              <div
                className={`ios27-glass-card relative flex items-center justify-center ${
                  lyricsOn
                    ? 'w-[56px] h-[56px] rounded-[13px]'
                    : 'w-[64px] h-[64px] rounded-[15px]'
                }`}
              >
                <Music
                  className={
                    lyricsOn
                      ? 'w-5 h-5 text-white/45'
                      : 'w-6 h-6 text-white/45'
                  }
                  strokeWidth={1.85}
                />
              </div>
            )}

            {hasTrack && renderSourceCornerBadge()}
          </div>

          {/* Interactive Audio Source Dots Centered Directly Below Album Artwork */}
          <div
            onPointerDown={handleSourcePointerDown}
            onPointerMove={handleSourcePointerMove}
            onPointerUp={handleSourcePointerEnd}
            onPointerCancel={() => {
              sourceSwipeRef.current = null;
            }}
            style={{ touchAction: 'pan-y' }}
            role={liveSessions.length > 0 ? 'tablist' : undefined}
            aria-label={liveSessions.length > 0 ? 'Fuentes de audio activas' : undefined}
            className="mt-1 min-h-[10px] flex items-center justify-center gap-0.5 select-none"
          >
            {liveSessions.length > 0 && hasMultipleSources && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  switchSourceByStep(-1);
                }}
                aria-label="Fuente anterior"
                title="Fuente anterior"
                className="w-3 h-3 rounded-full flex items-center justify-center text-zinc-500 hover:text-white transition-colors cursor-pointer bg-transparent"
              >
                <ChevronLeft className="w-2.5 h-2.5" strokeWidth={2.2} />
              </button>
            )}
            {liveSessions.map((sess, idx) => {
              const isSelected = idx === activeSourceIdx;
              return (
                <button
                  key={sess.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`Controlar ${sess.label}`}
                  title={`${sess.label}${sess.title ? ` · ${sess.title}` : ''}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (sourceSwipeDidSwipeRef.current) return;
                    onSelectSmtcSession?.(sess.id);
                  }}
                  className="p-0.5 flex items-center justify-center cursor-pointer bg-transparent"
                >
                  <span
                    className={`block rounded-full transition-all duration-200 ${
                      isSelected
                        ? hasMultipleSources
                          ? 'w-2.5 h-[3.5px] bg-[#7c5cff]'
                          : 'w-[4.5px] h-[4.5px] bg-white/90'
                        : 'w-[3.5px] h-[3.5px] bg-white/35 hover:bg-white/70'
                    }`}
                  />
                </button>
              );
            })}
            {liveSessions.length > 0 && hasMultipleSources && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  switchSourceByStep(1);
                }}
                aria-label="Siguiente fuente"
                title="Siguiente fuente"
                className="w-3 h-3 rounded-full flex items-center justify-center text-zinc-500 hover:text-white transition-colors cursor-pointer bg-transparent"
              >
                <ChevronRight className="w-2.5 h-2.5" strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>

        {/* Right Info Column: Ring + Date/Time + Visualizer/Pin on Top, Clean Title/Subtitle Below */}
        <div
          className={`min-w-0 flex-1 flex flex-col justify-start ${
            lyricsOn ? 'min-h-[56px] gap-1.5 pt-0.5' : 'min-h-[64px] gap-2 pt-0.5'
          }`}
        >
          {/* Top Line: Ring + Date + Bold Time on Left, Visualizer + Subtle Pin on Right */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              {headerProps?.showRing && (
                <RingProgress
                  value={headerProps.ringValue ?? 100}
                  size={lyricsOn ? 14 : 15}
                  strokeWidth={2.3}
                  color={headerProps.ringColor || '#22c55e'}
                />
              )}
              {headerProps?.showClock && (
                <div className="flex items-baseline gap-1.5 min-w-0 overflow-hidden">
                  <span
                    className={`font-normal text-zinc-200 truncate min-w-0 ${
                      lyricsOn ? 'text-[11px]' : 'text-[12px]'
                    }`}
                  >
                    {headerProps.dateLabel}
                  </span>
                  <span
                    className={`font-display font-bold text-white tabular-nums shrink-0 ${
                      lyricsOn ? 'text-[11.5px]' : 'text-[12.5px]'
                    }`}
                  >
                    {headerProps.clock}
                  </span>
                </div>
              )}
            </div>

            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5 shrink-0"
            >
              <AudioVisualizer
                isPlaying={hasTrack && playing}
                color={hasTrack ? accentPrimary : '#ffffff'}
                secondaryColor={hasTrack ? accentSecondary : '#ffffff'}
                volume={volume}
                muted={muted}
                size="header"
                tintMode={hasTrack ? 'album' : 'white'}
              />
              {headerProps?.onTogglePin && (
                <button
                  type="button"
                  onClick={headerProps.onTogglePin}
                  aria-pressed={headerProps.pinnedOpen}
                  aria-label={
                    headerProps.pinnedOpen ? 'Desfijar notch' : 'Fijar notch abierto'
                  }
                  title={
                    headerProps.pinnedOpen
                      ? 'Notch fijado abierto (clic para desfijar)'
                      : 'Fijar notch abierto'
                  }
                  className={`w-[19px] h-[19px] rounded-full border flex items-center justify-center transition-all cursor-pointer ${
                    headerProps.pinnedOpen
                      ? 'bg-[#0A84FF]/30 border-[#64D2FF]/65 text-[#64D2FF] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_10px_rgba(10,132,255,0.45)] opacity-100'
                      : 'border-white/[0.1] bg-white/[0.06] text-white/55 opacity-75 hover:opacity-100 hover:text-white hover:bg-white/[0.14]'
                  }`}
                >
                  {headerProps.pinnedOpen ? (
                    <Pin className="w-[10.5px] h-[10.5px]" strokeWidth={1.9} />
                  ) : (
                    <PinOff className="w-[10.5px] h-[10.5px]" strokeWidth={1.9} />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Clean Full-Width Song Title + Subtitle */}
          <div className="min-w-0 w-full">
            <div
              onPointerDown={handleTrackPointerDown}
              onPointerMove={handleTrackPointerMove}
              onPointerUp={handleTrackPointerEnd}
              onPointerCancel={handleTrackPointerEnd}
              className={`font-display font-bold truncate leading-tight tracking-tight ${
                lyricsOn ? 'text-[14px]' : 'text-[15px]'
              } ${hasTrack ? 'text-white' : 'text-white'}`}
            >
              {hasTrack ? track?.title : 'Sin reproducción'}
            </div>

            {(hasTrack || liveSessions.length > 0) && (
              <div
                className={`truncate leading-snug mt-0.5 ${
                  lyricsOn ? 'text-[10.5px]' : 'text-[11px]'
                } ${hasTrack ? 'text-zinc-300/85' : 'text-zinc-500'}`}
              >
                {hasTrack
                  ? albumSubtitle || sourceDisplayLabel || 'Audio en reproducción'
                  : `${sourceDisplayLabel || 'Audio'} en pausa`}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Middle Row: Elapsed Time · Rounded Progress Scrubber · Remaining Time */}
      <div className="flex items-center gap-2 px-0.5">
        <span
          ref={elapsedTextRef}
          className={`font-mono-tabular shrink-0 ${
            lyricsOn ? 'text-[10.5px] w-7' : 'text-[11px] w-8'
          } ${hasTrack ? 'text-zinc-300' : 'text-[#6e6e73]'}`}
        >
          {fmtTime2(effectivePosSec)}
        </span>
        <div
          ref={seekBarRef}
          role="slider"
          tabIndex={canSeek ? 0 : -1}
          aria-label="Progreso de reproducción"
          aria-disabled={!canSeek}
          aria-valuemin={0}
          aria-valuemax={Math.round(Math.max(1, durationSec))}
          aria-valuenow={Math.round(Math.min(effectivePosSec, durationSec || 1))}
          onPointerDown={(e) => {
            if (!canSeek) return;
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
            setScrubSec(ratio * durationSec);
          }}
          onPointerMove={(e) => {
            handleSeekPointerMove(e);
            if (!canSeek || scrubSec === null) return;
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
            setScrubSec(ratio * durationSec);
          }}
          onPointerUp={(e) => {
            if (!canSeek || scrubSec === null) return;
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
            const target = ratio * durationSec;
            progressAnchorRef.current = {
              pos: target,
              ts: performance.now(),
            };
            setScrubSec(null);
            onSeek(target);
          }}
          onPointerCancel={() => setScrubSec(null)}
          onPointerLeave={() => setHoverSeek(null)}
          onKeyDown={(e) => {
            if (!canSeek) return;
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onSeek(Math.max(0, effectivePosSec - 5));
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              onSeek(Math.min(durationSec, effectivePosSec + 5));
            }
          }}
          className={`touch-slider group relative flex-1 min-h-[16px] flex items-center min-w-0 ${
            canSeek ? 'cursor-pointer' : 'cursor-default'
          }`}
        >
          {canSeek && tooltipSec !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-4 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded-md bg-[#0b0d14]/95 border border-white/18 text-[9.5px] font-mono-tabular font-semibold text-white whitespace-nowrap shadow-md"
              style={{ left: `${Math.max(8, Math.min(92, tooltipPct))}%` }}
            >
              {fmtTime2(tooltipSec)}
            </div>
          )}

          <div
            className={`w-full rounded-full bg-white/[0.16] border border-white/[0.08] overflow-hidden transition-[height] duration-150 ${
              scrubberExpanded ? 'h-[7.5px]' : 'h-[6px]'
            }`}
            style={{
              boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.45)',
            }}
          >
            <div
              ref={progressFillRef}
              className={`w-full h-full rounded-full origin-left ${
                hasTrack && playing && scrubSec === null
                  ? 'will-change-transform'
                  : 'transition-transform duration-150 ease-linear'
              }`}
              style={{
                transform: `scaleX(${Math.max(0, Math.min(1, progressPct / 100))})`,
                background:
                  hasTrack && (playing || scrubSec !== null)
                    ? 'linear-gradient(90deg, rgba(255,255,255,0.92), #ffffff)'
                    : 'rgba(255,255,255,0.48)',
                boxShadow:
                  hasTrack && playing
                    ? '0 0 10px rgba(255,255,255,0.45)'
                    : undefined,
              }}
            />
          </div>

          {canSeek && (
            <span
              ref={scrubberThumbRef}
              aria-hidden="true"
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white pointer-events-none transition-opacity duration-150 ${
                scrubSec !== null
                  ? 'opacity-100 scale-110'
                  : 'opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100'
              }`}
              style={{
                left: `${progressPct}%`,
                boxShadow: '0 0 10px rgba(255, 255, 255, 0.9), 0 1px 4px rgba(0,0,0,0.5)',
              }}
            />
          )}
        </div>
        <span
          ref={remainingTextRef}
          className={`font-mono-tabular text-right shrink-0 ${
            lyricsOn ? 'text-[10.5px] w-8' : 'text-[11px] w-9'
          } ${hasTrack ? 'text-zinc-300' : 'text-[#6e6e73]'}`}
        >
          {hasTrack && !hasKnownDuration ? '--:--' : `-${fmtTime2(remainingSec)}`}
        </span>
      </div>

      {/* Bottom Control Row: ([Lyrics] — [◀◀  ▶  ▶▶] — [Pill Volume + Speaker]) */}
      <div
        className={
          lyricsOn
            ? 'flex items-center justify-between gap-1.5 px-0.5 h-[30px]'
            : 'grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-0.5 h-[30px]'
        }
      >
        {/* Left: Liquid Glass Synced Lyrics Toggle */}
        <motion.button
          type="button"
          onClick={onToggleLyricsPanel}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 520, damping: 24 }}
          title="Letras sincronizadas"
          aria-label="Letras"
          aria-pressed={lyricsOn}
          className={`relative justify-self-start rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 w-[28px] h-[28px] border ${
            lyricsOn
              ? 'text-white bg-white/[0.18] border-white/[0.28] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_12px_rgba(0,0,0,0.4)]'
              : 'ios27-glass-control text-white/70 hover:text-white'
          }`}
        >
          <LyricsQuotesGlyph className="w-[15px] h-[15px]" />
          {lyricsOn && (
            <span
              aria-hidden="true"
              className="absolute bottom-0.5 w-1 h-1 rounded-full"
              style={{ backgroundColor: hasTrack ? accentPrimary : '#ffffff' }}
            />
          )}
        </motion.button>

        {/* Center: iOS 27 Liquid Glass Playback Transport Capsule */}
        <div
          className={`ios27-glass-pill rounded-full flex items-center justify-center h-[30px] ${
            lyricsOn ? 'gap-1.5 px-1.5' : 'gap-3.5 px-2.5'
          }`}
        >
          <motion.button
            type="button"
            disabled={!canPrev}
            onClick={() => {
              if (!canPrev) return;
              onPrev();
            }}
            whileHover={canPrev ? { scale: 1.1 } : undefined}
            whileTap={canPrev ? { scale: 0.86 } : undefined}
            transition={{ type: 'spring', stiffness: 540, damping: 24 }}
            aria-label="Anterior"
            title={canPrev ? 'Canción anterior' : 'Anterior no disponible'}
            className={`rounded-full flex items-center justify-center transition-colors w-[25px] h-[25px] ${
              canPrev
                ? 'text-white/95 hover:text-white hover:bg-white/[0.12] cursor-pointer'
                : 'text-[#525257] opacity-85 cursor-not-allowed'
            }`}
          >
            <PrevSolidGlyph className="w-[15.5px] h-[15.5px]" />
          </motion.button>

          <motion.button
            type="button"
            disabled={!canPlayPause}
            onClick={handlePrimaryPlayPause}
            whileHover={canPlayPause ? { scale: 1.1 } : undefined}
            whileTap={canPlayPause ? { scale: 0.88 } : undefined}
            transition={{ type: 'spring', stiffness: 560, damping: 22 }}
            aria-label={hasTrack && playing ? 'Pausar' : 'Reproducir'}
            title={
              !canPlayPause
                ? 'Sin reproducción activa'
                : playing
                ? 'Pausar'
                : 'Reproducir'
            }
            className={`rounded-full flex items-center justify-center shrink-0 transition-all w-[26px] h-[26px] ${
              canPlayPause
                ? 'bg-white/[0.18] hover:bg-white/[0.26] text-white border border-white/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] cursor-pointer'
                : 'text-[#525257] opacity-85 cursor-not-allowed'
            }`}
          >
            {hasTrack && playing ? (
              <PauseSolidGlyph className="w-[15.5px] h-[15.5px]" />
            ) : (
              <PlaySolidGlyph className="w-[15.5px] h-[15.5px] ml-0.5" />
            )}
          </motion.button>

          <motion.button
            type="button"
            disabled={!canNext}
            onClick={() => {
              if (!canNext) return;
              onNext();
            }}
            whileHover={canNext ? { scale: 1.1 } : undefined}
            whileTap={canNext ? { scale: 0.86 } : undefined}
            transition={{ type: 'spring', stiffness: 540, damping: 24 }}
            aria-label="Siguiente"
            title={canNext ? 'Siguiente canción' : 'Siguiente no disponible'}
            className={`rounded-full flex items-center justify-center transition-colors w-[25px] h-[25px] ${
              canNext
                ? 'text-white/95 hover:text-white hover:bg-white/[0.12] cursor-pointer'
                : 'text-[#525257] opacity-85 cursor-not-allowed'
            }`}
          >
            <NextSolidGlyph className="w-[15.5px] h-[15.5px]" />
          </motion.button>
        </div>

        {/* Right: Liquid Glass Pill Volume Slider + Speaker Button */}
        <div
          className="ios27-glass-pill rounded-full h-[30px] px-2 relative justify-self-end flex items-center justify-end gap-1.5 shrink-0"
          onMouseEnter={() => setVolHovered(true)}
          onMouseLeave={() => {
            if (!volSliding) setVolHovered(false);
          }}
          onWheel={(e) => {
            e.stopPropagation();
            const step = e.deltaY < 0 ? 4 : -4;
            onVolumeChange(Math.max(0, Math.min(100, displayVol + step)));
          }}
        >
          <div
            role="slider"
            tabIndex={0}
            aria-label="Volumen maestro"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={displayVol}
            data-dragging={volSliding ? 'true' : 'false'}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setVolSliding(true);
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100)));
              onVolumeChange(pct);
            }}
            onPointerMove={(e) => {
              if (!volSliding) return;
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100)));
              onVolumeChange(pct);
            }}
            onPointerUp={(e) => {
              if (!volSliding) return;
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100)));
              setVolSliding(false);
              onVolumeChange(pct);
            }}
            onPointerCancel={() => setVolSliding(false)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                e.preventDefault();
                onVolumeChange(Math.max(0, displayVol - 4));
              } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                e.preventDefault();
                onVolumeChange(Math.min(100, displayVol + 4));
              }
            }}
            className={`touch-slider group relative min-h-[24px] flex items-center cursor-pointer ${
              lyricsOn ? 'w-[40px]' : 'w-[54px]'
            }`}
          >
            {(volHovered || volSliding) && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded-full bg-[#12131a]/95 border border-white/20 text-[9.5px] font-mono-tabular font-semibold text-white whitespace-nowrap shadow-md"
              >
                {displayVol}%
              </div>
            )}

            <div
              className={`rounded-full relative w-full bg-white/[0.18] border border-white/[0.08] overflow-hidden transition-[height] duration-150 ${
                volHovered || volSliding ? 'h-[8px]' : 'h-[6.5px]'
              }`}
              style={{
                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.4)',
              }}
            >
              <div
                className="h-full rounded-full transition-[width] duration-75 ease-out"
                style={{
                  width: `${Math.max(0, Math.min(100, displayVol))}%`,
                  background: 'linear-gradient(90deg, rgba(255,255,255,0.88), #ffffff)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.9)',
                }}
              />
            </div>
          </div>

          <motion.button
            type="button"
            onClick={onToggleMute}
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 520, damping: 24 }}
            title={muted ? 'Activar sonido' : `Silenciar (${displayVol}%)`}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            className={`rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 w-[22px] h-[22px] ${
              muted || volume === 0
                ? 'text-[#FF375F] bg-[#FF375F]/15'
                : 'text-white/95 hover:text-white hover:bg-white/12'
            }`}
          >
            <SpeakerSolidGlyph
              level={displayVol}
              muted={muted || volume === 0}
              className="w-[15px] h-[15px]"
            />
          </motion.button>
        </div>
      </div>
    </div>
  );

  if (!lyricsOn) {
    return (
      <div className="relative h-full min-h-0 w-full overflow-hidden rounded-[14px]">
        {hasTrack && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
              playing ? 'opacity-28' : 'opacity-12'
            }`}
            style={{
              background: `radial-gradient(circle at 12% 28%, ${accentPrimary}40 0%, transparent 48%), radial-gradient(circle at 88% 82%, ${accentSecondary}2e 0%, transparent 50%)`,
            }}
          />
        )}
        {playerControlsColumn}
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-0 flex items-center gap-2.5 px-1 rounded-[14px] overflow-hidden">
      {hasTrack && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-[85%] transition-opacity duration-500 ${
            playing ? 'opacity-34' : 'opacity-16'
          }`}
          style={{
            background: `radial-gradient(circle at 16% 30%, ${accentPrimary}4a 0%, transparent 54%), linear-gradient(90deg, ${accentPrimary}, ${accentSecondary} 55%, ${accentPrimary})`,
            WebkitMaskImage:
              'linear-gradient(to top, #000, rgba(0,0,0,0.45) 40%, transparent 86%)',
            maskImage:
              'linear-gradient(to top, #000, rgba(0,0,0,0.45) 40%, transparent 86%)',
          }}
        />
      )}

      {playerControlsColumn}

      {/* 1px vertical divider */}
      <div className="relative z-10 w-px self-stretch my-1.5 bg-white/12 shrink-0" />

      {/* Right Column: Animated Slide-In iOS 27 Liquid Glass Lyrics View */}
      <motion.div
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: 'spring', stiffness: 440, damping: 30 }}
        className="ios27-glass-card relative z-10 flex-1 min-w-0 h-full flex flex-col rounded-[16px] px-2 py-1.5"
      >
        <div className="flex items-center justify-between gap-2 pb-1 shrink-0">
          <span className="text-[10px] font-semibold text-white/75 truncate">
            Letra sincronizada
          </span>
          {hasTrack && onChangeLyricsOffset && (
            <div className="ios27-glass-pill inline-flex items-center gap-0.5 rounded-full px-1 py-0.5 shrink-0">
              <button
                type="button"
                onClick={() => adjustOffset(-0.5)}
                title="Retrasar letra 0.5 s"
                aria-label="Retrasar letra 0.5 segundos"
                className="w-4 h-4 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/12 cursor-pointer"
              >
                <Minus className="w-2.5 h-2.5" strokeWidth={1.85} />
              </button>
              <button
                type="button"
                onClick={() => onChangeLyricsOffset(0)}
                title="Restablecer ajuste de letra a 0.0s"
                className="px-1 h-4 rounded-full text-[9px] font-mono-tabular text-white/90 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {formattedOffset}
              </button>
              <button
                type="button"
                onClick={() => adjustOffset(0.5)}
                title="Adelantar letra 0.5 s"
                aria-label="Adelantar letra 0.5 segundos"
                className="w-4 h-4 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/12 cursor-pointer"
              >
                <Plus className="w-2.5 h-2.5" strokeWidth={1.85} />
              </button>
            </div>
          )}
        </div>

        {!hasTrack ? (
          <div className="flex-1 min-h-0 flex items-center justify-center px-2 text-center">
            <p className="text-[10.5px] text-zinc-500 leading-relaxed">
              Reproduce una canción para ver la letra sincronizada.
            </p>
          </div>
        ) : (
          <div
            ref={lyricsScrollRef}
            className="ios-scroll-area flex-1 min-h-0 overflow-y-auto py-3 pr-1 space-y-1 nusa-lyrics-mask"
          >
            {lyricsData.loading ? (
              <div className="h-full flex items-center justify-center gap-2 text-[11px] text-zinc-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Buscando letra...</span>
              </div>
            ) : lyricsData.lrcLines.length > 0 ? (
              lyricsData.lrcLines.map((line, i) => {
                const isActive = i === lyricsData.activeIndex;
                const isNext = i === lyricsData.activeIndex + 1;
                return (
                  <p
                    key={`${track?.title || 'track'}-${line.time}-${i}`}
                    ref={isActive ? activeLineRef : undefined}
                    onClick={() => {
                      if (canSeek) onSeek(line.time);
                    }}
                    className={`text-[12px] font-display font-bold leading-snug origin-left transition-[transform,color,opacity] duration-200 ${
                      canSeek ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      isActive
                        ? 'text-white scale-100 drop-shadow-[0_0_12px_rgba(255,255,255,0.34)]'
                        : isNext
                        ? 'text-white/58 hover:text-white/85 scale-[0.95]'
                        : 'text-white/25 hover:text-white/75 scale-[0.93]'
                    }`}
                  >
                    {line.text || '♪'}
                  </p>
                );
              })
            ) : lyricsData.plainLyrics ? (
              <p className="text-[12px] font-medium text-zinc-200 whitespace-pre-line leading-relaxed">
                {lyricsData.plainLyrics}
              </p>
            ) : (
              <div className="h-full flex items-center justify-center text-center px-2 text-[11.5px] text-zinc-500">
                {lyricsData.status || 'Letra no disponible para esta canción'}
              </div>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
});
