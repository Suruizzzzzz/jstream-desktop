import { useState, useMemo, type FC } from 'react';
import {
  Plus,
  Download,
  Share2,
  Play,
  Shuffle,
  Trash2,
  ArrowLeft,
  ListMusic,
  Share,
  Search,
  Check,
  Cloud,
  Clock,
} from 'lucide-react';
import { Playlist, Track } from '../types/music';
import { storageService } from '../services/storageService';
import { sharePlaylist } from '../services/playlistSyncService';
import { TrackTable } from './TrackTable';
import { usePlayer } from '../context/PlayerContext';
import { useToast } from '../context/ToastContext';

function formatDurationReadable(seconds: number): string {
  if (!seconds) return '0 min';
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours} hr ${mins} min`;
  return `${mins} min`;
}

interface PlaylistsViewProps {
  playlists: Playlist[];
  onOpenCreate: () => void;
  onOpenImport: () => void;
  onOpenShareModal: (pl: Playlist, code: string) => void;
  onRefresh: () => void;
  onAddToPlaylist: (track: Track) => void;
  selectedPlaylistId?: string | null;
  onSelectPlaylistId?: (id: string | null) => void;
}

export const PlaylistsView: FC<PlaylistsViewProps> = ({
  playlists,
  onOpenCreate,
  onOpenImport,
  onOpenShareModal,
  onRefresh,
  onAddToPlaylist,
  selectedPlaylistId: externalSelectedId,
  onSelectPlaylistId,
}) => {
  const { showToast } = useToast();
  const { playTrack } = usePlayer();
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const [playlistSearch, setPlaylistSearch] = useState('');
  const [isSharing, setIsSharing] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const selectedPlaylistId = externalSelectedId !== undefined ? externalSelectedId : internalSelectedId;
  const setSelectedPlaylistId = (id: string | null) => {
    if (onSelectPlaylistId) {
      onSelectPlaylistId(id);
    } else {
      setInternalSelectedId(id);
    }
  };

  const savedCloudTracks = useMemo(() => {
    return storageService.getTracks().filter((t) => t.source !== 'local');
  }, [playlists, selectedPlaylistId]);

  const recentTracks = useMemo(() => {
    return storageService.getRecentTracks();
  }, [selectedPlaylistId]);

  const isSmartSaved = selectedPlaylistId === 'smart_saved_online';
  const isSmartRecent = selectedPlaylistId === 'smart_recent_played';

  const selectedPlaylist = useMemo(() => {
    if (selectedPlaylistId === 'smart_saved_online') {
      return {
        id: 'smart_saved_online',
        user_id: storageService.getActiveUserId(),
        name: 'Liked & Saved Online Tracks',
        created_at: new Date().toISOString(),
        is_synced: 0,
        track_count: savedCloudTracks.length,
      } as Playlist;
    }
    if (selectedPlaylistId === 'smart_recent_played') {
      return {
        id: 'smart_recent_played',
        user_id: storageService.getActiveUserId(),
        name: 'Recently Played',
        created_at: new Date().toISOString(),
        is_synced: 0,
        track_count: recentTracks.length,
      } as Playlist;
    }
    return playlists.find((p) => p.id === selectedPlaylistId) || null;
  }, [selectedPlaylistId, playlists, savedCloudTracks.length, recentTracks.length]);

  const rawPlaylistTracks = useMemo(() => {
    if (selectedPlaylistId === 'smart_saved_online') {
      return savedCloudTracks;
    }
    if (selectedPlaylistId === 'smart_recent_played') {
      return recentTracks;
    }
    return selectedPlaylist ? storageService.getPlaylistTracks(selectedPlaylist.id) : [];
  }, [selectedPlaylistId, selectedPlaylist, playlists, savedCloudTracks, recentTracks]);

  const playlistTracks = useMemo(() => {
    if (!playlistSearch.trim()) return rawPlaylistTracks;
    const q = playlistSearch.toLowerCase();
    return rawPlaylistTracks.filter(
      (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
    );
  }, [rawPlaylistTracks, playlistSearch]);

  const totalDuration = useMemo(() => {
    return rawPlaylistTracks.reduce((acc, t) => acc + (t.duration || 0), 0);
  }, [rawPlaylistTracks]);

  const handlePlayAll = () => {
    if (playlistTracks.length > 0) {
      playTrack(playlistTracks[0], playlistTracks, 0);
    }
  };

  const handleShuffleAll = () => {
    if (playlistTracks.length > 0) {
      const shuffled = [...playlistTracks].sort(() => Math.random() - 0.5);
      playTrack(shuffled[0], shuffled, 0);
    }
  };

  const handleShare = async () => {
    if (!selectedPlaylist) return;
    setIsSharing(true);
    try {
      const res = await sharePlaylist(selectedPlaylist.id);
      if (res.success && res.shareCode) {
        onRefresh();
        showToast(`Playlist shared! Code: ${res.shareCode}`, 'success');
        onOpenShareModal(selectedPlaylist, res.shareCode);
      } else {
        showToast(res.error || 'Failed to share playlist', 'error');
      }
    } catch (e: any) {
      showToast(e?.message || 'Error sharing playlist', 'error');
    } finally {
      setIsSharing(false);
    }
  };

  const handleCopyShareCode = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this playlist?')) {
      storageService.deletePlaylist(id);
      setSelectedPlaylistId(null);
      onRefresh();
    }
  };

  const handleRemoveTrack = (trackId: string) => {
    if (isSmartSaved) {
      storageService.removeTrack(trackId);
      onRefresh();
    } else if (selectedPlaylist) {
      storageService.removeTrackFromPlaylist(selectedPlaylist.id, trackId);
      onRefresh();
    }
  };

  // If a playlist is opened, show its clean track listing
  if (selectedPlaylist) {
    return (
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Playlist Header */}
        <div className="p-6 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex-shrink-0 space-y-4">
          <button
            onClick={() => {
              setSelectedPlaylistId(null);
              setPlaylistSearch('');
            }}
            className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Playlists
          </button>

          <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center text-[var(--color-text)] shadow-xs flex-shrink-0">
                <ListMusic className="w-8 h-8 stroke-[1.5]" />
              </div>

              <div className="space-y-0.5">
                <h2 className="text-xl font-bold text-[var(--color-text)] tracking-tight">
                  {selectedPlaylist.name}
                </h2>
                <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)] pt-0.5">
                  <span className="font-mono text-[11px] font-semibold text-[var(--color-text)]">
                    {rawPlaylistTracks.length} {rawPlaylistTracks.length === 1 ? 'track' : 'tracks'}
                  </span>
                  {totalDuration > 0 && (
                    <>
                      <span>•</span>
                      <span className="font-mono text-[11px] text-[var(--color-text-dim)]">
                        {formatDurationReadable(totalDuration)}
                      </span>
                    </>
                  )}
                  {selectedPlaylist.share_code && (
                    <>
                      <span>•</span>
                      <button
                        onClick={(e) => handleCopyShareCode(e, selectedPlaylist.share_code!)}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-[var(--color-surface-elevated)] text-[var(--color-text)] border border-[var(--color-hairline)] hover:border-[var(--color-hairline-hover)] transition-colors"
                        title="Click to copy JST share code"
                      >
                        {copiedCode ? <Check className="w-3 h-3 text-[var(--color-text)]" /> : <Share className="w-3 h-3" />}
                        <span>{selectedPlaylist.share_code}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              {rawPlaylistTracks.length > 0 && (
                <>
                  <button
                    onClick={handlePlayAll}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-xs shadow-xs hover:opacity-90 transition-all active:scale-95"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Play All
                  </button>

                  <button
                    onClick={handleShuffleAll}
                    className="p-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-[var(--color-text)] transition-colors"
                    title="Shuffle"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              {!isSmartSaved && !isSmartRecent && (
                <>
                  <button
                    onClick={handleShare}
                    disabled={isSharing}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-surface-elevated)] hover:bg-[var(--color-surface-hover)] border border-[var(--color-hairline)] text-[var(--color-text)] text-xs font-semibold transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{isSharing ? 'Sharing...' : selectedPlaylist.share_code ? 'Share Info' : 'Share (JST)'}</span>
                  </button>

                  <button
                    onClick={() => handleDelete(selectedPlaylist.id)}
                    className="p-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-[var(--color-text-muted)] hover:text-[var(--color-error)] transition-colors"
                    title="Delete playlist"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {rawPlaylistTracks.length > 5 && (
            <div className="relative max-w-xs pt-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-muted)]" />
              <input
                type="text"
                placeholder="Filter tracks..."
                value={playlistSearch}
                onChange={(e) => setPlaylistSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] rounded-lg text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-hairline-hover)] transition-colors"
              />
            </div>
          )}
        </div>

        {/* Tracks List */}
        <div className="flex-1 overflow-y-auto p-6">
          {rawPlaylistTracks.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-[var(--color-text-muted)] space-y-1">
              <p className="text-xs font-semibold text-[var(--color-text)]">Playlist is empty</p>
              <p className="text-xs text-[var(--color-text-dim)]">
                Add tracks from Library or Online Search using "+".
              </p>
            </div>
          ) : (
            <TrackTable
              tracks={playlistTracks}
              onAddToPlaylist={onAddToPlaylist}
              onRemoveFromPlaylist={handleRemoveTrack}
            />
          )}
        </div>
      </div>
    );
  }

  // Playlists Overview Grid
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Top Header */}
      <div className="px-6 py-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-between flex-shrink-0">
        <h2 className="text-base font-bold text-[var(--color-text)] tracking-tight">
          Playlists ({playlists.length})
        </h2>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenImport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            <span>Import Code</span>
          </button>

          <button
            onClick={onOpenCreate}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-xs shadow-xs hover:opacity-90 transition-all active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Playlist</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {/* Pinned Smart Card: Liked & Saved Online Tracks */}
          <div
            onClick={() => setSelectedPlaylistId('smart_saved_online')}
            className="group p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-hairline-hover)] hover:bg-[var(--color-surface-hover)] cursor-pointer transition-all flex flex-col justify-between aspect-[16/11] sm:aspect-square"
          >
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center text-[var(--color-text)] shadow-2xs">
                <Cloud className="w-5 h-5 stroke-[1.8]" />
              </div>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--color-surface-elevated)] text-[var(--color-text-dim)] border border-[var(--color-hairline)]">
                SMART
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="font-bold text-sm text-[var(--color-text)] group-hover:underline truncate">
                Saved Online Tracks
              </h3>
              <p className="text-xs font-mono text-[var(--color-text-muted)]">
                {savedCloudTracks.length} {savedCloudTracks.length === 1 ? 'track' : 'tracks'} auto-synced
              </p>
            </div>
          </div>

          {/* Pinned Smart Card: Recently Played */}
          <div
            onClick={() => setSelectedPlaylistId('smart_recent_played')}
            className="group p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-hairline-hover)] hover:bg-[var(--color-surface-hover)] cursor-pointer transition-all flex flex-col justify-between aspect-[16/11] sm:aspect-square"
          >
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center text-[var(--color-text)] shadow-2xs">
                <Clock className="w-5 h-5 stroke-[1.8]" />
              </div>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--color-surface-elevated)] text-[var(--color-text-dim)] border border-[var(--color-hairline)]">
                SMART
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="font-bold text-sm text-[var(--color-text)] group-hover:underline truncate">
                Recently Played
              </h3>
              <p className="text-xs font-mono text-[var(--color-text-muted)]">
                {recentTracks.length} {recentTracks.length === 1 ? 'track' : 'tracks'}
              </p>
            </div>
          </div>

          {/* Pinned Quick Action: Import JST Code Card */}
          <div
            onClick={onOpenImport}
            className="group p-5 rounded-2xl border border-[var(--color-border)] hover:border-[var(--color-hairline-hover)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] cursor-pointer transition-all flex flex-col justify-between aspect-[16/11] sm:aspect-square"
          >
            <div className="w-10 h-10 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center text-[var(--color-text-muted)] group-hover:text-[var(--color-text)] transition-all">
              <Download className="w-5 h-5 stroke-[1.8]" />
            </div>

            <div className="space-y-1">
              <h3 className="font-bold text-sm text-[var(--color-text)]">
                Import JST Code
              </h3>
              <p className="text-xs text-[var(--color-text-dim)]">
                Import any 4-character share code from JSound.
              </p>
            </div>
          </div>

          {/* Pinned Quick Action: Create New Playlist Card */}
          <div
            onClick={onOpenCreate}
            className="group p-5 rounded-2xl border border-dashed border-[var(--color-border)] hover:border-[var(--color-hairline-hover)] hover:bg-[var(--color-surface-hover)] cursor-pointer transition-all flex flex-col justify-between aspect-[16/11] sm:aspect-square select-none"
          >
            <div className="w-10 h-10 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center text-[var(--color-text-muted)] group-hover:text-[var(--color-text)] transition-all">
              <Plus className="w-5 h-5 stroke-[1.8]" />
            </div>

            <div className="space-y-1">
              <h3 className="font-bold text-sm text-[var(--color-text)]">
                Create New Playlist
              </h3>
              <p className="text-xs text-[var(--color-text-dim)]">
                Build a custom playlist from local & online songs.
              </p>
            </div>
          </div>

          {/* User Playlists */}
          {playlists.map((pl) => {
            const tracks = storageService.getPlaylistTracks(pl.id);
            const count = tracks.length;

            return (
              <div
                key={pl.id}
                onClick={() => setSelectedPlaylistId(pl.id)}
                className="group p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-hairline-hover)] hover:bg-[var(--color-surface-hover)] cursor-pointer transition-all flex flex-col justify-between aspect-[16/11] sm:aspect-square"
              >
                <div className="flex items-start justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center text-[var(--color-text)]">
                    <ListMusic className="w-5 h-5 stroke-[1.8]" />
                  </div>
                  {pl.share_code && (
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--color-surface-elevated)] text-[var(--color-text-muted)] border border-[var(--color-hairline)]">
                      {pl.share_code}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="font-bold text-sm text-[var(--color-text)] group-hover:underline truncate">
                    {pl.name}
                  </h3>
                  <p className="text-xs font-mono text-[var(--color-text-muted)]">
                    {count} {count === 1 ? 'track' : 'tracks'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
