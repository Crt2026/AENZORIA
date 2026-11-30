import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Disc3,
  ExternalLink,
  FileText,
  Laptop,
  Loader2,
  Pause,
  Play,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Upload,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TrackItem } from '../../types/aenzoria';
import { LyricsSyncData } from '../../hooks/useLyricsSync';
import { DominantColors } from '../../utils/colorExtract';
import {
  fetchSpotifyLibraryTracks,
  searchSpotifyTracks,
  SpotifyTrackSummary,
} from '../../services/spotify';

interface MusicPageProps {
  tracks: TrackItem[];
  activeTrack: TrackItem | null;
  currentIndex: number;
  playing: boolean;
  positionSec: number;
  durationSec: number;
  shuffle: boolean;
  repeat: boolean;
  volume: number;
  muted?: boolean;
  lyricsOn: boolean;
  lyricsData: LyricsSyncData;
  ambientColors: DominantColors;
  spotifyConnected?: boolean;
  spotifySdkReady?: boolean;
  spotifyBusy?: boolean;
  smtcSpotifyActive?: boolean;
  spotifyDeviceName?: string | null;
  spotifyNotice?: string | null;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute?: () => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleLyricsPanel: () => void;
  onUploadAudio: (files: FileList | File[]) => void;
  onConnectSpotify?: () => void;
  onPlaySpotifyUri?: (uri: string) => Promise<void> | void;
  onOpenSpotify?: (uri?: string) => void;
  onSyncSpotifyDevice?: (
    target: 'notch' | 'desktop'
  ) => Promise<{ ok: boolean; deviceName?: string; message: string }>;
}

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export const MusicPage: React.FC<MusicPageProps> = ({
  tracks,
  activeTrack,
  currentIndex,
  playing,
  positionSec,
  durationSec,
  shuffle,
  repeat,
  volume,
  muted = false,
  lyricsOn,
  lyricsData,
  ambientColors,
  spotifyConnected = false,
  spotifySdkReady = false,
  spotifyBusy = false,
  smtcSpotifyActive = false,
  spotifyDeviceName = null,
  spotifyNotice = null,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onToggleRepeat,
  onToggleLyricsPanel,
  onUploadAudio,
  onConnectSpotify,
  onPlaySpotifyUri,
  onOpenSpotify,
  onSyncSpotifyDevice,
}) => {
  const track = activeTrack || tracks[currentIndex] || tracks[0] || null;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lyricsScrollRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLParagraphElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [browseSpotify, setBrowseSpotify] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [spotifyTracks, setSpotifyTracks] = useState<SpotifyTrackSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');

  useEffect(() => {
    if (lyricsScrollRef.current) {
      lyricsScrollRef.current.scrollTop = 0;
    }
  }, [track?.title, track?.artist, lyricsOn]);

  useEffect(() => {
    const container = lyricsScrollRef.current;
    const activeEl = activeLineRef.current;
    if (
      !playing ||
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
  }, [lyricsData.activeIndex, lyricsData.lrcLines.length, lyricsOn, playing]);

  useEffect(() => {
    if (!browseSpotify || !spotifyConnected) return;
    if (searchQuery.trim()) return;
    let cancelled = false;
    setLoadingList(true);
    setListError('');
    fetchSpotifyLibraryTracks(12)
      .then((list) => {
        if (!cancelled) setSpotifyTracks(list);
      })
      .catch(() => {
        if (!cancelled) setListError('No se pudo cargar tu biblioteca.');
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [browseSpotify, spotifyConnected, searchQuery]);

  const handleRunSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setLoadingList(true);
    setListError('');
    try {
      const results = await searchSpotifyTracks(q, 12);
      setSpotifyTracks(results);
      if (results.length === 0) {
        setListError('Sin resultados en Spotify.');
      }
    } catch {
      setListError('Error buscando en Spotify.');
    } finally {
      setLoadingList(false);
    }
  };

  const VolIcon =
    muted || volume === 0 ? VolumeX : volume < 45 ? Volume1 : Volume2;
  const accentPrimary =
    ambientColors.primary || track?.coverColor || '#ff4d6d';
  const hasKnownDuration = durationSec > 0;
  const progressPct = hasKnownDuration
    ? Math.min(100, Math.max(0, (positionSec / durationSec) * 100))
    : 0;
  const remainingSec = hasKnownDuration ? Math.max(0, durationSec - positionSec) : 0;

  if (browseSpotify && spotifyConnected) {
    return (
      <div className="h-full min-h-0 px-1.5 py-0.5 flex flex-col gap-1.5">
        <form
          onSubmit={handleRunSearch}
          className="flex items-center gap-1.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => setBrowseSpotify(false)}
            title="Volver al reproductor"
            className="p-1 rounded-lg bg-white/8 hover:bg-white/14 text-zinc-200 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <div className="relative flex-1 min-w-0">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar canción o artista en Spotify..."
              className="w-full bg-white/8 border border-white/10 rounded-lg pl-2.5 pr-7 py-1 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#1db954]"
            />
            <button
              type="submit"
              aria-label="Buscar"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[#1db954] cursor-pointer"
            >
              <Search className="w-3 h-3" />
            </button>
          </div>
          {onOpenSpotify && (
            <button
              type="button"
              onClick={() => onOpenSpotify(track?.spotifyUri)}
              title="Abrir app Spotify"
              className="p-1 rounded-lg bg-[#1db954]/15 hover:bg-[#1db954]/25 text-[#1db954] cursor-pointer shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
          {loadingList ? (
            <div className="h-full flex items-center justify-center gap-1.5 text-[11px] text-zinc-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1db954]" />
              <span>Cargando biblioteca de Spotify</span>
            </div>
          ) : listError ? (
            <div className="h-full flex items-center justify-center text-[11px] text-zinc-300 text-center px-3">
              {listError}
            </div>
          ) : spotifyTracks.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[11px] text-zinc-400">
              Escribe un nombre arriba para buscar en Spotify.
            </div>
          ) : (
            spotifyTracks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={async () => {
                  try {
                    await onPlaySpotifyUri?.(item.uri);
                    setBrowseSpotify(false);
                  } catch (err) {
                    setListError(
                      err instanceof Error
                        ? err.message
                        : 'No se pudo reproducir la canción.'
                    );
                  }
                }}
                className="w-full flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-white/10 text-left transition-colors cursor-pointer group"
              >
                <div className="w-7 h-7 rounded-md bg-white/8 overflow-hidden shrink-0 flex items-center justify-center">
                  {item.artworkUrl ? (
                    <img
                      src={item.artworkUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Disc3 className="w-3 h-3 text-zinc-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium text-white truncate">
                    {item.title}
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate">
                    {item.artist}
                  </div>
                </div>
                <Play className="w-3 h-3 text-[#1db954] opacity-70 group-hover:opacity-100 shrink-0 fill-current" />
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`h-full min-h-0 px-1.5 py-0.5 ${
        lyricsOn ? 'grid grid-cols-2 gap-3' : 'flex flex-col justify-between'
      }`}
    >
      {/* MAIN / LEFT HALF: Rounded Cover + Title/Artist + Seekbar + Controls + Lyrics toggle */}
      <div className="min-w-0 min-h-0 flex flex-col justify-between gap-2">
        {/* Track Info Row */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`${
              lyricsOn ? 'w-11 h-11 rounded-xl' : 'w-14 h-14 rounded-xl'
            } shrink-0 border border-white/10 flex items-center justify-center overflow-hidden relative`}
            style={{
              background: track?.artworkUrl
                ? '#14141d'
                : 'linear-gradient(135deg, #27273b 0%, #14141e 100%)',
            }}
          >
            {track?.artworkUrl ? (
              <img
                src={track.artworkUrl}
                alt={track.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <Disc3
                className={`${
                  lyricsOn ? 'w-4 h-4' : 'w-5 h-5'
                } text-zinc-400`}
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-display font-bold text-white truncate leading-tight">
              {track?.title || 'Sin reproducción activa'}
            </div>
            <div className="text-[11px] text-zinc-300 truncate mt-0.5">
              {track?.artist ||
                (spotifyConnected
                  ? spotifySdkReady
                    ? 'AENZORIA Spotify · Listo'
                    : smtcSpotifyActive
                    ? 'Spotify Desktop PC sincronizado'
                    : 'Spotify conectado'
                  : smtcSpotifyActive
                  ? 'Spotify Desktop PC · En vivo'
                  : 'Reproduce en Spotify Desktop o carga audio')}
            </div>
            {spotifyNotice && !lyricsOn && (
              <div className="mt-1 text-[10px] leading-tight text-amber-300 bg-amber-500/15 border border-amber-400/30 rounded-md px-2 py-0.5 truncate" title={spotifyNotice}>
                {spotifyNotice}
              </div>
            )}
            {!lyricsOn && (
              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Cargar audio local"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/10 hover:bg-white/16 text-zinc-100 border border-white/10 cursor-pointer transition-colors"
                >
                  <Upload className="w-2.5 h-2.5" />
                  Audio
                </button>
                {!spotifyConnected && onConnectSpotify ? (
                  <button
                    type="button"
                    disabled={spotifyBusy}
                    onClick={onConnectSpotify}
                    title="Iniciar sesión en Spotify"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#1db954]/22 hover:bg-[#1db954]/35 text-[#4ade80] border border-[#1db954]/40 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    {spotifyBusy ? 'Conectando' : 'Conectar Spotify'}
                  </button>
                ) : spotifyConnected ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setBrowseSpotify(true);
                        window.setTimeout(() => searchInputRef.current?.focus(), 60);
                      }}
                      title="Buscar y reproducir en Spotify"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#1db954]/22 hover:bg-[#1db954]/35 text-[#4ade80] border border-[#1db954]/40 cursor-pointer transition-colors"
                    >
                      <Search className="w-2.5 h-2.5" />
                      Spotify
                    </button>
                    {onSyncSpotifyDevice && (
                      <button
                        type="button"
                        onClick={() =>
                          onSyncSpotifyDevice(
                            spotifyDeviceName === 'AENZORIA Notch'
                              ? 'desktop'
                              : 'notch'
                          ).catch(() => {})
                        }
                        title={
                          spotifyDeviceName === 'AENZORIA Notch'
                            ? 'Sincronizar con Spotify Desktop PC'
                            : 'Traer reproducción al Notch'
                        }
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-white/10 hover:bg-white/16 text-zinc-100 cursor-pointer transition-colors"
                      >
                        <Laptop className="w-2.5 h-2.5 text-[#1db954]" />
                        {spotifyDeviceName === 'AENZORIA Notch' ? 'PC' : 'Sync'}
                      </button>
                    )}
                    {onOpenSpotify && (
                      <button
                        type="button"
                        onClick={() => onOpenSpotify(track?.spotifyUri)}
                        title="Abrir aplicación Spotify"
                        className="p-0.5 rounded-md text-zinc-300 hover:text-[#1db954] hover:bg-white/10 cursor-pointer transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </>
                ) : null}
                {(track?.source || smtcSpotifyActive) && (
                  <span className="text-[9px] font-semibold text-[#4ade80] uppercase tracking-wider">
                    {track?.source === 'smtc'
                      ? smtcSpotifyActive
                        ? 'Spotify PC'
                        : 'Windows'
                      : track?.source === 'spotify'
                      ? spotifyDeviceName === 'AENZORIA Notch'
                        ? 'Notch'
                        : 'Spotify PC'
                      : 'Local'}
                  </span>
                )}
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) onUploadAudio(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Progress Bar with 0:00 and -0:00 */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono-tabular text-zinc-300 w-7 text-right shrink-0">
            {fmtTime(positionSec)}
          </span>
          <div className="group relative flex-1 h-4 flex items-center cursor-pointer">
            <div className="w-full h-1 group-hover:h-1.5 rounded-full bg-white/20 overflow-hidden transition-[height] duration-150">
              <div
                className="h-full rounded-full transition-[width] duration-150 ease-linear"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: '#ffffff',
                }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, durationSec)}
              step={0.5}
              disabled={!hasKnownDuration}
              value={Math.min(positionSec, durationSec || 1)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Progreso de reproducción"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
            />
          </div>
          <span className="text-[10px] font-mono-tabular text-zinc-300 w-8 shrink-0">
            -{fmtTime(remainingSec)}
          </span>
        </div>

        {/* Bottom Controls: Lyrics + Spotify Search bottom-left + Centered Playback + Right Mute/Vol */}
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onToggleLyricsPanel}
              title="Lyrics"
              aria-label="Lyrics"
              className={`p-1.5 rounded-lg transition-all active:scale-[0.9] cursor-pointer shrink-0 ${
                lyricsOn
                  ? 'bg-white/14 text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/8'
              }`}
              style={lyricsOn ? { color: accentPrimary } : undefined}
            >
              <FileText className="w-3.5 h-3.5" />
            </button>

            {spotifyConnected ? (
              <button
                type="button"
                onClick={() => {
                  setBrowseSpotify(true);
                  window.setTimeout(() => searchInputRef.current?.focus(), 60);
                }}
                title="Buscar música en Spotify"
                aria-label="Buscar en Spotify"
                className="p-1.5 rounded-lg text-[#1db954] hover:bg-[#1db954]/15 transition-all active:scale-[0.9] cursor-pointer shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            ) : (
              lyricsOn &&
              onConnectSpotify && (
                <button
                  type="button"
                  disabled={spotifyBusy}
                  onClick={onConnectSpotify}
                  title="Conectar Spotify"
                  aria-label="Conectar Spotify"
                  className="px-1.5 py-1 rounded-lg text-[9px] font-bold bg-[#1db954]/20 text-[#1db954] hover:bg-[#1db954]/30 cursor-pointer shrink-0"
                >
                  SP
                </button>
              )
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Aleatorio"
              className={`p-1 rounded-full transition-all active:scale-[0.9] cursor-pointer ${
                shuffle ? 'text-white' : 'text-zinc-500 hover:text-white'
              }`}
              style={shuffle ? { color: accentPrimary } : undefined}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Anterior"
              className="p-1 rounded-full text-zinc-200 hover:bg-white/10 transition-all active:scale-[0.9] cursor-pointer"
            >
              <SkipBack className="w-3.5 h-3.5 fill-current" />
            </button>

            <motion.button
              type="button"
              onClick={onTogglePlay}
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              aria-label={playing ? 'Pausar' : 'Reproducir'}
              className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center cursor-pointer relative overflow-hidden shadow-sm"
            >
              {playing ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
            </motion.button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Siguiente"
              className="p-1 rounded-full text-zinc-200 hover:bg-white/10 transition-all active:scale-[0.9] cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onToggleRepeat}
              aria-label="Repetir"
              className={`p-1 rounded-full transition-all active:scale-[0.9] cursor-pointer ${
                repeat ? 'text-white' : 'text-zinc-500 hover:text-white'
              }`}
              style={repeat ? { color: accentPrimary } : undefined}
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Compact Volume Button (or compact slider when lyrics off) */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleMute}
              title={`Volumen: ${muted ? 'Silenciado' : `${volume}%`}`}
              aria-label="Volumen"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/8 cursor-pointer"
            >
              <VolIcon className="w-3.5 h-3.5" />
            </button>
            {!lyricsOn && (
              <input
                type="range"
                min={0}
                max={100}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Volumen maestro"
                className="w-12 h-1 accent-white cursor-pointer"
              />
            )}
          </div>
        </div>
      </div>

      {/* RIGHT HALF: Clean Synced LRCLIB Lyrics */}
      {lyricsOn && (
        <div className="min-w-0 min-h-0 rounded-xl bg-[#0c0d14]/95 border border-white/14 px-2.5 py-2 flex flex-col">
          <div
            ref={lyricsScrollRef}
            className="relative flex-1 min-h-0 overflow-y-auto pr-1 space-y-1.5"
          >
            {lyricsData.loading ? (
              <div className="h-full flex items-center justify-center gap-1.5 text-[11px] text-zinc-300">
                <Loader2 className="w-3 h-3 animate-spin text-zinc-300" />
                <span>Buscando letra</span>
              </div>
            ) : lyricsData.lrcLines.length > 0 ? (
              lyricsData.lrcLines.map((line, i) => {
                const isActive = i === lyricsData.activeIndex;
                return (
                  <p
                    key={`${track?.title || 'track'}-${line.time}-${i}`}
                    ref={isActive ? activeLineRef : undefined}
                    onClick={() => {
                      if (hasKnownDuration) onSeek(line.time);
                    }}
                    className={`text-[11px] leading-snug transition-colors duration-200 ${
                      hasKnownDuration ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      isActive
                        ? 'text-white font-semibold'
                        : i < lyricsData.activeIndex
                        ? 'text-zinc-500 hover:text-zinc-300'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {line.text || '♪'}
                  </p>
                );
              })
            ) : lyricsData.plainLyrics ? (
              <p className="text-[11px] text-zinc-200 whitespace-pre-line leading-relaxed">
                {lyricsData.plainLyrics}
              </p>
            ) : (
              <div className="h-full flex items-center justify-center text-center px-2">
                <p className="text-[11px] text-zinc-400">
                  {lyricsData.status || 'Sin letra disponible'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
