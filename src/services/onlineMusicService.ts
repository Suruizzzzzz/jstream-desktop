import { OnlineTrackResult, Track } from '../types/music';
import { storageService } from './storageService';

export interface ResolvedStreamResult {
  url: string;
  headers?: Record<string, string>;
}

const YOUTUBE_MOBILE_USER_AGENT =
  'com.google.android.youtube/19.09.37 (Linux; U; Android 11) gzip';

/**
 * Public Piped API instances used as primary online search & audio stream extraction.
 */
export const PIPED_INSTANCES = [
  'https://api.piped.private.coffee',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.leptons.xyz',
  'https://pipedapi.ducks.party',
  'https://pipedapi.reallyaweso.me',
  'https://piped-api.lunar.icu',
];

/**
 * Public Invidious instances used for &local=true stream proxying.
 */
export const INVIDIOUS_INSTANCES = [
  'https://inv.nadeko.net',
  'https://yewtu.be',
  'https://invidious.nerdvpn.de',
  'https://invidious.jing.rocks',
  'https://iv.ggtyler.dev',
];

/**
 * Helper to fetch with an enforced timeout via AbortController.
 */
export async function fetchWithTimeout(
  url: string,
  timeoutMs = 5000,
  init?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Lightweight verification to check stream reachability before returning.
 * Confirms HTTP 200 or 206 Partial Content.
 */
export async function verifyStreamUrl(
  url: string,
  timeoutMs = 4000,
  headers?: Record<string, string>
): Promise<boolean> {
  if (!url || typeof url !== 'string') return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const reqHeaders: Record<string, string> = {
      'User-Agent': YOUTUBE_MOBILE_USER_AGENT,
      ...headers,
    };

    // Try HEAD first
    let res = await fetch(url, {
      method: 'HEAD',
      headers: reqHeaders,
      signal: controller.signal,
    });

    if (res.ok || res.status === 200 || res.status === 206) {
      clearTimeout(timer);
      return true;
    }

    // Some servers reject HEAD with 403 or 405 Method Not Allowed; retry with Range GET
    if (res.status === 405 || res.status === 403 || !res.ok) {
      const c2 = new AbortController();
      const t2 = setTimeout(() => c2.abort(), timeoutMs);
      res = await fetch(url, {
        method: 'GET',
        headers: {
          ...reqHeaders,
          Range: 'bytes=0-1',
        },
        signal: c2.signal,
      });
      clearTimeout(t2);
      if (res.ok || res.status === 200 || res.status === 206) {
        clearTimeout(timer);
        return true;
      }
    }

    clearTimeout(timer);
    return false;
  } catch {
    return false;
  }
}

/**
 * Extracts the 11-character YouTube video ID from a URL, direct ID, or link.
 */
export function extractVideoId(urlOrId: string | undefined | null): string {
  if (!urlOrId || typeof urlOrId !== 'string') return '';
  const clean = urlOrId.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(clean)) return clean;
  const match = clean.match(/(?:v=|youtu\.be\/|shorts\/|\/watch\/|\/streams\/)([a-zA-Z0-9_-]{11})/);
  if (match) return match[1];
  const queryMatch = clean.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (queryMatch) return queryMatch[1];
  return clean.replace('/watch?v=', '').split('&')[0];
}

/**
 * Parses lengthText (e.g. "3:45", "01:23:45", or number in seconds) into total seconds.
 */
export function parseDurationToSeconds(val: string | number | undefined | null): number {
  if (typeof val === 'number') {
    return Math.max(0, Math.round(val));
  }
  if (!val || typeof val !== 'string') {
    return 0;
  }
  const clean = val.trim();
  const parts = clean.split(':').map((p) => parseInt(p, 10));
  if (parts.some((n) => isNaN(n))) {
    const parsedNum = parseFloat(clean);
    return isNaN(parsedNum) ? 0 : Math.round(parsedNum);
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 1) {
    return parts[0];
  }
  return 0;
}

/**
 * Search Audius public discovery API (limit=30)
 */
async function searchAudiusTracks(query: string): Promise<OnlineTrackResult[]> {
  const url = `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(
    query
  )}&limit=30&app_name=JStreamDesktop`;
  const response = await fetchWithTimeout(url, 6000, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Audius API returned status ${response.status}`);
  }

  const json = await response.json();
  const items: any[] = Array.isArray(json?.data) ? json.data : [];

  return items
    .filter((item) => item.is_streamable !== false)
    .map((item) => ({
      id: String(item.id),
      title: item.title || 'Unknown Track',
      artist: item.user?.name || item.user?.handle || 'Unknown Artist',
      duration: parseDurationToSeconds(item.duration),
      thumbnailUrl:
        item.artwork?.['480x480'] ||
        item.artwork?.['150x150'] ||
        item.artwork?.['1000x1000'] ||
        null,
      source: 'audius' as const,
      downloadUrl: `https://discoveryprovider.audius.co/v1/tracks/${item.id}/stream?app_name=JStreamDesktop`,
    }));
}

/**
 * Locates and verifies a playable stream URL from Audius by searching title + artist
 */
async function resolveAudiusFallbackStream(title: string, artist: string): Promise<string | null> {
  try {
    const cleanQuery = `${title} ${artist}`
      .replace(/[[({][^\])}]*[\])}]/g, '')
      .replace(/ft\.|feat\.|official|video|audio|lyrics/gi, '')
      .trim();

    const searchUrl = `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(
      cleanQuery || title
    )}&limit=10&app_name=JStreamDesktop`;

    const res = await fetchWithTimeout(searchUrl, 5000, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const json = await res.json();
      const items: any[] = Array.isArray(json?.data) ? json.data : [];
      const streamable = items.filter((i) => i.is_streamable !== false);

      for (const item of streamable.slice(0, 4)) {
        if (!item?.id) continue;
        const candidateUrl = `https://discoveryprovider.audius.co/v1/tracks/${item.id}/stream?app_name=JStreamDesktop`;
        const isValid = await verifyStreamUrl(candidateUrl, 3500);
        if (isValid) {
          return candidateUrl;
        }
      }
    }
  } catch (e) {
    console.warn('Audius fallback stream search error:', e);
  }
  return null;
}

/**
 * Search public Piped instances with audio/music filter
 */
async function searchPiped(query: string): Promise<OnlineTrackResult[]> {
  for (const rawInst of PIPED_INSTANCES) {
    const instance = rawInst.replace(/\/+$/, '');
    try {
      let searchUrl = `${instance}/search?q=${encodeURIComponent(query)}&filter=music_songs`;
      let response = await fetchWithTimeout(searchUrl, 5000, {
        headers: { Accept: 'application/json' },
      });

      if (!response.ok || response.status === 404) {
        searchUrl = `${instance}/search?q=${encodeURIComponent(query)}&filter=videos`;
        response = await fetchWithTimeout(searchUrl, 5000, {
          headers: { Accept: 'application/json' },
        });
      }

      if (response.ok) {
        const json = await response.json();
        const rawItems: any[] = json?.items || (Array.isArray(json) ? json : []);

        if (Array.isArray(rawItems) && rawItems.length > 0) {
          const results: OnlineTrackResult[] = [];

          for (const item of rawItems) {
            const id = extractVideoId(item.url || item.id || item.videoId);
            if (!id || id === '[object Object]') continue;

            const title = item.title || 'Unknown Title';
            const artist =
              item.uploaderName || item.channelTitle || item.author || 'Unknown Artist';
            const duration = parseDurationToSeconds(item.duration);
            const thumbnailUrl =
              item.thumbnail ||
              (Array.isArray(item.thumbnails) && item.thumbnails.length > 0
                ? item.thumbnails[0].url
                : null);

            results.push({
              id,
              youtubeVideoId: id,
              title,
              artist,
              duration,
              thumbnailUrl,
              source: 'youtube',
            });
          }

          if (results.length > 0) {
            return results;
          }
        }
      }
    } catch (err) {
      console.warn(`Piped instance [${instance}] search failed, trying next:`, err);
    }
  }
  return [];
}

/**
 * Main online search function: searches Piped first, then Audius public catalog
 */
export async function searchOnlineTracks(query: string): Promise<OnlineTrackResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  // 1. Try Piped YouTube music search
  try {
    const pipedResults = await searchPiped(trimmed);
    if (pipedResults.length > 0) {
      return pipedResults;
    }
  } catch (err) {
    console.warn('Piped search failed:', err);
  }

  // 2. Fallback to Audius
  try {
    const audiusResults = await searchAudiusTracks(trimmed);
    if (audiusResults.length > 0) {
      return audiusResults;
    }
  } catch (err) {
    console.warn('Audius search failed:', err);
  }

  return [];
}

/**
 * Extracts and resolves a direct, verified audio stream URL and headers for an online track.
 * Mirrors the multi-tier resolution logic from JSound mobile.
 */
export async function resolveOnlineStreamUrl(
  track: OnlineTrackResult
): Promise<ResolvedStreamResult> {
  const youtubeHeaders: Record<string, string> = {
    'User-Agent': YOUTUBE_MOBILE_USER_AGENT,
  };

  if (track.source === 'youtube') {
    // -------------------------------------------------------------
    // Tier 1: Invidious API with Local Proxy (&local=true)
    // -------------------------------------------------------------
    for (const rawInst of INVIDIOUS_INSTANCES) {
      const instance = rawInst.replace(/\/+$/, '');
      try {
        const vidUrl = `${instance}/api/v1/videos/${encodeURIComponent(track.id)}`;
        const response = await fetchWithTimeout(vidUrl, 4000, {
          headers: {
            Accept: 'application/json',
            'User-Agent': YOUTUBE_MOBILE_USER_AGENT,
          },
        });

        if (response.ok) {
          const data = await response.json();
          const formats = Array.isArray(data?.adaptiveFormats) ? data.adaptiveFormats : [];

          const audioFormats = formats.filter(
            (f: any) => f.type?.includes('audio') || f.mimeType?.includes('audio')
          );

          if (audioFormats.length > 0) {
            const mp4Audio = audioFormats.filter(
              (f: any) =>
                f.type?.includes('audio/mp4') ||
                f.type?.includes('mp4a') ||
                f.mimeType?.includes('audio/mp4')
            );
            const candidates = mp4Audio.length > 0 ? mp4Audio : audioFormats;
            candidates.sort(
              (a: any, b: any) =>
                (parseInt(b.bitrate, 10) || 0) - (parseInt(a.bitrate, 10) || 0)
            );

            for (const bestFormat of candidates.slice(0, 3)) {
              if (bestFormat.itag) {
                const proxyUrl = `${instance}/latest_version?id=${encodeURIComponent(
                  track.id
                )}&itag=${bestFormat.itag}&local=true`;

                const isPlayable = await verifyStreamUrl(proxyUrl, 3500, youtubeHeaders);
                if (isPlayable) {
                  return { url: proxyUrl, headers: youtubeHeaders };
                }
              }

              if (bestFormat.url && !bestFormat.url.includes('googlevideo.com')) {
                const isPlayable = await verifyStreamUrl(bestFormat.url, 3500, youtubeHeaders);
                if (isPlayable) {
                  return { url: bestFormat.url, headers: youtubeHeaders };
                }
              }
            }
          }

          // Fallback to Invidious progressive formatStreams (e.g. itag 18 - 360p progressive MP4)
          const formatStreams = Array.isArray(data?.formatStreams) ? data.formatStreams : [];
          const mp4FormatStreams = formatStreams.filter(
            (f: any) =>
              f.container === 'mp4' ||
              f.type?.includes('mp4') ||
              f.mimeType?.includes('mp4')
          );
          for (const progFormat of mp4FormatStreams.slice(0, 2)) {
            if (progFormat.itag) {
              const proxyUrl = `${instance}/latest_version?id=${encodeURIComponent(
                track.id
              )}&itag=${progFormat.itag}&local=true`;
              const isPlayable = await verifyStreamUrl(proxyUrl, 3500, youtubeHeaders);
              if (isPlayable) {
                return { url: proxyUrl, headers: youtubeHeaders };
              }
            }
            if (progFormat.url && !progFormat.url.includes('googlevideo.com')) {
              const isPlayable = await verifyStreamUrl(progFormat.url, 3500, youtubeHeaders);
              if (isPlayable) {
                return { url: progFormat.url, headers: youtubeHeaders };
              }
            }
          }
        }
      } catch (err) {
        console.warn(`Invidious instance [${instance}] failed:`, err);
      }
    }

    // -------------------------------------------------------------
    // Tier 2: Piped Proxy Stream Fallback
    // -------------------------------------------------------------
    for (const rawInst of PIPED_INSTANCES) {
      const instance = rawInst.replace(/\/+$/, '');
      try {
        const streamUrl = `${instance}/streams/${encodeURIComponent(track.id)}`;
        const response = await fetchWithTimeout(streamUrl, 4500, {
          headers: { Accept: 'application/json' },
        });

        if (response.ok) {
          const data = await response.json();
          const streams = Array.isArray(data?.audioStreams) ? data.audioStreams : [];

          if (streams.length > 0) {
            const mp4Streams = streams.filter(
              (s: any) =>
                s.url &&
                (s.mimeType?.includes('audio/mp4') ||
                  s.format?.toLowerCase() === 'm4a' ||
                  s.codec?.toLowerCase().includes('mp4a'))
            );

            const pool = mp4Streams.length > 0 ? mp4Streams : streams.filter((s: any) => s.url);
            pool.sort((a: any, b: any) => (b.bitrate || 0) - (a.bitrate || 0));

            for (const candidate of pool.slice(0, 3)) {
              let streamCandidateUrl: string = candidate.url;

              if (data.proxyUrl && streamCandidateUrl.includes('googlevideo.com')) {
                try {
                  const urlObj = new URL(streamCandidateUrl);
                  const proxyObj = new URL(data.proxyUrl);
                  urlObj.protocol = proxyObj.protocol;
                  urlObj.host = proxyObj.host;
                  streamCandidateUrl = urlObj.toString();
                } catch {
                  // Keep original
                }
              }

              const isPlayable = await verifyStreamUrl(
                streamCandidateUrl,
                3500,
                youtubeHeaders
              );
              if (isPlayable) {
                return { url: streamCandidateUrl, headers: youtubeHeaders };
              }
            }
          }

          // Fallback to Piped progressive MP4 video streams
          const videoStreams = Array.isArray(data?.videoStreams) ? data.videoStreams : [];
          const progressiveMp4 = videoStreams.filter(
            (s: any) =>
              s.url &&
              s.videoOnly === false &&
              (s.mimeType?.includes('mp4') || s.format?.toLowerCase() === 'mp4')
          );
          for (const candidate of progressiveMp4.slice(0, 2)) {
            let streamCandidateUrl: string = candidate.url;
            if (data.proxyUrl && streamCandidateUrl.includes('googlevideo.com')) {
              try {
                const urlObj = new URL(streamCandidateUrl);
                const proxyObj = new URL(data.proxyUrl);
                urlObj.protocol = proxyObj.protocol;
                urlObj.host = proxyObj.host;
                streamCandidateUrl = urlObj.toString();
              } catch {
                // Keep original
              }
            }
            const isPlayable = await verifyStreamUrl(
              streamCandidateUrl,
              3500,
              youtubeHeaders
            );
            if (isPlayable) {
              return { url: streamCandidateUrl, headers: youtubeHeaders };
            }
          }
        }
      } catch (err) {
        console.warn(`Piped stream instance [${instance}] failed:`, err);
      }
    }

    // -------------------------------------------------------------
    // Tier 3: Invidious Direct Stream Link
    // -------------------------------------------------------------
    for (const rawInst of INVIDIOUS_INSTANCES) {
      const instance = rawInst.replace(/\/+$/, '');
      const directCandidates = [
        `${instance}/latest_version?id=${encodeURIComponent(track.id)}&itag=140&local=true`,
        `${instance}/latest_version?id=${encodeURIComponent(track.id)}&itag=18&local=true`,
      ];
      for (const proxyUrl of directCandidates) {
        const isPlayable = await verifyStreamUrl(proxyUrl, 3000, youtubeHeaders);
        if (isPlayable) {
          return { url: proxyUrl, headers: youtubeHeaders };
        }
      }
    }

    // -------------------------------------------------------------
    // Tier 4: Audius Title+Artist Match Fallback
    // -------------------------------------------------------------
    const fallbackStream = await resolveAudiusFallbackStream(track.title, track.artist);
    if (fallbackStream) {
      return { url: fallbackStream };
    }

    // Tier 5: Direct track downloadUrl if provided
    if (track.downloadUrl) {
      const isValid = await verifyStreamUrl(track.downloadUrl, 3000);
      if (isValid) {
        return { url: track.downloadUrl };
      }
    }

    throw new Error(
      `Unable to resolve a playable audio stream for "${track.title}". Please try another track.`
    );
  } else {
    // Audius source
    if (track.downloadUrl) {
      const isValid = await verifyStreamUrl(track.downloadUrl, 3000);
      if (isValid) {
        return { url: track.downloadUrl };
      }
    }

    const defaultUrl = `https://discoveryprovider.audius.co/v1/tracks/${track.id}/stream?app_name=JStreamDesktop`;
    return { url: defaultUrl };
  }
}

/**
 * Returns string stream URL directly (backward compatible)
 */
export async function resolveStreamUrl(track: OnlineTrackResult): Promise<string> {
  const res = await resolveOnlineStreamUrl(track);
  return res.url;
}

/**
 * Convert an OnlineTrackResult into a persistent Track and save to local library
 */
export async function saveOnlineTrackToLibrary(track: OnlineTrackResult): Promise<Track> {
  let streamUrl = track.downloadUrl || '';
  let streamHeaders: Record<string, string> | undefined = undefined;

  if (!streamUrl) {
    try {
      const resolved = await resolveOnlineStreamUrl(track);
      streamUrl = resolved.url;
      streamHeaders = resolved.headers;
    } catch {
      streamUrl = '';
    }
  }

  const newTrack: Track = {
    id: `cloud_${track.source}_${track.id}`,
    user_id: storageService.getActiveUserId(),
    youtube_id: track.source === 'youtube' ? (track.youtubeVideoId || track.id) : null,
    youtubeVideoId: track.source === 'youtube' ? (track.youtubeVideoId || track.id) : null,
    title: track.title,
    artist: track.artist,
    local_audio_uri: streamUrl,
    local_artwork_uri: track.thumbnailUrl,
    duration: track.duration,
    source: track.source,
    is_synced: 0,
    created_at: new Date().toISOString(),
    is_streaming: true,
    headers: streamHeaders,
  };

  storageService.addTrack(newTrack);
  return newTrack;
}

/**
 * Searches for an alternate audio or lyric video on YouTube when embedding is restricted (error 101/150).
 */
export async function searchAlternateVideoId(
  title: string,
  artist: string,
  excludeIds: string[] = []
): Promise<string | null> {
  const cleanTitle = (title || '')
    .replace(/[[({][^\])}]*[\])}]/g, '')
    .replace(/official|music|video|audio|lyrics|hd|4k/gi, '')
    .trim();
  const cleanArtist = (artist || '').trim();

  const queries = [
    `${cleanTitle} ${cleanArtist} audio`.trim(),
    `${cleanTitle} ${cleanArtist} lyrics`.trim(),
    `${cleanTitle} audio`.trim(),
    `${cleanTitle} ${cleanArtist}`.trim(),
  ].filter(Boolean);

  for (const q of queries) {
    try {
      const results = await searchOnlineTracks(q);
      const match = results.find(
        (r) =>
          r.source === 'youtube' &&
          r.id &&
          !excludeIds.includes(r.id) &&
          !excludeIds.includes(r.youtubeVideoId || '')
      );
      if (match) {
        return match.youtubeVideoId || match.id;
      }
    } catch (e) {
      console.warn(`[onlineMusicService] searchAlternateVideoId query "${q}" failed:`, e);
    }
  }
  return null;
}

/**
 * Normalizes a song title to compare for duplicate tracks/covers (stripping tags like [Official Video], Acoustic, etc.)
 */
export function normalizeTrackTitle(title: string): string {
  if (!title) return '';
  return title
    .toLowerCase()
    .replace(/[[({][^\])}]*[\])}]/g, '')
    .replace(/official|music|video|audio|lyrics?|hd|4k|remastered|live|cover|acoustic|karaoke|instrumental|feat\.?|ft\.?/gi, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/**
 * Fetches related tracks for continuous autoplay ("Autoplay Radio") and smart Up Next queue.
 * Queries searchOnlineTracks with artist mix / recommendations and strictly excludes
 * duplicate titles of the current track and already seen IDs in the session.
 */
export async function fetchRelatedAutoplayTracks(
  track: Track,
  playedHistoryIds: Set<string> = new Set()
): Promise<Track[]> {
  const cleanTitle = (track.title || '')
    .replace(/[[({][^\])}]*[\])}]/g, '')
    .replace(/official|music|video|audio|lyrics|hd|4k/gi, '')
    .trim();
  const cleanArtist = (track.artist || '').trim();

  const queries = [
    cleanArtist ? `${cleanArtist} top songs` : '',
    cleanArtist ? `${cleanArtist} mix` : '',
    cleanArtist ? `${cleanArtist} OPM` : '',
    cleanArtist ? `${cleanArtist} songs` : '',
    cleanTitle && cleanArtist ? `${cleanTitle} ${cleanArtist}` : '',
  ].filter(Boolean);

  const seenIds = new Set<string>(playedHistoryIds);
  if (track.id) seenIds.add(track.id);
  if (track.youtubeVideoId) seenIds.add(track.youtubeVideoId);
  if (track.youtube_id) seenIds.add(track.youtube_id);

  const normalizedTargetTitle = normalizeTrackTitle(track.title);
  const seenTitles = new Set<string>();
  if (normalizedTargetTitle) seenTitles.add(normalizedTargetTitle);

  const candidateTracks: Track[] = [];

  for (const query of queries) {
    if (candidateTracks.length >= 8) break;
    try {
      const results = await searchOnlineTracks(query);
      for (const item of results) {
        const ytId = item.youtubeVideoId || (item.source === 'youtube' ? item.id : undefined);
        const uniqueKey = ytId || item.id;
        const cloudId = `cloud_${item.source}_${item.id}`;

        if (!uniqueKey || seenIds.has(uniqueKey) || seenIds.has(cloudId)) {
          continue;
        }

        // Exclude duplicate song titles / covers of the same song!
        const normTitle = normalizeTrackTitle(item.title);
        if (normTitle && (seenTitles.has(normTitle) || (normalizedTargetTitle && normTitle.length > 3 && (normTitle.includes(normalizedTargetTitle) || normalizedTargetTitle.includes(normTitle))))) {
          continue;
        }

        seenIds.add(uniqueKey);
        seenIds.add(cloudId);
        if (normTitle) seenTitles.add(normTitle);

        candidateTracks.push({
          id: cloudId,
          user_id: storageService.getActiveUserId(),
          youtube_id: ytId || null,
          youtubeVideoId: ytId || null,
          title: item.title,
          artist: item.artist,
          local_audio_uri: item.downloadUrl || '',
          local_artwork_uri: item.thumbnailUrl,
          duration: item.duration || 180,
          source: item.source,
          is_synced: 0,
          created_at: new Date().toISOString(),
          is_streaming: true,
        });

        if (candidateTracks.length >= 8) break;
      }
    } catch (e) {
      console.warn(`[onlineMusicService] fetchRelatedAutoplayTracks query "${query}" failed:`, e);
    }
  }

  return candidateTracks;
}

