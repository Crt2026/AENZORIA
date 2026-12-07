import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Loader2,
  MessageSquareQuote,
  Minus,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TrackItem } from '../../types/aenzoria';
import { SmtcSessionSummary } from '../../types/electron';
import { LyricsSyncData } from '../../hooks/useLyricsSync';
import { DominantColors } from '../../utils/colorExtract';
import { AudioVisualizer } from '../AudioVisualizer';

interface MusicPageProps {
  tracks: TrackItem[];
  activeTrack: TrackItem | null;
  currentIndex: number;
  playing: boolean;
  positionSec: number;
  durationSec: number;
  shuffle?: boolean;
  repeat?: boolean;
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
}

function fmtTime2(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const MusicPage: React.FC<MusicPageProps> = React.memo(({
  tracks,
  activeTrack,
  currentIndex,
  playing,
  positionSec,
  durationSec,
  shuffle = false,
  repeat = false,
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
  onToggleShuffle,
  onToggleRepeat,
  onToggleLyricsPanel,
  onChangeLyricsOffset,
  onSelectSmtcSession,
}) => {
  const track = activeTrack || tracks[currentIndex] || tracks[0] || null;
  const lyricsScrollRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLParagraphElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const seekBarRef = useRef<HTMLDivElement | null>(null);
  const progressAnchorRef = useRef<{ pos: number; ts: number }>({
    pos: positionSec,
    ts: typeof performance !== 'undefined' ? performance.now() : 0,
  });

  const [scrubSec, setScrubSec] = useState<number | null>(null);
  const [hoverSeek, setHoverSeek] = useState<{ sec: number; pct: number } | null>(null);
  const [volHovered, setVolHovered] = useState(false);
  const [volSliding, setVolSliding] = useState(false);

  useEffect(() => {
    setScrubSec(null);
    setHoverSeek(null);
  }, [track?.id, track?.title]);

  useEffect(() => {
    progressAnchorRef.current = {
      pos: positionSec,
      ts: performance.now(),
    };
  }, [positionSec, track?.id, track?.title]);

  // Smooth 60 FPS GPU-composited progress bar interpolation while playing
  useEffect(() => {
    const el = progressFillRef.current;
    if (!el || !playing || durationSec <= 0 || scrubSec !== null) return;
    let rafId = 0;
    const step = (now: number) => {
      const anchor = progressAnchorRef.current;
      const livePos = Math.min(
        durationSec,
        Math.max(0, anchor.pos + Math.max(0, (now - anchor.ts) / 1000))
      );
      const ratio = Math.min(1, Math.max(0, livePos / durationSec));
      el.style.transform = `scaleX(${ratio.toFixed(5)})`;
      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [durationSec, playing, scrubSec]);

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

  const VolIcon =
    muted || volume === 0 ? VolumeX : volume < 45 ? Volume1 : Volume2;
  const accentPrimary =
    ambientColors.primary || track?.coverColor || '#22c55e';
  const accentSecondary = ambientColors.secondary || '#3a7ad0';
  const hasKnownDuration = durationSec > 0;
  const effectivePosSec = scrubSec !== null ? scrubSec : positionSec;
  const progressPct = hasKnownDuration
    ? Math.min(100, Math.max(0, (effectivePosSec / durationSec) * 100))
    : 0;
  const remainingSec = hasKnownDuration
    ? Math.max(0, durationSec - effectivePosSec)
    : 0;
  const displayVol = muted ? 0 : Math.max(0, Math.min(100, volume));
  const hasTrack = Boolean(track?.title);
  const showVolReadout = volHovered || volSliding;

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

  const sourceDotColor = smtcSpotifyActive
    ? '#22c55e'
    : smtcChromeActive
    ? '#ef4444'
    : track?.source === 'local'
    ? '#f43f5e'
    : '#38bdf8';

  const sourceDisplayLabel = smtcSpotifyActive
    ? 'Spotify'
    : smtcChromeActive
    ? 'Chrome'
    : smtcSourceLabel || (track?.source === 'local' ? 'Local' : '');

  const handleSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasKnownDuration || !seekBarRef.current) return;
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

  const playerControlsColumn = (
    <div
      className={`h-full min-h-0 flex flex-col justify-between relative z-10 ${
        lyricsOn ? 'w-[228px] shrink-0 py-0.5' : 'w-full px-1.5 py-0.5'
      }`}
    >
      {/* Top Row: Large Rounded Square Cover + Title/Artist + Source & Session Switcher */}
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`relative ${
            lyricsOn
              ? 'w-[58px] h-[58px] rounded-[13px]'
              : 'w-[64px] h-[64px] rounded-[15px]'
          } shrink-0 flex items-center justify-center overflow-hidden bg-[#171822] ring-1 ring-white/15 transition-[box-shadow,transform] duration-300`}
          style={{
            boxShadow:
              playing && hasTrack
                ? `0 12px 26px -8px ${accentPrimary}88, 0 0 0 1px ${accentPrimary}44`
                : '0 8px 18px -8px rgba(0,0,0,0.75)',
          }}
        >
          {track?.artworkUrl ? (
            <img
              src={track.artworkUrl}
              alt={track.title}
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <Music2 className="w-6 h-6 text-zinc-500" strokeWidth={1.75} />
          )}
        </div>

        <div className="min-w-0 flex-1 flex flex-col justify-center gap-0.5">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="text-[14.5px] font-display font-bold text-white truncate leading-snug">
              {track?.title || 'Not Playing'}
            </div>
            {hasTrack && (
              <AudioVisualizer
                isPlaying={playing}
                color={accentPrimary}
                secondaryColor={accentSecondary}
                volume={volume}
                muted={muted}
                size="card"
                tintMode="tinted"
              />
            )}
          </div>

          {(() => {
            const albumTag =
              track?.album &&
              track.album !== 'Windows Media' &&
              track.album !== 'Google Chrome' &&
              track.album !== 'Biblioteca local'
                ? track.album
                : '';
            const subtitle = [track?.artist, albumTag].filter(Boolean).join(' · ');
            return subtitle ? (
              <div className="text-[11px] text-zinc-300/80 truncate leading-snug">
                {subtitle}
              </div>
            ) : null;
          })()}

          {/* Live source indicator + multi-session switcher when multiple apps play/exist */}
          {hasTrack && (sourceDisplayLabel || smtcSessions.length > 1) && (
            <div className="flex items-center gap-2 pt-0.5 min-w-0">
              {smtcSessions.length > 1 && onSelectSmtcSession ? (
                <div className="inline-flex items-center gap-1 min-w-0 overflow-x-auto">
                  {smtcSessions.slice(0, 3).map((sess) => {
                    const isSelected =
                      activeSmtcSessionId === sess.id ||
                      (!activeSmtcSessionId && sess.label === sourceDisplayLabel);
                    const isSpot = sess.id.toLowerCase().includes('spotify');
                    const isChr = sess.id.toLowerCase().includes('chrome');
                    const dotCol = isSpot ? '#22c55e' : isChr ? '#3b82f6' : '#a855f7';
                    return (
                      <button
                        key={sess.id}
                        type="button"
                        onClick={() => onSelectSmtcSession(sess.id)}
                        title={`Cambiar fuente a ${sess.label}: ${sess.title}`}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-white/15 text-white'
                            : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/8'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: dotCol }}
                        />
                        <span>{sess.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 text-[10px] font-medium whitespace-nowrap shrink-0">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={
                      smtcChromeActive
                        ? {
                            background:
                              'linear-gradient(135deg, #3b82f6 0%, #ef4444 100%)',
                          }
                        : { backgroundColor: sourceDotColor }
                    }
                  />
                  <span
                    className={
                      smtcSpotifyActive
                        ? 'text-[#4ade80]'
                        : smtcChromeActive
                        ? 'text-[#93c5fd]'
                        : 'text-zinc-400'
                    }
                  >
                    {sourceDisplayLabel}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Middle Row: 60 FPS Seek Bar with Exact-Second Hover Tooltip */}
      <div className="flex items-center gap-2 pt-0.5">
        <span className="text-[11px] font-mono-tabular text-zinc-400 w-9 text-right shrink-0">
          {fmtTime2(effectivePosSec)}
        </span>
        <div
          ref={seekBarRef}
          onPointerMove={handleSeekPointerMove}
          onPointerLeave={() => setHoverSeek(null)}
          className="group relative flex-1 h-4 flex items-center cursor-pointer min-w-0"
        >
          {hasKnownDuration && tooltipSec !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-5 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded bg-[#0c0e16]/95 border border-white/15 text-[9.5px] font-mono-tabular text-white whitespace-nowrap shadow-md"
              style={{ left: `${Math.max(8, Math.min(92, tooltipPct))}%` }}
            >
              {fmtTime2(tooltipSec)}
            </div>
          )}

          <div className="w-full h-[4.5px] rounded-full bg-white/18 overflow-hidden">
            <div
              ref={progressFillRef}
              className={`w-full h-full rounded-full origin-left ${
                playing && scrubSec === null
                  ? 'will-change-transform'
                  : 'transition-transform duration-150 ease-linear'
              }`}
              style={{
                transform: `scaleX(${Math.max(0, Math.min(1, progressPct / 100))})`,
                background:
                  playing || scrubSec !== null
                    ? `linear-gradient(90deg, #ffffff 65%, ${accentPrimary})`
                    : '#8e8e93',
              }}
            />
          </div>

          {hasKnownDuration && (
            <span
              aria-hidden="true"
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white pointer-events-none shadow-[0_0_8px_rgba(255,255,255,0.65)] transition-opacity duration-150 ${
                scrubSec !== null
                  ? 'opacity-100 scale-110'
                  : 'opacity-0 group-hover:opacity-100'
              }`}
              style={{ left: `${progressPct}%` }}
            />
          )}

          <input
            type="range"
            min={0}
            max={Math.max(1, durationSec)}
            step={0.5}
            disabled={!hasKnownDuration}
            value={Math.min(effectivePosSec, durationSec || 1)}
            onPointerDown={() => setScrubSec(positionSec)}
            onChange={(e) => setScrubSec(Number(e.target.value))}
            onPointerUp={(e) => {
              const target = Number((e.target as HTMLInputElement).value);
              setScrubSec(null);
              onSeek(target);
            }}
            onKeyUp={(e) => {
              const target = Number((e.target as HTMLInputElement).value);
              setScrubSec(null);
              onSeek(target);
            }}
            aria-label="Progreso de reproducción"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
          />
        </div>
        <span className="text-[11px] font-mono-tabular text-zinc-400 w-10 shrink-0">
          -{fmtTime2(remainingSec)}
        </span>
      </div>

      {/* Bottom Row: Lyrics Left · Shuffle / Prev / Elastic Play-Pause / Next / Repeat · Volume + % + Mute */}
      <div className="flex items-center justify-between gap-1 pb-0.5">
        <button
          type="button"
          onClick={onToggleLyricsPanel}
          title="Letras sincronizadas"
          aria-label="Letras"
          className={`p-1 rounded-lg transition-colors active:scale-90 cursor-pointer shrink-0 ${
            lyricsOn
              ? 'text-white bg-white/14'
              : 'text-zinc-400 hover:text-white hover:bg-white/8'
          }`}
        >
          <MessageSquareQuote className="w-[15px] h-[15px]" strokeWidth={1.75} />
        </button>

        <div
          className={`flex items-center justify-center ${
            lyricsOn ? 'gap-1.5' : 'gap-2.5'
          }`}
        >
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Aleatorio"
            aria-pressed={shuffle}
            title="Modo aleatorio"
            className={`p-1 rounded-md transition-colors active:scale-90 cursor-pointer ${
              shuffle
                ? 'text-white bg-white/10'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
            style={shuffle ? { color: accentPrimary } : undefined}
          >
            <Shuffle className="w-[13.5px] h-[13.5px]" strokeWidth={1.75} />
          </button>

          <motion.button
            type="button"
            onClick={onPrev}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.86 }}
            aria-label="Anterior"
            title="Canción anterior"
            className={`p-1 transition-colors cursor-pointer ${
              hasTrack
                ? 'text-zinc-200 hover:text-white'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <SkipBack className="w-[16px] h-[16px]" strokeWidth={1.75} />
          </motion.button>

          <motion.button
            type="button"
            onClick={onTogglePlay}
            whileHover={{ scale: 1.09 }}
            whileTap={{ scale: 0.84 }}
            transition={{ type: 'spring', stiffness: 560, damping: 20 }}
            aria-label={playing ? 'Pausar' : 'Reproducir'}
            title={playing ? 'Pausar' : 'Reproducir'}
            className="w-7 h-7 rounded-full flex items-center justify-center bg-white text-black shadow-[0_4px_14px_rgba(255,255,255,0.28)] cursor-pointer shrink-0"
          >
            {playing ? (
              <Pause className="w-[14px] h-[14px] fill-current" strokeWidth={1.75} />
            ) : (
              <Play className="w-[14px] h-[14px] fill-current ml-0.5" strokeWidth={1.75} />
            )}
          </motion.button>

          <motion.button
            type="button"
            onClick={onNext}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.86 }}
            aria-label="Siguiente"
            title="Siguiente canción"
            className={`p-1 transition-colors cursor-pointer ${
              hasTrack
                ? 'text-zinc-200 hover:text-white'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <SkipForward className="w-[16px] h-[16px]" strokeWidth={1.75} />
          </motion.button>

          <button
            type="button"
            onClick={onToggleRepeat}
            aria-label="Repetir"
            aria-pressed={repeat}
            title="Repetir"
            className={`p-1 rounded-md transition-colors active:scale-90 cursor-pointer ${
              repeat
                ? 'text-white bg-white/10'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
            style={repeat ? { color: accentPrimary } : undefined}
          >
            <Repeat className="w-[13.5px] h-[13.5px]" strokeWidth={1.75} />
          </button>
        </div>

        {/* Integrated Volume Slider + Visible % Indicator While Sliding + Quick Mute */}
        <div
          className="relative flex items-center gap-1 shrink-0"
          onMouseEnter={() => setVolHovered(true)}
          onMouseLeave={() => {
            if (!volSliding) setVolHovered(false);
          }}
        >
          {showVolReadout && (
            <span className="text-[10px] font-mono-tabular text-zinc-200 whitespace-nowrap shrink-0">
              {displayVol}%
            </span>
          )}
          {(!lyricsOn || showVolReadout) && (
            <div
              className={`relative h-4 flex items-center cursor-pointer ${
                lyricsOn ? 'w-10' : 'w-12'
              }`}
            >
              <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="w-full h-full rounded-full origin-left transition-transform duration-75"
                  style={{
                    backgroundColor: 'var(--accent-color, #ffffff)',
                    transform: `scaleX(${Math.max(0, Math.min(1, displayVol / 100))})`,
                  }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={displayVol}
                onPointerDown={() => setVolSliding(true)}
                onPointerUp={() => setVolSliding(false)}
                onBlur={() => setVolSliding(false)}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Volumen maestro"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Activar sonido' : `Silenciar (${displayVol}%)`}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            className={`p-1 rounded-md transition-colors active:scale-90 cursor-pointer shrink-0 ${
              muted || volume === 0
                ? 'text-rose-400 bg-rose-500/12'
                : 'text-zinc-300 hover:text-white hover:bg-white/8'
            }`}
          >
            <VolIcon className="w-[15px] h-[15px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );

  if (!lyricsOn) {
    return (
      <div className="relative h-full min-h-0 w-full overflow-hidden rounded-xl">
        {hasTrack && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35 transition-[background,opacity] duration-500"
            style={{
              background: `radial-gradient(circle at 18% 24%, ${accentPrimary}70 0%, transparent 58%), radial-gradient(circle at 86% 84%, ${accentSecondary}5a 0%, transparent 56%)`,
            }}
          />
        )}
        {playerControlsColumn}
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-0 flex items-center gap-3 px-1 overflow-hidden">
      {/* Adaptive album ambient glow inside the Lyrics card */}
      {hasTrack && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[85%] opacity-34 transition-[background,opacity] duration-500"
          style={{
            background: `linear-gradient(90deg, ${accentPrimary}, ${accentSecondary} 55%, ${accentPrimary})`,
            WebkitMaskImage:
              'linear-gradient(to top, #000, rgba(0,0,0,0.45) 35%, transparent 82%)',
            maskImage:
              'linear-gradient(to top, #000, rgba(0,0,0,0.45) 35%, transparent 82%)',
          }}
        />
      )}

      {playerControlsColumn}

      {/* 1px vertical divider */}
      <div className="relative z-10 w-px self-stretch my-2 bg-white/12 shrink-0" />

      {/* Right Column: Real-Time Offset Bar + Centered Karaoke Lyrics */}
      <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col">
        <div className="flex items-center justify-between gap-2 pb-1 shrink-0">
          <span className="text-[10px] font-medium text-zinc-400 truncate">
            Letra sincronizada
          </span>
          {onChangeLyricsOffset && (
            <div className="inline-flex items-center gap-1 bg-white/6 border border-white/10 rounded-md px-1 py-0.5 shrink-0">
              <button
                type="button"
                onClick={() => adjustOffset(-0.5)}
                title="Retrasar letra 0.5 s"
                aria-label="Retrasar letra 0.5 segundos"
                className="p-0.5 rounded text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <Minus className="w-2.5 h-2.5" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => onChangeLyricsOffset(0)}
                title="Restablecer ajuste de letra a 0.0s"
                className="px-1 text-[9.5px] font-mono-tabular text-zinc-200 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {formattedOffset}
              </button>
              <button
                type="button"
                onClick={() => adjustOffset(0.5)}
                title="Adelantar letra 0.5 s"
                aria-label="Adelantar letra 0.5 segundos"
                className="p-0.5 rounded text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <Plus className="w-2.5 h-2.5" strokeWidth={2} />
              </button>
            </div>
          )}
        </div>

        <div
          ref={lyricsScrollRef}
          className="flex-1 min-h-0 overflow-y-auto py-4 pr-1 space-y-1.5 nusa-lyrics-mask"
        >
          {lyricsData.loading ? (
            <div className="h-full flex items-center gap-2 text-[12px] text-zinc-400">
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
                    if (hasKnownDuration) onSeek(line.time);
                  }}
                  className={`text-[13.5px] font-display font-bold leading-snug origin-left transition-[transform,color,opacity] duration-200 ${
                    hasKnownDuration ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isActive
                      ? 'text-white scale-100 drop-shadow-[0_0_10px_rgba(255,255,255,0.28)]'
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
            <div className="h-full flex items-center text-[12px] text-zinc-500">
              {hasTrack ? lyricsData.status || 'Letra no disponible' : 'Not Playing'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
