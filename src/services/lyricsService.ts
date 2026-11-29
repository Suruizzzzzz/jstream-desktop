import { Track } from '../types/music';

export interface LyricLine {
  time: number; // In seconds (e.g. 72.45)
  text: string;
}

export interface LyricData {
  synced: boolean;
  lines: LyricLine[];
  plainLyrics?: string;
  source: 'local' | 'embedded' | 'cache' | 'online' | 'imported' | 'none';
  sourceLabel: string; // e.g. "Local .lrc", "Cached Offline", "Synced", "Unsynced"
}

export function isTauriEnv(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * Metadata Sanitization:
 * Strips common YouTube/stream noise, video tags, audio labels, and channel suffixes
 * so queries to LRCLIB match accurately.
 */
export function sanitizeMetadata(title: string, artist: string): { title: string; artist: string } {
  let cleanTitle = title || '';
  let cleanArtist = artist || '';

  // Remove common YouTube / stream suffixes in parens, brackets, or braces
  const suffixPattern = /[\(\[\{]\s*(official\s*(lyric|music|audio|video|visualizer|hd|4k|mv)?|lyric\s*video|lyrics|audio|visualizer|remastered|live|mv|music\s*video|official)\s*[\)\]\}]/gi;
  cleanTitle = cleanTitle.replace(suffixPattern, '');

  // Remove station / channel pipes like "| Wish 107.5", "| Official Video", "| Audio"
  cleanTitle = cleanTitle.replace(/\|.*$/gi, '');

  // Handle "Artist - Song Title" embedded inside title string
  if (cleanTitle.includes(' - ') && (!cleanArtist || cleanArtist === 'Unknown Artist')) {
    const parts = cleanTitle.split(' - ');
    cleanArtist = parts[0].trim();
    cleanTitle = parts.slice(1).join(' - ').trim();
  }

  // Strip "- Topic" from YouTube Topic artists
  cleanArtist = cleanArtist.replace(/\s*-\s*Topic$/i, '');

  return {
    title: cleanTitle.trim(),
    artist: cleanArtist.trim(),
  };
}

/**
 * Generate normalized lookup key: "normalizedArtist - normalizedTitle"
 */
export function getNormalizedKey(artist: string, title: string): string {
  const { title: cleanTitle, artist: cleanArtist } = sanitizeMetadata(title, artist);
  const normArtist = cleanArtist.toLowerCase().replace(/[^a-z0-9]/g, '');
  const normTitle = cleanTitle.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${normArtist}_${normTitle}`;
}

/**
 * Parse standard LRC timestamped text `[mm:ss.xx]` into structured `LyricLine[]`
 */
export function parseLrc(lrcText: string): LyricLine[] {
  if (!lrcText) return [];

  const lines = lrcText.split(/\r?\n/);
  const result: LyricLine[] = [];
  const timeRegex = /\[(\d{1,2}):(\d{2})(?:[\.\:](\d{1,3}))?\]/g;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Skip metadata headers like [ar: ...], [ti: ...]
    if (/^\[(ar|ti|al|by|offset|length):/i.test(trimmed)) {
      continue;
    }

    const matches = Array.from(trimmed.matchAll(timeRegex));
    if (matches.length > 0) {
      // Extract text content by removing all timestamps
      const text = trimmed.replace(timeRegex, '').trim();

      for (const match of matches) {
        const mins = parseInt(match[1], 10) || 0;
        const secs = parseInt(match[2], 10) || 0;
        let ms = 0;

        if (match[3]) {
          const rawMs = match[3];
          if (rawMs.length === 1) ms = parseInt(rawMs, 10) * 100;
          else if (rawMs.length === 2) ms = parseInt(rawMs, 10) * 10;
          else ms = parseInt(rawMs.slice(0, 3), 10);
        }

        const totalSeconds = mins * 60 + secs + ms / 1000;
        result.push({ time: totalSeconds, text });
      }
    }
  }

  // Sort chronologically by timestamp
  result.sort((a, b) => a.time - b.time);
  return result;
}

/**
 * Parse plain (unsynced) lyrics into lines
 */
export function parsePlainLyrics(text: string): LyricLine[] {
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ time: 0, text: line }));
}

// Memory cache store
let inMemoryLyricsCache: Record<string, LyricData> | null = null;
const CACHE_FILE_NAME = 'jstream_lyrics_cache.json';

/**
 * Load disk cache from AppData directory (or localStorage in browser)
 */
async function loadDiskCache(): Promise<Record<string, LyricData>> {
  if (inMemoryLyricsCache !== null) {
    return inMemoryLyricsCache;
  }

  if (isTauriEnv()) {
    try {
      const { exists, readTextFile, BaseDirectory } = await import('@tauri-apps/plugin-fs');
      const hasFile = await exists(CACHE_FILE_NAME, { baseDir: BaseDirectory.AppData });
      if (hasFile) {
        const content = await readTextFile(CACHE_FILE_NAME, { baseDir: BaseDirectory.AppData });
        if (content) {
          inMemoryLyricsCache = JSON.parse(content);
          return inMemoryLyricsCache || {};
        }
      }
    } catch (e) {
      console.warn('[LyricsService] Error reading Tauri disk cache:', e);
    }
  }

  // Fallback to localStorage
  try {
    const localVal = localStorage.getItem('jstream_lyrics_cache');
    if (localVal) {
      inMemoryLyricsCache = JSON.parse(localVal);
      return inMemoryLyricsCache || {};
    }
  } catch (e) {
    console.warn('[LyricsService] Error reading localStorage cache:', e);
  }

  inMemoryLyricsCache = {};
  return inMemoryLyricsCache;
}

/**
 * Save lyrics data to persistent offline disk cache
 */
export async function saveLyricsToCache(key: string, data: LyricData): Promise<void> {
  const cache = await loadDiskCache();
  cache[key] = data;
  inMemoryLyricsCache = cache;

  // Save to localStorage
  try {
    localStorage.setItem('jstream_lyrics_cache', JSON.stringify(cache));
  } catch (e) {
    console.warn('[LyricsService] Failed saving to localStorage cache:', e);
  }

  // Save to Tauri AppData directory
  if (isTauriEnv()) {
    try {
      const { writeTextFile, BaseDirectory } = await import('@tauri-apps/plugin-fs');
      const content = JSON.stringify(cache, null, 2);
      await writeTextFile(CACHE_FILE_NAME, content, { baseDir: BaseDirectory.AppData });
    } catch (e) {
      console.warn('[LyricsService] Failed writing Tauri AppData cache:', e);
    }
  }
}

/**
 * Priority 1: Check for local `.lrc` sidecar on disk (e.g., song.mp3 -> song.lrc)
 */
async function checkLocalSidecarLrc(track: Track): Promise<LyricData | null> {
  if (!isTauriEnv() || !track.file_path) return null;

  try {
    const { exists, readTextFile } = await import('@tauri-apps/plugin-fs');
    const lrcPath = track.file_path.replace(/\.[^/.]+$|\.([^.]+)$/, '') + '.lrc';

    if (await exists(lrcPath)) {
      const content = await readTextFile(lrcPath);
      if (content && content.trim()) {
        const lines = parseLrc(content);
        if (lines.length > 0) {
          return {
            synced: true,
            lines,
            plainLyrics: content,
            source: 'local',
            sourceLabel: 'Local .lrc',
          };
        } else {
          const plainLines = parsePlainLyrics(content);
          if (plainLines.length > 0) {
            return {
              synced: false,
              lines: plainLines,
              plainLyrics: content,
              source: 'local',
              sourceLabel: 'Local .lrc (Unsynced)',
            };
          }
        }
      }
    }
  } catch (e) {
    console.warn('[LyricsService] Sidecar check error:', e);
  }

  return null;
}

/**
 * Priority 4: Fetch online from LRCLIB API with automatic fallback to search
 */
async function fetchLrclibOnline(title: string, artist: string, duration?: number): Promise<LyricData | null> {
  const { title: cleanTitle, artist: cleanArtist } = sanitizeMetadata(title, artist);
  if (!cleanTitle || !cleanArtist) return null;

  try {
    // 1. Exact query
    let getUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(cleanTitle)}&artist_name=${encodeURIComponent(cleanArtist)}`;
    if (duration && duration > 0) {
      getUrl += `&duration=${Math.round(duration)}`;
    }

    let response = await fetch(getUrl);
    let json: any = null;

    if (response.ok) {
      json = await response.json();
    } else {
      // 2. Fallback to Search API
      const searchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanArtist} ${cleanTitle}`)}`;
      const searchRes = await fetch(searchUrl);
      if (searchRes.ok) {
        const searchResults: any[] = await searchRes.json();
        if (Array.isArray(searchResults) && searchResults.length > 0) {
          // Prefer item with syncedLyrics, else first match
          json = searchResults.find((item) => item.syncedLyrics) || searchResults[0];
        }
      }
    }

    if (json) {
      if (json.syncedLyrics && typeof json.syncedLyrics === 'string') {
        const lines = parseLrc(json.syncedLyrics);
        if (lines.length > 0) {
          return {
            synced: true,
            lines,
            plainLyrics: json.plainLyrics || undefined,
            source: 'online',
            sourceLabel: 'Synced',
          };
        }
      }

      if (json.plainLyrics && typeof json.plainLyrics === 'string') {
        const lines = parsePlainLyrics(json.plainLyrics);
        if (lines.length > 0) {
          return {
            synced: false,
            lines,
            plainLyrics: json.plainLyrics,
            source: 'online',
            sourceLabel: 'Unsynced',
          };
        }
      }
    }
  } catch (e) {
    console.warn('[LyricsService] LRCLIB online fetch error:', e);
  }

  return null;
}

/**
 * Main Offline-First Lyrics Engine Entry Point
 * Executes strict 4-tier lookup priority:
 * Priority 1: Local .lrc sidecar file
 * Priority 2: Embedded tags (if present in track)
 * Priority 3: Persistent offline disk cache
 * Priority 4: Online LRCLIB fetch + auto-cache to disk
 */
export async function getTrackLyrics(track: Track | null): Promise<LyricData | null> {
  if (!track) return null;

  const key = getNormalizedKey(track.artist, track.title);

  // Priority 1: Local .lrc sidecar file next to audio file
  const localData = await checkLocalSidecarLrc(track);
  if (localData) {
    await saveLyricsToCache(key, localData);
    return localData;
  }

  // Priority 2: Check embedded lyrics in track object (if defined)
  if ((track as any).lyrics && typeof (track as any).lyrics === 'string') {
    const rawEmbedded = (track as any).lyrics;
    const syncedLines = parseLrc(rawEmbedded);
    if (syncedLines.length > 0) {
      const embeddedData: LyricData = {
        synced: true,
        lines: syncedLines,
        plainLyrics: rawEmbedded,
        source: 'embedded',
        sourceLabel: 'Embedded',
      };
      await saveLyricsToCache(key, embeddedData);
      return embeddedData;
    } else {
      const plainLines = parsePlainLyrics(rawEmbedded);
      if (plainLines.length > 0) {
        const embeddedData: LyricData = {
          synced: false,
          lines: plainLines,
          plainLyrics: rawEmbedded,
          source: 'embedded',
          sourceLabel: 'Embedded (Unsynced)',
        };
        await saveLyricsToCache(key, embeddedData);
        return embeddedData;
      }
    }
  }

  // Priority 3: Persistent offline disk cache
  const cache = await loadDiskCache();
  if (cache[key]) {
    const cachedItem = cache[key];
    // Return cached item with 'Cached Offline' label if offline or pulled from cache
    return {
      ...cachedItem,
      sourceLabel: cachedItem.synced ? 'Cached Offline' : 'Cached (Unsynced)',
    };
  }

  // Priority 4: Online LRCLIB fetch (only when navigator.onLine is true)
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  if (isOnline) {
    const onlineData = await fetchLrclibOnline(track.title, track.artist, track.duration);
    if (onlineData) {
      // Immediately cache fetched lyrics for offline playback
      await saveLyricsToCache(key, onlineData);
      return onlineData;
    }
  }

  return null;
}

/**
 * Manually import an `.lrc` file for a track (Tauri dialog or browser file input)
 */
export async function importTrackLrcFile(track: Track): Promise<LyricData | null> {
  let lrcContent = '';

  if (isTauriEnv()) {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const { readTextFile } = await import('@tauri-apps/plugin-fs');

      const selected = await open({
        multiple: false,
        title: 'Select .lrc Lyric File',
        filters: [{ name: 'LRC Lyric Files', extensions: ['lrc', 'txt'] }],
      });

      if (!selected || typeof selected !== 'string') return null;

      lrcContent = await readTextFile(selected);
    } catch (e) {
      console.error('[LyricsService] Native import dialog error:', e);
      return null;
    }
  } else {
    // Browser fallback
    lrcContent = await new Promise<string>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.lrc,.txt';
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) {
          resolve('');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string) || '');
        reader.onerror = () => resolve('');
        reader.readAsText(file, 'UTF-8');
      };
      input.click();
    });
  }

  if (!lrcContent || !lrcContent.trim()) return null;

  const key = getNormalizedKey(track.artist, track.title);
  const lines = parseLrc(lrcContent);

  let lyricData: LyricData;
  if (lines.length > 0) {
    lyricData = {
      synced: true,
      lines,
      plainLyrics: lrcContent,
      source: 'imported',
      sourceLabel: 'Local .lrc',
    };
  } else {
    const plainLines = parsePlainLyrics(lrcContent);
    lyricData = {
      synced: false,
      lines: plainLines,
      plainLyrics: lrcContent,
      source: 'imported',
      sourceLabel: 'Local .lrc (Unsynced)',
    };
  }

  await saveLyricsToCache(key, lyricData);
  return lyricData;
}
