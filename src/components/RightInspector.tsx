import { useState, useMemo, useEffect, type FC } from 'react';
import {
  X,
  Music,
  Search,
  Plus,
  Play,
  Loader2,
  Cloud,
} from 'lucide-react';
import { OnlineTrackResult, Track } from '../types/music';
import { usePlayer } from '../context/PlayerContext';
import { useToast } from '../context/ToastContext';
import { searchOnlineTracks } from '../services/onlineMusicService';
import { storageService } from '../services/storageService';

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

interface RightInspectorProps {
  isOpen?: boolean;
  onClose?: () => void;
  onAddToPlaylist: (track: Track) => void;
}

export const RightInspector: FC<RightInspectorProps> = ({
  isOpen: propIsOpen,
  onClose: propOnClose,
}) => {
  const { showToast } = useToast();
  const {
    isRightPanelOpen,
    setRightPanelOpen,
    currentTrack,
    audioState,
    queue,
    queueIndex,
    playTrack,
    addToQueue,
    autoplay,
    toggleAutoplay,
    removeFromQueue,
    clearQueue,
  } = usePlayer();

  const isOpen = propIsOpen !== undefined ? propIsOpen : isRightPanelOpen;
  const onClose = propOnClose || (() => setRightPanelOpen(false));

  const [searchQuery, setSearchQuery] = useState('');
  const [onlineResults, setOnlineResults] = useState<OnlineTrackResult[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);

  const upcomingQueue = useMemo(() => queue.slice(queueIndex + 1), [queue, queueIndex]);

  // Instant Queue Filter
  const filteredQueue = useMemo(() => {
    if (!searchQuery.trim()) return upcomingQueue;
    const q = searchQuery.toLowerCase().trim();
    return upcomingQueue.filter(
      (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
    );
  }, [upcomingQueue, searchQuery]);

  // Inline Online Quick-Add Debounce (400ms when >= 2 characters)
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setOnlineResults([]);
      setIsSearchingOnline(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingOnline(true);
      try {
        const res = await searchOnlineTracks(q);
        setOnlineResults(res.slice(0, 5));
      } catch (err) {
        console.warn('RightInspector online search error:', err);
        setOnlineResults([]);
      } finally {
        setIsSearchingOnline(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handlePlayOnline = (item: OnlineTrackResult) => {
    const track: Track = {
      id: `cloud_${item.source}_${item.id}`,
      user_id: storageService.getActiveUserId(),
      youtube_id: item.source === 'youtube' ? (item.youtubeVideoId || item.id) : null,
      youtubeVideoId: item.source === 'youtube' ? (item.youtubeVideoId || item.id) : null,
      title: item.title,
      artist: item.artist,
      local_audio_uri: item.downloadUrl || '',
      local_artwork_uri: item.thumbnailUrl,
      duration: item.duration || 180,
      source: item.source,
      is_synced: 0,
      created_at: new Date().toISOString(),
      is_streaming: true,
    };
    playTrack(track);
    showToast(`Playing "${item.title}"`, 'success');
  };

  const handleQueueOnline = (item: OnlineTrackResult) => {
    const track: Track = {
      id: `cloud_${item.source}_${item.id}`,
      user_id: storageService.getActiveUserId(),
      youtube_id: item.source === 'youtube' ? (item.youtubeVideoId || item.id) : null,
      youtubeVideoId: item.source === 'youtube' ? (item.youtubeVideoId || item.id) : null,
      title: item.title,
      artist: item.artist,
      local_audio_uri: item.downloadUrl || '',
      local_artwork_uri: item.thumbnailUrl,
      duration: item.duration || 180,
      source: item.source,
      is_synced: 0,
      created_at: new Date().toISOString(),
      is_streaming: true,
    };
    addToQueue(track);
    showToast(`Added "${item.title}" to Up Next`, 'success');
  };

  return (
    <aside
      className={`h-full shrink-0 overflow-hidden bg-[var(--color-surface)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-20 ${
        isOpen
          ? 'w-[320px] opacity-100 border-l border-[var(--color-border)]'
          : 'w-0 opacity-0 border-l-0 pointer-events-none'
      }`}
      aria-hidden={!isOpen}
    >
      {/* Fixed inner wrapper prevents content from squishing during width transition */}
      <div className="w-[320px] h-full flex flex-col justify-between select-none overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] flex-shrink-0 bg-[var(--color-surface)]">
          <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)]">
            Queue & Playback
          </span>

          <button
            onClick={onClose}
            className="p-1 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors"
            title="Close Inspector (Ctrl+I)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Compact Current Track Header */}
        {currentTrack ? (
          <div className="p-3.5 border-b border-[var(--color-border)] bg-[var(--color-surface-card)] flex-shrink-0 flex items-center gap-3">
            <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex-shrink-0 flex items-center justify-center shadow-xs">
              <Music className="w-5 h-5 text-[var(--color-text-dim)] stroke-[1]" />
              {currentTrack.local_artwork_uri && (
                <img
                  src={currentTrack.local_artwork_uri}
                  alt={currentTrack.title}
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.2 rounded border ${
                    audioState === 'error'
                      ? 'bg-rose-500/10 text-[#E5484D] border-rose-500/20'
                      : 'bg-[var(--color-surface-elevated)] text-[var(--color-text-dim)] border-[var(--color-hairline)]'
                  }`}
                >
                  {audioState === 'error' ? 'Audio Error' : 'Now Playing'}
                </span>
              </div>
              <h3 className="font-bold text-xs text-[var(--color-text)] leading-tight truncate" title={currentTrack.title}>
                {currentTrack.title}
              </h3>
              <p className="text-[11px] text-[var(--color-text-muted)] truncate" title={currentTrack.artist}>
                {currentTrack.artist}
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4 border-b border-[var(--color-border)] text-center text-xs text-[var(--color-text-muted)] flex-shrink-0">
            No track playing
          </div>
        )}

        {/* Inline Quick Search (Directly between NOW PLAYING and UP NEXT) */}
        <div className="px-3.5 py-2.5 border-b border-[var(--color-hairline)] bg-[var(--color-surface)] flex-shrink-0">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            <input
              type="text"
              placeholder="Search queue or add online song..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] rounded-lg text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-text)] transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setOnlineResults([]);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)] rounded"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Inline Online Quick-Add Results Panel (Shows top 5 online results when typing 2+ chars) */}
        {searchQuery.trim().length >= 2 && (
          <div className="p-3 border-b border-[var(--color-border)] bg-[var(--color-surface-card)] space-y-2 flex-shrink-0 max-h-56 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-[var(--color-text-muted)] flex items-center gap-1.5">
                {isSearchingOnline ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin text-[var(--color-text-muted)]" />
                    <span>Searching online...</span>
                  </>
                ) : (
                  <>
                    <Cloud className="w-3 h-3" />
                    <span>Online Results ({onlineResults.length})</span>
                  </>
                )}
              </span>
            </div>

            {onlineResults.length > 0 ? (
              <div className="space-y-1.5">
                {onlineResults.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-hairline)] hover:border-[var(--color-hairline-hover)] text-xs gap-2 transition-all"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[var(--color-text)] truncate" title={item.title}>
                        {item.title}
                      </p>
                      <p className="text-[10px] text-[var(--color-text-muted)] truncate" title={item.artist}>
                        {item.artist}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => handlePlayOnline(item)}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-[10px] hover:opacity-90 active:scale-95 transition-all shadow-xs"
                        title="Play Now"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        <span>Play</span>
                      </button>
                      <button
                        onClick={() => handleQueueOnline(item)}
                        className="p-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] transition-colors"
                        title="Add to Up Next"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : !isSearchingOnline ? (
              <p className="text-[11px] text-[var(--color-text-dim)] py-1">No online tracks found.</p>
            ) : null}
          </div>
        )}

        {/* Up Next Sub-header with Monochrome Autoplay Pill & Clear Queue */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--color-hairline)] bg-[var(--color-surface)] flex-shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)]">
              Up Next ({filteredQueue.length})
            </span>
            {filteredQueue.length > 0 && (
              <button
                onClick={clearQueue}
                className="text-[10px] font-mono text-[var(--color-text-dim)] hover:text-[var(--color-error)] transition-colors underline decoration-dotted"
                title="Clear upcoming queue"
              >
                Clear
              </button>
            )}
          </div>

          <button
            onClick={toggleAutoplay}
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold transition-all ${
              autoplay
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                : 'bg-[var(--color-surface-elevated)] text-[var(--color-text-muted)] border border-[var(--color-hairline)] hover:text-[var(--color-text)]'
            }`}
            title={autoplay ? 'Autoplay Radio is ON (continuous play)' : 'Autoplay Radio is OFF'}
          >
            AUTOPLAY {autoplay ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Full-Height Queue List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[var(--color-hairline)]">
          {filteredQueue.length > 0 ? (
            filteredQueue.map((t, idx) => (
              <div
                key={`${t.id}_${idx}`}
                onClick={() => playTrack(t, queue, queueIndex + 1 + idx)}
                className="group flex items-center justify-between px-4 py-2 hover:bg-[var(--color-surface-hover)] cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="text-[10px] font-mono text-[var(--color-text-dim)] w-4 text-center tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[var(--color-text)] truncate group-hover:underline">
                      {t.title}
                    </p>
                    <p className="text-[10px] text-[var(--color-text-muted)] truncate">
                      {t.artist}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pl-2 flex-shrink-0">
                  <span className="text-[10px] font-mono text-[var(--color-text-dim)] group-hover:hidden">
                    {formatTime(t.duration)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFromQueue(queueIndex + 1 + idx);
                    }}
                    className="hidden group-hover:flex p-1 rounded hover:bg-[var(--color-surface-elevated)] text-[var(--color-text-muted)] hover:text-[var(--color-error)] transition-colors"
                    title="Remove from queue"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-xs text-[var(--color-text-dim)] space-y-1">
              <p className="font-semibold text-[var(--color-text)]">
                {searchQuery.trim() ? 'No matching queue tracks' : 'Queue is empty'}
              </p>
              <p className="text-[11px]">
                {searchQuery.trim()
                  ? 'Use the online results above or clear search.'
                  : autoplay
                  ? 'Autoplay will recommend similar tracks next.'
                  : 'Select tracks from search or library.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
