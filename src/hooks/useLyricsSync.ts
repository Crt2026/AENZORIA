import { useEffect, useState } from 'react';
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

const lyricsCache = new Map<string, CachedLyrics>();

async function queryLrclibDirect(
  artist: string,
  title: string,
  dur?: number
): Promise<{ syncedLyrics?: string; plainLyrics?: string }> {
  const params = new URLSearchParams({ artist_name: artist, track_name: title });
  if (dur && dur > 0) params.set('duration', String(Math.round(dur)));

  try {
    const r1 = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
    if (r1.ok) {
      const d1 = (await r1.json()) as {
        syncedLyrics?: string;
        plainLyrics?: string;
      };
      if (d1?.syncedLyrics || d1?.plainLyrics) return d1;
    }
  } catch {
    // try search fallback
  }

  const q = `${artist} ${title}`.trim();
  const r2 = await fetch(
    `https://lrclib.net/api/search?${new URLSearchParams({ q }).toString()}`
  );
  if (r2.ok) {
    const arr = (await r2.json()) as Array<{
      syncedLyrics?: string;
      plainLyrics?: string;
    }>;
    if (Array.isArray(arr)) {
      const hit = arr.find((it) => it.syncedLyrics) || arr.find((it) => it.plainLyrics);
      if (hit) return hit;
    }
  }
  return {};
}

export function useLyricsSync(
  track: TrackItem | null,
  positionSec: number,
  lyricsOn: boolean,
  lyricsOffset: number
): LyricsSyncData {
  const [lrcLines, setLrcLines] = useState<LrcLine[]>([]);
  const [plainLyrics, setPlainLyrics] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');

  const fetchLyrics = async (artist: string, title: string, dur?: number) => {
    const key = `${artist.toLowerCase()}::${title.toLowerCase()}`;
    const hit = lyricsCache.get(key);
    if (hit) {
      setLrcLines(hit.lrcLines);
      setPlainLyrics(hit.plainLyrics);
      setStatus(hit.status);
      return;
    }

    if (!title.trim()) return;
    setLoading(true);
    setStatus('');
    try {
      let data: { syncedLyrics?: string; plainLyrics?: string } | null = null;
      const isFileProtocol =
        typeof window !== 'undefined' && window.location.protocol === 'file:';

      if (!isFileProtocol) {
        try {
          const qs = new URLSearchParams({ artist, title });
          if (dur && dur > 0) qs.set('duration', String(Math.round(dur)));
          const res = await fetch(`/api/lyrics?${qs.toString()}`);
          if (res.ok) {
            data = (await res.json()) as {
              syncedLyrics?: string;
              plainLyrics?: string;
            };
          }
        } catch {
          data = null;
        }
      }

      if (!data) {
        data = await queryLrclibDirect(artist, title, dur);
      }

      let entry: CachedLyrics;
      if (data?.syncedLyrics) {
        const parsed = parseLrc(data.syncedLyrics);
        entry = {
          lrcLines: parsed,
          plainLyrics: '',
          status: parsed.length ? '' : 'Lyrics not available',
        };
      } else if (data?.plainLyrics) {
        entry = { lrcLines: [], plainLyrics: data.plainLyrics, status: '' };
      } else {
        entry = {
          lrcLines: [],
          plainLyrics: '',
          status: 'Lyrics not available',
        };
      }
      if (lyricsCache.size >= 15) {
        const oldest = lyricsCache.keys().next().value;
        if (oldest) lyricsCache.delete(oldest);
      }
      lyricsCache.set(key, entry);
      setLrcLines(entry.lrcLines);
      setPlainLyrics(entry.plainLyrics);
      setStatus(entry.status);
    } catch {
      setLrcLines([]);
      setPlainLyrics('');
      setStatus('Lyrics not available');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!lyricsOn) return;
    if (!track) {
      setLrcLines([]);
      setPlainLyrics('');
      setStatus('Lyrics not available');
      return;
    }

    const cleanTitle = track.title.replace(/\.[^.]+$/, '').trim();
    const parts = cleanTitle.split(' - ');
    const artist =
      track.artist && track.artist !== 'Archivo local'
        ? track.artist
        : parts.length > 1
        ? parts[0].trim()
        : '';
    const title =
      parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanTitle;
    fetchLyrics(artist, title, track.durationSec);
  }, [track?.id, track?.title, track?.artist, track?.durationSec, lyricsOn]);

  const effSec = positionSec + lyricsOffset;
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
