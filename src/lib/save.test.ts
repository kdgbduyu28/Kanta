import { expect, test } from 'vitest';
import type { NowPlaying } from '../../modules/kanta-media/src/types';
import { addToPlaylist, createPlaylist, getPlaylistTracks } from '../db/playlists';
import { openMigratedTestDb } from '../db/testDb';
import { listTracks } from '../db/tracks';
import { refreshMissingDetails, saveFromText, saveNowPlaying, syncLocalLibrary } from './save';

const offline = async () => {
  throw new Error('offline');
};
const online = async () => ({
  ok: true,
  status: 200,
  text: async () => '<meta property="og:title" content="Yellow"><meta property="og:description" content="Coldplay · Parachutes · Song · 2000">',
});

test('offline share saves a placeholder, refresh fills it later', async () => {
  const db = await openMigratedTestDb();
  const t = await saveFromText(db, 'Check this https://open.spotify.com/track/abc?si=1', offline);
  expect(t).toMatchObject({ title: 'Spotify song', detailsFetched: false, liked: false });
  expect(await refreshMissingDetails(db, online)).toBe(1);
  expect((await listTracks(db))[0]).toMatchObject({ title: 'Yellow', artist: 'Coldplay', detailsFetched: true });
});

test('no link → null; same song twice → one row', async () => {
  const db = await openMigratedTestDb();
  expect(await saveFromText(db, 'hello', online)).toBeNull();
  await saveFromText(db, 'https://open.spotify.com/track/abc', online);
  await saveFromText(db, 'https://open.spotify.com/intl-fil/track/abc?si=zzz', online);
  expect(await listTracks(db)).toHaveLength(1);
});

const np = (extra: Partial<NowPlaying> = {}): NowPlaying => ({
  source: 'spotify',
  title: 'Yellow',
  artist: 'Coldplay',
  album: 'Parachutes',
  durationMs: 266_000,
  positionMs: 0,
  positionAt: 0,
  state: 'playing',
  artworkUri: null,
  mediaId: null,
  format: null,
  ...extra,
});

test('heart with a media id saves a playable, liked song', async () => {
  const db = await openMigratedTestDb();
  const t = await saveNowPlaying(db, np({ mediaId: 'spotify:track:abc' }));
  expect(t).toMatchObject({ link: 'https://open.spotify.com/track/abc', sourceId: 'abc', liked: true });
});

test('heart without a media id saves without a link', async () => {
  const db = await openMigratedTestDb();
  const t = await saveNowPlaying(db, np({ source: 'applemusic' }));
  expect(t).toMatchObject({ link: '', liked: true });
});

const file = (id: string, title = `T${id}`) => ({
  uri: `content://media/external/audio/media/${id}`,
  mediaStoreId: id,
  title,
  artist: 'A',
  album: 'B',
  durationMs: 1000,
  artworkUri: null,
  format: 'FLAC',
});

test('local sync removes vanished files from playlists', async () => {
  const db = await openMigratedTestDb();
  expect(await syncLocalLibrary(db, [file('1'), file('2')])).toEqual({ added: 2, updated: 0, removed: 0 });
  const p = await createPlaylist(db, 'Mix');
  for (const t of await listTracks(db)) await addToPlaylist(db, p.id, t.id);
  expect(await syncLocalLibrary(db, [file('1')])).toEqual({ added: 0, updated: 0, removed: 1 });
  expect((await getPlaylistTracks(db, p.id)).map((t) => t.sourceId)).toEqual(['1']);
});

test('an empty scan never empties the library', async () => {
  const db = await openMigratedTestDb();
  await syncLocalLibrary(db, [file('1')]);
  expect(await syncLocalLibrary(db, [])).toEqual({ added: 0, updated: 0, removed: 0 });
  expect(await listTracks(db)).toHaveLength(1);
});

test('songs on an SD card that is out are kept until the user rescans', async () => {
  const db = await openMigratedTestDb();
  const phone = ['external_primary'];
  const both = [...phone, '1a2b-3c4d'];
  await syncLocalLibrary(db, [file('1'), file('2')], { volumes: both });
  // Card out, also on the scan after that one.
  expect(await syncLocalLibrary(db, [file('1')], { volumes: phone })).toEqual({ added: 0, updated: 0, removed: 0 });
  expect(await syncLocalLibrary(db, [file('1')], { volumes: phone })).toEqual({ added: 0, updated: 0, removed: 0 });
  // Android can't say which storage is there: also no reason to delete.
  expect(await syncLocalLibrary(db, [file('1')])).toEqual({ added: 0, updated: 0, removed: 0 });
  // Card back, without the song: now it really is gone.
  expect(await syncLocalLibrary(db, [file('1')], { volumes: both })).toEqual({ added: 0, updated: 0, removed: 1 });

  await syncLocalLibrary(db, [file('1'), file('3')], { volumes: both });
  expect(await syncLocalLibrary(db, [file('1')], { volumes: phone, rescan: true })).toEqual({ added: 0, updated: 0, removed: 1 });
  // The card is forgotten, so files deleted later are noticed again.
  expect(await syncLocalLibrary(db, [file('4')], { volumes: phone })).toEqual({ added: 1, updated: 0, removed: 1 });
});

test('a retagged file is updated and keeps its heart', async () => {
  const db = await openMigratedTestDb();
  await syncLocalLibrary(db, [file('1'), file('2')]);
  await saveNowPlaying(db, np({ source: 'local', title: 'T1', artist: 'A', mediaId: file('1').uri }));
  expect(await syncLocalLibrary(db, [file('1', 'New name'), file('2')])).toEqual({ added: 0, updated: 1, removed: 0 });
  expect((await listTracks(db, { liked: true })).map((t) => t.title)).toEqual(['New name']);
});

test('hearting a file Kanta does not know saves nothing', async () => {
  const db = await openMigratedTestDb();
  expect(await saveNowPlaying(db, np({ source: 'local', mediaId: 'content://gone' }))).toBeNull();
  expect(await listTracks(db)).toEqual([]);
});

test('sharing a saved song again while offline keeps its real title', async () => {
  const db = await openMigratedTestDb();
  await saveFromText(db, 'https://open.spotify.com/track/abc', online);
  expect(await saveFromText(db, 'https://open.spotify.com/track/abc', offline)).toMatchObject({
    title: 'Yellow',
    artist: 'Coldplay',
    detailsFetched: true,
  });
});

test('sharing a hearted song gives it a link instead of a second copy', async () => {
  const db = await openMigratedTestDb();
  const liked = (await saveNowPlaying(db, np()))!;
  expect(liked.link).toBe('');
  const p = await createPlaylist(db, 'Mix');
  await addToPlaylist(db, p.id, liked.id);
  const shared = (await saveFromText(db, 'https://open.spotify.com/track/abc', online))!;
  expect(shared).toMatchObject({ link: 'https://open.spotify.com/track/abc', liked: true });
  expect(await listTracks(db)).toHaveLength(1);
  expect((await getPlaylistTracks(db, p.id)).map((t) => t.id)).toEqual([shared.id]);
});

test('the same, when the share came while offline and its details arrive later', async () => {
  const db = await openMigratedTestDb();
  await saveNowPlaying(db, np());
  await saveFromText(db, 'https://open.spotify.com/track/abc', offline);
  expect(await listTracks(db)).toHaveLength(2);
  await refreshMissingDetails(db, online);
  expect(await listTracks(db)).toMatchObject([{ title: 'Yellow', liked: true, link: 'https://open.spotify.com/track/abc' }]);
});

test('hearting a song that was shared before likes that one', async () => {
  const db = await openMigratedTestDb();
  await saveFromText(db, 'https://open.spotify.com/track/abc', online);
  const t = await saveNowPlaying(db, np({ title: 'Yellow - Remastered 2021' }));
  expect(t).toMatchObject({ title: 'Yellow', link: 'https://open.spotify.com/track/abc', liked: true });
  expect(await listTracks(db)).toHaveLength(1);
});

test('a cover saved from the cache is replaced by a lasting one', async () => {
  const db = await openMigratedTestDb();
  await saveNowPlaying(db, np({ mediaId: 'spotify:track:abc', artworkUri: 'file:///cache/artwork/x.jpg' }));
  const page = async () => ({ ok: true, status: 200, text: async () => '<meta property="og:title" content="Yellow"><meta property="og:image" content="https://img/y">' });
  expect(await refreshMissingDetails(db, page)).toBe(1);
  expect((await listTracks(db))[0].artworkUrl).toBe('https://img/y');
  // Hearting it again must not bring the cache file back.
  await saveNowPlaying(db, np({ mediaId: 'spotify:track:abc', artworkUri: 'file:///cache/artwork/x.jpg' }));
  expect((await listTracks(db))[0].artworkUrl).toBe('https://img/y');
});
