import { Track, Playlist, PlaylistTrack, ScannedFolder } from '../types/music';

const TRACKS_KEY = 'jstream_tracks';
const PLAYLISTS_KEY = 'jstream_playlists';
const PLAYLIST_TRACKS_KEY = 'jstream_playlist_tracks';
const SCANNED_FOLDERS_KEY = 'jstream_scanned_folders';
const SETTINGS_KEY = 'jstream_settings';
const RECENT_TRACKS_KEY = 'jstream_recent_tracks';
const LAST_USER_ID_KEY = '@jstream_last_user_id';
const LAST_USER_PROFILE_KEY = '@jstream_last_user_profile';

export interface CachedUserProfile {
  id: string;
  email?: string;
  user_metadata?: Record<string, any>;
}

export interface AppSettings {
  themeMode: 'dark' | 'light';
  themeFlavor: 'default' | 'emerald' | 'ocean' | 'rose' | 'violet' | 'amber';
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  lastSyncedAt?: string;
  autoplay: boolean;
  fadeOnPlayPause: boolean;
  normalizeVolume: boolean;
  audioQuality: 'high' | 'balanced' | 'saver';
  startupScreen: 'library' | 'search' | 'now-playing';
}

const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'dark',
  themeFlavor: 'default',
  volume: 0.8,
  isMuted: false,
  shuffle: false,
  repeat: 'off',
  autoplay: true,
  fadeOnPlayPause: true,
  normalizeVolume: false,
  audioQuality: 'high',
  startupScreen: 'library',
};

// Safe JSON parser
function safeParse<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaultValue;
  } catch (e) {
    console.warn(`Error reading localStorage key "${key}":`, e);
    return defaultValue;
  }
}

function safeSet<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn(`Error saving to localStorage key "${key}":`, e);
  }
}

export const storageService = {
  // --- OFFLINE SESSION / ACTIVE USER ID ---
  getLastUserId(): string | null {
    try {
      const id = localStorage.getItem(LAST_USER_ID_KEY);
      return id && id.trim() ? id.trim() : null;
    } catch {
      return null;
    }
  },

  setLastUserId(userId: string, profile?: CachedUserProfile | null): void {
    try {
      localStorage.setItem(LAST_USER_ID_KEY, userId);
      if (profile) {
        safeSet(LAST_USER_PROFILE_KEY, {
          id: profile.id,
          email: profile.email,
          user_metadata: profile.user_metadata,
        });
      }
    } catch (e) {
      console.warn('Error caching @jstream_last_user_id:', e);
    }
  },

  getLastUserProfile(): CachedUserProfile | null {
    return safeParse<CachedUserProfile | null>(LAST_USER_PROFILE_KEY, null);
  },

  clearLastUserId(): void {
    try {
      localStorage.removeItem(LAST_USER_ID_KEY);
      localStorage.removeItem(LAST_USER_PROFILE_KEY);
    } catch {}
  },

  getActiveUserId(): string {
    return this.getLastUserId() || 'local_guest';
  },

  // --- TRACKS ---
  getTracks(): Track[] {
    return safeParse<Track[]>(TRACKS_KEY, []);
  },

  saveTracks(newTracks: Track[]): void {
    const existing = this.getTracks();
    const map = new Map(existing.map((t) => [t.id, t]));
    for (const t of newTracks) {
      map.set(t.id, t);
    }
    safeSet(TRACKS_KEY, Array.from(map.values()));
  },

  setAllTracks(tracks: Track[]): void {
    safeSet(TRACKS_KEY, tracks);
  },

  addTrack(track: Track): void {
    const existing = this.getTracks();
    const idx = existing.findIndex((t) => t.id === track.id);
    if (idx >= 0) {
      existing[idx] = track;
    } else {
      existing.unshift(track);
    }
    safeSet(TRACKS_KEY, existing);
  },

  removeTrack(id: string): void {
    const existing = this.getTracks().filter((t) => t.id !== id);
    safeSet(TRACKS_KEY, existing);
    // Also remove from playlist tracks
    const pts = this.getAllPlaylistTracks().filter((pt) => pt.track_id !== id);
    safeSet(PLAYLIST_TRACKS_KEY, pts);
  },

  // --- PLAYLISTS ---
  getPlaylists(): Playlist[] {
    const playlists = safeParse<Playlist[]>(PLAYLISTS_KEY, []);
    const pts = this.getAllPlaylistTracks();
    return playlists.map((p) => ({
      ...p,
      track_count: pts.filter((pt) => pt.playlist_id === p.id).length,
    }));
  },

  createPlaylist(
    name: string,
    cover_uri?: string | null,
    share_code?: string | null,
    id?: string,
    user_id?: string
  ): Playlist {
    const playlists = safeParse<Playlist[]>(PLAYLISTS_KEY, []);
    const newPlaylist: Playlist = {
      id: id || `pl_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      user_id: user_id || this.getActiveUserId(),
      name,
      cover_uri: cover_uri || null,
      share_code: share_code || null,
      sync_status: 'synced',
      sync_version: 1,
      is_synced: 0,
      created_at: new Date().toISOString(),
      track_count: 0,
    };
    playlists.push(newPlaylist);
    safeSet(PLAYLISTS_KEY, playlists);
    return newPlaylist;
  },

  setAllPlaylists(playlists: Playlist[]): void {
    safeSet(PLAYLISTS_KEY, playlists);
  },

  updatePlaylist(id: string, updates: Partial<Playlist>): void {
    const playlists = safeParse<Playlist[]>(PLAYLISTS_KEY, []);
    const idx = playlists.findIndex((p) => p.id === id);
    if (idx >= 0) {
      playlists[idx] = { ...playlists[idx], ...updates };
      safeSet(PLAYLISTS_KEY, playlists);
    }
  },

  deletePlaylist(id: string): void {
    const playlists = safeParse<Playlist[]>(PLAYLISTS_KEY, []).filter((p) => p.id !== id);
    safeSet(PLAYLISTS_KEY, playlists);
    const pts = this.getAllPlaylistTracks().filter((pt) => pt.playlist_id !== id);
    safeSet(PLAYLIST_TRACKS_KEY, pts);
  },

  setPlaylistShareCode(playlistId: string, shareCode: string): void {
    this.updatePlaylist(playlistId, { share_code: shareCode });
  },

  // --- PLAYLIST TRACKS ---
  getAllPlaylistTracks(): PlaylistTrack[] {
    return safeParse<PlaylistTrack[]>(PLAYLIST_TRACKS_KEY, []);
  },

  setAllPlaylistTracks(pts: PlaylistTrack[]): void {
    safeSet(PLAYLIST_TRACKS_KEY, pts);
  },

  getPlaylistTracks(playlistId: string): Track[] {
    const pts = this.getAllPlaylistTracks()
      .filter((pt) => pt.playlist_id === playlistId)
      .sort((a, b) => (a.sort_order ?? a.position ?? 0) - (b.sort_order ?? b.position ?? 0));
    const allTracks = this.getTracks();
    const trackMap = new Map(allTracks.map((t) => [t.id, t]));
    const result: Track[] = [];
    for (const pt of pts) {
      const t = trackMap.get(pt.track_id);
      if (t) result.push(t);
    }
    return result;
  },

  addTrackToPlaylist(playlistId: string, trackId: string): void {
    const pts = this.getAllPlaylistTracks();
    const exists = pts.some((pt) => pt.playlist_id === playlistId && pt.track_id === trackId);
    if (!exists) {
      const newPt: PlaylistTrack = {
        id: `pt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        playlist_id: playlistId,
        track_id: trackId,
        position: pts.filter((p) => p.playlist_id === playlistId).length,
        sort_order: pts.filter((p) => p.playlist_id === playlistId).length,
        created_at: new Date().toISOString(),
        added_at: new Date().toISOString(),
      };
      pts.push(newPt);
      safeSet(PLAYLIST_TRACKS_KEY, pts);
    }
  },

  removeTrackFromPlaylist(playlistId: string, trackId: string): void {
    const pts = this.getAllPlaylistTracks().filter(
      (pt) => !(pt.playlist_id === playlistId && pt.track_id === trackId)
    );
    safeSet(PLAYLIST_TRACKS_KEY, pts);
  },

  // --- SCANNED FOLDERS ---
  getScannedFolders(): ScannedFolder[] {
    return safeParse<ScannedFolder[]>(SCANNED_FOLDERS_KEY, []);
  },

  addScannedFolder(path: string, count: number): ScannedFolder {
    const folders = this.getScannedFolders();
    const name = path.split(/[/\\]/).filter(Boolean).pop() || path;
    const existingIdx = folders.findIndex((f) => f.path.toLowerCase() === path.toLowerCase());
    const folderObj: ScannedFolder = {
      id: existingIdx >= 0 ? folders[existingIdx].id : `folder_${Date.now()}`,
      path,
      name,
      trackCount: count,
      scannedAt: new Date().toISOString(),
    };
    if (existingIdx >= 0) {
      folders[existingIdx] = folderObj;
    } else {
      folders.unshift(folderObj);
    }
    safeSet(SCANNED_FOLDERS_KEY, folders);
    return folderObj;
  },

  removeScannedFolder(folderId: string): void {
    const folders = this.getScannedFolders().filter((f) => f.id !== folderId);
    safeSet(SCANNED_FOLDERS_KEY, folders);
  },

  // --- RECENT TRACKS ---
  getRecentTracks(): Track[] {
    return safeParse<Track[]>(RECENT_TRACKS_KEY, []);
  },

  addRecentTrack(track: Track): void {
    const existing = this.getRecentTracks().filter((t) => t.id !== track.id);
    const updated = [track, ...existing].slice(0, 25);
    safeSet(RECENT_TRACKS_KEY, updated);
  },

  clearRecentTracks(): void {
    safeSet(RECENT_TRACKS_KEY, []);
  },

  resetAllPreferences(): void {
    safeSet(SETTINGS_KEY, DEFAULT_SETTINGS);
    safeSet(RECENT_TRACKS_KEY, []);
  },

  // --- SETTINGS ---
  getSettings(): AppSettings {
    const raw = safeParse<Partial<AppSettings>>(SETTINGS_KEY, {});
    let explicitThemeMode: 'dark' | 'light' | undefined = undefined;
    let explicitThemeFlavor: 'default' | 'emerald' | 'ocean' | 'rose' | 'violet' | 'amber' | undefined = undefined;
    try {
      const tm = localStorage.getItem('jstream_theme_mode');
      if (tm === 'dark' || tm === 'light') explicitThemeMode = tm;
      const tf = localStorage.getItem('jstream_theme_flavor');
      if (tf === 'default' || tf === 'emerald' || tf === 'ocean' || tf === 'rose' || tf === 'violet' || tf === 'amber') {
        explicitThemeFlavor = tf;
      }
    } catch {}
    return {
      ...DEFAULT_SETTINGS,
      ...raw,
      ...(explicitThemeMode ? { themeMode: explicitThemeMode } : {}),
      ...(explicitThemeFlavor ? { themeFlavor: explicitThemeFlavor } : {}),
    };
  },

  saveSettings(updates: Partial<AppSettings>): AppSettings {
    const current = this.getSettings();
    const updated = { ...current, ...updates };
    safeSet(SETTINGS_KEY, updated);
    if (updates.themeMode) {
      try {
        localStorage.setItem('jstream_theme_mode', updates.themeMode);
      } catch {}
    }
    if (updates.themeFlavor) {
      try {
        localStorage.setItem('jstream_theme_flavor', updates.themeFlavor);
      } catch {}
    }
    return updated;
  },
};
