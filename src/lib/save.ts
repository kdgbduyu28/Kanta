import type { LocalTrack, NowPlaying } from '../../modules/kanta-media/src/types';
import type { Db } from '../db/db';
import { getSetting, setSetting } from '../db/settings';
import {
  deleteTrack,
  findSameSongs,
  findTrackBySourceId,
  getTrack,
  listTracks,
  mergeTracks,
  setLiked,
  updateTrackDetails,
  upsertTrack,
  type Track,
} from '../db/tracks';
import { fetchLinkDetails, placeholderDetails } from './linkDetails';
import { linkFromMediaId, parseMusicLink, sourceIdFromMediaId } from './links';
import { normalizeArtist, normalizeTitle } from './normalize';

type FetchFn = Parameters<typeof fetchLinkDetails>[1];

/** Share sheet / paste: saves the first music link in the text. */
export async function saveFromText(db: Db, text: string, fetchFn?: FetchFn): Promise<Track | null> {
  const p = parseMusicLink(text);
  if (!p) return null;
  const d = await fetchLinkDetails(p, fetchFn);
  const details = d ?? placeholderDetails(p);
  return db.tx(async (tx) => {
    const saved = await upsertTrack(tx, {
      source: p.source,
      kind: p.kind,
      link: p.link,
      sourceId: p.sourceId,
      ...details,
      liked: false,
      detailsFetched: d != null,
    });
    return absorbLinkless(tx, saved);
  });
}

/**
 * The heart can save a song without a link and asks the user to share it once. When that share
 * arrives, the two become one song, so the liked one can be played.
 */
async function absorbLinkless(db: Db, saved: Track): Promise<Track> {
  if (saved.kind !== 'track' || !saved.link) return saved;
  const waiting = (await findSameSongs(db, saved)).filter((x) => x.link === '' && x.id !== saved.id);
  for (const w of waiting) await mergeTracks(db, w.id, saved.id);
  return waiting.length ? (await getTrack(db, saved.id))! : saved;
}

/**
 * Re-tries details for songs saved while offline, and finds lasting covers for songs saved from
 * Now Playing (theirs is a file in the cache, which gets cleared). Returns how many changed.
 */
export async function refreshMissingDetails(db: Db, fetchFn?: FetchFn): Promise<number> {
  const rows = await db.all<{ id: string; link: string }>(
    "SELECT id, link FROM tracks WHERE details_fetched = 0 AND link <> '' AND source <> 'local'",
  );
  let filled = 0;
  for (const r of rows) {
    const p = parseMusicLink(r.link);
    if (!p) continue;
    const d = await fetchLinkDetails(p, fetchFn);
    if (d) {
      await db.tx(async (tx) => {
        await updateTrackDetails(tx, r.id, d);
        const now = await getTrack(tx, r.id);
        if (now) await absorbLinkless(tx, now);
      });
      filled++;
    }
  }
  const covers = await db.all<{ id: string; link: string }>(
    "SELECT id, link FROM tracks WHERE artwork_url LIKE 'file:%' AND link <> '' AND source <> 'local'",
  );
  for (const r of covers) {
    const p = parseMusicLink(r.link);
    const url = p ? (await fetchLinkDetails(p, fetchFn))?.artworkUrl : null;
    if (!url) continue;
    await db.run('UPDATE tracks SET artwork_url = ? WHERE id = ?', [url, r.id]);
    filled++;
  }
  return filled;
}

/**
 * The heart on Now Playing. Uses the session's media id for a playable link when the app gives one;
 * otherwise saves the song without a link (the screen asks the user to share it to Kanta once).
 * A song that is already saved gets the heart instead of a second copy.
 */
export async function saveNowPlaying(db: Db, np: NowPlaying): Promise<Track | null> {
  if (!np.title) return null;
  const link = np.mediaId ? linkFromMediaId(np.source, np.mediaId) : null;
  const mediaSourceId = np.mediaId ? sourceIdFromMediaId(np.source, np.mediaId) : null;

  return db.tx(async (tx) => {
    const like = async (id: string) => {
      await setLiked(tx, id, true);
      return getTrack(tx, id);
    };
    if (np.source === 'local') {
      // The player reports the file's address, or Kanta's own id for it.
      const m = np.mediaId ?? '';
      const file = await tx.get<{ id: string }>("SELECT id FROM tracks WHERE source = 'local' AND (link = ? OR id = ?)", [m, m]);
      const id = file?.id ?? (await findSameSongs(tx, np))[0]?.id;
      // Never a new row: the next scan would delete a file it can't find, heart and all.
      return id ? like(id) : null;
    }
    if (!mediaSourceId || !(await findTrackBySourceId(tx, np.source, mediaSourceId))) {
      const same = (await findSameSongs(tx, np))[0];
      if (same && (same.link || !link)) return like(same.id);
    }
    const saved = await upsertTrack(tx, {
      source: np.source,
      kind: 'track',
      link: link ?? '',
      sourceId: mediaSourceId ?? `np:${normalizeTitle(np.title)}|${normalizeArtist(np.artist)}`,
      title: np.title,
      artist: np.artist,
      album: np.album,
      artworkUrl: np.artworkUri,
      durationMs: np.durationMs,
      liked: true,
      detailsFetched: true,
    });
    return absorbLinkless(tx, saved);
  });
}

/** True when a saved song still needs the user to share it once before Kanta can play it. */
export const needsLink = (t: Track) => t.link === '';

/** Files handled in one transaction: the Kotlin service waits for the file while one is open. */
const SYNC_CHUNK = 100;

/** Storage seen in earlier scans (the phone, an SD card). */
const VOLUMES_KEY = 'mediaVolumes';

/**
 * Brings "On this phone" in line with the device: adds new files, updates changed ones,
 * and removes songs whose files are gone (and their playlist entries). While an SD card seen before
 * is out, nothing is removed, because its songs would lose their hearts and playlist places. If the
 * card is gone for good, `rescan` (the button in Sources) clears its songs.
 */
export async function syncLocalLibrary(
  db: Db,
  files: LocalTrack[],
  { volumes = [], rescan = false }: { volumes?: string[]; rescan?: boolean } = {},
): Promise<{ added: number; updated: number; removed: number }> {
  const before = new Map((await listTracks(db, { source: 'local' })).map((x) => [x.sourceId, x]));
  const out = { added: 0, updated: 0, removed: 0 };
  // Android lists nothing while its media index is being rebuilt or storage is not ready. Hearts and
  // playlist places are lost with a removed song, so an empty answer is not taken as "all deleted".
  if (!files.length) return out;

  const changed = files.filter((f) => {
    const b = before.get(f.mediaStoreId);
    if (!b) out.added++;
    else if (sameFile(b, f)) return false;
    else out.updated++;
    return true;
  });
  const seen = new Set(files.map((f) => f.mediaStoreId));
  const known = await getSetting<string[]>(db, VOLUMES_KEY, []);
  const cardOut = !rescan && known.some((v) => !volumes.includes(v));
  const gone = cardOut ? [] : [...before.values()].filter((b) => !seen.has(b.sourceId));

  for (let i = 0; i < changed.length; i += SYNC_CHUNK) {
    await db.tx(async (tx) => {
      for (const f of changed.slice(i, i + SYNC_CHUNK)) {
        await upsertTrack(tx, {
          source: 'local',
          kind: 'track',
          link: f.uri,
          sourceId: f.mediaStoreId,
          title: f.title,
          artist: f.artist,
          album: f.album || null,
          artworkUrl: f.artworkUri,
          durationMs: f.durationMs,
          liked: false,
          detailsFetched: true,
        });
      }
    });
  }
  for (const b of gone) {
    await deleteTrack(db, b.id);
    out.removed++;
  }
  // Last, so a scan that failed halfway doesn't forget the card.
  if (volumes.length) await setSetting(db, VOLUMES_KEY, cardOut ? [...new Set([...known, ...volumes])] : volumes);
  return out;
}

const sameFile = (b: Track, f: LocalTrack) =>
  b.link === f.uri &&
  b.title === f.title &&
  b.artist === f.artist &&
  b.album === (f.album || null) &&
  b.artworkUrl === f.artworkUri &&
  b.durationMs === f.durationMs;
