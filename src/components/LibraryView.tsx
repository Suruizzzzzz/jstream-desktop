import { useState, useMemo, type FC } from 'react';
import {
  Search,
  FolderPlus,
  Play,
  Shuffle,
  Filter,
  HardDrive,
  Cloud,
  Download,
  Loader2,
} from 'lucide-react';
import { Track } from '../types/music';
import { TrackTable } from './TrackTable';
import { usePlayer } from '../context/PlayerContext';
import { pickAndScanMusicFolder } from '../services/localScannerService';

interface LibraryViewProps {
  tracks: Track[];
  onAddToPlaylist: (track: Track) => void;
  onDeleteTrack: (trackId: string) => void;
  onRefresh: () => void;
  onOpenImportModal: () => void;
  onNavigateToAccount: () => void;
  onNavigateToSearch: () => void;
  onTriggerAddFolder?: () => void;
}

export const LibraryView: FC<LibraryViewProps> = ({
  tracks,
  onAddToPlaylist,
  onDeleteTrack,
  onRefresh,
  onOpenImportModal,
  onNavigateToSearch,
  onTriggerAddFolder,
}) => {
  const { playTrack, searchInputRef } = usePlayer();
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'local' | 'cloud'>('all');
  const [isScanning, setIsScanning] = useState(false);

  // Filtered tracks
  const filteredTracks = useMemo(() => {
    let result = tracks;
    if (sourceFilter === 'local') {
      result = result.filter((t) => t.source === 'local');
    } else if (sourceFilter === 'cloud') {
      result = result.filter((t) => t.source !== 'local');
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
      );
    }
    return result;
  }, [tracks, sourceFilter, searchQuery]);

  const handleScan = async () => {
    if (onTriggerAddFolder) {
      onTriggerAddFolder();
      return;
    }
    setIsScanning(true);
    try {
      const res = await pickAndScanMusicFolder();
      if (res) onRefresh();
    } finally {
      setIsScanning(false);
    }
  };

  const handlePlayAll = () => {
    if (filteredTracks.length > 0) {
      playTrack(filteredTracks[0], filteredTracks, 0);
    }
  };

  const handleShuffleAll = () => {
    if (filteredTracks.length > 0) {
      const shuffled = [...filteredTracks].sort(() => Math.random() - 0.5);
      playTrack(shuffled[0], shuffled, 0);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Top Action & Filter Bar */}
      <div className="px-6 py-3 border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 flex-shrink-0 bg-[var(--color-surface)]">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-muted)]" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search tracks or artists... (Ctrl+F)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-12 py-1.5 text-xs bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] rounded-lg text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-hairline-hover)] transition-colors"
          />
          <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] px-1.5 py-0.2 rounded bg-[var(--color-surface)] border border-[var(--color-hairline)] text-[var(--color-text-muted)] font-mono">
            Ctrl+F
          </kbd>
        </div>

        {/* Source Switcher & Actions */}
        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] rounded-lg text-xs font-medium">
            <button
              onClick={() => setSourceFilter('all')}
              className={`px-2.5 py-1 rounded-md transition-colors text-[11px] font-semibold ${
                sourceFilter === 'all'
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              All ({tracks.length})
            </button>
            <button
              onClick={() => setSourceFilter('local')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors text-[11px] font-semibold ${
                sourceFilter === 'local'
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              <HardDrive className="w-3 h-3" />
              Local ({tracks.filter((t) => t.source === 'local').length})
            </button>
            <button
              onClick={() => setSourceFilter('cloud')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors text-[11px] font-semibold ${
                sourceFilter === 'cloud'
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              <Cloud className="w-3 h-3" />
              Cloud ({tracks.filter((t) => t.source !== 'local').length})
            </button>
          </div>

          <button
            onClick={handleScan}
            disabled={isScanning}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)] transition-colors"
          >
            {isScanning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FolderPlus className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            )}
            <span>Add Folder</span>
          </button>

          {filteredTracks.length > 0 && (
            <>
              <button
                onClick={handlePlayAll}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-xs shadow-xs hover:opacity-90 transition-all active:scale-95"
              >
                <Play className="w-3 h-3 fill-current" />
                Play All
              </button>

              <button
                onClick={handleShuffleAll}
                className="p-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-[var(--color-text)] transition-colors"
                title="Shuffle All"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Viewport */}
      <div className="flex-1 overflow-y-auto p-6">
        {tracks.length > 0 ? (
          filteredTracks.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-[var(--color-text-muted)] space-y-1">
              <Filter className="w-5 h-5 mb-1 opacity-40 stroke-[1.5]" />
              <p className="text-xs font-semibold text-[var(--color-text)]">No matching tracks</p>
              <p className="text-xs text-[var(--color-text-dim)]">
                Try a different search term or change your source filter.
              </p>
            </div>
          ) : (
            <TrackTable
              tracks={filteredTracks}
              onAddToPlaylist={onAddToPlaylist}
              onDeleteTrack={onDeleteTrack}
            />
          )
        ) : (
          /* Full-Width Table Layout with Horizontal Onboarding Strip (Zero Deadspace, NO Floating Box) */
          <div className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden shadow-2xs">
            <table className="w-full text-left text-xs select-none">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-card)] text-[10px] font-mono text-[var(--color-text-dim)] uppercase tracking-wider">
                  <th className="py-2.5 px-3 w-12 text-center font-bold">#</th>
                  <th className="py-2.5 px-4 font-bold">Title</th>
                  <th className="py-2.5 px-4 font-bold">Artist</th>
                  <th className="py-2.5 px-3 w-28 font-bold">Source</th>
                  <th className="py-2.5 px-4 w-20 text-right font-bold">Duration</th>
                  <th className="py-2.5 px-3 w-16 text-right"></th>
                </tr>
              </thead>
            </table>

            {/* Sleek Horizontal Onboarding Strip Directly Below Table Header */}
            <div className="p-6 bg-[var(--color-surface-card)]/40 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="space-y-0.5 text-center md:text-left">
                <p className="text-xs font-bold text-[var(--color-text)]">
                  Your offline & cloud library is empty
                </p>
                <p className="text-[11px] text-[var(--color-text-dim)]">
                  Scan local audio folders from your PC, discover music online, or import a playlist code.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={handleScan}
                  disabled={isScanning}
                  className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-xs shadow-xs hover:opacity-90 active:scale-98 transition-all"
                >
                  {isScanning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FolderPlus className="w-3.5 h-3.5" />
                  )}
                  <span>Add Local Music Folder</span>
                </button>

                <button
                  onClick={onNavigateToSearch}
                  className="px-3.5 py-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)] transition-colors"
                >
                  Search Online Music
                </button>

                <button
                  onClick={onOpenImportModal}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)] transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                  <span>Import JST Code</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
