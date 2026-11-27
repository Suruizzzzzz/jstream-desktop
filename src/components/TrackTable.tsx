import { useState, useMemo, type FC } from 'react';
import {
  Play,
  Pause,
  PlusCircle,
  Trash2,
  HardDrive,
  Cloud,
  Music,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Loader2,
} from 'lucide-react';
import { Track } from '../types/music';
import { usePlayer } from '../context/PlayerContext';

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function formatTotalDuration(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '0 mins';
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours} hr ${mins} min`;
  }
  return `${mins} min`;
}

function getTrackFormat(track: Track): string {
  if (track.source === 'local') {
    const uri = track.local_audio_uri || track.file_path || track.title;
    const ext = uri.split('.').pop()?.toUpperCase()?.split('?')[0];
    if (ext && ['FLAC', 'MP3', 'M4A', 'WAV', 'OGG', 'AAC'].includes(ext)) {
      return ext;
    }
    return 'LOCAL';
  }
  return track.source.toUpperCase();
}

type SortField = 'default' | 'title' | 'artist' | 'source' | 'duration';
type SortOrder = 'asc' | 'desc';

interface TrackTableProps {
  tracks: Track[];
  onAddToPlaylist: (track: Track) => void;
  onDeleteTrack?: (trackId: string) => void;
  onRemoveFromPlaylist?: (trackId: string) => void;
}

export const TrackTable: FC<TrackTableProps> = ({
  tracks,
  onAddToPlaylist,
  onDeleteTrack,
  onRemoveFromPlaylist,
}) => {
  const { currentTrack, isPlaying, audioState, playTrack, togglePlayPause } = usePlayer();
  const [sortField, setSortField] = useState<SortField>('default');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const sortedTracks = useMemo(() => {
    if (sortField === 'default') return tracks;
    return [...tracks].sort((a, b) => {
      let comp = 0;
      if (sortField === 'title') {
        comp = a.title.localeCompare(b.title);
      } else if (sortField === 'artist') {
        comp = a.artist.localeCompare(b.artist);
      } else if (sortField === 'source') {
        comp = a.source.localeCompare(b.source);
      } else if (sortField === 'duration') {
        comp = a.duration - b.duration;
      }
      return sortOrder === 'asc' ? comp : -comp;
    });
  }, [tracks, sortField, sortOrder]);

  const totalDuration = useMemo(() => {
    return tracks.reduce((acc, t) => acc + (t.duration || 0), 0);
  }, [tracks]);

  if (tracks.length === 0) {
    return null;
  }

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-2.5 h-2.5 opacity-0 group-hover:opacity-40 transition-opacity" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-2.5 h-2.5 text-[var(--color-text)]" />
    ) : (
      <ArrowDown className="w-2.5 h-2.5 text-[var(--color-text)]" />
    );
  };

  return (
    <div className="w-full flex flex-col">
      <div className="w-full overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <table className="w-full text-left text-xs select-none">
          {/* Table Header */}
          <thead>
            <tr className="border-b border-[var(--color-border)] text-[var(--color-text-dim)] text-[9px] uppercase tracking-[0.2em] font-mono bg-[var(--color-surface-card)]">
              <th
                onClick={() => handleSort('default')}
                className="py-2.5 px-3 w-12 text-center cursor-pointer hover:text-[var(--color-text)] transition-colors"
                title="Sort by original order"
              >
                #
              </th>
              <th
                onClick={() => handleSort('title')}
                className="py-2.5 px-3 cursor-pointer group hover:text-[var(--color-text)] transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <span>Title & Artist</span>
                  {renderSortIndicator('title')}
                </div>
              </th>
              <th
                onClick={() => handleSort('source')}
                className="py-2.5 px-3 w-32 cursor-pointer group hover:text-[var(--color-text)] transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <span>Source / Format</span>
                  {renderSortIndicator('source')}
                </div>
              </th>
              <th
                onClick={() => handleSort('duration')}
                className="py-2.5 px-3 w-24 text-right cursor-pointer group hover:text-[var(--color-text)] transition-colors"
              >
                <div className="flex items-center justify-end gap-1.5">
                  <span>Duration</span>
                  {renderSortIndicator('duration')}
                </div>
              </th>
              <th className="py-2.5 px-3 w-20 text-right">Actions</th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-[var(--color-hairline)]">
            {sortedTracks.map((track, idx) => {
              const isCurrent = currentTrack?.id === track.id;
              const isCurrentPlaying = isCurrent && isPlaying;
              const formatLabel = getTrackFormat(track);

              return (
                <tr
                  key={track.id}
                  onClick={() => playTrack(track, sortedTracks, idx)}
                  className={`group transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[var(--color-surface-hover)] text-[var(--color-text)] font-semibold'
                      : 'hover:bg-[var(--color-surface-hover)]/70 text-[var(--color-text)]'
                  }`}
                >
                  {/* # or Play/Pause Button */}
                  <td className="py-2 px-3 text-center">
                    <div className="flex items-center justify-center w-5 h-5 mx-auto">
                      {isCurrent && audioState === 'buffering' ? (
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
                              if (isCurrent) {
                                togglePlayPause();
                              } else {
                                playTrack(track, sortedTracks, idx);
                              }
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

                  {/* Title & Artist with Album Thumbnail */}
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-3">
                      <div className="relative w-8 h-8 rounded-md bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] overflow-hidden flex-shrink-0 flex items-center justify-center">
                        <Music className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                        {track.local_artwork_uri && (
                          <img
                            src={track.local_artwork_uri}
                            alt={track.title}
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
                            isCurrent
                              ? 'text-[var(--color-text)] font-bold'
                              : 'text-[var(--color-text)]'
                          }`}
                        >
                          {track.title}
                        </p>
                        <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                          {track.artist}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Source & Format Badge */}
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono border border-[var(--color-hairline)] bg-[var(--color-surface-elevated)] text-[var(--color-text-dim)]">
                        {track.source === 'local' ? (
                          <>
                            <HardDrive className="w-2.5 h-2.5" /> Local
                          </>
                        ) : (
                          <>
                            <Cloud className="w-2.5 h-2.5" /> Cloud
                          </>
                        )}
                      </span>
                      <span className="text-[9px] font-mono font-semibold text-[var(--color-text-dim)] uppercase">
                        {formatLabel}
                      </span>
                    </div>
                  </td>

                  {/* Duration */}
                  <td className="py-2 px-3 text-right font-mono text-[11px] text-[var(--color-text-muted)]">
                    {formatTime(track.duration)}
                  </td>

                  {/* Actions */}
                  <td className="py-2 px-3 text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddToPlaylist(track);
                        }}
                        className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] rounded transition-colors"
                        title="Add to Playlist"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                      </button>

                      {onRemoveFromPlaylist && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveFromPlaylist(track.id);
                          }}
                          className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-error)] rounded transition-colors"
                          title="Remove from playlist"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {onDeleteTrack && track.source !== 'local' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteTrack(track.id);
                          }}
                          className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-error)] rounded transition-colors"
                          title="Remove from library"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Summary Status Bar */}
      <div className="flex items-center justify-between px-3 py-2 text-[10px] font-mono text-[var(--color-text-dim)]">
        <span>
          Showing {sortedTracks.length} of {tracks.length} tracks
        </span>
        <span>Total Playtime: {formatTotalDuration(totalDuration)}</span>
      </div>
    </div>
  );
};
