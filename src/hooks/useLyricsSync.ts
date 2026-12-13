import { useCallback, useEffect, useRef, useState } from 'react';
import { TrackItem } from '../types/aenzoria';
import { getLrcAt, LrcLine, parseLrc } from '../utils/storage';

export interface LyricsSyncData {
  lrcLines: LrcLine[];
  plainLyrics: string;
  loading: boolean;
  status: string;
  activeIndex: number;
  currentLine: string;
  nextLine: string;
  refetch: (artist: string, title: string, dur?: number) => Promise<void>;
}

interface CachedLyrics {
  lrcLines: LrcLine[];
  plainLyrics: string;
  status: string;
}

interface LrclibResult {
  syncedLyrics?: string;
  plainLyrics?: string;
  offline?: boolean;
}

const lyricsCache = new Map<string, CachedLyrics>();

const PLACEHOLDER_ARTISTS = new Set([
  'archivo local',
  'spotify desktop',
  'spotify desktop pc',
  'windows media',
  'desconocido',
  'unknown',
  'unknown artist',
  'spotify',
]);

const PLACEHOLDER_ALBUMS = new Set([
  'windows media',
  'google chrome',
  'biblioteca local',
  'spotify desktop',
]);

function resolveArtistTitleAlbum(track: TrackItem | null): {
  artist: string;
  title: string;
  album: string;
} {
  if (!track || !track.title) return { artist: '', title: '', album: '' };
  const rawTitle = track.title.replace(/\.[^.]+$/, '').trim();
  const rawArtist = (track.artist || '').replace(/\s*-\s*Topic$/i, '').trim();
  const rawAlbum = (track.album || '').trim();
  const cleanAlbum = PLACEHOLDER_ALBUMS.has(rawAlbum.toLowerCase()) ? '' : rawAlbum;
  const isPlaceholder = PLACEHOLDER_ARTISTS.has(rawArtist.toLowerCase());

  if (!isPlaceholder && rawArtist) {
    return { artist: rawArtist, title: rawTitle, album: cleanAlbum };
  }

  const parts = rawTitle.split(' - ');
  if (parts.length > 1) {
    return {
      artist: parts[0].trim(),
      title: parts.slice(1).join(' - ').trim(),
      album: cleanAlbum,
    };
  }

  return { artist: '', title: rawTitle, album: cleanAlbum };
}

async function queryLrclibDirect(
  artist: string,
  title: string,
  dur?: number,
  signal?: AbortSignal,
  album?: string
): Promise<LrclibResult> {
  let networkFailed = false;

  if (artist) {
    const params = new URLSearchParams({
      artist_name: artist,
      track_name: title,
    });
    if (album) params.set('album_name', album);
    if (dur && dur > 0) params.set('duration', String(Math.round(dur)));

    try {
      const r1 = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
        signal,
      });
      if (r1.ok) {
        const d1 = (await r1.json()) as LrclibResult;
        if (d1?.syncedLyrics || d1?.plainLyrics) return d1;
      } else if (r1.status >= 500) {
        networkFailed = true;
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      networkFailed = true;
    }
  }

  try {
    const q = `${artist} ${title}`.trim();
    const r2 = await fetch(
      `https://lrclib.net/api/search?${new URLSearchParams({ q }).toString()}`,
      { signal }
    );
    if (r2.ok) {
      const arr = (await r2.json()) as LrclibResult[];
      if (Array.isArray(arr)) {
        const hit =
          arr.find((it) => it.syncedLyrics) ||
          arr.find((it) => it.plainLyrics);
        if (hit) return hit;
      }
      return {};
    }
    if (r2.status >= 500) {
      networkFailed = true;
    }
  } catch (err) {
    if (signal?.aborted) throw err;
    networkFailed = true;
  }

  return networkFailed ? { offline: true } : {};
}

export function useLyricsSync(
  track: TrackItem | null,
  positionSec: number,
  lyricsOn: boolean,
  lyricsOffset: number,
  playing = true
): LyricsSyncData {
  const [lrcLines, setLrcLines] = useState<LrcLine[]>([]);
  const [plainLyrics, setPlainLyrics] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');

  const reqSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const durationRef = useRef<number | undefined>(track?.durationSec);
  durationRef.current = track?.durationSec;
  const albumRef = useRef<string>('');

  const cancelPending = useCallback(() => {
    reqSeqRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const fetchLyrics = useCallback(
    async (artist: string, title: string, dur?: number, albumArg?: string) => {
      cancelPending();

      const cleanTitle = title.trim();
      const cleanArtist = artist.trim();
      const cleanAlbum = (albumArg ?? albumRef.current ?? '').trim();
      if (!cleanTitle) {
        setLrcLines([]);
        setPlainLyrics('');
        setLoading(false);
        setStatus('Reproduce música para ver la letra');
        return;
      }

      const key = `${cleanArtist.toLowerCase()}::${cleanTitle.toLowerCase()}`;
      const hit = lyricsCache.get(key);
      if (hit) {
        setLrcLines(hit.lrcLines);
        setPlainLyrics(hit.plainLyrics);
        setStatus(hit.status);
        setLoading(false);
        return;
      }

      // Reset immediately before starting the network request so stale lyrics never linger
      setLrcLines([]);
      setPlainLyrics('');
      setStatus('');

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setLoading(false);
        setStatus('Letra no disponible para esta canción');
        return;
      }

      const reqId = reqSeqRef.current;
      const controller = new AbortController();
      abortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 7500);

      setLoading(true);

      try {
        let data: LrclibResult | null = null;
        const desktopLookup = window.aenzoriaElectron?.lookupLyrics;
        if (desktopLookup) {
          try {
            const desktopRes = await desktopLookup(
              cleanArtist,
              cleanTitle,
              cleanAlbum,
              dur
            );
            if (desktopRes && !desktopRes.offline) {
              data = desktopRes;
            }
          } catch {
            data = null;
          }
        }

        const isFileProtocol =
          typeof window !== 'undefined' && window.location.protocol === 'file:';

        if (!data && !isFileProtocol) {
          try {
            const qs = new URLSearchParams({
              artist: cleanArtist,
              title: cleanTitle,
            });
            if (cleanAlbum) qs.set('album', cleanAlbum);
            if (dur && dur > 0) qs.set('duration', String(Math.round(dur)));
            const res = await fetch(`/api/lyrics?${qs.toString()}`, {
              signal: controller.signal,
            });
            if (res.ok) {
              const parsed = (await res.json()) as LrclibResult;
              if (!parsed?.offline) {
                data = parsed;
              }
            }
          } catch (err) {
            if (controller.signal.aborted) throw err;
            data = null;
          }
        }

        if (!data) {
          data = await queryLrclibDirect(
            cleanArtist,
            cleanTitle,
            dur,
            controller.signal,
            cleanAlbum
          );
        }

        if (reqSeqRef.current !== reqId) return;

        let entry: CachedLyrics;
        if (data?.syncedLyrics) {
          const parsed = parseLrc(data.syncedLyrics);
          entry = {
            lrcLines: parsed,
            plainLyrics: '',
            status: parsed.length ? '' : 'Letra no disponible para esta canción',
          };
        } else if (data?.plainLyrics) {
          entry = { lrcLines: [], plainLyrics: data.plainLyrics, status: '' };
        } else {
          entry = {
            lrcLines: [],
            plainLyrics: '',
            status: 'Letra no disponible para esta canción',
          };
        }

        if (!data?.offline) {
          if (lyricsCache.size >= 16) {
            const oldest = lyricsCache.keys().next().value;
            if (oldest) lyricsCache.delete(oldest);
          }
          lyricsCache.set(key, entry);
        }

        setLrcLines(entry.lrcLines);
        setPlainLyrics(entry.plainLyrics);
        setStatus(entry.status);
      } catch {
        if (reqSeqRef.current !== reqId) return;
        setLrcLines([]);
        setPlainLyrics('');
        setStatus('Letra no disponible para esta canción');
      } finally {
        window.clearTimeout(timeoutId);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        if (reqSeqRef.current === reqId) {
          setLoading(false);
        }
      }
    },
    [cancelPending]
  );

  const {
    artist: resolvedArtist,
    title: resolvedTitle,
    album: resolvedAlbum,
  } = resolveArtistTitleAlbum(track);
  albumRef.current = resolvedAlbum;

  useEffect(() => {
    if (!lyricsOn) {
      cancelPending();
      setLoading(false);
      setLrcLines([]);
      setPlainLyrics('');
      setStatus('');
      return;
    }

    if (!resolvedTitle) {
      cancelPending();
      setLoading(false);
      setLrcLines([]);
      setPlainLyrics('');
      setStatus('Reproduce música para ver la letra');
      return;
    }

    fetchLyrics(resolvedArtist, resolvedTitle, durationRef.current, resolvedAlbum);

    return () => {
      cancelPending();
    };
  }, [resolvedArtist, resolvedTitle, resolvedAlbum, lyricsOn, fetchLyrics, cancelPending]);

  if (lrcLines.length === 0) {
    return {
      lrcLines,
      plainLyrics,
      loading,
      status,
      activeIndex: -1,
      currentLine: '',
      nextLine: '',
      refetch: fetchLyrics,
    };
  }

  const effSec = Math.max(0, positionSec + (playing ? lyricsOffset : 0));
  const active = getLrcAt(lrcLines, effSec);

  return {
    lrcLines,
    plainLyrics,
    loading,
    status,
    activeIndex: active.index,
    currentLine: active.current,
    nextLine: active.next,
    refetch: fetchLyrics,
  };
}

