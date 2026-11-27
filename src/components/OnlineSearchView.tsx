import { useState, useEffect, type FC, type FormEvent } from 'react';
import {
  Search,
  Play,
  Pause,
  Check,
  Loader2,
  Radio,
  Plus,
  ListPlus,
  X,
  Disc3,
  WifiOff,
  HardDrive,
} from 'lucide-react';
import { OnlineTrackResult, Track } from '../types/music';
import {
  searchOnlineTracks,
  saveOnlineTrackToLibrary,
  resolveStreamUrl,
} from '../services/onlineMusicService';
import { storageService } from '../services/storageService';
import { usePlayer } from '../context/PlayerContext';
import { useToast } from '../context/ToastContext';

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

const DISCOVER_GENRES = [
  { label: 'OPM', query: 'OPM hits' },
  { label: 'Lo-Fi', query: 'Chill Lo-Fi beats' },
  { label: 'Hip-Hop', query: 'Hip-Hop essentials' },
  { label: 'R&B', query: 'R&B soul' },
  { label: 'Acoustic', query: 'Acoustic live' },
  { label: 'Indie', query: 'Indie rock' },
  { label: 'Synthwave', query: 'Synthwave electronic' },
];

interface OnlineSearchViewProps {
  onTrackSaved: () => void;
  onAddToPlaylist?: (track: Track) => void;
  onNavigateToNowPlaying?: () => void;
}

export const OnlineSearchView: FC<OnlineSearchViewProps> = ({
  onTrackSaved,
  onAddToPlaylist,
  onNavigateToNowPlaying,
}) => {
  const { showToast } = useToast();
  const {
    currentTrack,
    isPlaying,
    audioState,
    playTrack,
    togglePlayPause,
    populateSmartArtistQueue,
    isOnline,
  } = usePlayer();
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<OnlineTrackResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeQuery, setActiveQuery] = useState('');
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>({});
  const [savingMap, setSavingMap] = useState<Record<string, boolean>>({});
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const handleOfflineLocalSearch = (searchTerm: string) => {
    const term = searchTerm.trim().toLowerCase();
    const allLocal = storageService
      .getTracks()
      .filter((t) => t.source === 'local' || Boolean(t.file_path));

    const filtered = term
      ? allLocal.filter(
          (t) =>
            t.title.toLowerCase().includes(term) ||
            t.artist.toLowerCase().includes(term)
        )
      : allLocal;

    const mapped: OnlineTrackResult[] = filtered.map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      duration: t.duration,
      thumbnailUrl: t.local_artwork_uri || t.thumbnail || null,
      source: 'local' as any,
      downloadUrl: t.local_audio_uri,
    }));

    setResults(mapped);
    setHasSearched(true);
    setActiveQuery(searchTerm);
  };

  const handleSearch = async (searchTerm: string) => {
    const term = searchTerm.trim();
    if (!term) return;

    if (!isOnline) {
      handleOfflineLocalSearch(term);
      return;
    }

    setIsSearching(true);
    setHasSearched(true);
    setActiveQuery(term);
    try {
      const res = await searchOnlineTracks(term);
      setResults(res);
    } catch (e) {
      console.error('Online search failed:', e);
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Auto-switch between online search and local library filter when connection changes
  useEffect(() => {
    if (isOnline) {
      handleSearch(activeQuery || 'OPM hits');
    } else {
      handleOfflineLocalSearch(query);
    }
  }, [isOnline]);

  const handlePlayOnlineTrack = async (item: OnlineTrackResult) => {
    // If clicked while offline and track is not local
    if (!isOnline && item.source !== 'local') {
      showToast("You're offline — connect to the internet to stream online tracks", 'info');
      return;
    }

    // If local track from library
    if (item.source === 'local') {
      const local = storageService.getTracks().find((t) => t.id === item.id);
      if (local) {
        if (currentTrack?.id === local.id) {
          togglePlayPause();
        } else {
          playTrack(local, [local], 0);
          populateSmartArtistQueue(local);
        }
        return;
      }
    }

    const streamTrackId = `cloud_${item.source}_${item.id}`;
    if (currentTrack?.id === streamTrackId) {
      togglePlayPause();
      return;
    }

    setResolvingId(item.id);
    try {
      let streamUrl = item.downloadUrl || '';

      if (item.source === 'audius' && !streamUrl) {
        streamUrl = await resolveStreamUrl(item);
      }

      const targetTrack: Track = {
        id: streamTrackId,
        user_id: storageService.getActiveUserId(),
        youtube_id: item.source === 'youtube' ? (item.youtubeVideoId || item.id) : null,
        youtubeVideoId: item.source === 'youtube' ? (item.youtubeVideoId || item.id) : null,
        title: item.title,
        artist: item.artist,
        local_audio_uri: streamUrl,
        local_artwork_uri: item.thumbnailUrl,
        duration: item.duration,
        source: item.source,
        is_synced: 0,
        created_at: new Date().toISOString(),
        is_streaming: true,
      };

      // 1. Play track immediately with queue initialized to this track
      playTrack(targetTrack, [targetTrack], 0);

      // 2. Automatically populate Up Next using Artist & Related Mix, strictly excluding duplicates of this title!
      populateSmartArtistQueue(targetTrack);
    } catch (err) {
      console.warn('Direct stream resolution failed, using fallback:', err);
      if (item.source === 'youtube') {
        const fallbackTrack: Track = {
          id: streamTrackId,
          user_id: storageService.getActiveUserId(),
          youtube_id: item.youtubeVideoId || item.id,
          youtubeVideoId: item.youtubeVideoId || item.id,
          title: item.title,
          artist: item.artist,
          local_audio_uri: '',
          local_artwork_uri: item.thumbnailUrl,
          duration: item.duration,
          source: item.source,
          is_synced: 0,
          created_at: new Date().toISOString(),
          is_streaming: true,
        };
        playTrack(fallbackTrack, [fallbackTrack], 0);
        populateSmartArtistQueue(fallbackTrack);
      } else {
        showToast(`Could not play "${item.title}". Please try another track.`, 'error');
      }
    } finally {
      setResolvingId(null);
    }
  };

  const handleSaveToLibrary = async (item: OnlineTrackResult) => {
    setSavingMap((prev) => ({ ...prev, [item.id]: true }));
    try {
      const savedTrack = await saveOnlineTrackToLibrary(item);
      setSavedMap((prev) => ({ ...prev, [item.id]: true }));
      showToast(`Saved "${item.title}" to library`, 'success');
      onTrackSaved();
      return savedTrack;
    } catch (e) {
      console.error('Failed to save online track:', e);
      showToast(`Failed to save "${item.title}"`, 'error');
      return null;
    } finally {
      setSavingMap((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  const handleSaveAndAddToPlaylist = async (item: OnlineTrackResult) => {
    let targetTrack: Track | null = null;
    setSavingMap((prev) => ({ ...prev, [item.id]: true }));
    try {
      targetTrack = await saveOnlineTrackToLibrary(item);
      setSavedMap((prev) => ({ ...prev, [item.id]: true }));
      onTrackSaved();
    } catch (e) {
      console.error('Failed to save track for playlist:', e);
    } finally {
      setSavingMap((prev) => ({ ...prev, [item.id]: false }));
    }

    if (targetTrack && onAddToPlaylist) {
      onAddToPlaylist(targetTrack);
    } else if (onAddToPlaylist) {
      const tempTrack: Track = {
        id: `cloud_${item.source}_${item.id}`,
        user_id: storageService.getActiveUserId(),
        youtube_id: item.source === 'youtube' ? (item.youtubeVideoId || item.id) : null,
        youtubeVideoId: item.source === 'youtube' ? (item.youtubeVideoId || item.id) : null,
        title: item.title,
        artist: item.artist,
        local_audio_uri: item.downloadUrl || '',
        local_artwork_uri: item.thumbnailUrl,
        duration: item.duration,
        source: item.source,
        is_synced: 0,
        created_at: new Date().toISOString(),
      };
      onAddToPlaylist(tempTrack);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleSearch(query);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden select-none">
      {/* Spacious, De-cluttered Studio Search Header */}
      <div className="px-8 py-6 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex-shrink-0">
        <div className="w-full">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-xl font-extrabold text-[var(--color-text)] tracking-tight">
                Online Search & Stream
              </h1>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">
                Instant stream across YouTube & Audius catalogs. Click any song to play immediately.
              </p>
            </div>

            {onNavigateToNowPlaying && currentTrack && (
              <button
                onClick={onNavigateToNowPlaying}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)] transition-colors"
                title="Open Studio Play Page"
              >
                <Disc3 className={`w-3.5 h-3.5 ${isPlaying ? 'animate-spin' : ''}`} />
                <span>Play Page</span>
              </button>
            )}
          </div>

          {/* Search Bar Input */}
          <form onSubmit={onSubmit} className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)]" />
            <input
              type="text"
              placeholder={isOnline ? "Search by song, artist, album, or genre..." : "Search your offline library by song or artist..."}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!isOnline) {
                  handleOfflineLocalSearch(e.target.value);
                }
              }}
              className="w-full pl-11 pr-24 py-2.5 text-xs bg-[var(--color-surface-card)] border border-[var(--color-hairline)] rounded-xl text-[var(--color-text)] placeholder-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-hairline-hover)] transition-all shadow-xs"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    if (!isOnline) handleOfflineLocalSearch('');
                  }}
                  className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                disabled={isSearching || !query.trim()}
                className="px-3 py-1 rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-xs disabled:opacity-50 transition-opacity"
              >
                {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Search'}
              </button>
            </div>
          </form>

          {/* Offline Banner */}
          {!isOnline && (
            <div className="mt-3 px-4 py-2.5 rounded-xl bg-[var(--color-surface-card)] border border-[var(--color-hairline)] flex items-center justify-between text-xs text-[var(--color-text)]">
              <div className="flex items-center gap-2.5">
                <WifiOff className="w-4 h-4 text-[var(--color-text-muted)] flex-shrink-0" />
                <div>
                  <p className="font-semibold text-xs text-[var(--color-text)]">Offline Mode</p>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Online search requires an internet connection. Showing matches from your local library.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] text-[var(--color-text-dim)]">
                Offline
              </span>
            </div>
          )}

          {/* Quick Discover Genre Pills (Eliminates empty black space) */}
          <div className="flex items-center gap-1.5 pt-3 overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-text-dim)] mr-1 flex-shrink-0">
              Discover:
            </span>
            {DISCOVER_GENRES.map((genre) => {
              const isActive = activeQuery.toLowerCase() === genre.query.toLowerCase() || activeQuery.toLowerCase() === genre.label.toLowerCase();
              return (
                <button
                  key={genre.label}
                  type="button"
                  onClick={() => {
                    setQuery(genre.label);
                    handleSearch(genre.query);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all flex-shrink-0 ${
                    isActive
                      ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                      : 'bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:border-[var(--color-hairline-hover)]'
                  }`}
                >
                  {genre.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Viewport */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        {isSearching ? (
          <div className="h-64 flex flex-col items-center justify-center text-center text-[var(--color-text-muted)] space-y-3">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--color-text)]" />
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--color-text-dim)]">
              Fetching audio streams...
            </p>
          </div>
        ) : results.length > 0 ? (
          <div className="space-y-3 w-full">
            <div className="flex items-center justify-between px-1 text-[11px] font-mono text-[var(--color-text-dim)]">
              <span>{results.length} results for "{activeQuery}"</span>
              <span className="text-[10px] tracking-wider uppercase">Click any track to play</span>
            </div>

            {/* Clean Table Layout */}
            <div className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs select-none">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-dim)] text-[9px] uppercase tracking-[0.2em] font-mono bg-[var(--color-surface-card)]">
                    <th className="py-2.5 px-3 w-12 text-center">#</th>
                    <th className="py-2.5 px-3">Title & Artist</th>
                    <th className="py-2.5 px-3 w-28">Source</th>
                    <th className="py-2.5 px-3 w-20 text-right">Duration</th>
                    <th className="py-2.5 px-3 w-24 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-hairline)]">
                  {results.map((item, idx) => {
                    const streamTrackId = `cloud_${item.source}_${item.id}`;
                    const isCurrent = currentTrack?.id === streamTrackId;
                    const isCurrentPlaying = isCurrent && isPlaying;
                    const isResolving = resolvingId === item.id;
                    const isSaved = savedMap[item.id];
                    const isSaving = savingMap[item.id];

                    return (
                      <tr
                        key={`${item.source}_${item.id}`}
                        onClick={() => handlePlayOnlineTrack(item)}
                        className={`group transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[var(--color-surface-hover)] text-[var(--color-text)] font-semibold'
                            : 'hover:bg-[var(--color-surface-hover)]/70 text-[var(--color-text)]'
                        }`}
                      >
                        {/* Play / Index Button */}
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center w-5 h-5 mx-auto">
                            {isResolving || (isCurrent && audioState === 'buffering') ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--color-primary)]" />
                            ) : isCurrentPlaying ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  togglePlayPause();
                                }}
                                className="text-[var(--color-text)] hover:scale-110 transition-transform"
                                title="Pause"
                              >
                                <Pause className="w-3.5 h-3.5 fill-current" />
                              </button>
                            ) : (
                              <>
                                <span className="group-hover:hidden text-[11px] font-mono text-[var(--color-text-dim)] tabular-nums">
                                  {idx + 1}
                                </span>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handlePlayOnlineTrack(item);
                                  }}
                                  className="hidden group-hover:flex items-center justify-center text-[var(--color-text)] hover:scale-110 transition-transform"
                                  title="Play"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>

                        {/* Title & Artist */}
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-3">
                            <div className="relative w-8 h-8 rounded-md bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] overflow-hidden flex-shrink-0 flex items-center justify-center">
                              <Radio className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                              {item.thumbnailUrl && (
                                <img
                                  src={item.thumbnailUrl}
                                  alt={item.title}
                                  className="absolute inset-0 w-full h-full object-cover"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-xs truncate font-medium ${
                                  isCurrent ? 'text-[var(--color-text)] font-bold' : 'text-[var(--color-text)]'
                                }`}
                              >
                                {item.title}
                              </p>
                              <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                                {item.artist}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Source Badge */}
                        <td className="py-2 px-3">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] text-[var(--color-text-dim)]">
                            {item.source === 'local' ? (
                              <>
                                <HardDrive className="w-2.5 h-2.5" /> Local
                              </>
                            ) : (
                              item.source
                            )}
                          </span>
                        </td>

                        {/* Duration */}
                        <td className="py-2 px-3 text-right font-mono text-[11px] text-[var(--color-text-muted)]">
                          {formatTime(item.duration)}
                        </td>

                        {/* Actions */}
                        <td className="py-2 px-3 text-right">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSaveToLibrary(item);
                              }}
                              disabled={isSaved || isSaving}
                              className={`p-1 rounded transition-colors ${
                                isSaved
                                  ? 'text-[var(--color-text)] font-semibold'
                                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                              }`}
                              title={isSaved ? 'Saved to library' : 'Save to library'}
                            >
                              {isSaving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : isSaved ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Plus className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSaveAndAddToPlaylist(item);
                              }}
                              className="p-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
                              title="Add to Playlist"
                            >
                              <ListPlus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : hasSearched ? (
          <div className="h-64 flex flex-col items-center justify-center text-center text-[var(--color-text-muted)] space-y-2">
            <Radio className="w-7 h-7 text-[var(--color-text-muted)] stroke-[1.5]" />
            <p className="text-xs font-semibold text-[var(--color-text)]">
              No results found for "{activeQuery}"
            </p>
            <p className="text-[11px] text-[var(--color-text-dim)] max-w-sm">
              Try searching with another spelling, artist name, or title.
            </p>
          </div>
        ) : (
          <div className="h-64 flex flex-col items-center justify-center text-center text-[var(--color-text-muted)] space-y-2">
            <Radio className="w-8 h-8 text-[var(--color-text-muted)] stroke-[1.5]" />
            <p className="text-xs font-semibold text-[var(--color-text)]">
              Online Music Search
            </p>
            <p className="text-[11px] text-[var(--color-text-dim)] max-w-sm">
              Type any query above to discover and stream high quality music.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
