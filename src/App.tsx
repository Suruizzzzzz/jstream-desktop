import { useState, useEffect, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import { Loader2 } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { PlayerProvider } from './context/PlayerContext';
import { Sidebar, ActiveTab } from './components/Sidebar';
import { PlayerBar } from './components/PlayerBar';
import { AuthGateScreen } from './components/AuthGateScreen';
import { Logo } from './components/Logo';
import { ViewWatermark } from './components/ViewWatermark';
import { LibraryView } from './components/LibraryView';
import { OnlineSearchView } from './components/OnlineSearchView';
import { NowPlayingView } from './components/NowPlayingView';
import { PlaylistsView } from './components/PlaylistsView';
import { AccountSyncView } from './components/AccountSyncView';
import { RightInspector } from './components/RightInspector';
import {
  CreatePlaylistModal,
  ImportCodeModal,
  SharePlaylistModal,
  AddToPlaylistModal,
} from './components/Modals';
import { usePlayer } from './context/PlayerContext';
import { supabase } from './services/supabase';
import { storageService } from './services/storageService';
import { syncPlaylistsToCloud } from './services/playlistSyncService';
import { Playlist, Track } from './types/music';

interface MainAppProps {
  user: User | null;
  isGuest: boolean;
  onSignOut: () => void;
  onOpenAuthGate: () => void;
}

function MainApp({ user, isGuest, onSignOut, onOpenAuthGate }: MainAppProps) {
  const { currentTrack, toggleRightPanel } = usePlayer();
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const s = storageService.getSettings().startupScreen;
    if (s === 'search' || s === 'now-playing' || s === 'library') return s;
    return 'library';
  });
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [tracks, setTracks] = useState<Track[]>(() => storageService.getTracks());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => storageService.getPlaylists());

  // Modal States
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [shareData, setShareData] = useState<{ playlist: Playlist; code: string } | null>(null);
  const [trackToAddToPlaylist, setTrackToAddToPlaylist] = useState<Track | null>(null);

  // Keyboard shortcut listener for studio power navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        toggleRightPanel();
      } else if ((e.ctrlKey || e.metaKey) && e.key === '1') {
        e.preventDefault();
        setActiveTab('library');
      } else if ((e.ctrlKey || e.metaKey) && e.key === '2') {
        e.preventDefault();
        setActiveTab('search');
      } else if ((e.ctrlKey || e.metaKey) && e.key === '3') {
        e.preventDefault();
        setActiveTab('playlists');
      } else if ((e.ctrlKey || e.metaKey) && e.key === '4') {
        e.preventDefault();
        setActiveTab('account');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleRightPanel]);

  const refreshData = useCallback(() => {
    setTracks(storageService.getTracks());
    setPlaylists(storageService.getPlaylists());
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Automatically update library views when background cloud sync completes
  useEffect(() => {
    const handleSyncCompleted = () => {
      refreshData();
    };
    window.addEventListener('jstream:sync_completed', handleSyncCompleted);
    return () => window.removeEventListener('jstream:sync_completed', handleSyncCompleted);
  }, [refreshData]);

  const handleDeleteTrack = (id: string) => {
    storageService.removeTrack(id);
    refreshData();
  };

  const handleOpenShare = (pl: Playlist, code: string) => {
    setShareData({ playlist: pl, code });
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[var(--color-bg)] select-none">
      {/* Upper Area: Fixed 240px Sidebar + Main Viewport + Right Inspector */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab !== 'playlists') {
              setSelectedPlaylistId(null);
            }
          }}
          trackCount={tracks.length}
          playlistCount={playlists.length}
          playlists={playlists}
          selectedPlaylistId={activeTab === 'playlists' ? selectedPlaylistId : null}
          onSelectPlaylist={(id) => {
            setSelectedPlaylistId(id);
            setActiveTab('playlists');
          }}
          onOpenCreatePlaylist={() => setIsCreateOpen(true)}
          likedTrackCount={tracks.filter((t) => t.source !== 'local').length}
          recentTrackCount={storageService.getRecentTracks().length}
          onSelectLikedTracks={() => {
            setSelectedPlaylistId('smart_saved_online');
            setActiveTab('playlists');
          }}
          onSelectRecentTracks={() => {
            setSelectedPlaylistId('smart_recent_played');
            setActiveTab('playlists');
          }}
          onFoldersChanged={refreshData}
          user={user}
          isGuest={isGuest}
          onSignOut={onSignOut}
          onOpenAuthGate={onOpenAuthGate}
        />

        <main className="relative flex-1 min-w-0 overflow-hidden bg-[var(--color-bg)] transition-all duration-200">
          <ViewWatermark />
          <div className="relative z-10 h-full flex flex-col overflow-y-auto">
            {activeTab === 'now-playing' && (
              <NowPlayingView
                onBackToLibrary={() => setActiveTab('library')}
                onOpenAddToPlaylist={(t) => setTrackToAddToPlaylist(t)}
              />
            )}

            {activeTab === 'library' && (
              <LibraryView
                tracks={tracks}
                onAddToPlaylist={(t) => setTrackToAddToPlaylist(t)}
                onDeleteTrack={handleDeleteTrack}
                onRefresh={refreshData}
                onOpenImportModal={() => setIsImportOpen(true)}
                onNavigateToAccount={() => setActiveTab('account')}
                onNavigateToSearch={() => setActiveTab('search')}
              />
            )}

            {activeTab === 'search' && (
              <OnlineSearchView
                onTrackSaved={refreshData}
                onAddToPlaylist={(t) => setTrackToAddToPlaylist(t)}
                onNavigateToNowPlaying={() => setActiveTab('now-playing')}
              />
            )}

            {activeTab === 'playlists' && (
              <PlaylistsView
                playlists={playlists}
                onOpenCreate={() => setIsCreateOpen(true)}
                onOpenImport={() => setIsImportOpen(true)}
                onOpenShareModal={handleOpenShare}
                onRefresh={refreshData}
                onAddToPlaylist={(t) => setTrackToAddToPlaylist(t)}
                selectedPlaylistId={selectedPlaylistId}
                onSelectPlaylistId={setSelectedPlaylistId}
              />
            )}

            {activeTab === 'account' && (
              <AccountSyncView
                onRefreshData={refreshData}
                user={user}
                isGuest={isGuest}
                onOpenAuthGate={onOpenAuthGate}
                onSignOut={onSignOut}
              />
            )}
          </div>
        </main>

        {/* Studio Right Inspector (Now Playing / Queue / Specs) */}
        <RightInspector
          onAddToPlaylist={(t) => setTrackToAddToPlaylist(t)}
        />
      </div>

      {/* Persistent Bottom Player Bar */}
      <PlayerBar
        onOpenAddToPlaylist={() => {
          if (currentTrack) {
            setTrackToAddToPlaylist(currentTrack);
          }
        }}
        onNavigateToNowPlaying={() => setActiveTab('now-playing')}
      />

      {/* Modals */}
      <CreatePlaylistModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={() => refreshData()}
      />

      <ImportCodeModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImported={() => {
          refreshData();
          setActiveTab('playlists');
        }}
      />

      <SharePlaylistModal
        isOpen={Boolean(shareData)}
        onClose={() => setShareData(null)}
        playlist={shareData?.playlist ?? null}
        shareCode={shareData?.code ?? null}
      />

      <AddToPlaylistModal
        isOpen={Boolean(trackToAddToPlaylist)}
        onClose={() => setTrackToAddToPlaylist(null)}
        track={trackToAddToPlaylist}
        onAdded={refreshData}
        onOpenCreatePlaylist={() => setIsCreateOpen(true)}
      />
    </div>
  );
}

function buildOfflineFallbackUser(userId: string): User {
  const profile = storageService.getLastUserProfile();
  return {
    id: userId,
    email: profile?.email ?? '',
    user_metadata: profile?.user_metadata ?? {},
    app_metadata: {},
    aud: 'authenticated',
    created_at: '',
  } as User;
}

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    try {
      return localStorage.getItem('jstream_guest_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [authGateStep, setAuthGateStep] = useState<'welcome' | 'auth'>('welcome');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function initializeAuthAndRedirects() {
      // 1. Inspect URL parameters for OAuth code exchange or redirect errors
      try {
        const url = new URL(window.location.href);
        const searchParams = url.searchParams;
        const hash = url.hash.startsWith('#') ? url.hash.substring(1) : url.hash;
        const hashParams = new URLSearchParams(hash);

        const errorDesc =
          searchParams.get('error_description') ||
          hashParams.get('error_description') ||
          searchParams.get('error') ||
          hashParams.get('error');

        const code = searchParams.get('code') || hashParams.get('code');

        if (errorDesc) {
          if (isMounted) {
            setAuthError(decodeURIComponent(errorDesc));
            setAuthGateStep('auth');
          }
          window.history.replaceState({}, document.title, window.location.pathname);
        } else if (code) {
          try {
            const { data, error } = await supabase.auth.exchangeCodeForSession(window.location.href);
            if (error) {
              console.warn('OAuth PKCE code exchange error:', error);
              if (isMounted) {
                setAuthError(error.message);
                setAuthGateStep('auth');
              }
            } else if (data.session?.user && isMounted) {
              storageService.setLastUserId(data.session.user.id, data.session.user);
              setUser(data.session.user);
              setIsGuest(false);
              try {
                localStorage.removeItem('jstream_guest_mode');
              } catch {}
            }
          } catch (exchangeErr: any) {
            console.warn('Exception during OAuth code exchange:', exchangeErr);
            if (isMounted) {
              setAuthError(exchangeErr?.message || 'Failed to exchange authentication code.');
              setAuthGateStep('auth');
            }
          }
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } catch (paramErr) {
        console.warn('Error reading OAuth URL params:', paramErr);
      }

      // 2. Fetch current Supabase session (with offline @jstream_last_user_id fallback)
      try {
        const { data, error } = await supabase.auth.getSession();
        const currentUser = data?.session?.user ?? null;
        if (isMounted) {
          if (currentUser) {
            storageService.setLastUserId(currentUser.id, currentUser);
            setUser(currentUser);
            setIsGuest(false);
            try {
              localStorage.removeItem('jstream_guest_mode');
            } catch {}
            if (navigator.onLine) {
              try {
                await syncPlaylistsToCloud();
              } catch (err) {
                console.warn('Initial session sync error:', err);
              }
            }
          } else {
            const cachedUserId = storageService.getLastUserId();
            if (cachedUserId) {
              if (error) {
                console.warn('Supabase session check failed, restoring cached offline user:', error);
              }
              setUser(buildOfflineFallbackUser(cachedUserId));
              setIsGuest(false);
            }
          }
          setAuthLoading(false);
        }
      } catch (sessionErr) {
        console.warn('Error checking Supabase session:', sessionErr);
        if (isMounted) {
          const cachedUserId = storageService.getLastUserId();
          if (cachedUserId) {
            setUser(buildOfflineFallbackUser(cachedUserId));
            setIsGuest(false);
          }
          setAuthLoading(false);
        }
      }
    }

    initializeAuthAndRedirects();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const currentUser = session?.user ?? null;
      if (!isMounted) return;
      if (currentUser) {
        storageService.setLastUserId(currentUser.id, currentUser);
        setUser(currentUser);
        setIsGuest(false);
        try {
          localStorage.removeItem('jstream_guest_mode');
        } catch {}
        if (navigator.onLine) {
          try {
            await syncPlaylistsToCloud();
          } catch (err) {
            console.warn('Auth state change sync error:', err);
          }
        }
      } else {
        const cachedUserId = storageService.getLastUserId();
        if (!cachedUserId) {
          setUser(null);
        } else {
          setUser((prev) => prev ?? buildOfflineFallbackUser(cachedUserId));
        }
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleContinueGuest = () => {
    try {
      localStorage.setItem('jstream_guest_mode', 'true');
    } catch {}
    setIsGuest(true);
  };

  const handleAuthenticated = async (authUser: User) => {
    storageService.setLastUserId(authUser.id, authUser);
    setUser(authUser);
    setIsGuest(false);
    setAuthError(null);
    try {
      localStorage.removeItem('jstream_guest_mode');
    } catch {}
    try {
      await syncPlaylistsToCloud();
    } catch (err) {
      console.warn('Post-auth cloud sync error:', err);
    }
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.error('Sign out error:', e);
    }
    storageService.clearLastUserId();
    setUser(null);
    setIsGuest(false);
    setAuthGateStep('welcome');
    setAuthError(null);
    try {
      localStorage.removeItem('jstream_guest_mode');
    } catch {}
  };

  const handleOpenAuthGate = () => {
    setIsGuest(false);
    setAuthGateStep('auth');
    try {
      localStorage.removeItem('jstream_guest_mode');
    } catch {}
  };

  if (authLoading) {
    return (
      <div className="w-screen h-screen bg-[#141414] text-[#F4F4F2] flex flex-col items-center justify-center select-none space-y-4">
        <div className="flex items-center gap-2.5">
          <Logo size={40} variant="light-on-dark" />
          <span className="text-lg font-black tracking-tight text-[#F4F4F2]">
            JStream
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-[#8E8E93]">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F4F4F2]" />
          <span>Loading JStream...</span>
        </div>
      </div>
    );
  }

  if (!user && !isGuest) {
    return (
      <AuthGateScreen
        initialStep={authGateStep}
        initialError={authError}
        onContinueGuest={handleContinueGuest}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <PlayerProvider>
      <MainApp
        user={user}
        isGuest={isGuest}
        onSignOut={handleSignOut}
        onOpenAuthGate={handleOpenAuthGate}
      />
    </PlayerProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </ThemeProvider>
  );
}