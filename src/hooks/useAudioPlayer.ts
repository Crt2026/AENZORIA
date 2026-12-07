import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  connectSpotify,
  disconnectSpotify,
  isSpotifyConnected,
  openSpotifyApp,
  playSpotifyUri,
  pollSpotifyPlaybackAndDevices,
  restoreSpotifySession,
  spotifyControl,
  SpotifyPlaybackState,
  SpotifyProfile,
  subscribeSpotifyAuth,
  subscribeSpotifySdkPlayback,
  transferSpotifyPlayback,
} from '../services/spotify';
import { TrackItem } from '../types/aenzoria';
import { SmtcMediaState } from '../types/electron';

export function useAudioPlayer(expanded = true, _lyricsActive = true) {
  const [localTracks, setLocalTracks] = useState<TrackItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [localPlaying, setLocalPlaying] = useState(false);
  const [localPositionSec, setLocalPositionSec] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [volume, setVolumeState] = useState(75); // 0..100

  const [smtcState, setSmtcState] = useState<SmtcMediaState | null>(null);
  const [spotifyState, setSpotifyState] = useState<SpotifyPlaybackState | null>(
    null
  );
  const [spotifySyncTick, setSpotifySyncTick] = useState(0);
  const [spotifyConnected, setSpotifyConnected] = useState<boolean>(() =>
    isSpotifyConnected()
  );
  const [spotifyProfile, setSpotifyProfile] = useState<SpotifyProfile | null>(
    null
  );
  const [spotifySdkReady, setSpotifySdkReady] = useState(false);
  const [spotifyPremiumRequired, setSpotifyPremiumRequired] = useState(false);
  const [knownSpotifyDevice, setKnownSpotifyDevice] = useState<string | null>(
    null
  );
  const [spotifyDiagnosticNotice, setSpotifyDiagnosticNotice] = useState<
    string | null
  >(null);

  const [fallbackArtworkUrl, setFallbackArtworkUrl] = useState<string | null>(
    null
  );
  const [fallbackDurationSec, setFallbackDurationSec] = useState<number>(0);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const createdUrlsRef = useRef<string[]>([]);
  const artworkCacheRef = useRef<Map<string, { artworkUrl: string | null; durationSec: number }>>(new Map());
  const lastSeekLockRef = useRef<{ until: number; posSec: number; trackKey: string }>({
    until: 0,
    posSec: 0,
    trackKey: '',
  });
  const lastSmtcSigRef = useRef<string>('');

  // Restore saved Spotify PKCE session on mount & subscribe to auth/SDK changes
  useEffect(() => {
    const unsubAuth = subscribeSpotifyAuth((snap) => {
      setSpotifyConnected(snap.connected);
      setSpotifyProfile(snap.profile);
      setSpotifySdkReady(snap.sdkReady);
      setSpotifyPremiumRequired(snap.premiumRequired);
      if (!snap.connected) {
        setSpotifyState(null);
      }
    });

    const unsubSdk = subscribeSpotifySdkPlayback((sdkState) => {
      setSpotifyState(sdkState);
      setShuffle(sdkState.shuffleState);
      setRepeat(sdkState.repeatState !== 'off');
      if (sdkState.playing) {
        setLocalPlaying(false);
      }
    });

    restoreSpotifySession()
      .then((profile) => {
        if (profile) {
          setSpotifySyncTick((t) => t + 1);
        }
      })
      .catch(() => {});

    return () => {
      unsubAuth();
      unsubSdk();
    };
  }, []);

  // Event-driven subscription to Windows SMTC updates + telemetry-update fallback + immediate refresh on mount
  useEffect(() => {
    const bridge = window.aenzoriaElectron;
    const api = window.electronAPI;
    if (!bridge?.onSmtcUpdate && !api?.onTelemetryUpdate) return;
    let lastSmtcEventAt = 0;

    const applyMediaPayload = (rawState: Partial<SmtcMediaState> | null | undefined) => {
      if (rawState?.available && rawState.title) {
        const pos = Number(rawState.positionSec ?? rawState.position ?? 0);
        const dur = Number(rawState.durationSec ?? rawState.duration ?? 0);
        const isPlaying = Boolean(rawState.playing ?? rawState.isPlaying);
        const thumb = rawState.artworkUrl || rawState.thumbnail || undefined;
        const normalizedState: SmtcMediaState = {
          available: true,
          title: rawState.title,
          artist: rawState.artist || '',
          album: rawState.album || '',
          playing: isPlaying,
          isPlaying,
          positionSec: Number.isFinite(pos) ? Math.max(0, pos) : 0,
          durationSec: Number.isFinite(dur) ? Math.max(0, dur) : 0,
          artworkUrl: thumb,
          sourceApp: rawState.sourceApp,
          sourceLabel: rawState.sourceLabel,
          shuffleActive: rawState.shuffleActive,
          repeatMode: rawState.repeatMode,
          sessions: rawState.sessions,
        };
        const incomingKey = `${normalizedState.title}|${normalizedState.artist || ''}`;
        const lock = lastSeekLockRef.current;
        let nextState = normalizedState;
        if (
          Date.now() < lock.until &&
          lock.trackKey === incomingKey &&
          Math.abs((normalizedState.positionSec ?? 0) - lock.posSec) > 2.2
        ) {
          nextState = { ...normalizedState, positionSec: lock.posSec };
        } else if (
          lock.trackKey === incomingKey &&
          Math.abs((normalizedState.positionSec ?? 0) - lock.posSec) <= 2.2
        ) {
          lastSeekLockRef.current.until = 0;
        }
        setSmtcState(nextState);
        if (typeof normalizedState.shuffleActive === 'boolean' && !isSpotifyConnected()) {
          setShuffle(normalizedState.shuffleActive);
        }
        if (typeof normalizedState.repeatMode === 'string' && normalizedState.repeatMode && !isSpotifyConnected()) {
          setRepeat(normalizedState.repeatMode !== 'None');
        }
        const sig = `${normalizedState.title}|${normalizedState.artist || ''}|${isPlaying}`;
        if (sig !== lastSmtcSigRef.current) {
          lastSmtcSigRef.current = sig;
          if (
            isSpotifyConnected() &&
            normalizedState.sourceApp?.toLowerCase().includes('spotify')
          ) {
            setSpotifySyncTick((t) => t + 1);
          }
        }
      } else {
        lastSmtcSigRef.current = '';
        setSmtcState(null);
      }
    };

    const unsubSmtc = bridge?.onSmtcUpdate?.((rawState) => {
      lastSmtcEventAt = Date.now();
      applyMediaPayload(rawState);
    });

    const syncFromTelemetry = (t: Awaited<ReturnType<NonNullable<typeof api>['getSystemTelemetry']>> | null | undefined) => {
      if (!t?.media) return;
      // Avoid overwriting richer SMTC updates if smtc:update arrived very recently with the same playing state
      if (Date.now() - lastSmtcEventAt < 900 && t.media.title) {
        return;
      }
      if (t.media.title) {
        applyMediaPayload({
          available: t.media.available ?? true,
          playing: t.media.isPlaying,
          isPlaying: t.media.isPlaying,
          title: t.media.title,
          artist: t.media.artist,
          artworkUrl: t.media.coverUrl || undefined,
          sourceLabel: t.media.app,
          sourceApp: t.media.app,
          positionSec: t.media.positionSec ?? 0,
          durationSec: t.media.durationSec ?? 0,
        });
      } else if (Date.now() - lastSmtcEventAt > 2000) {
        applyMediaPayload(null);
      }
    };

    api?.getSystemTelemetry?.().then(syncFromTelemetry).catch(() => {});
    const unsubTelemetry = api?.onTelemetryUpdate?.((t) => {
      syncFromTelemetry(t);
    });

    bridge?.smtcControl?.('refresh').catch(() => {
      bridge?.refreshSystemState?.(false).catch(() => {});
    });

    return () => {
      unsubSmtc?.();
      unsubTelemetry?.();
    };
  }, []);

  // Poll Spotify Web API every 3s while connected for live desktop sync
  const refreshSpotify = useCallback(async () => {
    if (!isSpotifyConnected()) {
      setSpotifyState(null);
      setKnownSpotifyDevice(null);
      setSpotifyDiagnosticNotice(null);
      return;
    }
    try {
      const res = await pollSpotifyPlaybackAndDevices();
      setSpotifyState(res.playback);
      setSpotifyDiagnosticNotice(null);
      if (res.playback) {
        setShuffle(res.playback.shuffleState);
        setRepeat(res.playback.repeatState !== 'off');
        setKnownSpotifyDevice(
          res.playback.deviceName || res.deviceName || null
        );
      } else {
        setKnownSpotifyDevice(res.deviceName);
      }
    } catch {
      setSpotifyDiagnosticNotice(null);
    }
  }, []);

  useEffect(() => {
    if (!spotifyConnected) {
      setSpotifyState(null);
      setKnownSpotifyDevice(null);
      setSpotifyDiagnosticNotice(null);
      return;
    }
    refreshSpotify();
    const pollMs = expanded || spotifyState?.playing ? 4000 : 18000;
    const id = window.setInterval(refreshSpotify, pollMs);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshSpotify();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [refreshSpotify, spotifyConnected, spotifySyncTick, expanded, spotifyState?.playing]);

  // Interpolate Spotify position ONLY while actively playing (1s when expanded, 3s when collapsed)
  useEffect(() => {
    if (!spotifyState?.playing) return;
    const stepSec = expanded ? 1 : 3;
    const id = window.setInterval(() => {
      setSpotifyState((prev) => {
        if (!prev || !prev.playing) return prev;
        return {
          ...prev,
          positionSec: Math.min(prev.durationSec, prev.positionSec + stepSec),
        };
      });
    }, stepSec * 1000);
    return () => window.clearInterval(id);
  }, [spotifyState?.playing, expanded]);

  // Interpolate Windows SMTC position ONLY while actively playing (1s when expanded, 3s when collapsed)
  useEffect(() => {
    if (!smtcState?.playing) return;
    const stepSec = expanded ? 1 : 3;
    const id = window.setInterval(() => {
      setSmtcState((prev) => {
        if (!prev || !prev.playing) return prev;
        return {
          ...prev,
          positionSec: Math.min(
            prev.durationSec || prev.positionSec + stepSec,
            prev.positionSec + stepSec
          ),
        };
      });
    }, stepSec * 1000);
    return () => window.clearInterval(id);
  }, [smtcState?.playing, expanded]);

  // Cleanup audio element and object URLs on unmount
  useEffect(() => {
    return () => {
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
      createdUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      createdUrlsRef.current = [];
    };
  }, []);

  const smtcSpotifyActive = Boolean(
    smtcState?.available &&
      smtcState.title &&
      smtcState.sourceApp?.toLowerCase().includes('spotify')
  );

  const smtcChromeActive = Boolean(
    smtcState?.available &&
      smtcState.title &&
      smtcState.sourceApp?.toLowerCase().includes('chrome')
  );

  const smtcSourceLabel = useMemo(() => {
    if (!smtcState?.available || !smtcState.title) return '';
    if (smtcState.sourceLabel) return smtcState.sourceLabel;
    const low = (smtcState.sourceApp || '').toLowerCase();
    if (low.includes('spotify')) return 'Spotify';
    if (low.includes('chrome')) return 'Chrome';
    if (low.includes('edge')) return 'Edge';
    if (low.includes('firefox')) return 'Firefox';
    if (low.includes('vlc')) return 'VLC';
    return '';
  }, [smtcState?.available, smtcState?.sourceApp, smtcState?.sourceLabel, smtcState?.title]);

  const isNotchSdkActive = Boolean(
    spotifySdkReady && spotifyState?.deviceName === 'AENZORIA Notch'
  );

  const localTrack = localTracks[currentIndex] || null;
  const usingLocal = Boolean(
    localTrack && (localPlaying || (!smtcState?.available && !spotifyState))
  );

  // Merge live Windows SMTC telemetry cleanly
  const resolvedSpotifyPlaying =
    smtcSpotifyActive && !isNotchSdkActive && smtcState
      ? Boolean(smtcState.playing)
      : Boolean(spotifyState?.playing);

  const baseArtworkUrl =
    usingLocal && localTrack
      ? localTrack.artworkUrl
      : smtcState?.available
      ? smtcState.artworkUrl || spotifyState?.artworkUrl || undefined
      : spotifyState
      ? spotifyState.artworkUrl || undefined
      : localTrack?.artworkUrl;

  const trackLookupTitle =
    usingLocal && localTrack
      ? localTrack.title
      : smtcState?.available && smtcState.title
      ? smtcState.title
      : spotifyState?.title || '';
  const trackLookupArtist =
    usingLocal && localTrack
      ? localTrack.artist
      : smtcState?.available && smtcState.artist
      ? smtcState.artist
      : spotifyState?.artist || '';

  useEffect(() => {
    if (baseArtworkUrl || !trackLookupTitle.trim()) {
      setFallbackArtworkUrl(null);
      setFallbackDurationSec(0);
      return;
    }
    const cleanTitle = trackLookupTitle
      .replace(/\(feat\.[^)]+\)/gi, '')
      .replace(/\[[^\]]+\]/g, '')
      .trim();
    const cleanArtist = trackLookupArtist
      .replace(/\s*-\s*Topic$/i, '')
      .split(',')[0]
      .replace(/\(.*?\)/g, '')
      .trim();
    const key = `${cleanTitle.toLowerCase()}|${cleanArtist.toLowerCase()}`;
    if (artworkCacheRef.current.has(key)) {
      const hit = artworkCacheRef.current.get(key);
      setFallbackArtworkUrl(hit?.artworkUrl || null);
      setFallbackDurationSec(hit?.durationSec || 0);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const resolveArt = async () => {
      let resolved: string | null = null;
      let resolvedDur = 0;
      const bridgeLookup = window.aenzoriaElectron?.lookupArtwork;
      if (bridgeLookup) {
        try {
          resolved = await bridgeLookup(cleanTitle, cleanArtist);
        } catch {
          resolved = null;
        }
      }

      if (!resolved && typeof window !== 'undefined' && window.location.protocol !== 'file:') {
        try {
          const qs = new URLSearchParams({ title: cleanTitle });
          if (cleanArtist) qs.set('artist', cleanArtist);
          const res = await fetch(`/api/artwork?${qs.toString()}`, {
            signal: controller.signal,
          });
          if (res.ok) {
            const data = (await res.json()) as { artworkUrl?: string | null };
            if (data?.artworkUrl) resolved = data.artworkUrl;
          }
        } catch {
          // fall back to direct iTunes lookup
        }
      }

      if (!resolved || !resolvedDur) {
        try {
          const term = [cleanTitle, cleanArtist].filter(Boolean).join(' ');
          const res = await fetch(
            `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1`,
            { signal: controller.signal }
          );
          if (res.ok) {
            const data = await res.json();
            const hit = data?.results?.[0];
            if (!resolved) {
              const rawArt = String(hit?.artworkUrl100 || hit?.artworkUrl60 || '');
              resolved = rawArt ? rawArt.replace(/\/\d+x\d+bb\./, '/600x600bb.') : null;
            }
            if (!resolvedDur && typeof hit?.trackTimeMillis === 'number' && hit.trackTimeMillis > 0) {
              resolvedDur = Math.round(hit.trackTimeMillis / 1000);
            }
          }
        } catch {
          // keep prior values
        }
      }

      if (cancelled) return;
      if (artworkCacheRef.current.size >= 24) {
        const oldest = artworkCacheRef.current.keys().next().value;
        if (oldest) artworkCacheRef.current.delete(oldest);
      }
      artworkCacheRef.current.set(key, { artworkUrl: resolved, durationSec: resolvedDur });
      setFallbackArtworkUrl(resolved);
      setFallbackDurationSec(resolvedDur);
    };

    resolveArt();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [baseArtworkUrl, trackLookupTitle, trackLookupArtist]);

  const smtcTitle = smtcState?.available ? smtcState.title : '';
  const smtcArtist = smtcState?.available ? smtcState.artist : '';
  const smtcAlbum = smtcState?.available ? smtcState.album : '';
  const smtcDur = smtcState?.available ? smtcState.durationSec : 0;
  const spotifyTitle = spotifyState?.title || '';
  const spotifyArtist = spotifyState?.artist || '';
  const spotifyAlbum = spotifyState?.album || '';
  const spotifyDur = spotifyState?.durationSec || 0;
  const spotifyUri = spotifyState?.trackUri || '';
  const resolvedArtwork = baseArtworkUrl || fallbackArtworkUrl || undefined;

  // Active resolved track across Local (when actively played) > Windows SMTC > Spotify fallback
  const activeTrack: TrackItem | null = useMemo(() => {
    if (usingLocal && localTrack) {
      return localTrack;
    }
    if (smtcState?.available && smtcTitle) {
      return {
        id: `smtc-${smtcTitle}-${smtcArtist}`,
        title: smtcTitle,
        artist:
          smtcArtist ||
          (smtcSpotifyActive
            ? 'Spotify Desktop'
            : smtcChromeActive
            ? 'Google Chrome'
            : 'Reproductor PC'),
        album: smtcAlbum || (smtcChromeActive ? 'Google Chrome' : 'Windows Media'),
        durationSec:
          smtcDur && smtcDur > 0
            ? smtcDur
            : spotifyDur || fallbackDurationSec || 0,
        artworkUrl: resolvedArtwork,
        source: 'smtc',
        coverColor: smtcSpotifyActive
          ? '#1db954'
          : smtcChromeActive
          ? '#3b82f6'
          : '#7c5cff',
      };
    }
    if (spotifyState) {
      return {
        id: `spotify-${spotifyUri || spotifyTitle}`,
        title: spotifyTitle,
        artist: spotifyArtist,
        album: spotifyAlbum,
        durationSec: spotifyDur || 0,
        artworkUrl: resolvedArtwork,
        source: 'spotify',
        spotifyUri,
        coverColor: '#1db954',
      };
    }
    return localTrack;
  }, [
    fallbackDurationSec,
    localTrack,
    resolvedArtwork,
    smtcAlbum,
    smtcArtist,
    smtcChromeActive,
    smtcDur,
    smtcSpotifyActive,
    smtcState?.available,
    smtcTitle,
    spotifyAlbum,
    spotifyArtist,
    spotifyDur,
    spotifyState,
    spotifyTitle,
    spotifyUri,
    usingLocal,
  ]);

  const playing =
    activeTrack?.source === 'smtc'
      ? Boolean(smtcState?.playing)
      : activeTrack?.source === 'spotify'
      ? resolvedSpotifyPlaying
      : localPlaying;

  const positionSec =
    activeTrack?.source === 'smtc'
      ? smtcState?.positionSec ?? 0
      : activeTrack?.source === 'spotify'
      ? spotifyState?.positionSec ?? 0
      : localPositionSec;

  const durationSec = activeTrack?.durationSec || 0;
  const spotifyDeviceName =
    spotifyState?.deviceName ||
    knownSpotifyDevice ||
    (smtcSpotifyActive ? 'Spotify Desktop PC' : null);

  const shouldPreferSmtc = Boolean(
    window.aenzoriaElectron?.smtcControl &&
      (activeTrack?.source === 'smtc' ||
        (activeTrack?.source === 'spotify' &&
          !isNotchSdkActive &&
          (smtcSpotifyActive || spotifyPremiumRequired)))
  );

  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.volume = Math.max(0, Math.min(1, volume / 100));
    }
  }, [volume]);

  useEffect(() => {
    if (!localTrack?.src) {
      if (audioElRef.current) audioElRef.current.pause();
      return;
    }
    if (!audioElRef.current) {
      audioElRef.current = new Audio();
    }
    const el = audioElRef.current;
    el.volume = Math.max(0, Math.min(1, volume / 100));
    if (el.src !== localTrack.src) {
      el.src = localTrack.src;
      el.currentTime = 0;
    }
    if (localPlaying) {
      el.play().catch(() => setLocalPlaying(false));
    } else {
      el.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localTrack?.id, localTrack?.src, localPlaying]);

  const scheduleSmtcRefresh = useCallback(() => {
    window.setTimeout(() => {
      window.aenzoriaElectron?.smtcControl?.('refresh').catch(() => {});
    }, 150);
    window.setTimeout(() => {
      window.aenzoriaElectron?.smtcControl?.('refresh').catch(() => {});
    }, 500);
  }, []);

  const nextTrack = useCallback(() => {
    if (shouldPreferSmtc || activeTrack?.source === 'smtc') {
      window.aenzoriaElectron?.smtcControl('next').catch(() => {});
      scheduleSmtcRefresh();
      return;
    }
    if (activeTrack?.source === 'spotify') {
      spotifyControl('next', undefined, isNotchSdkActive)
        .then(() => setSpotifySyncTick((t) => t + 1))
        .catch(() => {
          window.aenzoriaElectron?.smtcControl?.('next').catch(() => {});
          scheduleSmtcRefresh();
        });
      return;
    }
    if (localTracks.length === 0) {
      window.aenzoriaElectron?.smtcControl?.('next').catch(() => {});
      scheduleSmtcRefresh();
      return;
    }
    setLocalPositionSec(0);
    setCurrentIndex((prev) => {
      if (localTracks.length <= 1) return prev;
      if (shuffle) {
        let next = Math.floor(Math.random() * localTracks.length);
        if (next === prev) next = (prev + 1) % localTracks.length;
        return next;
      }
      return (prev + 1) % localTracks.length;
    });
  }, [
    activeTrack?.source,
    isNotchSdkActive,
    localTracks.length,
    scheduleSmtcRefresh,
    shouldPreferSmtc,
    shuffle,
  ]);

  const prevTrack = useCallback(() => {
    if (shouldPreferSmtc || activeTrack?.source === 'smtc') {
      window.aenzoriaElectron?.smtcControl('prev').catch(() => {});
      scheduleSmtcRefresh();
      return;
    }
    if (activeTrack?.source === 'spotify') {
      spotifyControl('prev', undefined, isNotchSdkActive)
        .then(() => setSpotifySyncTick((t) => t + 1))
        .catch(() => {
          window.aenzoriaElectron?.smtcControl?.('prev').catch(() => {});
          scheduleSmtcRefresh();
        });
      return;
    }
    if (localTracks.length === 0) {
      window.aenzoriaElectron?.smtcControl?.('prev').catch(() => {});
      scheduleSmtcRefresh();
      return;
    }
    setLocalPositionSec(0);
    setCurrentIndex((prev) => (prev - 1 + localTracks.length) % localTracks.length);
  }, [
    activeTrack?.source,
    isNotchSdkActive,
    localTracks.length,
    scheduleSmtcRefresh,
    shouldPreferSmtc,
  ]);

  useEffect(() => {
    if (!localPlaying || !localTrack?.src) return;
    const id = window.setInterval(() => {
      const el = audioElRef.current;
      if (!el) return;
      const cur = el.currentTime;
      const dur = el.duration;
      if (Number.isFinite(dur) && dur > 0 && dur !== localTrack.durationSec) {
        setLocalTracks((prev) =>
          prev.map((t, i) =>
            i === currentIndex ? { ...t, durationSec: Math.round(dur) } : t
          )
        );
      }
      setLocalPositionSec(cur);
      if (el.ended) {
        if (repeat) {
          el.currentTime = 0;
          el.play().catch(() => {});
        } else if (localTracks.length > 1) {
          nextTrack();
        } else {
          setLocalPlaying(false);
          setLocalPositionSec(0);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [localPlaying, localTrack, currentIndex, repeat, nextTrack, localTracks.length]);

  const togglePlay = useCallback(() => {
    if (shouldPreferSmtc || activeTrack?.source === 'smtc') {
      const nextPlaying = !playing;
      setSmtcState((p) => (p ? { ...p, playing: nextPlaying } : p));
      if (activeTrack?.source === 'spotify') {
        setSpotifyState((p) => (p ? { ...p, playing: nextPlaying } : p));
      }
      window.aenzoriaElectron
        ?.smtcControl(nextPlaying ? 'play' : 'pause')
        .catch(() => {
          window.aenzoriaElectron?.smtcControl?.('playPause').catch(() => {});
        });
      scheduleSmtcRefresh();
      return;
    }
    if (activeTrack?.source === 'spotify') {
      const action = playing ? 'pause' : 'play';
      setSpotifyState((p) => (p ? { ...p, playing: !p.playing } : p));
      spotifyControl(action, undefined, isNotchSdkActive)
        .then(() => setSpotifySyncTick((t) => t + 1))
        .catch(() => {
          window.aenzoriaElectron?.smtcControl?.(action).catch(() => {});
          scheduleSmtcRefresh();
        });
      return;
    }
    if (!localTrack && spotifyConnected) {
      spotifyControl('play', undefined, false)
        .then(() => setSpotifySyncTick((t) => t + 1))
        .catch(() => {
          window.aenzoriaElectron?.smtcControl?.('playPause').catch(() => {});
          scheduleSmtcRefresh();
        });
      return;
    }
    if (!localTrack) {
      window.aenzoriaElectron?.smtcControl?.('playPause').catch(() => {});
      scheduleSmtcRefresh();
      return;
    }
    setLocalPlaying((p) => !p);
  }, [
    activeTrack?.source,
    isNotchSdkActive,
    localTrack,
    playing,
    scheduleSmtcRefresh,
    shouldPreferSmtc,
    spotifyConnected,
  ]);

  const seek = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(durationSec || 0, sec));
      if (shouldPreferSmtc || activeTrack?.source === 'smtc') {
        const key = `${smtcState?.title || activeTrack?.title || ''}|${smtcState?.artist || activeTrack?.artist || ''}`;
        lastSeekLockRef.current = {
          until: Date.now() + 950,
          posSec: clamped,
          trackKey: key,
        };
        setSmtcState((p) => (p ? { ...p, positionSec: clamped } : p));
        if (activeTrack?.source === 'spotify') {
          setSpotifyState((p) => (p ? { ...p, positionSec: clamped } : p));
        }
        window.aenzoriaElectron?.smtcControl('seek', clamped).catch(() => {});
        return;
      }
      if (activeTrack?.source === 'spotify') {
        setSpotifyState((p) => (p ? { ...p, positionSec: clamped } : p));
        spotifyControl('seek', clamped, isNotchSdkActive).catch(() => {
          window.aenzoriaElectron?.smtcControl?.('seek', clamped).catch(() => {});
        });
        return;
      }
      setLocalPositionSec(clamped);
      if (localTrack?.src && audioElRef.current) {
        audioElRef.current.currentTime = clamped;
      }
    },
    [
      activeTrack?.artist,
      activeTrack?.source,
      activeTrack?.title,
      durationSec,
      isNotchSdkActive,
      localTrack?.src,
      shouldPreferSmtc,
      smtcState?.artist,
      smtcState?.title,
    ]
  );

  const setVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(vol)));
      setVolumeState(clamped);
      if (window.aenzoriaElectron?.setSystemVolume) {
        window.aenzoriaElectron.setSystemVolume(clamped).catch(() => {});
      }
      if (activeTrack?.source === 'spotify' && (isNotchSdkActive || !window.aenzoriaElectron?.setSystemVolume)) {
        spotifyControl('volume', clamped, isNotchSdkActive).catch(() => {});
      }
    },
    [activeTrack?.source, isNotchSdkActive]
  );

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const next = !prev;
      if (shouldPreferSmtc || activeTrack?.source === 'smtc') {
        window.aenzoriaElectron?.smtcControl('shuffle', next).catch(() => {});
      } else if (activeTrack?.source === 'spotify') {
        spotifyControl('shuffle', next, isNotchSdkActive).catch(() => {
          window.aenzoriaElectron?.smtcControl?.('shuffle', next).catch(() => {});
        });
      }
      return next;
    });
  }, [activeTrack?.source, isNotchSdkActive, shouldPreferSmtc]);

  const toggleRepeat = useCallback(() => {
    setRepeat((prev) => {
      const next = !prev;
      if (shouldPreferSmtc || activeTrack?.source === 'smtc') {
        window.aenzoriaElectron?.smtcControl('repeat', next).catch(() => {});
      } else if (activeTrack?.source === 'spotify') {
        spotifyControl('repeat', next, isNotchSdkActive).catch(() => {
          window.aenzoriaElectron?.smtcControl?.('repeat', next).catch(() => {});
        });
      }
      return next;
    });
  }, [activeTrack?.source, isNotchSdkActive, shouldPreferSmtc]);

  const selectTrack = useCallback((idx: number) => {
    setCurrentIndex(idx);
    setLocalPositionSec(0);
    setLocalPlaying(true);
  }, []);

  const addLocalFiles = useCallback((files: FileList | File[]) => {
    const added: TrackItem[] = [];
    Array.from(files).forEach((file) => {
      if (
        !file.type.startsWith('audio/') &&
        !/\.(mp3|wav|ogg|m4a|flac)$/i.test(file.name)
      ) {
        return;
      }
      const url = URL.createObjectURL(file);
      createdUrlsRef.current.push(url);
      const raw = file.name.replace(/\.[^.]+$/, '');
      const parts = raw.split(' - ');
      added.push({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: parts.length > 1 ? parts.slice(1).join(' - ').trim() : raw,
        artist: parts.length > 1 ? parts[0].trim() : 'Archivo local',
        album: 'Biblioteca local',
        durationSec: 180,
        src: url,
        source: 'local',
        coverColor: '#ff4d6d',
      });
    });

    if (added.length > 0) {
      setLocalTracks((prev) => {
        const next = [...prev, ...added];
        setCurrentIndex(prev.length);
        return next;
      });
      setLocalPositionSec(0);
      setLocalPlaying(true);
    }
  }, []);

  const connectSpotifyAccount = useCallback(async (clientId?: string) => {
    const prof = await connectSpotify(clientId);
    setSpotifySyncTick((t) => t + 1);
    return prof;
  }, []);

  const disconnectSpotifyAccount = useCallback(() => {
    disconnectSpotify();
    setSpotifyState(null);
  }, []);

  const playSpotifyTrack = useCallback(async (uri: string) => {
    setLocalPlaying(false);
    await playSpotifyUri(uri, true);
    window.setTimeout(() => setSpotifySyncTick((t) => t + 1), 350);
  }, []);

  const openSpotify = useCallback(async (uri?: string) => {
    return openSpotifyApp(uri);
  }, []);

  const syncSpotifyDevice = useCallback(
    async (target: 'notch' | 'desktop') => {
      if (window.aenzoriaElectron?.isElectron) {
        window.aenzoriaElectron.smtcControl?.('refresh').catch(() => {});
        window.aenzoriaElectron.refreshSystemState?.(false).catch(() => {});
      }
      if (!isSpotifyConnected()) {
        return {
          ok: true,
          deviceName: 'Spotify Desktop PC',
          message: 'Spotify Desktop PC · Sincronización activa vía Windows SMTC',
        };
      }
      const res = await transferSpotifyPlayback(target);
      window.setTimeout(() => setSpotifySyncTick((t) => t + 1), 350);
      return res;
    },
    []
  );

  const selectSmtcSession = useCallback(
    (appId: string) => {
      if (!appId) return;
      window.aenzoriaElectron?.smtcControl?.('selectSession', appId).catch(() => {});
      scheduleSmtcRefresh();
    },
    [scheduleSmtcRefresh]
  );

  const smtcSessions = useMemo(
    () => (Array.isArray(smtcState?.sessions) ? smtcState.sessions : []),
    [smtcState?.sessions]
  );

  return {
    tracks: localTracks,
    currentIndex,
    track: activeTrack,
    playing,
    positionSec,
    durationSec,
    shuffle,
    repeat,
    volume,
    spotifyConnected,
    spotifyProfile,
    spotifySdkReady,
    spotifyPremiumRequired,
    smtcSpotifyActive,
    smtcChromeActive,
    smtcSourceLabel,
    smtcSessions,
    activeSmtcSessionId: smtcState?.sourceApp || '',
    spotifyDeviceName,
    spotifyDiagnosticNotice,
    setVolume,
    syncExternalVolume: setVolumeState,
    togglePlay,
    setPlaying: setLocalPlaying,
    prevTrack,
    nextTrack,
    seek,
    toggleShuffle,
    toggleRepeat,
    selectTrack,
    selectSmtcSession,
    addLocalFiles,
    connectSpotifyAccount,
    disconnectSpotifyAccount,
    playSpotifyTrack,
    openSpotify,
    syncSpotifyDevice,
    triggerSpotifyRefresh: () => setSpotifySyncTick((t) => t + 1),
  };
}
