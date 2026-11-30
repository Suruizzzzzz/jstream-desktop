import { useState, useRef, type FC } from 'react';
import {
  Compass,
  ListMusic,
  Settings as SettingsIcon,
  Sun,
  Moon,
  FolderCheck,
  RefreshCw,
  HardDrive,
  Trash2,
  LogOut,
  Plus,
  Disc3,
  Heart,
  Clock,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { useTheme } from '../context/ThemeContext';
import { usePlayer } from '../context/PlayerContext';
import { storageService } from '../services/storageService';
import {
  isTauriEnvironment,
  pickAndScanMusicFolder,
  processBrowserSelectedFiles,
  rescanAllFolders,
} from '../services/localScannerService';
import { Playlist, ScannedFolder } from '../types/music';
import { Logo } from './Logo';
import { SignOutModal } from './SignOutModal';

export type ActiveTab = 'now-playing' | 'library' | 'search' | 'playlists' | 'account';

interface SidebarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  trackCount: number;
  playlistCount: number;
  playlists?: Playlist[];
  selectedPlaylistId?: string | null;
  onSelectPlaylist?: (id: string) => void;
  onOpenCreatePlaylist?: () => void;
  likedTrackCount?: number;
  recentTrackCount?: number;
  onSelectLikedTracks?: () => void;
  onSelectRecentTracks?: () => void;
  onFoldersChanged: () => void;
  user: User | null;
  isGuest: boolean;
  onSignOut: () => void;
  onOpenAuthGate?: () => void;
}

export const Sidebar: FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  trackCount,
  playlistCount,
  playlists = [],
  selectedPlaylistId,
  onSelectPlaylist,
  onOpenCreatePlaylist,
  likedTrackCount = 0,
  recentTrackCount = 0,
  onSelectLikedTracks,
  onSelectRecentTracks,
  onFoldersChanged,
  user,
  isGuest,
  onSignOut,
}) => {
  const { themeMode, toggleThemeMode } = useTheme();
  const { isPlaying } = usePlayer();
  const [isScanning, setIsScanning] = useState(false);
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);
  const [folders, setFolders] = useState<ScannedFolder[]>(() => storageService.getScannedFolders());
  const browserInputRef = useRef<HTMLInputElement | null>(null);

  const isDark = themeMode === 'dark';

  const handleAddFolderClick = async () => {
    if (isTauriEnvironment()) {
      setIsScanning(true);
      try {
        const res = await pickAndScanMusicFolder();
        if (res) {
          setFolders(storageService.getScannedFolders());
          onFoldersChanged();
        }
      } catch (e) {
        console.error('Failed to scan folder in Tauri:', e);
      } finally {
        setIsScanning(false);
      }
    } else {
      if (browserInputRef.current) {
        browserInputRef.current.value = '';
        browserInputRef.current.click();
      }
    }
  };

  const handleBrowserFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsScanning(true);
    try {
      const res = await processBrowserSelectedFiles(files);
      if (res) {
        setFolders(storageService.getScannedFolders());
        onFoldersChanged();
      }
    } catch (err) {
      console.error('Failed to process browser selected files:', err);
    } finally {
      setIsScanning(false);
      if (browserInputRef.current) {
        browserInputRef.current.value = '';
      }
    }
  };

  const handleRescan = async () => {
    setIsScanning(true);
    try {
      await rescanAllFolders();
      setFolders(storageService.getScannedFolders());
      onFoldersChanged();
    } finally {
      setIsScanning(false);
    }
  };

  const handleRemoveFolder = (folderId: string) => {
    storageService.removeScannedFolder(folderId);
    setFolders(storageService.getScannedFolders());
    onFoldersChanged();
  };

  return (
    <aside className="w-[240px] flex-shrink-0 h-full border-r border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col justify-between select-none">
      {/* Hidden DOM file input for browser preview fallback */}
      <input
        ref={browserInputRef}
        type="file"
        multiple
        // @ts-ignore
        webkitdirectory=""
        directory=""
        accept="audio/*,.mp3,.m4a,.wav,.flac,.ogg,.aac"
        className="hidden"
        onChange={handleBrowserFileChange}
      />

      {/* Top Branding & Main Navigation */}
      <div className="flex flex-col flex-1 overflow-y-auto">
        {/* App Logo & Theme Toggle */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)]">
          <button
            onClick={() => onTabChange('library')}
            className="flex items-center gap-2.5 text-left hover:opacity-85 transition-opacity"
            title="JStream Desktop"
          >
            <Logo size={32} theme={themeMode} />
            <div className="leading-tight">
              <div className="text-sm font-black tracking-tight text-[var(--color-text)]">
                JStream
              </div>
            </div>
          </button>

          <button
            onClick={(e) => toggleThemeMode(e)}
            className="p-1.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors"
            title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Primary Navigation Tabs */}
        <nav className="p-2 space-y-0.5">
          {/* Now Playing */}
          <button
            onClick={() => onTabChange('now-playing')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'now-playing'
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Disc3 className={`w-4 h-4 stroke-[1.8] ${isPlaying ? 'animate-spin' : ''}`} />
              <span>Now Playing</span>
            </div>
          </button>

          {/* Library */}
          <button
            onClick={() => onTabChange('library')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'library'
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <HardDrive className="w-4 h-4 stroke-[1.8]" />
              <span>Library</span>
            </div>
            {trackCount > 0 && (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  activeTab === 'library'
                    ? 'bg-[var(--color-on-primary)]/15 text-[var(--color-on-primary)]'
                    : 'bg-[var(--color-surface-elevated)] text-[var(--color-text-dim)]'
                }`}
              >
                {trackCount}
              </span>
            )}
          </button>

          {/* Online Search */}
          <button
            onClick={() => onTabChange('search')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'search'
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
            }`}
          >
            <Compass className="w-4 h-4 stroke-[1.8]" />
            <span>Search</span>
          </button>

          {/* Playlists */}
          <button
            onClick={() => onTabChange('playlists')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'playlists' && !selectedPlaylistId
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <ListMusic className="w-4 h-4 stroke-[1.8]" />
              <span>Playlists</span>
            </div>
            {playlistCount > 0 && (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  activeTab === 'playlists' && !selectedPlaylistId
                    ? 'bg-[var(--color-on-primary)]/15 text-[var(--color-on-primary)]'
                    : 'bg-[var(--color-surface-elevated)] text-[var(--color-text-dim)]'
                }`}
              >
                {playlistCount}
              </span>
            )}
          </button>

          {/* Settings */}
          <button
            onClick={() => onTabChange('account')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'account'
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
            }`}
          >
            <SettingsIcon className="w-4 h-4 stroke-[1.8]" />
            <span>Settings</span>
          </button>
        </nav>

        {/* Hairline Divider */}
        <div className="my-1.5 border-t border-[var(--color-border)] mx-3" />

        {/* Quick Access Section */}
        <div className="px-2.5 py-1">
          <div className="px-2 mb-1">
            <span className="text-[9px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider font-mono">
              Quick Access
            </span>
          </div>

          <div className="space-y-0.5">
            {/* Liked Tracks */}
            <button
              onClick={() => {
                if (onSelectLikedTracks) onSelectLikedTracks();
                else onTabChange('playlists');
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'playlists' && selectedPlaylistId === 'smart_saved_online'
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] font-semibold'
                  : 'text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <Heart className="w-3.5 h-3.5 flex-shrink-0 stroke-[1.8]" />
                <span className="truncate">Liked Tracks</span>
              </div>
              {likedTrackCount > 0 && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    activeTab === 'playlists' && selectedPlaylistId === 'smart_saved_online'
                      ? 'bg-[var(--color-on-primary)]/15 text-[var(--color-on-primary)]'
                      : 'bg-[var(--color-surface-elevated)] text-[var(--color-text-dim)]'
                  }`}
                >
                  {likedTrackCount}
                </span>
              )}
            </button>

            {/* Recently Played */}
            <button
              onClick={() => {
                if (onSelectRecentTracks) onSelectRecentTracks();
                else onTabChange('playlists');
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'playlists' && selectedPlaylistId === 'smart_recent_played'
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] font-semibold'
                  : 'text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <Clock className="w-3.5 h-3.5 flex-shrink-0 stroke-[1.8]" />
                <span className="truncate">Recently Played</span>
              </div>
              {recentTrackCount > 0 && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    activeTab === 'playlists' && selectedPlaylistId === 'smart_recent_played'
                      ? 'bg-[var(--color-on-primary)]/15 text-[var(--color-on-primary)]'
                      : 'bg-[var(--color-surface-elevated)] text-[var(--color-text-dim)]'
                  }`}
                >
                  {recentTrackCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="my-1.5 border-t border-[var(--color-border)] mx-3" />

        {/* Your Playlists Section */}
        <div className="px-2.5 py-1">
          <div className="flex items-center justify-between px-2 mb-1">
            <span className="text-[9px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider font-mono">
              Your Playlists
            </span>
            {onOpenCreatePlaylist && (
              <button
                onClick={onOpenCreatePlaylist}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] p-0.5 rounded hover:bg-[var(--color-surface-hover)] transition-colors"
                title="Create playlist"
              >
                <Plus className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="space-y-0.5 max-h-36 overflow-y-auto">
            {playlists.length === 0 ? (
              <p className="px-2 py-1 text-[11px] text-[var(--color-text-dim)]">No playlists created</p>
            ) : (
              playlists.map((pl) => {
                const isSelected = activeTab === 'playlists' && selectedPlaylistId === pl.id;
                return (
                  <button
                    key={pl.id}
                    onClick={() => {
                      if (onSelectPlaylist) onSelectPlaylist(pl.id);
                      else onTabChange('playlists');
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition-all ${
                      isSelected
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] font-semibold'
                        : 'text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate min-w-0">
                      <ListMusic className="w-3.5 h-3.5 flex-shrink-0 stroke-[1.8]" />
                      <span className="truncate text-[11px]">{pl.name}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="my-1.5 border-t border-[var(--color-border)] mx-3" />

        {/* Scanned Folders Section (Positioned directly below Playlists) */}
        <div className="px-2.5 py-1">
          <div className="flex items-center justify-between mb-1 px-2">
            <span className="text-[9px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider font-mono">
              Folders {folders.length > 0 && `(${folders.length})`}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={handleAddFolderClick}
                disabled={isScanning}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] p-0.5 rounded hover:bg-[var(--color-surface-hover)] transition-colors"
                title="Add music folder"
              >
                <Plus className="w-3 h-3" />
              </button>
              {folders.length > 0 && (
                <button
                  onClick={handleRescan}
                  disabled={isScanning}
                  className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] p-0.5 rounded hover:bg-[var(--color-surface-hover)] transition-colors"
                  title="Rescan folders"
                >
                  <RefreshCw className={`w-3 h-3 ${isScanning ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-0.5 max-h-32 overflow-y-auto">
            {folders.map((folder) => (
              <div
                key={folder.id}
                className="group flex items-center justify-between px-2 py-1 rounded-md hover:bg-[var(--color-surface-hover)] text-xs transition-colors"
              >
                <div className="flex items-center gap-2 overflow-hidden min-w-0">
                  <FolderCheck className="w-3.5 h-3.5 text-[var(--color-text-muted)] flex-shrink-0" />
                  <p className="text-[11px] font-medium truncate text-[var(--color-text)]" title={folder.path}>
                    {folder.name}
                  </p>
                </div>
                <button
                  onClick={() => handleRemoveFolder(folder.id)}
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-[var(--color-text-muted)] hover:text-[var(--color-error)] transition-all flex-shrink-0"
                  title="Remove folder"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Area: User Session Card with Clickable Profile Access */}
      <div className="p-2 border-t border-[var(--color-border)]">
        <div className="p-2 rounded-lg bg-[var(--color-surface-elevated)] flex items-center justify-between gap-2 border border-[var(--color-hairline)]">
          {(() => {
            const userAvatar =
              (user?.user_metadata?.avatar_url as string) ||
              (user?.user_metadata?.picture as string) ||
              null;
            const displayName =
              (user?.user_metadata?.full_name as string) ||
              (user?.user_metadata?.name as string) ||
              user?.email?.split('@')[0] ||
              (user ? 'JSound User' : isGuest ? 'Guest' : 'Offline');
            const userInitial = (displayName[0] || user?.email?.[0] || 'G').toUpperCase();

            return (
              <button
                type="button"
                onClick={() => onTabChange('account')}
                className="flex items-center gap-2 overflow-hidden min-w-0 flex-1 text-left p-1 -m-1 rounded-md hover:bg-[var(--color-surface-hover)] transition-colors group cursor-pointer"
                title="View Profile & Sync Settings"
              >
                {userAvatar ? (
                  <img
                    src={userAvatar}
                    alt=""
                    className="w-6 h-6 rounded-full object-cover border border-[var(--color-hairline)] flex-shrink-0"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-[9px] flex items-center justify-center flex-shrink-0 uppercase font-mono">
                    {userInitial}
                  </div>
                )}
                <div className="overflow-hidden min-w-0">
                  <p className="text-[11px] font-semibold text-[var(--color-text)] truncate group-hover:underline" title={displayName}>
                    {displayName}
                  </p>
                  <p className="text-[9px] font-mono text-[var(--color-text-dim)] truncate">
                    {user?.email ? 'Cloud Synced' : isGuest ? 'Guest Mode' : 'Offline'}
                  </p>
                </div>
              </button>
            );
          })()}
          <button
            onClick={() => setIsSignOutModalOpen(true)}
            className="flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-error)] hover:bg-[var(--color-surface-hover)] transition-colors flex-shrink-0"
            title="Sign Out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Studio Monochrome Sign Out Confirmation Modal */}
      <SignOutModal
        isOpen={isSignOutModalOpen}
        onClose={() => setIsSignOutModalOpen(false)}
        onConfirm={onSignOut}
        user={user}
        isGuest={isGuest}
      />
    </aside>
  );
};
