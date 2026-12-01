import { useState, useEffect, type FC } from 'react';
import {
  RefreshCw,
  LogOut,
  ShieldCheck,
  CheckCircle2,
  Trash2,
  Share,
  Sliders,
  Volume2,
  Radio,
  Sparkles,
  Command,
  RotateCcw,
  LogIn,
  Layers,
  Loader2,
  Palette,
  Sun,
  Moon,
  Check,
  Terminal,
  Code2,
} from 'lucide-react';
import { supabase } from '../services/supabase';
import { syncPlaylistsToCloud } from '../services/playlistSyncService';
import { storageService, AppSettings } from '../services/storageService';
import { useToast } from '../context/ToastContext';
import { SignOutModal } from './SignOutModal';
import { useTheme } from '../context/ThemeContext';
import { THEME_FLAVORS } from '../constants/themes';
import { usePlayer } from '../context/PlayerContext';
import type { User } from '@supabase/supabase-js';

interface AccountSyncViewProps {
  onRefreshData: () => void;
  user?: User | null;
  isGuest?: boolean;
  onOpenAuthGate?: () => void;
  onSignOut?: () => void;
}

export const AccountSyncView: FC<AccountSyncViewProps> = ({
  onRefreshData,
  user: propUser,
  isGuest,
  onOpenAuthGate,
  onSignOut: propSignOut,
}) => {
  const { showToast } = useToast();
  const { themeMode, themeFlavor, setThemeMode, setThemeFlavor } = useTheme();
  const { lyricsStyle, setLyricsStyle } = usePlayer();
  const [user, setUser] = useState<User | null>(propUser ?? null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSigningInWithGoogle, setIsSigningInWithGoogle] = useState(false);
  const [isWaitingForGoogle, setIsWaitingForGoogle] = useState(false);
  const [isSigningInAndSyncing, setIsSigningInAndSyncing] = useState(false);
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings>(() => storageService.getSettings());
  const playlists = storageService.getPlaylists();
  const [scannedFolders, setScannedFolders] = useState(() => storageService.getScannedFolders());

  useEffect(() => {
    if (propUser !== undefined) {
      setUser(propUser);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [propUser]);

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    const updated = { ...settings, [key]: value };
    setSettings(updated);
    storageService.saveSettings(updated);
    if (key === 'autoplay') {
      localStorage.setItem('jstream_autoplay', String(value));
    }
    showToast('Preference saved.', 'success');
  };

  const handlePerformSignOut = async () => {
    if (propSignOut) {
      propSignOut();
      return;
    }
    await supabase.auth.signOut();
    storageService.clearLastUserId();
    setUser(null);
    showToast('Signed out successfully.', 'info');
  };

  const handleCancelGoogleSignIn = async () => {
    setIsWaitingForGoogle(false);
    setIsSigningInAndSyncing(false);
    setIsSigningInWithGoogle(false);
    try {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('cancel_oauth_listener');
      }
    } catch {}
  };

  const handleGoogleSignIn = async () => {
    setIsSigningInWithGoogle(true);
    const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

    try {
      if (isTauri) {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: 'http://localhost:1420',
            skipBrowserRedirect: true,
          },
        });
        if (error) throw error;
        if (!data?.url) throw new Error('No Google authentication URL returned.');

        setIsWaitingForGoogle(true);

        const { invoke } = await import('@tauri-apps/api/core');
        const { openUrl } = await import('@tauri-apps/plugin-opener');

        await openUrl(data.url);

        const code = await invoke<string>('listen_for_oauth_callback', { port: 1420 });

        setIsWaitingForGoogle(false);
        setIsSigningInAndSyncing(true);

        const { data: sessionData, error: exchangeError } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;

        if (sessionData.user) {
          storageService.setLastUserId(sessionData.user.id, sessionData.user);
          setUser(sessionData.user);
          showToast('Signed in with Google successfully.', 'success');
          try {
            await syncPlaylistsToCloud();
            onRefreshData();
          } catch {}
        }
      } else {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        if (data?.url) {
          window.location.href = data.url;
        }
      }
    } catch (err: any) {
      if (!err?.message?.includes('cancelled') && !String(err).includes('cancelled')) {
        showToast(err?.message || 'Google sign-in failed', 'error');
      }
    } finally {
      setIsWaitingForGoogle(false);
      setIsSigningInAndSyncing(false);
      setIsSigningInWithGoogle(false);
    }
  };

  const handleSyncNow = async () => {
    if (!user) {
      showToast('Please sign in to sync playlists with Supabase.', 'info');
      return;
    }

    setIsSyncing(true);
    setSyncStatus(null);
    try {
      const res = await syncPlaylistsToCloud();
      if (res.success) {
        setSyncStatus('Sync complete. All playlists and tracks are up to date.');
        showToast('Playlists synchronized with Supabase.', 'success');
        onRefreshData();
      } else {
        setSyncStatus(`Sync failed: ${res.error}`);
        showToast(res.error || 'Sync failed', 'error');
      }
    } catch (e: any) {
      setSyncStatus(`Sync error: ${e?.message}`);
      showToast(e?.message || 'Sync error', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRemoveFolder = (folderId: string) => {
    storageService.removeScannedFolder(folderId);
    setScannedFolders(storageService.getScannedFolders());
    onRefreshData();
    showToast('Folder removed from library.', 'info');
  };

  const handleResetPreferences = () => {
    if (confirm('Reset all music preferences and clear recent tracks history?')) {
      storageService.resetAllPreferences();
      setSettings(storageService.getSettings());
      onRefreshData();
      showToast('Preferences and play history reset.', 'info');
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden select-none">
      {/* Top Header */}
      <div className="px-6 py-4 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-between flex-shrink-0">
        <div>
          <h2 className="text-base font-bold text-[var(--color-text)] tracking-tight">
            Settings & Preferences
          </h2>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Configure audio playback, cloud sync, and application settings.
          </p>
        </div>

        {user && (
          <button
            onClick={handleSyncNow}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-xs shadow-xs hover:opacity-90 active:scale-95 disabled:opacity-60 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Playlists'}</span>
          </button>
        )}
      </div>

      {/* Main Centered Content */}
      <div className="flex-1 overflow-y-auto p-6 md:p-8">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Sync Status Banner */}
          {syncStatus && (
            <div className="p-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-text)] flex-shrink-0" />
              <span>{syncStatus}</span>
            </div>
          )}

          {/* Section 1: Compact Account & Cloud Sync Card */}
          <div className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xs">
            {user ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  {(() => {
                    const userAvatar =
                      (user?.user_metadata?.avatar_url as string) ||
                      (user?.user_metadata?.picture as string) ||
                      null;
                    const displayName =
                      (user?.user_metadata?.full_name as string) ||
                      (user?.user_metadata?.name as string) ||
                      user?.email?.split('@')[0] ||
                      'JSound User';
                    const userInitial = (displayName[0] || user.email?.[0] || 'U').toUpperCase();

                    return (
                      <>
                        {userAvatar ? (
                          <img
                            src={userAvatar}
                            alt=""
                            className="w-11 h-11 rounded-full object-cover border border-[var(--color-hairline)] flex-shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-sm flex items-center justify-center flex-shrink-0 uppercase font-mono">
                            {userInitial}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm text-[var(--color-text)]">{displayName}</p>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--color-surface-elevated)] text-[var(--color-text)] border border-[var(--color-hairline)]">
                              <ShieldCheck className="w-3 h-3 text-[var(--color-text)]" /> JSound Cloud Synced
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--color-text-dim)] font-mono mt-0.5">
                            {user.email} &bull; {settings.lastSyncedAt
                              ? `Last synced: ${new Date(settings.lastSyncedAt).toLocaleString()}`
                              : 'Connected to JSound Cloud'}
                          </p>
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSyncNow}
                    disabled={isSyncing}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs text-[var(--color-text)] font-semibold transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>Sync Now</span>
                  </button>
                  <button
                    onClick={() => setIsSignOutModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[var(--color-text)] uppercase font-mono tracking-wider">
                      {isGuest ? 'Guest Session' : 'Offline Session'}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] text-[var(--color-text-dim)]">
                      {isGuest ? 'Guest Mode' : 'Local Mode'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)] max-w-lg">
                    Sign in with your JSound mobile account to sync your playlists and liked tracks across devices.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap flex-shrink-0">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isSigningInWithGoogle}
                    className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)] transition-all active:scale-95 flex-shrink-0"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>{isSigningInWithGoogle ? 'Connecting...' : 'Continue with Google'}</span>
                  </button>

                  {onOpenAuthGate && (
                    <button
                      type="button"
                      onClick={onOpenAuthGate}
                      className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-xs shadow-xs hover:opacity-90 active:scale-95 transition-all flex-shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign In / Register</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Section: Appearance - Theme Mode & Flavor */}
          <div className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-5 shadow-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--color-hairline)]">
              <Palette className="w-4 h-4 text-[var(--color-text)]" />
              <h3 className="text-xs font-bold text-[var(--color-text)] uppercase tracking-wider font-mono">
                Appearance
              </h3>
            </div>

            <div className="space-y-5">
              {/* Theme Mode Toggle */}
              <div>
                <label className="text-xs font-bold text-[var(--color-text)] block mb-3">
                  Theme Mode
                </label>
                <div className="flex items-center gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setThemeMode('light')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all font-medium text-xs ${
                      themeMode === 'light'
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] border-transparent shadow-sm'
                        : 'bg-[var(--color-surface-elevated)] text-[var(--color-text)] border-[var(--color-hairline)] hover:bg-[var(--color-surface-hover)]'
                    }`}
                    aria-pressed={themeMode === 'light'}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setThemeMode('dark')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all font-medium text-xs ${
                      themeMode === 'dark'
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] border-transparent shadow-sm'
                        : 'bg-[var(--color-surface-elevated)] text-[var(--color-text)] border-[var(--color-hairline)] hover:bg-[var(--color-surface-hover)]'
                    }`}
                    aria-pressed={themeMode === 'dark'}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>Dark</span>
                  </button>
                </div>
              </div>

              {/* Theme Flavor Selection */}
              <div>
                <label className="text-xs font-bold text-[var(--color-text)] block mb-3">
                  Theme Flavor
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {THEME_FLAVORS.map((flavor) => {
                    const preview = themeMode === 'dark' ? flavor.previewColors.dark : flavor.previewColors.light;
                    const isActive = themeFlavor === flavor.id;
                    return (
                      <button
                        key={flavor.id}
                        type="button"
                        onClick={() => setThemeFlavor(flavor.id)}
                        className={`relative aspect-square rounded-xl border-2 transition-all p-1 min-h-[72px] ${
                          isActive
                            ? 'border-[var(--color-accent)] scale-105 shadow-lg'
                            : 'border-[var(--color-hairline)] hover:border-[var(--color-hairline-hover)] hover:scale-100'
                        }`}
                        aria-pressed={isActive}
                        title={`${flavor.name}: ${flavor.description}`}
                      >
                        <div className="relative w-full h-full rounded-lg overflow-hidden">
                          {/* Background preview */}
                          <div
                            className="absolute inset-0"
                            style={{ backgroundColor: preview.bg }}
                          />
                          {/* Accent color indicator bar */}
                          <div
                            className="absolute bottom-0 left-0 right-0 h-2"
                            style={{ backgroundColor: preview.accent }}
                          />
                          {/* Primary color accent dot */}
                          <div
                            className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full"
                            style={{
                              backgroundColor: preview.primary,
                              boxShadow: '0 0 0 2px var(--color-bg)',
                            }}
                          />
                        </div>
                        {isActive && (
                          <div className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[var(--color-accent)] flex items-center justify-center">
                            <Check className="w-3 h-3" style={{ color: preview.onAccent }} />
                          </div>
                        )}
                        <div className="absolute bottom-2 left-2 right-2 text-[10px] font-mono font-bold truncate select-none whitespace-nowrap"
                             style={{ color: preview.onAccent, textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>
                          {flavor.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-2 text-center">
                  Flavors adapt automatically between Light and Dark modes. Default preserves original JStream colors.
                </p>
              </div>
            </div>
          </div>

          {/* Section: Lyrics Display Mode - Mirrored toggle in Settings */}
          <div className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-4 shadow-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--color-hairline)]">
              <Terminal className="w-4 h-4 text-[var(--color-text)]" />
              <h3 className="text-xs font-bold text-[var(--color-text)] uppercase tracking-wider font-mono">
                Lyrics Display Mode
              </h3>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLyricsStyle('original')}
                className={`flex-1 rounded-full px-4 py-2.5 text-xs font-bold transition-all ${
                  lyricsStyle === 'original'
                    ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm'
                    : 'text-[var(--color-text-muted)] bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] hover:bg-[var(--color-surface-hover)]'
                }`}
                aria-pressed={lyricsStyle === 'original'}
              >
                Original
              </button>
              <button
                type="button"
                onClick={() => setLyricsStyle('syntax')}
                className={`flex-1 rounded-full px-4 py-2.5 text-xs font-bold transition-all ${
                  lyricsStyle === 'syntax'
                    ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm'
                    : 'text-[var(--color-text-muted)] bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] hover:bg-[var(--color-surface-hover)]'
                }`}
                aria-pressed={lyricsStyle === 'syntax'}
              >
                <Code2 className="w-3 h-3" /> Syntax
              </button>
            </div>
            <p className="text-[10px] text-[var(--color-text-muted)] mt-1">
              Toggle between original synced lyrics layout and IDE-style syntax view. Persists in localStorage.
            </p>
          </div>

          {/* Section 2: Real Music & Playback Settings */}
          <div className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-5 shadow-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--color-hairline)]">
              <Sliders className="w-4 h-4 text-[var(--color-text)]" />
              <h3 className="text-xs font-bold text-[var(--color-text)] uppercase tracking-wider font-mono">
                Audio & Playback Engine
              </h3>
            </div>

            <div className="space-y-4">
              {/* 1. Continuous Autoplay Radio */}
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Radio className="w-3.5 h-3.5 text-[var(--color-text)] stroke-[1.8]" />
                    <label className="text-xs font-bold text-[var(--color-text)]">
                      Continuous Autoplay Radio
                    </label>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Automatically discover and queue related tracks when the current playback queue finishes.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => updateSetting('autoplay', !settings.autoplay)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
                    settings.autoplay
                      ? 'bg-[var(--color-primary)]'
                      : 'bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)]'
                  }`}
                  aria-pressed={settings.autoplay}
                >
                  <div
                    className={`w-4 h-4 rounded-full transition-transform ${
                      settings.autoplay
                        ? 'translate-x-5 bg-[var(--color-on-primary)]'
                        : 'translate-x-0 bg-[var(--color-text-muted)]'
                    }`}
                  />
                </button>
              </div>

              {/* 2. Volume Fade on Play/Pause */}
              <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--color-hairline)]">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-3.5 h-3.5 text-[var(--color-text)] stroke-[1.8]" />
                    <label className="text-xs font-bold text-[var(--color-text)]">
                      Smooth Volume Fade on Play/Pause
                    </label>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Apply a subtle 250ms volume ramp when resuming or pausing to avoid abrupt audio pops.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => updateSetting('fadeOnPlayPause', !settings.fadeOnPlayPause)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
                    settings.fadeOnPlayPause
                      ? 'bg-[var(--color-primary)]'
                      : 'bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)]'
                  }`}
                  aria-pressed={settings.fadeOnPlayPause}
                >
                  <div
                    className={`w-4 h-4 rounded-full transition-transform ${
                      settings.fadeOnPlayPause
                        ? 'translate-x-5 bg-[var(--color-on-primary)]'
                        : 'translate-x-0 bg-[var(--color-text-muted)]'
                    }`}
                  />
                </button>
              </div>

              {/* 3. Normalize Volume */}
              <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--color-hairline)]">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--color-text)] stroke-[1.8]" />
                    <label className="text-xs font-bold text-[var(--color-text)]">
                      Normalize Volume & Headroom Cap
                    </label>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Equalize dynamic loudness disparities across various online streaming sources.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => updateSetting('normalizeVolume', !settings.normalizeVolume)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
                    settings.normalizeVolume
                      ? 'bg-[var(--color-primary)]'
                      : 'bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)]'
                  }`}
                  aria-pressed={settings.normalizeVolume}
                >
                  <div
                    className={`w-4 h-4 rounded-full transition-transform ${
                      settings.normalizeVolume
                        ? 'translate-x-5 bg-[var(--color-on-primary)]'
                        : 'translate-x-0 bg-[var(--color-text-muted)]'
                    }`}
                  />
                </button>
              </div>

              {/* 4. Preferred Online Audio Quality */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--color-hairline)]">
                <div className="space-y-0.5">
                  <label className="text-xs font-bold text-[var(--color-text)]">
                    Preferred Stream Quality
                  </label>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Set target bitrate preferences for online search and streaming codecs.
                  </p>
                </div>

                <select
                  value={settings.audioQuality || 'high'}
                  onChange={(e) => updateSetting('audioQuality', e.target.value as any)}
                  className="px-3 py-1.5 text-xs bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] rounded-lg text-[var(--color-text)] focus:outline-none focus:border-[var(--color-hairline-hover)] transition-colors font-mono"
                >
                  <option value="high">High (Best Available ~256-320 kbps)</option>
                  <option value="balanced">Balanced (~160 kbps)</option>
                  <option value="saver">Data Saver (~96-128 kbps)</option>
                </select>
              </div>

              {/* 5. Startup Screen */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--color-hairline)]">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-[var(--color-text)] stroke-[1.8]" />
                    <label className="text-xs font-bold text-[var(--color-text)]">
                      Default Startup View
                    </label>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Choose which screen opens by default when launching JStream.
                  </p>
                </div>

                <select
                  value={settings.startupScreen || 'library'}
                  onChange={(e) => updateSetting('startupScreen', e.target.value as any)}
                  className="px-3 py-1.5 text-xs bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] rounded-lg text-[var(--color-text)] focus:outline-none focus:border-[var(--color-hairline-hover)] transition-colors font-mono"
                >
                  <option value="library">Library (Offline & Cloud)</option>
                  <option value="search">Online Search</option>
                  <option value="now-playing">Now Playing Turntable</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Keyboard Shortcuts & Reset Preferences */}
          <div className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-4 shadow-xs">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--color-hairline)]">
              <div className="flex items-center gap-2">
                <Command className="w-4 h-4 text-[var(--color-text)]" />
                <h3 className="text-xs font-bold text-[var(--color-text)] uppercase tracking-wider font-mono">
                  Keyboard Shortcuts
                </h3>
              </div>

              <button
                onClick={handleResetPreferences}
                className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
                title="Reset all preferences and recent play history"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Preferences</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--color-surface-card)] border border-[var(--color-hairline)]">
                <span className="text-[var(--color-text-muted)]">Play / Pause</span>
                <kbd className="px-2 py-0.5 rounded bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] font-mono text-[10px] text-[var(--color-text)] font-semibold">
                  Space
                </kbd>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--color-surface-card)] border border-[var(--color-hairline)]">
                <span className="text-[var(--color-text-muted)]">Seek -5s / +5s</span>
                <kbd className="px-2 py-0.5 rounded bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] font-mono text-[10px] text-[var(--color-text)] font-semibold">
                  ← / →
                </kbd>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--color-surface-card)] border border-[var(--color-hairline)]">
                <span className="text-[var(--color-text-muted)]">Mute / Unmute</span>
                <kbd className="px-2 py-0.5 rounded bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] font-mono text-[10px] text-[var(--color-text)] font-semibold">
                  M
                </kbd>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--color-surface-card)] border border-[var(--color-hairline)]">
                <span className="text-[var(--color-text-muted)]">Toggle Right Panel</span>
                <kbd className="px-2 py-0.5 rounded bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] font-mono text-[10px] text-[var(--color-text)] font-semibold">
                  Ctrl+I
                </kbd>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--color-surface-card)] border border-[var(--color-hairline)]">
                <span className="text-[var(--color-text-muted)]">Focus Search Bar</span>
                <kbd className="px-2 py-0.5 rounded bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] font-mono text-[10px] text-[var(--color-text)] font-semibold">
                  Ctrl+F
                </kbd>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--color-surface-card)] border border-[var(--color-hairline)]">
                <span className="text-[var(--color-text-muted)]">Switch Views</span>
                <kbd className="px-2 py-0.5 rounded bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] font-mono text-[10px] text-[var(--color-text)] font-semibold">
                  Ctrl+1..4
                </kbd>
              </div>
            </div>
          </div>

          {/* Section 4: Local Music Directories */}
          <div className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-[var(--color-text)] uppercase tracking-wider font-mono">
                  Monitored Local Folders ({scannedFolders.length})
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Directories scanned for offline files. Add new folders via the Sidebar or Library.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              {scannedFolders.length > 0 ? (
                scannedFolders.map((folder) => (
                  <div
                    key={folder.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--color-surface-card)] border border-[var(--color-hairline)] text-xs"
                  >
                    <div className="min-w-0 flex-1 pr-3">
                      <p className="font-semibold text-xs text-[var(--color-text)] truncate">{folder.name}</p>
                      <p className="text-[11px] font-mono text-[var(--color-text-dim)] truncate mt-0.5">
                        {folder.path} • {folder.trackCount} tracks
                      </p>
                    </div>
                    <button
                      onClick={() => handleRemoveFolder(folder.id)}
                      className="p-1.5 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-error)] hover:bg-[var(--color-surface-hover)] transition-colors flex-shrink-0"
                      title="Remove folder"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[var(--color-text-dim)] py-2">
                  No local music folders currently linked. Use "FOLDERS +" in the sidebar or "Add Local Music Folder" in the library.
                </p>
              )}
            </div>
          </div>

          {/* Section 5: Synced Playlists Status */}
          <div className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[var(--color-text)] uppercase tracking-wider font-mono">
                Synced Playlists ({playlists.length})
              </h3>
              {settings.lastSyncedAt && (
                <span className="text-[10px] font-mono text-[var(--color-text-dim)]">
                  Last synced: {new Date(settings.lastSyncedAt).toLocaleTimeString()}
                </span>
              )}
            </div>

            {playlists.length > 0 ? (
              <div className="rounded-xl border border-[var(--color-hairline)] overflow-hidden">
                <table className="w-full text-left text-xs select-none">
                  <thead>
                    <tr className="border-b border-[var(--color-hairline)] bg-[var(--color-surface-card)] text-[9px] uppercase font-mono tracking-wider text-[var(--color-text-muted)]">
                      <th className="py-2 px-3">Playlist</th>
                      <th className="py-2 px-3 w-20">Tracks</th>
                      <th className="py-2 px-3 w-32">Share Code</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-hairline)]">
                    {playlists.map((pl) => {
                      const count = storageService.getPlaylistTracks(pl.id).length;
                      return (
                        <tr key={pl.id} className="hover:bg-[var(--color-surface-hover)] transition-colors">
                          <td className="py-2 px-3 font-medium text-[var(--color-text)]">{pl.name}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-[var(--color-text-muted)]">{count}</td>
                          <td className="py-2 px-3">
                            {pl.share_code ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold px-2 py-0.2 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] text-[var(--color-text)]">
                                <Share className="w-2.5 h-2.5" /> {pl.share_code}
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono text-[var(--color-text-dim)]">Local only</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-[var(--color-text-dim)] py-2">
                No playlists found. Create a playlist to enable cloud sharing.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      <SignOutModal
        isOpen={isSignOutModalOpen}
        onClose={() => setIsSignOutModalOpen(false)}
        onConfirm={handlePerformSignOut}
        user={user}
        isGuest={Boolean(isGuest)}
      />

      {/* Waiting for Google Sign-In Overlay (Tauri) */}
      {isWaitingForGoogle && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center mx-auto text-[var(--color-text)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--color-text)]" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[var(--color-text)]">
                Waiting for Google Sign-In...
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-1.5 leading-relaxed">
                Please complete sign-in in your web browser. JStream will automatically detect your account and resume.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCancelGoogleSignIn}
              className="w-full py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Post-auth Syncing Overlay */}
      {isSigningInAndSyncing && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] flex items-center justify-center mx-auto text-[var(--color-text)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--color-text)]" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[var(--color-text)]">
                Signing in & syncing your library...
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-1.5">
                Retrieving your songs, liked tracks, and playlists from the cloud.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
