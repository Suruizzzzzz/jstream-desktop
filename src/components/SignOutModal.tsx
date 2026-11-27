import { useState, type FC } from 'react';
import { LogOut, Loader2 } from 'lucide-react';
import type { User } from '@supabase/supabase-js';

interface SignOutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  user: User | null;
  isGuest: boolean;
}

export const SignOutModal: FC<SignOutModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  user,
  isGuest,
}) => {
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setIsSigningOut(true);
    try {
      await onConfirm();
    } finally {
      setIsSigningOut(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-in fade-in zoom-in-95 select-none space-y-4">
        {/* Header Icon & Title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center text-[var(--color-text)] flex-shrink-0">
            <LogOut className="w-5 h-5 text-[var(--color-text)]" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-[var(--color-text)] tracking-tight">
              Sign out of JStream?
            </h3>
            <p className="text-[11px] font-mono text-[var(--color-text-dim)] uppercase tracking-wider">
              {user?.email ? 'Cloud Session' : 'Guest Session'}
            </p>
          </div>
        </div>

        {/* Informative Subtitle */}
        <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
          {user ? (
            <>
              You are signed in as <span className="font-semibold text-[var(--color-text)]">{user.email}</span>. Your playlists and liked tracks remain safely saved in your JSound cloud library.
            </>
          ) : isGuest ? (
            'You are currently using JStream in Guest Mode. Your local settings and scanned music folders will remain safely stored on this computer.'
          ) : (
            'You are signing out of your current session. You can return at any time.'
          )}
        </p>

        {/* Buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-hairline)]">
          <button
            type="button"
            onClick={onClose}
            disabled={isSigningOut}
            className="px-4 py-2 rounded-full text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSigningOut}
            className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] hover:opacity-90 active:scale-95 disabled:opacity-60 text-xs font-bold transition-all shadow-xs"
          >
            {isSigningOut ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Signing Out...</span>
              </>
            ) : (
              <>
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
