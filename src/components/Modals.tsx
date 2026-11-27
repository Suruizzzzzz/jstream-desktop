import { useState, type FC, type FormEvent } from 'react';
import {
  X,
  Plus,
  Share2,
  Copy,
  Check,
  Download,
  ListMusic,
  Loader2,
} from 'lucide-react';
import { Playlist, Track } from '../types/music';
import { storageService } from '../services/storageService';
import {
  fetchSharedPlaylist,
  importSharedPlaylist,
} from '../services/playlistSyncService';

// --- CREATE PLAYLIST MODAL ---
interface CreatePlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (playlist: Playlist) => void;
}

export const CreatePlaylistModal: FC<CreatePlaylistModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const [name, setName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const pl = storageService.createPlaylist(name.trim());
    setName('');
    onCreated(pl);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between pb-3.5 border-b border-[var(--color-hairline)] mb-4">
          <div className="flex items-center gap-2">
            <ListMusic className="w-4 h-4 text-[var(--color-text-muted)]" />
            <h3 className="font-bold text-sm text-[var(--color-text)]">Create Playlist</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-mono font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5">
              Playlist Name
            </label>
            <input
              type="text"
              autoFocus
              placeholder="e.g. Chill Beats"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[var(--color-surface-card)] border border-[var(--color-hairline)] rounded-xl text-xs text-[var(--color-text)] placeholder-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-hairline-hover)] transition-colors"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-5 py-2 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] disabled:opacity-50 text-xs font-bold transition-all shadow-xs"
            >
              Create Playlist
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- IMPORT JST-XXXX MODAL ---
interface ImportCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: (playlist: Playlist) => void;
}

export const ImportCodeModal: FC<ImportCodeModalProps> = ({
  isOpen,
  onClose,
  onImported,
}) => {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleImport = async (e: FormEvent) => {
    e.preventDefault();
    const clean = code.trim();
    if (!clean) return;

    setIsLoading(true);
    setError(null);
    try {
      const sharedData = await fetchSharedPlaylist(clean);
      const importedPl = await importSharedPlaylist(sharedData);
      setCode('');
      onImported(importedPl);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to import playlist with this code.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between pb-3.5 border-b border-[var(--color-hairline)] mb-4">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-[var(--color-text-muted)]" />
            <h3 className="font-bold text-sm text-[var(--color-text)]">Import JST-XXXX Code</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleImport} className="space-y-4">
          <div>
            <label className="block text-[10px] font-mono font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5">
              Share Code
            </label>
            <input
              type="text"
              autoFocus
              placeholder="e.g. JST-A7K2"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[var(--color-surface-card)] border border-[var(--color-hairline)] rounded-xl text-xs font-mono tracking-widest text-[var(--color-text)] placeholder-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-hairline-hover)] uppercase transition-colors"
            />
            <p className="text-[11px] text-[var(--color-text-muted)] mt-1.5">
              Import playlists shared from the JSound Android app or friends.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-surface-hover)] border border-[var(--color-error)] text-[var(--color-error)] text-xs">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || !code.trim()}
              className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] disabled:opacity-50 text-xs font-bold transition-all shadow-xs"
            >
              {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              Import
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- SHARE PLAYLIST MODAL ---
interface SharePlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  playlist: Playlist | null;
  shareCode: string | null;
}

export const SharePlaylistModal: FC<SharePlaylistModalProps> = ({
  isOpen,
  onClose,
  playlist,
  shareCode,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !playlist || !shareCode) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between pb-3.5 border-b border-[var(--color-hairline)] mb-4">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[var(--color-text-muted)]" />
            <h3 className="font-bold text-sm text-[var(--color-text)]">Share Playlist</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            Share this 4-character code with friends to let them import{' '}
            <span className="font-bold text-[var(--color-text)]">{playlist.name}</span> instantly on desktop or in JSound on Android:
          </p>

          <div className="flex items-center justify-between p-3.5 bg-[var(--color-surface-card)] border border-[var(--color-hairline)] rounded-xl">
            <span className="text-xl font-mono font-bold tracking-widest text-[var(--color-text)]">
              {shareCode}
            </span>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] text-xs font-semibold shadow-xs hover:opacity-90 transition-all active:scale-95"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copy Code
                </>
              )}
            </button>
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-full border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)] transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- ADD TO PLAYLIST MODAL ---
interface AddToPlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: Track | null;
  onAdded: () => void;
  onOpenCreatePlaylist: () => void;
}

export const AddToPlaylistModal: FC<AddToPlaylistModalProps> = ({
  isOpen,
  onClose,
  track,
  onAdded,
  onOpenCreatePlaylist,
}) => {
  const playlists = storageService.getPlaylists();

  if (!isOpen || !track) return null;

  const handleAdd = (playlistId: string) => {
    storageService.addTrackToPlaylist(playlistId, track.id);
    onAdded();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between pb-3.5 border-b border-[var(--color-hairline)] mb-4">
          <div className="flex items-center gap-2">
            <ListMusic className="w-4 h-4 text-[var(--color-text-muted)]" />
            <h3 className="font-bold text-sm text-[var(--color-text)] truncate">
              Add to Playlist
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--color-text-muted)] mb-3 truncate">
          Song: <span className="font-bold text-[var(--color-text)]">{track.title}</span>
        </p>

        <div className="max-h-60 overflow-y-auto space-y-1 mb-4 pr-1">
          {playlists.length === 0 ? (
            <div className="text-center py-6 text-xs text-[var(--color-text-muted)]">
              No playlists found. Create one first.
            </div>
          ) : (
            playlists.map((pl) => (
              <button
                key={pl.id}
                onClick={() => handleAdd(pl.id)}
                className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--color-surface-hover)] border border-transparent hover:border-[var(--color-hairline)] text-xs text-[var(--color-text)] font-semibold transition-all flex items-center justify-between"
              >
                <span className="truncate">{pl.name}</span>
                <Plus className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
              </button>
            ))
          )}
        </div>

        <div className="pt-2 border-t border-[var(--color-hairline)] flex items-center justify-between">
          <button
            onClick={() => {
              onClose();
              onOpenCreatePlaylist();
            }}
            className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] font-semibold"
          >
            + New Playlist
          </button>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-full border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)] transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
