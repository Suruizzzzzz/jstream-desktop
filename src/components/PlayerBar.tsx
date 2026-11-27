import { useRef, type FC } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  Volume1,
  VolumeX,
  Music,
  PlusCircle,
  HardDrive,
  Radio,
  AlertCircle,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

interface PlayerBarProps {
  onOpenAddToPlaylist: () => void;
  onNavigateToNowPlaying?: () => void;
}

export const PlayerBar: FC<PlayerBarProps> = ({
  onOpenAddToPlaylist,
  onNavigateToNowPlaying,
}) => {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    audioState,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeat,
  } = usePlayer();

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const scrubBarRef = useRef<HTMLDivElement | null>(null);

  const handleScrubClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!scrubBarRef.current || duration <= 0) return;
    const rect = scrubBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newPercent = Math.max(0, Math.min(1, clickX / rect.width));
    seekTo(newPercent * duration);
  };

  return (
    <footer className="h-[80px] w-full flex-shrink-0 bg-[var(--color-surface)] border-t border-[var(--color-border)] px-6 flex items-center justify-between select-none z-50">
      {/* Left: Track Cover & Details */}
      <div className="flex items-center gap-3.5 w-[280px] min-w-0">
        <div
          onClick={onNavigateToNowPlaying}
          className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group/track hover:opacity-90 transition-opacity"
          title="Open Studio Play Page"
        >
          <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex-shrink-0 flex items-center justify-center shadow-xs group-hover/track:border-[var(--color-primary)] transition-colors">
            <Music className="w-5 h-5 text-[var(--color-text-muted)]" />
            {currentTrack?.local_artwork_uri && (
              <img
                src={currentTrack.local_artwork_uri}
                alt={currentTrack.title}
                className="absolute inset-0 w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            )}

            {isPlaying && (
              <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px] flex items-center justify-center gap-0.5">
                <span className="w-0.5 h-3.5 bg-[var(--color-primary)] rounded-full animate-bounce [animation-delay:-0.3s]" />
                <span className="w-0.5 h-4.5 bg-[var(--color-primary)] rounded-full animate-bounce [animation-delay:-0.15s]" />
                <span className="w-0.5 h-2.5 bg-[var(--color-primary)] rounded-full animate-bounce" />
              </div>
            )}
          </div>

          <div className="flex flex-col min-w-0 flex-1">
            <p
              className="text-xs font-bold text-[var(--color-text)] truncate leading-tight tracking-tight group-hover/track:text-[var(--color-primary)] transition-colors"
              title={currentTrack?.title || 'No track selected'}
            >
              {currentTrack?.title || 'No track selected'}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className="text-[11px] text-[var(--color-text-muted)] truncate max-w-[140px]"
                title={currentTrack?.artist || 'Choose a song'}
              >
                {currentTrack?.artist || 'Idle'}
              </span>
              {currentTrack && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono border border-[var(--color-hairline)] bg-[var(--color-surface-elevated)] text-[var(--color-text-dim)] uppercase">
                  {audioState === 'error' ? (
                    <>
                      <AlertCircle className="w-2.5 h-2.5 text-[#E5484D]" />
                      <span className="text-[#E5484D]">Playback Error</span>
                    </>
                  ) : currentTrack.source === 'local' ? (
                    <>
                      <HardDrive className="w-2.5 h-2.5" /> Local
                    </>
                  ) : (
                    <>
                      <Radio className="w-2.5 h-2.5" /> Online Stream
                    </>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>

        {currentTrack && (
          <button
            onClick={onOpenAddToPlaylist}
            className="p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors flex-shrink-0"
            title="Add to Playlist"
          >
            <PlusCircle className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Center: Playback Controls & Interactive Scrubber */}
      <div className="flex flex-col items-center flex-1 max-w-[560px] px-4">
        <div className="flex items-center gap-4 mb-1">
          <button
            onClick={toggleShuffle}
            className={`p-1.5 rounded-full transition-colors ${
              shuffle
                ? 'text-[var(--color-text)] bg-[var(--color-surface-elevated)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
            title={`Shuffle: ${shuffle ? 'On' : 'Off'}`}
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={prevTrack}
            className="p-1.5 text-[var(--color-text)] hover:opacity-75 active:scale-95 transition-all"
            title="Previous track"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            onClick={togglePlayPause}
            className="w-10 h-10 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] flex items-center justify-center shadow-sm hover:scale-105 active:scale-95 transition-transform"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={nextTrack}
            className="p-1.5 text-[var(--color-text)] hover:opacity-75 active:scale-95 transition-all"
            title="Next track"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            onClick={toggleRepeat}
            className={`p-1.5 rounded-full transition-colors ${
              repeat !== 'off'
                ? 'text-[var(--color-text)] bg-[var(--color-surface-elevated)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
            title={`Repeat: ${repeat}`}
          >
            {repeat === 'one' ? (
              <Repeat1 className="w-3.5 h-3.5" />
            ) : (
              <Repeat className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Scrubber Timeline */}
        <div className="w-full flex items-center gap-2.5 text-[10px] font-mono text-[var(--color-text-dim)]">
          <span className="w-8 text-right tabular-nums">{formatTime(currentTime)}</span>
          <div
            ref={scrubBarRef}
            onClick={handleScrubClick}
            className="relative flex-1 h-1.5 hover:h-2 bg-[var(--color-surface-elevated)] hover:bg-[var(--color-border)] rounded-full cursor-pointer transition-all overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-[var(--color-primary)] transition-all duration-75"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="w-8 tabular-nums">{formatTime(duration)}</span>
        </div>
      </div>

      {/* Right: Clean Volume Control */}
      <div className="flex items-center justify-end gap-2.5 w-[280px]">
        <div className="flex items-center gap-2">
          <button
            onClick={toggleMute}
            className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors p-1"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : volume < 0.5 ? (
              <Volume1 className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>

          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="w-24 h-1 bg-[var(--color-hairline)] rounded-full appearance-none cursor-pointer accent-[var(--color-text)]"
            title={`Volume: ${Math.round((isMuted ? 0 : volume) * 100)}%`}
          />
          <span className="text-[10px] font-mono text-[var(--color-text-dim)] w-7 text-right tabular-nums">
            {Math.round((isMuted ? 0 : volume) * 100)}%
          </span>
        </div>
      </div>
    </footer>
  );
};
