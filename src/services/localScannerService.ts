import { Track } from '../types/music';
import { storageService } from './storageService';

export interface ScannedAudioItem {
  file_path: string;
  file_name: string;
  title: string;
  artist: string;
  extension: string;
  size_bytes: number;
}

// Check if running inside native Tauri window
export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * Asynchronously read audio file duration using a temporary Audio element
 */
export function getAudioDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    const timer = setTimeout(() => {
      resolve(0);
    }, 1500);

    audio.onloadedmetadata = () => {
      clearTimeout(timer);
      resolve(Math.round(audio.duration || 0));
    };
    audio.onerror = () => {
      clearTimeout(timer);
      resolve(0);
    };
    audio.src = url;
  });
}

/**
 * Convert user-selected File objects from browser file input into JStream Track objects
 */
export async function processBrowserSelectedFiles(
  files: File[]
): Promise<{ folderPath: string; tracks: Track[] } | null> {
  const audioFiles = files.filter((f) =>
    /\.(mp3|m4a|wav|flac|ogg|aac)$/i.test(f.name)
  );

  if (audioFiles.length === 0) {
    return null;
  }

  const folderName =
    audioFiles[0].webkitRelativePath?.split('/')[0] ||
    audioFiles[0].name.split('.')[0] ||
    'Local Music Folder';

  const tracks: Track[] = [];

  for (let i = 0; i < audioFiles.length; i++) {
    const file = audioFiles[i];
    const stem = file.name.replace(/\.[^/.]+$/, '');
    const parts = stem.split(' - ');
    const artist = parts.length > 1 ? parts[0].trim() : 'Unknown Artist';
    const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : stem.trim();
    const url = URL.createObjectURL(file);

    // Read audio duration
    const duration = await getAudioDuration(url);

    tracks.push({
      id: `browser_${Date.now()}_${i}`,
      user_id: storageService.getActiveUserId(),
      youtube_id: null,
      title,
      artist,
      local_audio_uri: url,
      local_artwork_uri: null,
      duration,
      source: 'local',
      is_synced: 0,
      created_at: new Date().toISOString(),
      file_path: file.webkitRelativePath || file.name,
      file_size: file.size,
    });
  }

  storageService.addScannedFolder(folderName, tracks.length);
  storageService.saveTracks(tracks);

  return { folderPath: folderName, tracks };
}

/**
 * Scan a Windows directory for audio files recursively.
 * Uses native Tauri dialog + Rust command if inside Tauri, or browser file picker fallback.
 */
export async function pickAndScanMusicFolder(): Promise<{ folderPath: string; tracks: Track[] } | null> {
  if (isTauriEnvironment()) {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const { invoke, convertFileSrc } = await import('@tauri-apps/api/core');

      const selected = await open({
        directory: true,
        multiple: false,
        title: 'Select Music Folder',
      });

      if (!selected || typeof selected !== 'string') {
        return null;
      }

      const folderPath = selected;
      const scanned = await invoke<ScannedAudioItem[]>('scan_folder_audio', { folderPath });

      const newTracks: Track[] = scanned.map((item, index) => {
        const id = `local_${encodeURIComponent(item.file_path).replace(/[^a-zA-Z0-9]/g, '').slice(-32)}_${index}`;
        return {
          id,
          user_id: storageService.getActiveUserId(),
          youtube_id: null,
          title: item.title,
          artist: item.artist,
          local_audio_uri: convertFileSrc(item.file_path),
          local_artwork_uri: null,
          duration: 0,
          source: 'local',
          is_synced: 0,
          created_at: new Date().toISOString(),
          file_path: item.file_path,
          file_size: item.size_bytes,
        };
      });

      storageService.addScannedFolder(folderPath, newTracks.length);
      storageService.saveTracks(newTracks);

      return { folderPath, tracks: newTracks };
    } catch (err) {
      console.error('Tauri folder scan failed:', err);
      throw err;
    }
  }

  // Browser Fallback: trigger directory input with reliable cancel handling
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.setAttribute('webkitdirectory', '');
    input.setAttribute('directory', '');
    input.accept = 'audio/*,.mp3,.m4a,.wav,.flac,.ogg,.aac';

    let resolved = false;

    const cleanup = () => {
      window.removeEventListener('focus', onFocus);
      input.remove();
    };

    const finish = (result: { folderPath: string; tracks: Track[] } | null) => {
      if (!resolved) {
        resolved = true;
        cleanup();
        resolve(result);
      }
    };

    input.onchange = async () => {
      const files = Array.from(input.files || []);
      if (files.length === 0) {
        finish(null);
        return;
      }
      const res = await processBrowserSelectedFiles(files);
      finish(res);
    };

    // When user closes or cancels file dialog
    input.oncancel = () => {
      finish(null);
    };

    const onFocus = () => {
      // Small timeout to allow onchange to fire first if files were picked
      setTimeout(() => {
        if (!resolved && (!input.files || input.files.length === 0)) {
          finish(null);
        }
      }, 500);
    };

    window.addEventListener('focus', onFocus);
    input.click();
  });
}

/**
 * Rescans all previously saved folders
 */
export async function rescanAllFolders(): Promise<Track[]> {
  const folders = storageService.getScannedFolders();
  if (!isTauriEnvironment() || folders.length === 0) {
    return storageService.getTracks();
  }

  const { invoke, convertFileSrc } = await import('@tauri-apps/api/core');
  const allNewTracks: Track[] = [];

  for (const f of folders) {
    try {
      const scanned = await invoke<ScannedAudioItem[]>('scan_folder_audio', { folderPath: f.path });
      const tracks: Track[] = scanned.map((item, index) => {
        const id = `local_${encodeURIComponent(item.file_path).replace(/[^a-zA-Z0-9]/g, '').slice(-32)}_${index}`;
        return {
          id,
          user_id: storageService.getActiveUserId(),
          youtube_id: null,
          title: item.title,
          artist: item.artist,
          local_audio_uri: convertFileSrc(item.file_path),
          local_artwork_uri: null,
          duration: 0,
          source: 'local',
          is_synced: 0,
          created_at: new Date().toISOString(),
          file_path: item.file_path,
          file_size: item.size_bytes,
        };
      });
      storageService.addScannedFolder(f.path, tracks.length);
      allNewTracks.push(...tracks);
    } catch (e) {
      console.warn(`Rescanning folder ${f.path} failed:`, e);
    }
  }

  if (allNewTracks.length > 0) {
    storageService.saveTracks(allNewTracks);
  }

  return storageService.getTracks();
}
