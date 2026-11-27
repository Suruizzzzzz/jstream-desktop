export interface Track {
  id: string;
  user_id: string; // default 'local_guest'
  youtube_id: string | null;
  youtubeVideoId?: string | null;
  title: string;
  artist: string;
  local_audio_uri: string;
  local_artwork_uri: string | null;
  thumbnail?: string | null;
  duration: number; // in seconds
  source: 'local' | 'youtube' | 'audius';
  is_synced: number; // 0 or 1
  created_at: string; // ISO string
  sort_order?: number;
  is_streaming?: boolean;
  headers?: Record<string, string>;
  file_path?: string;
  file_size?: number;
}

export interface Playlist {
  id: string;
  user_id: string;
  name: string;
  cover_uri?: string | null;
  share_code?: string | null;
  sync_status?: string | null;
  sync_version?: number;
  is_synced: number; // 0 or 1
  created_at: string;
  track_count?: number;
}

export interface PlaylistTrack {
  id: string;
  playlist_id: string;
  track_id: string;
  position: number;
  sort_order?: number;
  created_at: string;
  added_at?: string;
}

export type RepeatMode = 'off' | 'all' | 'one';

export interface ScannedFolder {
  id: string;
  path: string;
  name: string;
  trackCount: number;
  scannedAt: string;
}

export interface OnlineTrackResult {
  id: string;
  youtubeVideoId?: string;
  title: string;
  artist: string;
  duration: number;
  thumbnailUrl: string | null;
  source: 'youtube' | 'audius' | 'local';
  downloadUrl?: string;
}
