import { useCallback, useEffect, useRef, useState } from 'react';
import {
  connectSpotify,
  disconnectSpotify,
  fetchSpotifyPlayback,
  isSpotifyConnected,
  openSpotifyApp,
  playSpotifyUri,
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

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const createdUrlsRef = useRef<string[]>([]);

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

  // Event-driven subscription to Windows SMTC updates + immediate refresh on mount
  useEffect(() => {
    const bridge = window.aenzoriaElectron;
    if (!bridge?.onSmtcUpdate) return;
    const unsub = bridge.onSmtcUpdate((state) => {
      if (state?.available && state.title) {
        setSmtcState(state);
        if (
          isSpotifyConnected() &&
          state.sourceApp?.toLowerCase().includes('spotify')
        ) {
          setSpotifySyncTick((t) => t + 1);
        }
      } else {
        setSmtcState(null);
      }
    });
    bridge.smtcControl?.('refresh').catch(() => {
      bridge.refreshSystemState?.(false).catch(() => {});
    });
    return unsub;
  }, []);

  // Poll Spotify Web API only when connected (relaxed interval when Notch is collapsed)
  const refreshSpotify = useCallback(async () => {
    if (!isSpotifyConnected()) {
      setSpotifyState(null);
      return;
    }
    try {
      const st = await fetchSpotifyPlayback();
      setSpotifyState(st);
      if (st) {
        setShuffle(st.shuffleState);
        setRepeat(st.repeatState !== 'off');
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    if (!spotifyConnected) {
      setSpotifyState(null);
      return;
    }
    refreshSpotify();
    const intervalMs = expanded ? 3500 : 12000;
    const id = window.setInterval(refreshSpotify, intervalMs);
    return () => window.clearInterval(id);
  }, [expanded, refreshSpotify, spotifyConnected, spotifySyncTick]);

  // Interpolate Spotify position ONLY while actively playing (1s when expanded, 2s when collapsed)
  useEffect(() => {
    if (!spotifyState?.playing) return;
    const stepSec = expanded ? 1 : 2;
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

  // Interpolate Windows SMTC position ONLY while actively playing (1s when expanded, 2s when collapsed)
  useEffect(() => {
    if (!smtcState?.playing) return;
    const stepSec = expanded ? 1 : 2;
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

  const isNotchSdkActive = Boolean(
    spotifySdkReady && spotifyState?.deviceName === 'AENZORIA Notch'
  );

  const localTrack = localTracks[currentIndex] || null;
  const usingLocal = Boolean(
    localTrack && (localPlaying || (!spotifyState && !smtcState?.available))
  );

  // Merge live Windows SMTC Spotify Desktop telemetry with Spotify Web API for 0ms track/play sync
  const resolvedSpotifyPlaying =
    smtcSpotifyActive && !isNotchSdkActive && smtcState
      ? Boolean(smtcState.playing)
      : Boolean(spotifyState?.playing);

  // Active resolved track across Spotify > Windows SMTC > Local files
  const activeTrack: TrackItem | null =
    usingLocal && localTrack
      ? localTrack
      : spotifyState
      ? {
          id: `spotify-${spotifyState.trackUri || (smtcSpotifyActive && smtcState?.title ? smtcState.title : spotifyState.title)}`,
          title:
            smtcSpotifyActive && !isNotchSdkActive && smtcState?.title
              ? smtcState.title
              : spotifyState.title,
          artist:
            smtcSpotifyActive && !isNotchSdkActive && smtcState?.artist
              ? smtcState.artist
              : spotifyState.artist,
          album:
            smtcSpotifyActive && !isNotchSdkActive && smtcState?.album
              ? smtcState.album
              : spotifyState.album,
          durationSec:
            smtcSpotifyActive &&
            !isNotchSdkActive &&
            smtcState?.durationSec &&
            smtcState.durationSec > 0
              ? smtcState.durationSec
              : spotifyState.durationSec || 0,
          artworkUrl:
            spotifyState.artworkUrl ||
            (smtcSpotifyActive ? smtcState?.artworkUrl || undefined : undefined),
          source: 'spotify',
          spotifyUri: spotifyState.trackUri,
          coverColor: '#1db954',
        }
      : smtcState?.available
      ? {
          id: `smtc-${smtcState.title}-${smtcState.artist}`,
          title: smtcState.title,
          artist: smtcState.artist || (smtcSpotifyActive ? 'Spotify Desktop' : 'Windows Media'),
          album: smtcState.album || smtcState.sourceApp || 'Windows',
          durationSec:
            smtcState.durationSec && smtcState.durationSec > 0
              ? smtcState.durationSec
              : 0,
          artworkUrl: smtcState.artworkUrl || undefined,
          source: 'smtc',
          coverColor: smtcSpotifyActive ? '#1db954' : '#7c5cff',
        }
      : localTrack;

  const playing =
    activeTrack?.source === 'spotify'
      ? resolvedSpotifyPlaying
      : activeTrack?.source === 'smtc'
      ? Boolean(smtcState?.playing)
      : localPlaying;

  const positionSec =
    activeTrack?.source === 'spotify'
      ? smtcSpotifyActive &&
        !isNotchSdkActive &&
        smtcState &&
        smtcState.title === activeTrack.title &&
        smtcState.positionSec > 0
        ? smtcState.positionSec
        : spotifyState?.positionSec ?? 0
      : activeTrack?.source === 'smtc'
      ? smtcState?.positionSec ?? 0
      : localPositionSec;

  const durationSec = activeTrack?.durationSec || 0;
  const spotifyDeviceName =
    spotifyState?.deviceName ||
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

  const nextTrack = useCallback(() => {
    if (shouldPreferSmtc || activeTrack?.source === 'smtc') {
      window.aenzoriaElectron?.smtcControl('next').catch(() => {});
      return;
    }
    if (activeTrack?.source === 'spotify') {
      spotifyControl('next')
        .then(() => setSpotifySyncTick((t) => t + 1))
        .catch(() => {
          window.aenzoriaElectron?.smtcControl?.('next').catch(() => {});
        });
      return;
    }
    if (localTracks.length === 0) {
      window.aenzoriaElectron?.smtcControl?.('next').catch(() => {});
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
  }, [activeTrack?.source, localTracks.length, shouldPreferSmtc, shuffle]);

  const prevTrack = useCallback(() => {
    if (shouldPreferSmtc || activeTrack?.source === 'smtc') {
      window.aenzoriaElectron?.smtcControl('prev').catch(() => {});
      return;
    }
    if (activeTrack?.source === 'spotify') {
      spotifyControl('prev')
        .then(() => setSpotifySyncTick((t) => t + 1))
        .catch(() => {
          window.aenzoriaElectron?.smtcControl?.('prev').catch(() => {});
        });
      return;
    }
    if (localTracks.length === 0) {
      window.aenzoriaElectron?.smtcControl?.('prev').catch(() => {});
      return;
    }
    setLocalPositionSec(0);
    setCurrentIndex((prev) => (prev - 1 + localTracks.length) % localTracks.length);
  }, [activeTrack?.source, localTracks.length, shouldPreferSmtc]);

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
      return;
    }
    if (activeTrack?.source === 'spotify') {
      const action = playing ? 'pause' : 'play';
      setSpotifyState((p) => (p ? { ...p, playing: !p.playing } : p));
      spotifyControl(action)
        .then(() => setSpotifySyncTick((t) => t + 1))
        .catch(() => {
          window.aenzoriaElectron?.smtcControl?.(action).catch(() => {});
        });
      return;
    }
    if (!localTrack && spotifyConnected) {
      spotifyControl('play')
        .then(() => setSpotifySyncTick((t) => t + 1))
        .catch(() => {
          window.aenzoriaElectron?.smtcControl?.('playPause').catch(() => {});
        });
      return;
    }
    if (!localTrack) {
      window.aenzoriaElectron?.smtcControl?.('playPause').catch(() => {});
      return;
    }
    setLocalPlaying((p) => !p);
  }, [
    activeTrack?.source,
    localTrack,
    playing,
    shouldPreferSmtc,
    spotifyConnected,
  ]);

  const seek = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(durationSec || 0, sec));
      if (shouldPreferSmtc || activeTrack?.source === 'smtc') {
        setSmtcState((p) => (p ? { ...p, positionSec: clamped } : p));
        if (activeTrack?.source === 'spotify') {
          setSpotifyState((p) => (p ? { ...p, positionSec: clamped } : p));
        }
        window.aenzoriaElectron?.smtcControl('seek', clamped).catch(() => {});
        return;
      }
      if (activeTrack?.source === 'spotify') {
        setSpotifyState((p) => (p ? { ...p, positionSec: clamped } : p));
        spotifyControl('seek', clamped).catch(() => {
          window.aenzoriaElectron?.smtcControl?.('seek', clamped).catch(() => {});
        });
        return;
      }
      setLocalPositionSec(clamped);
      if (localTrack?.src && audioElRef.current) {
        audioElRef.current.currentTime = clamped;
      }
    },
    [activeTrack?.source, durationSec, localTrack?.src, shouldPreferSmtc]
  );

  const setVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(vol)));
      setVolumeState(clamped);
      if (activeTrack?.source === 'spotify' && isNotchSdkActive) {
        spotifyControl('volume', clamped).catch(() => {});
      } else if (window.aenzoriaElectron?.setSystemVolume) {
        window.aenzoriaElectron.setSystemVolume(clamped).catch(() => {});
      } else if (activeTrack?.source === 'spotify') {
        spotifyControl('volume', clamped).catch(() => {});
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
        spotifyControl('shuffle', next).catch(() => {
          window.aenzoriaElectron?.smtcControl?.('shuffle', next).catch(() => {});
        });
      }
      return next;
    });
  }, [activeTrack?.source, shouldPreferSmtc]);

  const toggleRepeat = useCallback(() => {
    setRepeat((prev) => {
      const next = !prev;
      if (shouldPreferSmtc || activeTrack?.source === 'smtc') {
        window.aenzoriaElectron?.smtcControl('repeat', next).catch(() => {});
      } else if (activeTrack?.source === 'spotify') {
        spotifyControl('repeat', next).catch(() => {
          window.aenzoriaElectron?.smtcControl?.('repeat', next).catch(() => {});
        });
      }
      return next;
    });
  }, [activeTrack?.source, shouldPreferSmtc]);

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
      const res = await transferSpotifyPlayback(target);
      window.setTimeout(() => setSpotifySyncTick((t) => t + 1), 350);
      return res;
    },
    []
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
    spotifyDeviceName,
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
    addLocalFiles,
    connectSpotifyAccount,
    disconnectSpotifyAccount,
    playSpotifyTrack,
    openSpotify,
    syncSpotifyDevice,
    triggerSpotifyRefresh: () => setSpotifySyncTick((t) => t + 1),
  };
}
