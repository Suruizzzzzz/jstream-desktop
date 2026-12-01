import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
  type RefObject,
} from 'react';
import { Track, RepeatMode } from '../types/music';
import { storageService } from '../services/storageService';
import { searchAlternateVideoId, fetchRelatedAutoplayTracks, normalizeTrackTitle } from '../services/onlineMusicService';
import { LyricData, getTrackLyrics, importTrackLrcFile } from '../services/lyricsService';
import { useToast } from './ToastContext';

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: (() => void) | undefined;
  }
}

type PlaybackEngine = 'audio' | 'youtube';
export type AudioState = 'idle' | 'buffering' | 'streaming' | 'error';

export function extractYouTubeVideoId(track: Track | null | undefined): string | null {
  if (!track) return null;
  if (track.youtubeVideoId && typeof track.youtubeVideoId === 'string' && track.youtubeVideoId.trim()) {
    const clean = track.youtubeVideoId.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(clean)) return clean;
  }
  if (track.youtube_id && typeof track.youtube_id === 'string' && track.youtube_id.trim()) {
    const clean = track.youtube_id.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(clean)) return clean;
  }

  // Check track.id: strip prefixes like cloud_youtube_, online_youtube_, track_yt_, youtube-, yt-
  if (track.id && typeof track.id === 'string') {
    const cleanId = track.id
      .replace(/^cloud_youtube_/, '')
      .replace(/^online_youtube_/, '')
      .replace(/^track_yt_/, '')
      .replace(/^youtube-/, '')
      .replace(/^yt-/, '')
      .split('&')[0]
      .split('?')[0];

    if (/^[a-zA-Z0-9_-]{11}$/.test(cleanId)) {
      return cleanId;
    }
  }

  // Check local_audio_uri if it contains a YouTube URL
  if (track.local_audio_uri) {
    const match = track.local_audio_uri.match(/(?:v=|youtu\.be\/|shorts\/|\/watch\/)([a-zA-Z0-9_-]{11})/);
    if (match) return match[1];
  }

  return null;
}

interface PlayerContextType {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  autoplay: boolean;
  toggleAutoplay: () => void;
  queue: Track[];
  queueIndex: number;
  activeEngine: PlaybackEngine;
  audioState: AudioState;
  playTrack: (track: Track, newQueue?: Track[], index?: number) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (timeInSeconds: number) => void;
  setVolume: (val: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  populateSmartArtistQueue: (track: Track) => Promise<void>;
  isRightPanelOpen: boolean;
  toggleRightPanel: () => void;
  setRightPanelOpen: (open: boolean) => void;
  focusSearch: () => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  isOnline: boolean;
  showLyrics: boolean;
  toggleLyrics: () => void;
  setShowLyrics: (show: boolean) => void;
  lyricsData: LyricData | null;
  isLyricsLoading: boolean;
  importLrcFile: () => Promise<void>;
  lyricsStyle: 'original' | 'syntax';
  setLyricsStyle: (style: 'original' | 'syntax') => void;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

export const PlayerProvider = ({ children }: { children: ReactNode }) => {
  const { showToast } = useToast();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const silentAudioRef = useRef<HTMLAudioElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Dual-Engine references
  const ytPlayerRef = useRef<any>(null);
  const ytReadyRef = useRef<boolean>(false);
  const pendingYtVideoIdRef = useRef<string | null>(null);
  const activeEngineRef = useRef<PlaybackEngine>('audio');
  const [activeEngine, setActiveEngine] = useState<PlaybackEngine>('audio');
  const [audioState, setAudioState] = useState<AudioState>('idle');

  // Network offline detection
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const isOnlineRef = useRef<boolean>(isOnline);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      isOnlineRef.current = true;
      showToast('Connection restored — back online.', 'info');
    };
    const handleOffline = () => {
      setIsOnline(false);
      isOnlineRef.current = false;
      showToast("You're offline — switching to offline library playback.", 'info');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showToast]);

  // Watchdogs & recovery
  const triedVideoIdsRef = useRef<Set<string>>(new Set());
  const isResolvingAlternateRef = useRef<boolean>(false);
  const bufferingWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const initialSettings = storageService.getSettings();
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const currentTrackRef = useRef<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const isPlayingRef = useRef<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolumeState] = useState<number>(initialSettings.volume ?? 0.8);
  const volumeRef = useRef<number>(initialSettings.volume ?? 0.8);
  const [isMuted, setIsMuted] = useState<boolean>(initialSettings.isMuted ?? false);
  const isMutedRef = useRef<boolean>(initialSettings.isMuted ?? false);
  const [shuffle, setShuffle] = useState<boolean>(initialSettings.shuffle ?? false);
  const [repeat, setRepeat] = useState<RepeatMode>(initialSettings.repeat ?? 'off');

  const [autoplay, setAutoplay] = useState<boolean>(() => {
    try {
      return localStorage.getItem('jstream_autoplay') !== 'false';
    } catch {
      return true;
    }
  });
  const autoplayRef = useRef<boolean>(true);
  useEffect(() => {
    autoplayRef.current = autoplay;
  }, [autoplay]);

  const toggleAutoplay = useCallback(() => {
    setAutoplay((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('jstream_autoplay', String(next));
      } catch {}
      return next;
    });
  }, []);

  // Single Source of Truth for Right Panel (Inspector)
  const [isRightPanelOpen, setIsRightPanelOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('jstream_right_panel_open');
      if (saved !== null) return saved === 'true';
      return window.innerWidth >= 1200;
    } catch {
      return true;
    }
  });

  const toggleRightPanel = useCallback(() => {
    setIsRightPanelOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('jstream_right_panel_open', String(next));
      } catch {}
      return next;
    });
  }, []);

  const setRightPanelOpen = useCallback((open: boolean) => {
    setIsRightPanelOpen(open);
    try {
      localStorage.setItem('jstream_right_panel_open', String(open));
    } catch {}
  }, []);

  const playedHistoryIdsRef = useRef<Set<string>>(new Set());
  const isFetchingAutoplayRef = useRef<boolean>(false);

  const [showLyrics, setShowLyrics] = useState<boolean>(false);
  const [lyricsData, setLyricsData] = useState<LyricData | null>(null);
  const [isLyricsLoading, setIsLyricsLoading] = useState<boolean>(false);
  const [lyricsStyle, setLyricsStyleState] = useState<'original' | 'syntax'>(() => {
    try {
      const saved = localStorage.getItem('jstream_lyrics_style');
      return (saved as 'original' | 'syntax') || 'original';
    } catch {
      return 'original';
    }
  });

  const setLyricsStyle = useCallback((style: 'original' | 'syntax') => {
    setLyricsStyleState(style);
    try {
      localStorage.setItem('jstream_lyrics_style', style);
    } catch {}
  }, []);

  const toggleLyrics = useCallback(() => {
    setShowLyrics((prev) => !prev);
  }, []);

  // Fetch lyrics whenever currentTrack changes
  useEffect(() => {
    let isCancelled = false;
    if (!currentTrack) {
      setLyricsData(null);
      setIsLyricsLoading(false);
      return;
    }

    setIsLyricsLoading(true);
    getTrackLyrics(currentTrack)
      .then((data) => {
        if (!isCancelled) {
          setLyricsData(data);
          setIsLyricsLoading(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.warn('[PlayerContext] Failed to load lyrics:', err);
          setLyricsData(null);
          setIsLyricsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [currentTrack]);

  const importLrcFile = useCallback(async () => {
    if (!currentTrack) return;
    setIsLyricsLoading(true);
    try {
      const imported = await importTrackLrcFile(currentTrack);
      if (imported) {
        setLyricsData(imported);
        showToast('Successfully attached .lrc lyrics.', 'success');
      }
    } catch (e) {
      console.error('[PlayerContext] Import .lrc error:', e);
      showToast('Failed to import .lrc file.', 'error');
    } finally {
      setIsLyricsLoading(false);
    }
  }, [currentTrack, showToast]);

  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const queueRef = useRef<Track[]>([]);
  const queueIndexRef = useRef<number>(-1);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    queueIndexRef.current = queueIndex;
  }, [queueIndex]);

  // Keep refs in sync
  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  // Check and pre-fetch upcoming autoplay tracks when <= 15s remaining and last track in queue
  const checkAutoplayPrefetch = useCallback(async (curTime: number, totalDur: number) => {
    if (!autoplayRef.current || isFetchingAutoplayRef.current || totalDur <= 0) return;
    if (totalDur - curTime > 15) return;
    if (queueIndexRef.current < queueRef.current.length - 1) return;
    const cur = currentTrackRef.current;
    if (!cur) return;

    isFetchingAutoplayRef.current = true;
    console.info('[AudioEngine] 15s remaining & last track in queue: pre-fetching related autoplay tracks...');
    try {
      const related = await fetchRelatedAutoplayTracks(cur, playedHistoryIdsRef.current);
      if (related && related.length > 0) {
        setQueue((prev) => {
          const prevIds = new Set(prev.map((p) => p.id));
          const toAdd = related.filter((r) => !prevIds.has(r.id));
          if (toAdd.length === 0) return prev;
          console.info(`[AudioEngine] Pre-fetched ${toAdd.length} autoplay tracks:`, toAdd.map((t) => t.title));
          return [...prev, ...toAdd];
        });
      }
    } catch (e) {
      console.warn('[AudioEngine] Autoplay prefetch error:', e);
    } finally {
      isFetchingAutoplayRef.current = false;
    }
  }, []);

  // Smart Up Next population for artist & related mix, excluding duplicate track titles
  const populateSmartArtistQueue = useCallback(async (track: Track) => {
    if (!isOnlineRef.current) {
      const allLocal = storageService
        .getTracks()
        .filter((t) => t.source === 'local' || Boolean(t.file_path));
      if (allLocal.length === 0) return;
      const sameArtist = allLocal.filter(
        (t) => t.artist.toLowerCase() === track.artist.toLowerCase() && t.id !== track.id
      );
      const otherLocal = allLocal.filter(
        (t) => t.id !== track.id && !sameArtist.some((s) => s.id === t.id)
      );
      const candidates = [...sameArtist, ...otherLocal];
      if (candidates.length > 0) {
        setQueue((prev) => {
          const prevIds = new Set(prev.map((p) => p.id));
          const toAdd = candidates.filter((c) => !prevIds.has(c.id)).slice(0, 5);
          return [...prev, ...toAdd];
        });
      }
      return;
    }

    try {
      const related = await fetchRelatedAutoplayTracks(track, playedHistoryIdsRef.current);
      if (related && related.length > 0) {
        setQueue((prev) => {
          const prevIds = new Set(prev.map((p) => p.id));
          const normalizedBase = normalizeTrackTitle(track.title);
          const toAdd = related.filter((r) => {
            if (prevIds.has(r.id)) return false;
            const normTitle = normalizeTrackTitle(r.title);
            if (normTitle && normalizedBase && (normTitle === normalizedBase || normTitle.includes(normalizedBase) || normalizedBase.includes(normTitle))) {
              return false;
            }
            return true;
          });
          if (toAdd.length === 0) return prev;
          console.info(`[AudioEngine] Smart queue populated with ${toAdd.length} related tracks for ${track.artist}`);
          return [...prev, ...toAdd];
        });
      }
    } catch (err) {
      console.warn('[AudioEngine] Smart queue population error:', err);
    }
  }, []);

  const checkAutoplayPrefetchRef = useRef<(curTime: number, totalDur: number) => void>(() => {});
  useEffect(() => {
    checkAutoplayPrefetchRef.current = checkAutoplayPrefetch;
  }, [checkAutoplayPrefetch]);

  // Keep activeEngine state synced
  const setEngine = useCallback((eng: PlaybackEngine) => {
    activeEngineRef.current = eng;
    setActiveEngine(eng);
  }, []);

  const nextTrackRef = useRef<() => void>(() => {});
  const routeToYouTubeRef = useRef<(vid: string) => void>(() => {});

  const clearWatchdogs = useCallback(() => {
    if (bufferingWatchdogRef.current) {
      clearTimeout(bufferingWatchdogRef.current);
      bufferingWatchdogRef.current = null;
    }
  }, []);

  // 1. Initialize HTML Audio Element (Engine 1)
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = isMuted ? 0 : volume;
    audioRef.current = audio;

    const onTimeUpdate = () => {
      // STRICT: ONLY advance currentTime from real HTML5 audio when actively playing
      if (
        activeEngineRef.current === 'audio' &&
        audioRef.current &&
        !audioRef.current.paused &&
        typeof audioRef.current.currentTime === 'number'
      ) {
        const cur = audioRef.current.currentTime;
        const dur = audioRef.current.duration || 0;
        setCurrentTime(cur);
        checkAutoplayPrefetchRef.current(cur, dur);
      }
    };

    const onLoadedMetadata = () => {
      if (activeEngineRef.current === 'audio') {
        const dur = audio.duration || 0;
        if (dur > 0) setDuration(dur);
      }
    };

    const onPlaying = () => {
      if (activeEngineRef.current === 'audio') {
        console.info('[AudioEngine] HTML5 <audio> playing event fired with sound');
        clearWatchdogs();
        setIsPlaying(true);
        isPlayingRef.current = true;
        setAudioState('streaming');
      }
    };

    const onWaiting = () => {
      if (activeEngineRef.current === 'audio') {
        console.info('[AudioEngine] HTML5 <audio> waiting/buffering...');
        setAudioState('buffering');
      }
    };

    const onPause = () => {
      if (activeEngineRef.current === 'audio') {
        setIsPlaying(false);
        isPlayingRef.current = false;
      }
    };

    const onEnded = () => {
      if (activeEngineRef.current === 'audio') {
        console.info('[AudioEngine] HTML5 <audio> track ended');
        clearWatchdogs();
        nextTrackRef.current();
      }
    };

    const onError = () => {
      if (activeEngineRef.current === 'audio') {
        const cur = currentTrackRef.current;
        console.error('[AudioEngine] HTML5 <audio> error event for track:', cur?.title, audio.error);
        const videoId = extractYouTubeVideoId(cur);

        if (videoId) {
          console.info('[AudioEngine] HTML5 <audio> failed, falling back to YouTube IFrame engine for video:', videoId);
          routeToYouTubeRef.current(videoId);
        } else {
          setAudioState('error');
          setIsPlaying(false);
          isPlayingRef.current = false;
          showToast(`Playback error for "${cur?.title || 'track'}".`, 'error');
        }
      }
    };

    const onStalled = () => {
      if (activeEngineRef.current === 'audio' && audio.currentTime < 1) {
        const cur = currentTrackRef.current;
        const videoId = extractYouTubeVideoId(cur);
        if (videoId) {
          console.warn('[AudioEngine] HTML5 <audio> stalled at start, switching to YouTube engine:', videoId);
          routeToYouTubeRef.current(videoId);
        }
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    audio.addEventListener('stalled', onStalled);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('stalled', onStalled);
      audio.pause();
    };
  }, [isMuted, volume, showToast, clearWatchdogs]);

  // 2. YouTube Error Handler with Automatic Embed-Restricted Alternate Fallback
  const handleYouTubeError = useCallback(
    async (errorCode: number) => {
      console.error(`[AudioEngine] YouTube error code ${errorCode} received`);
      const cur = currentTrackRef.current;
      if (!cur) return;

      const currentVid = extractYouTubeVideoId(cur);
      if (currentVid) {
        triedVideoIdsRef.current.add(currentVid);
      }

      // Codes: 101/150 (embedding disabled), 100 (video private/not found), 2/5 (invalid params/HTML5 error)
      if (
        !isResolvingAlternateRef.current &&
        (errorCode === 101 ||
          errorCode === 150 ||
          errorCode === 100 ||
          errorCode === 2 ||
          errorCode === 5)
      ) {
        isResolvingAlternateRef.current = true;
        setAudioState('buffering');
        console.info(
          `[AudioEngine] Video ${currentVid} restricted (code ${errorCode}). Searching alternate embeddable audio/lyric version for "${cur.title} - ${cur.artist}"...`
        );

        try {
          const alternateId = await searchAlternateVideoId(
            cur.title,
            cur.artist,
            Array.from(triedVideoIdsRef.current)
          );

          if (alternateId) {
            console.info(`[AudioEngine] Found alternate playable video ID: ${alternateId}`);
            triedVideoIdsRef.current.add(alternateId);
            const updatedTrack: Track = {
              ...cur,
              youtubeVideoId: alternateId,
              youtube_id: alternateId,
            };
            setCurrentTrack(updatedTrack);
            currentTrackRef.current = updatedTrack;
            routeToYouTubeRef.current(alternateId);
            isResolvingAlternateRef.current = false;
            return;
          }
        } catch (err) {
          console.warn('[AudioEngine] Alternate search failed:', err);
        }
        isResolvingAlternateRef.current = false;
      }

      clearWatchdogs();
      setAudioState('error');
      setIsPlaying(false);
      isPlayingRef.current = false;
      showToast(
        `Playback restricted by content owner for "${cur.title}". Please try another track.`,
        'error'
      );
    },
    [showToast, clearWatchdogs]
  );

  // 8-Second Buffering Watchdog
  const startBufferingWatchdog = useCallback(
    (vid: string) => {
      clearWatchdogs();
      bufferingWatchdogRef.current = setTimeout(async () => {
        if (activeEngineRef.current === 'youtube' && !isPlayingRef.current) {
          console.warn(`[AudioEngine] 8-second buffering watchdog triggered for video: ${vid}. Attempting alternate...`);
          triedVideoIdsRef.current.add(vid);
          const cur = currentTrackRef.current;
          if (!cur) return;

          try {
            const altId = await searchAlternateVideoId(
              cur.title,
              cur.artist,
              Array.from(triedVideoIdsRef.current)
            );
            if (altId) {
              console.info(`[AudioEngine] Watchdog recovered with alternate video: ${altId}`);
              triedVideoIdsRef.current.add(altId);
              routeToYouTubeRef.current(altId);
              return;
            }
          } catch (e) {
            console.error('[AudioEngine] Watchdog alternate search error:', e);
          }

          setAudioState('error');
          setIsPlaying(false);
          isPlayingRef.current = false;
          showToast(`Stream connection timed out for "${cur.title}". Please try another track.`, 'error');
        }
      }, 8000);
    },
    [clearWatchdogs, showToast]
  );

  // 3. Eagerly Mount YouTube IFrame API on App Mount
  useEffect(() => {
    // 1. Eagerly inject YouTube IFrame API script on mount
    if (!document.getElementById('jstream-yt-iframe-api')) {
      console.info('[AudioEngine] Eagerly injecting YouTube IFrame API script on mount...');
      const script = document.createElement('script');
      script.id = 'jstream-yt-iframe-api';
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(script);
    }

    const initYT = () => {
      if (!window.YT || !window.YT.Player || ytReadyRef.current || ytPlayerRef.current) return;

      const container = document.getElementById('jstream-yt-player-container');
      if (!container) return;

      let host = document.getElementById('jstream-yt-player-host');
      if (!host) {
        host = document.createElement('div');
        host.id = 'jstream-yt-player-host';
        container.appendChild(host);
      }

      try {
        console.info('[AudioEngine] Initializing eager YT.Player...');
        ytPlayerRef.current = new window.YT.Player('jstream-yt-player-host', {
          height: '135',
          width: '240',
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            rel: 0,
            playsinline: 1,
            origin: window.location.origin.startsWith('http') ? window.location.origin : undefined,
            enablejsapi: 1,
          },
          events: {
            onReady: (event: any) => {
              console.info('[AudioEngine] YT.Player onReady fired! Unmuting and preparing queue...');
              ytReadyRef.current = true;
              try {
                event.target.unMute();
                event.target.setVolume(Math.round(volumeRef.current * 100));
                if (isMutedRef.current) event.target.mute();
              } catch (e) {
                console.warn('[AudioEngine] onReady unmute error:', e);
              }

              // Play queued video if requested before player finished initializing
              if (pendingYtVideoIdRef.current) {
                const vid = pendingYtVideoIdRef.current;
                pendingYtVideoIdRef.current = null;
                console.info('[AudioEngine] onReady: Playing pending queued video ID:', vid);
                try {
                  event.target.loadVideoById(vid);
                  event.target.unMute();
                  event.target.setVolume(Math.round(volumeRef.current * 100));
                  event.target.playVideo();
                } catch (e) {
                  console.error('[AudioEngine] Failed to start queued YouTube video onReady:', e);
                }
              }
            },
            onStateChange: (event: any) => {
              if (activeEngineRef.current === 'youtube') {
                // YT.PlayerState.PLAYING = 1
                if (event.data === 1) {
                  console.info('[AudioEngine] YouTube state: PLAYING (1) - stream connected with audio');
                  clearWatchdogs();
                  try {
                    event.target.unMute();
                    event.target.setVolume(Math.round(volumeRef.current * 100));
                    if (isMutedRef.current) event.target.mute();
                  } catch (e) {
                    console.warn('[AudioEngine] Failed to unmute on PLAYING:', e);
                  }
                  setIsPlaying(true);
                  isPlayingRef.current = true;
                  setAudioState('streaming');
                  try {
                    const dur = event.target.getDuration() || 0;
                    if (dur > 0) setDuration(dur);
                  } catch {}
                }
                // YT.PlayerState.BUFFERING = 3
                else if (event.data === 3) {
                  console.info('[AudioEngine] YouTube state: BUFFERING (3)');
                  setAudioState('buffering');
                }
                // YT.PlayerState.PAUSED = 2
                else if (event.data === 2) {
                  console.info('[AudioEngine] YouTube state: PAUSED (2)');
                  setIsPlaying(false);
                  isPlayingRef.current = false;
                }
                // YT.PlayerState.ENDED = 0
                else if (event.data === 0) {
                  console.info('[AudioEngine] YouTube state: ENDED (0)');
                  clearWatchdogs();
                  nextTrackRef.current();
                }
              }
            },
            onError: (event: any) => {
              const errorCode = event.data;
              console.error('[AudioEngine] YouTube onError event, code:', errorCode);
              handleYouTubeError(errorCode);
            },
          },
        });
      } catch (e) {
        console.warn('[AudioEngine] Could not initialize YT.Player:', e);
      }
    };

    const intervalTimer = setInterval(() => {
      if (window.YT && window.YT.Player) {
        initYT();
        if (ytReadyRef.current) {
          clearInterval(intervalTimer);
        }
      }
    }, 100);

    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevCallback) prevCallback();
      initYT();
    };

    return () => {
      clearInterval(intervalTimer);
      clearWatchdogs();
      try {
        ytPlayerRef.current?.destroy?.();
      } catch {}
      ytReadyRef.current = false;
      ytPlayerRef.current = null;
    };
  }, [clearWatchdogs, handleYouTubeError]);

  // 4. Strict YouTube Time Polling: ONLY when player.getPlayerState() === 1 (PLAYING)
  useEffect(() => {
    let timer: number | null = null;

    if (activeEngine === 'youtube') {
      timer = window.setInterval(() => {
        if (ytReadyRef.current && ytPlayerRef.current) {
          try {
            const playerState = ytPlayerRef.current.getPlayerState?.();
            // NEVER fake currentTime: only advance when engine state is 1 (PLAYING)
            if (playerState === 1) {
              const cur = ytPlayerRef.current.getCurrentTime?.() || 0;
              const dur = ytPlayerRef.current.getDuration?.() || 0;
              setCurrentTime(cur);
              if (dur > 0) setDuration(dur);
              checkAutoplayPrefetchRef.current(cur, dur);
            }
          } catch {}
        }
      }, 250);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [activeEngine]);

  // 5. Sync volume & mute across BOTH engines
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }

    if (ytReadyRef.current && ytPlayerRef.current?.setVolume) {
      try {
        ytPlayerRef.current.setVolume(Math.round(volume * 100));
        if (isMuted) {
          ytPlayerRef.current.mute?.();
        } else {
          ytPlayerRef.current.unMute?.();
        }
      } catch {}
    }

    storageService.saveSettings({ volume, isMuted, shuffle, repeat });
  }, [volume, isMuted, shuffle, repeat]);

  // Windows SMTC Keep-Alive Audio Element for YouTube Playback
  useEffect(() => {
    // 44-byte silent WAV PCM data URI
    const silentWavUri =
      'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
    const audio = new Audio(silentWavUri);
    audio.loop = true;
    audio.volume = 0.001;
    silentAudioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
      silentAudioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!silentAudioRef.current) return;
    if (activeEngine === 'youtube' && isPlaying) {
      silentAudioRef.current.play().catch(() => {});
    } else {
      silentAudioRef.current.pause();
    }
  }, [activeEngine, isPlaying]);

  // 6. Update MediaSession API for Windows native overlay (SMTC) and media keys
  useEffect(() => {
    if ('mediaSession' in navigator && currentTrack) {
      const artworkSrc = currentTrack.thumbnail || currentTrack.local_artwork_uri || '/icon.png';
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title || 'Unknown Title',
        artist: currentTrack.artist || 'JStream',
        album: 'JStream',
        artwork: [
          {
            src: artworkSrc,
            sizes: '512x512',
            type: artworkSrc.endsWith('.png') ? 'image/png' : 'image/jpeg',
          },
        ],
      });

      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    }
  }, [currentTrack, isPlaying]);

  // Update MediaSession Position State for Windows Scrub Bar
  useEffect(() => {
    if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession && duration > 0) {
      try {
        navigator.mediaSession.setPositionState({
          duration: Math.max(0, duration),
          playbackRate: 1,
          position: Math.min(Math.max(0, currentTime), duration),
        });
      } catch {}
    }
  }, [currentTime, duration]);

  // Route to YouTube engine implementation
  const routeToYouTube = useCallback(
    (vid: string) => {
      setEngine('youtube');
      setAudioState('buffering');
      triedVideoIdsRef.current.add(vid);
      startBufferingWatchdog(vid);
      console.info('[AudioEngine] routeToYouTube called with videoId:', vid);

      // Stop HTML audio
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }

      if (ytReadyRef.current && ytPlayerRef.current) {
        try {
          console.info('[AudioEngine] Player is ready. Calling loadVideoById:', vid);
          ytPlayerRef.current.loadVideoById(vid);
          ytPlayerRef.current.unMute?.();
          ytPlayerRef.current.setVolume?.(Math.round(volumeRef.current * 100));
          ytPlayerRef.current.playVideo?.();
        } catch (e) {
          console.warn('[AudioEngine] loadVideoById error, retrying with cueVideoById:', e);
          try {
            ytPlayerRef.current.cueVideoById(vid);
            ytPlayerRef.current.unMute?.();
            ytPlayerRef.current.setVolume?.(Math.round(volumeRef.current * 100));
            ytPlayerRef.current.playVideo?.();
          } catch (err) {
            console.error('[AudioEngine] YouTube playback failed:', err);
            handleYouTubeError(150);
          }
        }
      } else {
        console.info('[AudioEngine] YouTube player not ready yet. Queued pending video ID:', vid);
        pendingYtVideoIdRef.current = vid;
      }
    },
    [setEngine, startBufferingWatchdog, handleYouTubeError]
  );

  useEffect(() => {
    routeToYouTubeRef.current = routeToYouTube;
  }, [routeToYouTube]);

  // Direct Audio Player Helper with 2.5s Hard Timeout
  const playWithAudio = useCallback(
    (uri: string, timeoutMs = 2500, fallbackVid?: string | null) => {
      setEngine('audio');
      setAudioState('buffering');
      clearWatchdogs();

      try {
        ytPlayerRef.current?.stopVideo?.();
      } catch {}

      const audio = audioRef.current;
      if (!audio) return;

      console.info('[AudioEngine] Starting HTML5 <audio> playback:', uri);
      audio.src = uri;
      audio.currentTime = 0;

      let hasStarted = false;

      const timeoutTimer = setTimeout(() => {
        if (!hasStarted && activeEngineRef.current === 'audio') {
          console.warn(`[AudioEngine] <audio> connection timed out after ${timeoutMs}ms`);
          if (fallbackVid) {
            console.info('[AudioEngine] Switching to YouTube IFrame engine after <audio> timeout:', fallbackVid);
            routeToYouTube(fallbackVid);
          } else {
            setAudioState('error');
            setIsPlaying(false);
            isPlayingRef.current = false;
            showToast('Stream connection timed out', 'error');
          }
        }
      }, timeoutMs);

      audio
        .play()
        .then(() => {
          hasStarted = true;
          clearTimeout(timeoutTimer);
          console.info('[AudioEngine] HTML5 <audio> playing successfully');
          setIsPlaying(true);
          isPlayingRef.current = true;
          setAudioState('streaming');
        })
        .catch((err) => {
          hasStarted = true;
          clearTimeout(timeoutTimer);
          console.error('[AudioEngine] HTML5 <audio>.play() failed:', err);
          if (fallbackVid) {
            console.info('[AudioEngine] Falling back to YouTube IFrame engine:', fallbackVid);
            routeToYouTube(fallbackVid);
          } else {
            setAudioState('error');
            setIsPlaying(false);
            isPlayingRef.current = false;
            showToast('Playback error for this track', 'error');
          }
        });
    },
    [setEngine, clearWatchdogs, routeToYouTube, showToast]
  );

  // 7. Play Track with Dual-Engine Resolution
  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[], index?: number) => {
      if (newQueue) {
        setQueue(newQueue);
        const idx = index !== undefined ? index : newQueue.findIndex((t) => t.id === track.id);
        setQueueIndex(idx >= 0 ? idx : 0);
      } else {
        setQueue((prev) => {
          const exists = prev.findIndex((t) => t.id === track.id);
          if (exists >= 0) {
            setQueueIndex(exists);
            return prev;
          }
          const next = [...prev, track];
          setQueueIndex(next.length - 1);
          return next;
        });
      }

      // Reset state for new track
      clearWatchdogs();
      triedVideoIdsRef.current.clear();
      if (track.id) playedHistoryIdsRef.current.add(track.id);
      if (track.youtubeVideoId) playedHistoryIdsRef.current.add(track.youtubeVideoId);
      if (track.youtube_id) playedHistoryIdsRef.current.add(track.youtube_id);
      storageService.addRecentTrack(track);
      setCurrentTrack(track);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      setIsPlaying(false);
      isPlayingRef.current = false;
      setAudioState('buffering');

      // Rule 1: Strictly Local offline files use HTML5 <audio>
      if (track.source === 'local') {
        playWithAudio(track.local_audio_uri, 5000);
        return;
      }

      // Check offline mode for online streams
      const isLocal =
        Boolean(track.file_path) ||
        (track.local_audio_uri &&
          !track.local_audio_uri.startsWith('http://') &&
          !track.local_audio_uri.startsWith('https://') &&
          !track.local_audio_uri.includes('youtube.com') &&
          !track.local_audio_uri.includes('youtu.be'));

      if (!isOnlineRef.current && !isLocal) {
        showToast("You're offline — connect to the internet to stream online tracks", 'info');
        setAudioState('idle');
        setIsPlaying(false);
        isPlayingRef.current = false;
        return;
      }

      // Rule 2: Online Audius with a direct audio URI
      if (track.source === 'audius' && track.local_audio_uri) {
        playWithAudio(track.local_audio_uri, 2500);
        return;
      }

      // Rule 3: Online YouTube tracks -> Go STRAIGHT to YouTube IFrame!
      let videoId = extractYouTubeVideoId(track);

      if (!videoId) {
        console.info(`[AudioEngine] videoId not found directly on track "${track.title}". Searching alternate video ID...`);
        setAudioState('buffering');
        try {
          videoId = await searchAlternateVideoId(track.title, track.artist, []);
        } catch (err) {
          console.error('[AudioEngine] Alternate search failed:', err);
        }
      }

      if (videoId) {
        console.info(`[AudioEngine] Online YouTube track "${track.title}" -> Starting YouTube IFrame immediately with ID: ${videoId}`);
        routeToYouTube(videoId);
      } else {
        console.error(`[AudioEngine] Could not resolve video ID for track: "${track.title}"`);
        setAudioState('error');
        setIsPlaying(false);
        isPlayingRef.current = false;
        showToast(`Could not stream "${track.title}". No playable source found.`, 'error');
      }
    },
    [clearWatchdogs, playWithAudio, routeToYouTube, showToast]
  );

  // 8. Toggle Play/Pause across active engine
  const togglePlayPause = useCallback(() => {
    if (!currentTrack && queue.length > 0) {
      playTrack(queue[0], queue, 0);
      return;
    }

    if (activeEngineRef.current === 'youtube') {
      if (ytReadyRef.current && ytPlayerRef.current) {
        try {
          const state = ytPlayerRef.current.getPlayerState?.();
          if (state === 1) {
            ytPlayerRef.current.pauseVideo?.();
            setIsPlaying(false);
            isPlayingRef.current = false;
            setAudioState('idle');
          } else {
            ytPlayerRef.current.unMute?.();
            ytPlayerRef.current.setVolume?.(Math.round(volumeRef.current * 100));
            ytPlayerRef.current.playVideo?.();
            setAudioState('buffering');
          }
        } catch (e) {
          console.warn('[AudioEngine] togglePlayPause error:', e);
        }
      }
    } else {
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.paused) {
        audio
          .play()
          .then(() => {
            setIsPlaying(true);
            isPlayingRef.current = true;
            setAudioState('streaming');
          })
          .catch((e) => {
            console.error('[AudioEngine] Play error on toggle:', e);
            setAudioState('error');
          });
      } else {
        audio.pause();
        setIsPlaying(false);
        isPlayingRef.current = false;
        setAudioState('idle');
      }
    }
  }, [currentTrack, queue, playTrack]);

  // 9. Next track logic with Shuffle and Repeat handling
  const nextTrack = useCallback(() => {
    if (queue.length === 0) return;

    if (repeat === 'one') {
      if (activeEngineRef.current === 'youtube') {
        try {
          ytPlayerRef.current?.seekTo?.(0, true);
          ytPlayerRef.current?.playVideo?.();
        } catch {}
      } else {
        const audio = audioRef.current;
        if (audio) {
          audio.currentTime = 0;
          audio.play().catch(console.warn);
        }
      }
      return;
    }

    let nextIdx = queueIndex + 1;
    if (shuffle) {
      if (!isOnlineRef.current) {
        const localIndices = queue
          .map((t, idx) => ({ t, idx }))
          .filter(
            ({ t, idx }) =>
              idx !== queueIndex && (t.source === 'local' || Boolean(t.file_path))
          )
          .map(({ idx }) => idx);

        if (localIndices.length > 0) {
          nextIdx = localIndices[Math.floor(Math.random() * localIndices.length)];
        } else {
          nextIdx = queue.length;
        }
      } else {
        nextIdx = Math.floor(Math.random() * queue.length);
      }
    } else if (!isOnlineRef.current) {
      // Offline mode: find next local track in the queue
      while (
        nextIdx < queue.length &&
        queue[nextIdx].source !== 'local' &&
        !queue[nextIdx].file_path
      ) {
        nextIdx++;
      }
    }

    if (nextIdx < queue.length) {
      const nextTrk = queue[nextIdx];
      if (nextTrk) {
        setQueueIndex(nextIdx);
        playTrack(nextTrk, queue, nextIdx);
        return;
      }
    }

    // End of queue reached:
    if (repeat === 'all') {
      let firstIdx = 0;
      if (!isOnlineRef.current) {
        while (
          firstIdx < queue.length &&
          queue[firstIdx].source !== 'local' &&
          !queue[firstIdx].file_path
        ) {
          firstIdx++;
        }
      }
      if (firstIdx < queue.length) {
        setQueueIndex(firstIdx);
        playTrack(queue[firstIdx], queue, firstIdx);
        return;
      }
    }

    if (autoplay && currentTrackRef.current) {
      const cur = currentTrackRef.current;

      if (!isOnlineRef.current) {
        // Offline Auto-Play: strictly use available local/downloaded tracks
        const allLocal = storageService
          .getTracks()
          .filter((t) => t.source === 'local' || Boolean(t.file_path));

        const unplayed = allLocal.filter((t) => !playedHistoryIdsRef.current.has(t.id));
        const pool = unplayed.length > 0 ? unplayed : allLocal.filter((t) => t.id !== cur.id);

        if (pool.length > 0) {
          const nextLocal = pool[Math.floor(Math.random() * pool.length)];
          setQueue((prev) => {
            const newQueue = [...prev, nextLocal];
            const targetIdx = prev.length;
            setQueueIndex(targetIdx);
            playTrack(nextLocal, newQueue, targetIdx);
            return newQueue;
          });
        } else {
          setIsPlaying(false);
          isPlayingRef.current = false;
          setAudioState('idle');
        }
        return;
      }

      console.info('[AudioEngine] End of queue reached with Autoplay enabled. Fetching radio tracks...');
      setAudioState('buffering');
      fetchRelatedAutoplayTracks(cur, playedHistoryIdsRef.current)
        .then((related) => {
          if (related && related.length > 0) {
            setQueue((prev) => {
              const prevIds = new Set(prev.map((p) => p.id));
              const toAdd = related.filter((r) => !prevIds.has(r.id));
              const newQueue = [...prev, ...toAdd];
              const targetIdx = prev.length;
              if (newQueue[targetIdx]) {
                setQueueIndex(targetIdx);
                playTrack(newQueue[targetIdx], newQueue, targetIdx);
              }
              return newQueue;
            });
          } else {
            setIsPlaying(false);
            isPlayingRef.current = false;
            setAudioState('idle');
          }
        })
        .catch((e) => {
          console.error('[AudioEngine] Autoplay fetch failed at end of queue:', e);
          setIsPlaying(false);
          isPlayingRef.current = false;
          setAudioState('idle');
        });
      return;
    }

    setIsPlaying(false);
    isPlayingRef.current = false;
    setAudioState('idle');
  }, [queue, queueIndex, repeat, shuffle, autoplay, playTrack]);

  // Keep nextTrackRef updated for onEnded handlers
  useEffect(() => {
    nextTrackRef.current = nextTrack;
  }, [nextTrack]);

  // 10. Previous track logic
  const prevTrack = useCallback(() => {
    if (activeEngineRef.current === 'youtube') {
      try {
        const cur = ytPlayerRef.current?.getCurrentTime?.() || 0;
        if (cur > 3) {
          ytPlayerRef.current?.seekTo?.(0, true);
          return;
        }
      } catch {}
    } else {
      const audio = audioRef.current;
      if (audio && audio.currentTime > 3) {
        audio.currentTime = 0;
        return;
      }
    }

    if (queue.length === 0) return;

    let prevIdx = queueIndex - 1;
    if (!isOnlineRef.current) {
      while (
        prevIdx >= 0 &&
        queue[prevIdx].source !== 'local' &&
        !queue[prevIdx].file_path
      ) {
        prevIdx--;
      }
    }

    if (prevIdx < 0) {
      prevIdx = repeat === 'all' ? queue.length - 1 : 0;
      if (!isOnlineRef.current && queue[prevIdx] && queue[prevIdx].source !== 'local' && !queue[prevIdx].file_path) {
        while (
          prevIdx >= 0 &&
          queue[prevIdx].source !== 'local' &&
          !queue[prevIdx].file_path
        ) {
          prevIdx--;
        }
      }
    }

    if (prevIdx >= 0 && queue[prevIdx]) {
      const prevTrk = queue[prevIdx];
      setQueueIndex(prevIdx);
      playTrack(prevTrk, queue, prevIdx);
    } else {
      seekTo(0);
    }
  }, [queue, queueIndex, repeat, playTrack]);

  // 11. Seek
  const seekTo = (timeInSeconds: number) => {
    if (activeEngineRef.current === 'youtube') {
      try {
        ytPlayerRef.current?.seekTo?.(timeInSeconds, true);
        setCurrentTime(timeInSeconds);
      } catch {}
    } else {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = timeInSeconds;
        setCurrentTime(timeInSeconds);
      }
    }
  };

  // 12. Set Volume
  const setVolume = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    if (clamped > 0 && isMuted) {
      setIsMuted(false);
    }
  };

  // 13. Toggle Mute
  const toggleMute = () => {
    setIsMuted((prev) => !prev);
  };

  // 14. Toggle Shuffle
  const toggleShuffle = () => {
    setShuffle((prev) => !prev);
  };

  // 15. Toggle Repeat Mode ('off' -> 'all' -> 'one' -> 'off')
  const toggleRepeat = () => {
    setRepeat((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  };

  // Queue helpers
  const addToQueue = (track: Track) => {
    setQueue((prev) => [...prev, track]);
  };

  const removeFromQueue = (index: number) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
    if (index === queueIndex) {
      nextTrack();
    } else if (index < queueIndex) {
      setQueueIndex((prev) => prev - 1);
    }
  };

  const clearQueue = () => {
    setQueue([]);
    setQueueIndex(-1);
  };

  const focusSearch = () => {
    searchInputRef.current?.focus();
  };

  // 16. Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const isInput =
        activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement;

      // Ctrl+F to focus search input
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekTo(Math.max(0, currentTime - 5));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekTo(Math.min(duration, currentTime + 5));
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlayPause, currentTime, duration, toggleMute]);

  // 17. Wire up MediaSession handlers
  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => togglePlayPause());
      navigator.mediaSession.setActionHandler('pause', () => togglePlayPause());
      navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime !== undefined) {
          seekTo(details.seekTime);
        }
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        const offset = details.seekOffset || 5;
        seekTo(Math.max(0, currentTime - offset));
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        const offset = details.seekOffset || 5;
        seekTo(Math.min(duration, currentTime + offset));
      });
    }
  }, [togglePlayPause, prevTrack, nextTrack, currentTime, duration]);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        volume,
        isMuted,
        shuffle,
        repeat,
        autoplay,
        toggleAutoplay,
        queue,
        queueIndex,
        activeEngine,
        audioState,
        playTrack,
        togglePlayPause,
        nextTrack,
        prevTrack,
        seekTo,
        setVolume,
        toggleMute,
        toggleShuffle,
        toggleRepeat,
        addToQueue,
        removeFromQueue,
        clearQueue,
        populateSmartArtistQueue,
        isRightPanelOpen,
        toggleRightPanel,
        setRightPanelOpen,
        focusSearch,
        searchInputRef,
        isOnline,
        showLyrics,
        toggleLyrics,
        setShowLyrics,
        lyricsData,
        isLyricsLoading,
        importLrcFile,
        lyricsStyle,
        setLyricsStyle,
      }}
    >
      {children}
      {/* Hidden YouTube IFrame Player Container (Chrome/Edge audio-safe: rendered in viewport with real dimensions) */}
      <div
        id="jstream-yt-player-container"
        style={{
          width: 240,
          height: 135,
          position: 'fixed',
          bottom: 0,
          right: 0,
          opacity: 0.01,
          pointerEvents: 'none',
          zIndex: -1,
        }}
        aria-hidden="true"
      >
        <div id="jstream-yt-player-host" />
      </div>
    </PlayerContext.Provider>
  );
};

export const usePlayer = (): PlayerContextType => {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return context;
};
