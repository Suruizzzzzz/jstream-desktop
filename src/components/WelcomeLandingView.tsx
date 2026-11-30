import { useState, type FC } from 'react';
import {
  Play,
  Pause,
  ArrowRight,
  HardDrive,
  Cloud,
  Share2,
  Download,
  FolderPlus,
  Volume2,
} from 'lucide-react';
import { Logo } from './Logo';
import { useTheme } from '../context/ThemeContext';

interface WelcomeLandingViewProps {
  onLaunchPlayer: () => void;
  onOpenAddFolder: () => void;
  onOpenImportModal: () => void;
}

export const WelcomeLandingView: FC<WelcomeLandingViewProps> = ({
  onLaunchPlayer,
  onOpenAddFolder,
  onOpenImportModal,
}) => {
  const { themeMode, toggleThemeMode } = useTheme();
  const [isPlayingDemo, setIsPlayingDemo] = useState(true);

  const isDark = themeMode === 'dark';

  const handleDownloadExe = () => {
    window.open('https://github.com/Suruizzzzzz/JSound/releases', '_blank');
  };

  return (
    <div className="relative flex-1 flex flex-col h-full overflow-y-auto bg-[var(--color-bg)] text-[var(--color-text)] select-none">
      {/* Main Container */}
      <div className="relative z-10 w-full max-w-5xl mx-auto px-6 sm:px-10 py-8 flex flex-col gap-10">
        {/* Top Bar */}
        <header className="flex items-center justify-between pb-5 border-b border-[var(--color-hairline)]">
          <div className="flex items-center gap-2.5">
            <Logo size={32} theme={themeMode} />
            <div className="leading-tight">
              <div className="text-sm font-black tracking-tight text-[var(--color-text)]">
                JStream
              </div>
              <div className="text-[8px] uppercase tracking-[0.22em] font-bold text-[var(--color-text-muted)]">
                Personal Music
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={(e) => toggleThemeMode(e)}
              className="px-3 py-1.5 rounded-full border border-[var(--color-hairline)] text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              {isDark ? 'Light Mode' : 'Dark Mode'}
            </button>

            <button
              onClick={handleDownloadExe}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Windows .exe</span>
            </button>

            <button
              onClick={onLaunchPlayer}
              className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] hover:opacity-90 text-xs font-bold transition-all shadow-xs active:scale-95"
            >
              <span>Open Player</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Hero Section */}
        <section className="relative flex flex-col lg:flex-row items-center justify-between gap-10 pt-2">
          <div className="flex-1 max-w-xl flex flex-col gap-4 text-left">
            <div className="text-xs font-mono uppercase tracking-[0.24em] font-semibold text-[var(--color-text-muted)]">
              Windows Desktop Player
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.12] text-[var(--color-text)]">
              Your music, <br />
              offline and simple.
            </h1>

            <p className="text-xs sm:text-sm text-[var(--color-text-muted)] leading-relaxed max-w-lg">
              Play local files directly from your PC with zero latency. Scan any folder on your hard drive, import playlists with a 4-character code, or sync with JSound on Android.
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={onLaunchPlayer}
                className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] hover:opacity-90 font-bold text-xs shadow-md transition-all active:scale-95"
              >
                <span>Launch Player</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={onOpenAddFolder}
                className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)] transition-colors"
              >
                <FolderPlus className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                <span>Add Music Folder</span>
              </button>
            </div>

            {/* Honest Specs Row */}
            <div className="pt-4 border-t border-[var(--color-hairline)] flex items-center gap-4 text-xs font-mono text-[var(--color-text-muted)]">
              <span className="font-semibold text-[var(--color-text)]">100% Offline</span>
              <span className="opacity-30">•</span>
              <span>Free &amp; Open</span>
              <span className="opacity-30">•</span>
              <span>FLAC / MP3 / WAV</span>
              <span className="opacity-30">•</span>
              <span>Windows x64</span>
            </div>
          </div>

          {/* Interactive Player Preview Card */}
          <div className="w-full max-w-sm p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xl space-y-4">
            <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)] pb-2 border-b border-[var(--color-hairline)]">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />
                <span>Now Playing Preview</span>
              </div>
              <span className="font-mono text-[10px]">FLAC • 44.1kHz</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center relative overflow-hidden flex-shrink-0">
                <div className="w-6 h-6 rounded-full border-2 border-[var(--color-text)]/30 flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-[var(--color-primary)]" />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-bold text-xs text-[var(--color-text)] truncate">
                  Midnight Horizon (Ambient)
                </h4>
                <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                  Local Master • C:\Music\FLAC
                </p>
              </div>
            </div>

            {/* Scrubber */}
            <div className="space-y-1">
              <div className="h-1 bg-[var(--color-hairline)] rounded-full overflow-hidden">
                <div className="h-full bg-[var(--color-primary)] w-3/5 rounded-full" />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-[var(--color-text-dim)]">
                <span>02:14</span>
                <span>03:45</span>
              </div>
            </div>

            {/* Mini Controls */}
            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] text-[var(--color-text-dim)]">
                <HardDrive className="w-3 h-3" /> Local Audio
              </span>

              <button
                onClick={() => setIsPlayingDemo(!isPlayingDemo)}
                className="w-8 h-8 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] flex items-center justify-center shadow-sm hover:scale-105 active:scale-95 transition-transform"
              >
                {isPlayingDemo ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>

              <div className="flex items-center gap-1 text-[var(--color-text-muted)]">
                <Volume2 className="w-3.5 h-3.5" />
                <span className="text-[10px] font-mono">80%</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Core Capabilities */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 pb-6">
          <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-xs text-[var(--color-text)]">
              <HardDrive className="w-4 h-4 text-[var(--color-text-muted)]" />
              <span>Zero-Latency Local Playback</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
              Read and play high-resolution audio files directly from any folder on your Windows PC.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-xs text-[var(--color-text)]">
              <Cloud className="w-4 h-4 text-[var(--color-text-muted)]" />
              <span>Cross-Device Cloud Sync</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
              Two-way synchronization with JSound on Android via Supabase for playlists and accounts.
            </p>
          </div>

          <div
            onClick={onOpenImportModal}
            className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-hairline-hover)] cursor-pointer transition-colors space-y-1.5"
          >
            <div className="flex items-center gap-2 font-bold text-xs text-[var(--color-text)]">
              <Share2 className="w-4 h-4 text-[var(--color-text-muted)]" />
              <span>JST-XXXX Share Codes</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
              Share or import 4-character codes to transfer playlists in seconds across devices.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
