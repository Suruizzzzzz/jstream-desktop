import { supabase } from './supabase';
import { Track, Playlist } from '../types/music';
import { storageService } from './storageService';

export interface SharedPlaylistData {
  id: string;
  name: string;
  cover_url: string | null;
  share_code: string;
  created_at: string;
  tracks: Track[];
}

export interface SharePlaylistResult {
  success: boolean;
  shareCode?: string;
  shareUrl?: string;
  error?: string;
}

/**
 * Generate a clean 6-character sharing code formatted like JST-XXXX
 */
export function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let randomPart = '';
  for (let i = 0; i < 4; i++) {
    randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `JST-${randomPart}`;
}

/**
 * Clean and normalize a share code from raw user input (code or jstream:// URL)
 */
export function normalizeShareCode(input: string): string {
  let cleaned = input.trim();
  cleaned = cleaned.replace(/^jstream:\/\/playlist\//i, '');
  cleaned = cleaned.replace(/^https?:\/\/.*\/playlist\//i, '');
  cleaned = cleaned.toUpperCase().trim();
  if (cleaned.startsWith('JST-')) {
    return cleaned;
  }
  if (cleaned.length === 4) {
    return `JST-${cleaned}`;
  }
  return cleaned;
}

/**
 * Two-way synchronization between local storage and Supabase cloud tables.
 * Performs a Pull-Then-Merge sync: pulls remote tracks/playlists/relationships
 * from mobile/cloud into local storage first, then pushes any local additions back to cloud.
 */
export async function syncPlaylistsToCloud(): Promise<{ success: boolean; error?: string }> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      return { success: false, error: 'User is not authenticated' };
    }

    const userId = session.user.id;

    // 0. Upsert user profile into profiles table
    try {
      await supabase.from('profiles').upsert(
        {
          id: userId,
          email: session.user.email,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    } catch {
      // profiles table might not be active or differs, ignore safely
    }

    // ==========================================
    // STEP 1: PULL REMOTE TRACKS (Mobile -> PC)
    // ==========================================
    const { data: remoteTracks, error: pullTrkErr } = await supabase
      .from('user_tracks')
      .select('*')
      .eq('user_id', userId);

    if (!pullTrkErr && remoteTracks) {
      const currentLocalTracks = storageService.getTracks();
      const localMap = new Map(currentLocalTracks.map((t) => [t.id, t]));
      const mergedTracks: Track[] = [...currentLocalTracks];

      for (const rTrk of remoteTracks) {
        const ytid =
          rTrk.youtube_id ||
          rTrk.youtube_video_id ||
          rTrk.youtubeVideoId ||
          rTrk.video_id ||
          (rTrk.id?.startsWith('track_yt_') ? rTrk.id.replace(/^track_yt_/, '') : null) ||
          (rTrk.id?.startsWith('yt_') ? rTrk.id.replace(/^yt_/, '') : null) ||
          (rTrk.id?.startsWith('cloud_youtube_') ? rTrk.id.replace(/^cloud_youtube_/, '') : null) ||
          (rTrk.id?.startsWith('online_youtube_') ? rTrk.id.replace(/^online_youtube_/, '') : null) ||
          (/^[a-zA-Z0-9_-]{11}$/.test(rTrk.id) ? rTrk.id : null);

        const artwork = rTrk.artwork_url || rTrk.thumbnail_url || rTrk.thumbnail || null;
        const streamUri =
          rTrk.stream_url ||
          rTrk.audio_url ||
          (ytid ? `https://www.youtube.com/watch?v=${ytid}` : '');
        const source = (rTrk.source || rTrk.source_type || (ytid ? 'youtube' : 'local')) as any;

        if (!localMap.has(rTrk.id)) {
          const newTrack: Track = {
            id: rTrk.id,
            user_id: userId,
            youtube_id: ytid,
            youtubeVideoId: ytid,
            title: rTrk.title || 'Unknown Title',
            artist: rTrk.artist || 'Unknown Artist',
            local_audio_uri: streamUri,
            local_artwork_uri: artwork,
            thumbnail: artwork,
            duration: rTrk.duration || 0,
            source,
            is_synced: 1,
            created_at: rTrk.created_at || new Date().toISOString(),
            sort_order: rTrk.sort_order ?? 0,
          };
          mergedTracks.push(newTrack);
          localMap.set(rTrk.id, newTrack);
        } else {
          // Enrich existing local track if remote has richer online metadata
          const existing = localMap.get(rTrk.id)!;
          let changed = false;
          if (!existing.youtube_id && ytid) {
            existing.youtube_id = ytid;
            existing.youtubeVideoId = ytid;
            changed = true;
          }
          if (!existing.local_artwork_uri && artwork) {
            existing.local_artwork_uri = artwork;
            existing.thumbnail = artwork;
            changed = true;
          }
          if (changed) {
            storageService.addTrack(existing);
          }
        }
      }

      storageService.setAllTracks(mergedTracks);
    }

    // =============================================
    // STEP 2: PULL REMOTE PLAYLISTS (Mobile -> PC)
    // =============================================
    const { data: remotePlaylists, error: pullPlErr } = await supabase
      .from('user_playlists')
      .select('*')
      .eq('user_id', userId);

    if (!pullPlErr && remotePlaylists) {
      const currentLocalPlaylists = storageService.getPlaylists();
      const localPlMap = new Map(currentLocalPlaylists.map((p) => [p.id, p]));

      for (const rPl of remotePlaylists) {
        if (!localPlMap.has(rPl.id)) {
          storageService.createPlaylist(
            rPl.name,
            rPl.cover_url,
            rPl.share_code,
            rPl.id,
            userId
          );
        } else {
          storageService.updatePlaylist(rPl.id, {
            name: rPl.name,
            cover_uri: rPl.cover_url,
            share_code: rPl.share_code,
          });
        }
      }
    }

    // ====================================================
    // STEP 3: PULL REMOTE PLAYLIST TRACKS (Mobile -> PC)
    // ====================================================
    const { data: remotePt, error: pullPtErr } = await supabase
      .from('user_playlist_tracks')
      .select('*')
      .eq('user_id', userId);

    if (!pullPtErr && remotePt) {
      for (const item of remotePt) {
        storageService.addTrackToPlaylist(item.playlist_id, item.track_id);
      }
    }

    // =============================================
    // STEP 4: PUSH LOCAL TRACKS TO SUPABASE (PC -> Mobile)
    // =============================================
    const latestTracks = storageService.getTracks();
    if (latestTracks.length > 0) {
      const remoteTracksPayload = latestTracks.map((t) => ({
        id: t.id,
        user_id: userId,
        title: t.title || 'Unknown Title',
        artist: t.artist || 'Unknown Artist',
        duration: Math.round(t.duration || 0),
        artwork_url:
          t.local_artwork_uri &&
          !t.local_artwork_uri.startsWith('asset://') &&
          !t.local_artwork_uri.startsWith('http://asset.') &&
          !t.local_artwork_uri.startsWith('file://') &&
          !t.local_artwork_uri.startsWith('blob:')
            ? t.local_artwork_uri
            : null,
        youtube_id: t.youtube_id || t.youtubeVideoId || null,
        sort_order: t.sort_order ?? 0,
      }));

      for (let i = 0; i < remoteTracksPayload.length; i += 50) {
        const batch = remoteTracksPayload.slice(i, i + 50);
        const { error: trackErr } = await supabase
          .from('user_tracks')
          .upsert(batch, { onConflict: 'user_id, id' });
        if (trackErr) {
          console.warn('Error syncing tracks batch to cloud:', trackErr.message);
        }
      }
    }

    // ================================================
    // STEP 5: PUSH LOCAL PLAYLISTS TO SUPABASE (PC -> Mobile)
    // ================================================
    const latestPlaylists = storageService.getPlaylists();
    if (latestPlaylists.length > 0) {
      const remotePlaylistsPayload = latestPlaylists.map((p) => ({
        id: p.id,
        user_id: userId,
        name: p.name,
        cover_url:
          p.cover_uri &&
          !p.cover_uri.startsWith('asset://') &&
          !p.cover_uri.startsWith('file://') &&
          !p.cover_uri.startsWith('blob:')
            ? p.cover_uri
            : null,
        share_code: p.share_code || null,
        updated_at: new Date().toISOString(),
      }));

      const { error: plErr } = await supabase
        .from('user_playlists')
        .upsert(remotePlaylistsPayload, { onConflict: 'id' });

      if (plErr) {
        console.warn('Error syncing playlists to cloud:', plErr.message);
      }
    }

    // =======================================================
    // STEP 6: PUSH LOCAL PLAYLIST TRACKS TO SUPABASE (PC -> Mobile)
    // =======================================================
    const latestPt = storageService.getAllPlaylistTracks();
    if (latestPt.length > 0) {
      const remotePtPayload = latestPt.map((pt) => ({
        playlist_id: pt.playlist_id,
        track_id: pt.track_id,
        user_id: userId,
        sort_order: pt.sort_order ?? pt.position ?? 0,
        added_at: pt.added_at || pt.created_at || new Date().toISOString(),
      }));

      for (let i = 0; i < remotePtPayload.length; i += 50) {
        const batch = remotePtPayload.slice(i, i + 50);
        const { error: ptErr } = await supabase
          .from('user_playlist_tracks')
          .upsert(batch, { onConflict: 'playlist_id, track_id' });
        if (ptErr) {
          console.warn('Error syncing playlist tracks to cloud:', ptErr.message);
        }
      }
    }

    storageService.saveSettings({ lastSyncedAt: new Date().toISOString() });

    // Notify all active views that local library is refreshed
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('jstream:sync_completed'));
    }

    return { success: true };
  } catch (err: any) {
    console.error('Failed to sync playlists to cloud:', err);
    return { success: false, error: err.message || 'Unknown sync error' };
  }
}

/**
 * Generate a share code for a playlist, upload it and its tracks to Supabase,
 * and copy the shareable deep link (jstream://playlist/JST-XXXX) to clipboard.
 */
export async function sharePlaylist(playlistId: string): Promise<SharePlaylistResult> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      return {
        success: false,
        error: 'Please sign in or create an account to share playlists with friends.',
      };
    }

    const userId = session.user.id;
    const playlists = storageService.getPlaylists();
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) {
      return { success: false, error: 'Playlist not found.' };
    }

    const shareCode = target.share_code || generateShareCode();

    // 1. Save share_code locally
    storageService.setPlaylistShareCode(playlistId, shareCode);

    // 2. Fetch tracks in this playlist
    const tracks = storageService.getPlaylistTracks(playlistId);

    // 3. Upsert tracks to Supabase user_tracks so public read can query them
    if (tracks.length > 0) {
      const tracksPayload = tracks.map((t) => ({
        id: t.id,
        user_id: userId,
        title: t.title || 'Unknown Title',
        artist: t.artist || 'Unknown Artist',
        duration: Math.round(t.duration || 0),
        artwork_url:
          t.local_artwork_uri &&
          !t.local_artwork_uri.startsWith('asset://') &&
          !t.local_artwork_uri.startsWith('http://asset.') &&
          !t.local_artwork_uri.startsWith('file://')
            ? t.local_artwork_uri
            : null,
        sort_order: t.sort_order ?? 0,
      }));

      await supabase
        .from('user_tracks')
        .upsert(tracksPayload, { onConflict: 'user_id, id' });
    }

    // 4. Upsert playlist to Supabase user_playlists with share_code
    const { error: plError } = await supabase.from('user_playlists').upsert(
      {
        id: target.id,
        user_id: userId,
        name: target.name,
        cover_url: target.cover_uri || null,
        share_code: shareCode,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (plError) {
      throw new Error(`Cloud playlist share failed: ${plError.message}`);
    }

    // 5. Upsert playlist track links to Supabase user_playlist_tracks
    if (tracks.length > 0) {
      const ptPayload = tracks.map((t, index) => ({
        playlist_id: target.id,
        track_id: t.id,
        user_id: userId,
        sort_order: index,
        added_at: new Date().toISOString(),
      }));

      await supabase
        .from('user_playlist_tracks')
        .upsert(ptPayload, { onConflict: 'playlist_id, track_id' });
    }

    // 6. Generate share URL and copy to clipboard
    const shareUrl = `jstream://playlist/${shareCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Fallback
    }

    return {
      success: true,
      shareCode,
      shareUrl,
    };
  } catch (err: any) {
    console.error('Error sharing playlist:', err);
    return {
      success: false,
      error: err.message || 'Failed to share playlist.',
    };
  }
}

/**
 * Fetch a shared playlist and its track metadata from Supabase by share code.
 * Readable by anyone due to public RLS policies.
 */
export async function fetchSharedPlaylist(rawCode: string): Promise<SharedPlaylistData> {
  const code = normalizeShareCode(rawCode);

  // 1. Fetch playlist metadata
  const { data: playlist, error: pError } = await supabase
    .from('user_playlists')
    .select('id, name, cover_url, share_code, created_at')
    .eq('share_code', code)
    .maybeSingle();

  if (pError || !playlist) {
    throw new Error(`No playlist found with code "${code}". Please check the code and try again.`);
  }

  // 2. Fetch track links for this playlist
  const { data: playlistTracks, error: ptError } = await supabase
    .from('user_playlist_tracks')
    .select('track_id, sort_order, added_at')
    .eq('playlist_id', playlist.id)
    .order('sort_order', { ascending: true });

  if (ptError) {
    throw new Error(`Failed to load tracks for shared playlist: ${ptError.message}`);
  }

  const trackIds = playlistTracks?.map((pt) => pt.track_id) || [];
  let tracks: Track[] = [];

  if (trackIds.length > 0) {
    const { data: remoteTracks, error: tError } = await supabase
      .from('user_tracks')
      .select('id, title, artist, duration, artwork_url, sort_order')
      .in('id', trackIds);

    if (tError) {
      console.warn('Could not fetch all track details for shared playlist:', tError);
    }

    const trackMap = new Map((remoteTracks || []).map((t) => [t.id, t]));

    const resultTracks: Track[] = [];
    for (const tid of trackIds) {
      const t = trackMap.get(tid);
      if (t) {
        resultTracks.push({
          id: t.id,
          user_id: storageService.getActiveUserId(),
          youtube_id: null,
          title: t.title,
          artist: t.artist || 'Unknown Artist',
          local_audio_uri: '',
          local_artwork_uri: t.artwork_url || null,
          duration: t.duration || 0,
          source: 'youtube',
          is_synced: 0,
          created_at: new Date().toISOString(),
          sort_order: t.sort_order ?? 0,
        });
      }
    }
    tracks = resultTracks;
  }

  return {
    id: playlist.id,
    name: playlist.name,
    cover_url: playlist.cover_url,
    share_code: playlist.share_code,
    created_at: playlist.created_at,
    tracks,
  };
}

/**
 * Import a fetched shared playlist into local storage
 */
export async function importSharedPlaylist(shared: SharedPlaylistData): Promise<Playlist> {
  const localPlaylist = storageService.createPlaylist(
    shared.name,
    shared.cover_url,
    shared.share_code
  );

  if (shared.tracks.length > 0) {
    const tracksToSave: Track[] = shared.tracks.map((t, index) => ({
      ...t,
      user_id: storageService.getActiveUserId(),
      sort_order: index,
      created_at: new Date().toISOString(),
    }));

    storageService.saveTracks(tracksToSave);

    for (const t of tracksToSave) {
      storageService.addTrackToPlaylist(localPlaylist.id, t.id);
    }
  }

  return localPlaylist;
}
