import type { Db } from '../db/db';
import { getCachedLyrics, putCachedLyrics } from '../db/lyrics';
import { parseLrc, type LyricLine } from './lrc';
import { normalizeArtist, normalizeTitle } from './normalize';

export type Lyrics = { synced: true; lines: LyricLine[] } | { synced: false; lines: string[] };

type FetchFn = (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

const MISS_TTL_MS = 7 * 24 * 3600 * 1000;
export const USER_AGENT = 'Kanta/1.0 (Android music hub)';

const TIMEOUT_MS = 10_000;

type Query = { title: string; artist: string; durationMs: number };

/** Length is part of the key: a radio edit and the album version share a name but not their timing. */
export const lyricsKey = (q: Query) =>
  `${normalizeTitle(q.title)}|${normalizeArtist(q.artist)}|${Math.round(q.durationMs / 1000)}`;

/**
 * Lyrics from LRCLIB (free, no key), cached. A 404 is cached as "none" for 7 days;
 * network errors are not cached so the next open tries again.
 */
export async function getLyrics(
  db: Db,
  q: Query,
  fetchFn: FetchFn = fetch as unknown as FetchFn,
  now = Date.now(),
): Promise<Lyrics | null> {
  const key = lyricsKey(q);
  const cached = await getCachedLyrics(db, key);
  if (cached && (cached.body != null || now - cached.fetchedAt < MISS_TTL_MS)) {
    return cached.body == null ? null : decode(cached.synced, cached.body);
  }
  const params = new URLSearchParams({ track_name: q.title, artist_name: q.artist });
  if (q.durationMs > 0) params.set('duration', String(Math.round(q.durationMs / 1000)));
  // The timer covers the body too, so a stalled connection can't leave the screen loading for good.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let found: { syncedLyrics?: string | null; plainLyrics?: string | null };
  try {
    const r = await fetchFn(`https://lrclib.net/api/get?${params}`, { headers: { 'User-Agent': USER_AGENT }, signal: ctrl.signal });
    if (r.status !== 404 && !r.ok) return null;
    found = r.status === 404 ? {} : ((await r.json()) as typeof found);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
  // "Synced" text without a single usable time would be an empty screen; the plain text is better.
  const synced = !!found.syncedLyrics && parseLrc(found.syncedLyrics).length > 0;
  const body = synced ? found.syncedLyrics! : found.plainLyrics?.trim() || null;
  await putCachedLyrics(db, key, { synced, body, fetchedAt: now });
  return body == null ? null : decode(synced, body);
}

function decode(synced: boolean, body: string): Lyrics {
  return synced ? { synced: true, lines: parseLrc(body) } : { synced: false, lines: body.split(/\r?\n/) };
}
