import { expect, test } from 'vitest';
import { addToPlaylist, createPlaylist, getPlaylistTracks, listPlaylists, movePlaylistTrack, removeFromPlaylist } from './playlists';
import { getSetting, setSetting } from './settings';
import { openMigratedTestDb } from './testDb';
import { deleteTrack, upsertTrack } from './tracks';
import { song } from './fixtures';

test('listPlaylists returns count, duration and up to four covers', async () => {
  const db = await openMigratedTestDb();
  const p = await createPlaylist(db, 'Chill Vibes');
  for (const id of ['a', 'b', 'c', 'd', 'e']) {
    const t = await upsertTrack(db, song(id, { artworkUrl: `https://img/${id}`, durationMs: 60_000 }));
    await addToPlaylist(db, p.id, t.id);
  }
  const [s] = await listPlaylists(db);
  expect(s.count).toBe(5);
  expect(s.durationMs).toBe(300_000);
  expect(s.covers).toEqual(['https://img/a', 'https://img/b', 'https://img/c', 'https://img/d']);
});

test('empty playlist has zero count and duration', async () => {
  const db = await openMigratedTestDb();
  await createPlaylist(db, 'Empty');
  const [s] = await listPlaylists(db);
  expect(s).toMatchObject({ count: 0, durationMs: 0, covers: [] });
});

test('move and remove', async () => {
  const db = await openMigratedTestDb();
  const p = await createPlaylist(db, 'Mix');
  for (const id of ['a', 'b', 'c']) await addToPlaylist(db, p.id, (await upsertTrack(db, song(id))).id);
  await movePlaylistTrack(db, p.id, 0, 2);
  expect((await getPlaylistTracks(db, p.id)).map((t) => t.sourceId)).toEqual(['b', 'c', 'a']);
  const c = (await getPlaylistTracks(db, p.id))[1];
  await removeFromPlaylist(db, p.id, 1, c.id);
  expect((await getPlaylistTracks(db, p.id)).map((t) => t.sourceId)).toEqual(['b', 'a']);
});

test('the same song twice: only the chosen one is removed, order kept', async () => {
  const db = await openMigratedTestDb();
  const p = await createPlaylist(db, 'Mix');
  const [a, b] = [await upsertTrack(db, song('a')), await upsertTrack(db, song('b'))];
  for (const t of [a, b, a]) await addToPlaylist(db, p.id, t.id);
  await removeFromPlaylist(db, p.id, 0, a.id);
  expect((await getPlaylistTracks(db, p.id)).map((t) => t.sourceId)).toEqual(['b', 'a']);
});

test('removing from a list that changed meanwhile never takes another song', async () => {
  const db = await openMigratedTestDb();
  const p = await createPlaylist(db, 'Mix');
  const [a, b, c] = [await upsertTrack(db, song('a')), await upsertTrack(db, song('b')), await upsertTrack(db, song('c'))];
  for (const t of [a, b, c]) await addToPlaylist(db, p.id, t.id);
  await deleteTrack(db, a.id); // b is at 0 now, c at 1
  await removeFromPlaylist(db, p.id, 1, b.id); // the screen still thinks b is at 1
  expect((await getPlaylistTracks(db, p.id)).map((t) => t.sourceId)).toEqual(['b', 'c']);
});

test('adding many at once gives each its own place', async () => {
  const db = await openMigratedTestDb();
  const p = await createPlaylist(db, 'Mix');
  const ids = await Promise.all(['a', 'b', 'c', 'd'].map(async (x) => (await upsertTrack(db, song(x))).id));
  await Promise.all(ids.map((id) => addToPlaylist(db, p.id, id)));
  const rows = await db.all<{ position: number }>('SELECT position FROM playlist_tracks ORDER BY position');
  expect(rows.map((r) => r.position)).toEqual([0, 1, 2, 3]);
});

test('settings fallback and JSON round trip', async () => {
  const db = await openMigratedTestDb();
  expect(await getSetting(db, 'missing', 42)).toBe(42);
  await setSetting(db, 'audio', { eqEnabled: true, gains: [1, 2] });
  expect(await getSetting(db, 'audio', null)).toEqual({ eqEnabled: true, gains: [1, 2] });
  await setSetting(db, 'audio', { eqEnabled: false });
  expect(await getSetting(db, 'audio', null)).toEqual({ eqEnabled: false });
});
