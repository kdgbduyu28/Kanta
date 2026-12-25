import { expect, test } from 'vitest';
import { openMigratedTestDb } from '../db/testDb';
import { activeLineIndex, parseLrc } from './lrc';
import { getLyrics } from './lrclib';

test('parses stamps, skips tags, repeats multi-stamp lines', () => {
  expect(parseLrc('[00:12.34]Hello\n[01:02.5]World')).toEqual([
    { timeMs: 12_340, line: 'Hello' },
    { timeMs: 62_500, line: 'World' },
  ]);
  expect(parseLrc('[ar:Coldplay]\n[00:01.00]A')).toEqual([{ timeMs: 1000, line: 'A' }]);
  expect(parseLrc('[00:05.00][00:01.00]Chorus').map((l) => l.timeMs)).toEqual([1000, 5000]);
});

test('offset tag shifts every line; positive is earlier, never before zero', () => {
  expect(parseLrc('[offset:+500]\n[00:01.00]A\n[00:00.20]B').map((l) => l.timeMs)).toEqual([0, 500]);
  expect(parseLrc('[offset: -250]\n[00:01.00]A')[0].timeMs).toBe(1250);
});

test('per-word times are not shown and do not repeat the line', () => {
  expect(parseLrc('[00:12.00] <00:12.00> Look <00:12.50> at')).toEqual([{ timeMs: 12_000, line: 'Look at' }]);
  expect(parseLrc('[00:12.00]Look [00:12.50]at')).toEqual([{ timeMs: 12_000, line: 'Look at' }]);
});

test('odd files: byte order mark, old line ends, no fraction, empty lines, no times', () => {
  expect(parseLrc('\uFEFF[00:01]A\r[00:02.123]\r\n[100:00.5]Z')).toEqual([
    { timeMs: 1000, line: 'A' },
    { timeMs: 2123, line: '' },
    { timeMs: 6_000_500, line: 'Z' },
  ]);
  expect(parseLrc('just words')).toEqual([]);
  expect(activeLineIndex([], 1000)).toBe(-1);
});

test('active line', () => {
  const lines = parseLrc('[00:12.34]Hello\n[01:02.5]World');
  expect(activeLineIndex(lines, 12_339)).toBe(-1);
  expect(activeLineIndex(lines, 12_340)).toBe(0);
  expect(activeLineIndex(lines, 70_000)).toBe(1);
});

const q = { title: 'Yellow', artist: 'Coldplay', durationMs: 266_000 };

test('asks lrclib with duration and caches hits', async () => {
  const db = await openMigratedTestDb();
  const urls: string[] = [];
  const f = async (url: string) => {
    urls.push(url);
    return { ok: true, status: 200, json: async () => ({ syncedLyrics: '[00:01.00]Look at the stars' }) };
  };
  const a = await getLyrics(db, q, f);
  expect(a).toEqual({ synced: true, lines: [{ timeMs: 1000, line: 'Look at the stars' }] });
  expect(urls[0]).toBe('https://lrclib.net/api/get?track_name=Yellow&artist_name=Coldplay&duration=266');
  await getLyrics(db, q, f);
  expect(urls).toHaveLength(1);
});

test('404 is cached for a week; errors are not cached', async () => {
  const db = await openMigratedTestDb();
  let calls = 0;
  const notFound = async () => (calls++, { ok: false, status: 404, json: async () => ({}) });
  expect(await getLyrics(db, q, notFound, 0)).toBeNull();
  expect(await getLyrics(db, q, notFound, 1000)).toBeNull();
  expect(calls).toBe(1);
  expect(await getLyrics(db, q, notFound, 8 * 24 * 3600 * 1000)).toBeNull();
  expect(calls).toBe(2);

  const db2 = await openMigratedTestDb();
  let tries = 0;
  const broken = async () => {
    tries++;
    throw new Error('offline');
  };
  expect(await getLyrics(db2, q, broken)).toBeNull();
  expect(await getLyrics(db2, q, broken)).toBeNull();
  expect(tries).toBe(2);
});

test('plain lyrics only', async () => {
  const db = await openMigratedTestDb();
  const f = async () => ({ ok: true, status: 200, json: async () => ({ syncedLyrics: null, plainLyrics: 'a\nb' }) });
  expect(await getLyrics(db, q, f)).toEqual({ synced: false, lines: ['a', 'b'] });
});

test('synced lyrics without usable times fall back to the plain ones', async () => {
  const db = await openMigratedTestDb();
  const f = async () => ({ ok: true, status: 200, json: async () => ({ syncedLyrics: 'no times', plainLyrics: 'a\nb' }) });
  expect(await getLyrics(db, q, f)).toEqual({ synced: false, lines: ['a', 'b'] });
});

test('a broken answer is no lyrics, not a crash, and is tried again', async () => {
  const db = await openMigratedTestDb();
  let calls = 0;
  const f = async () => ({
    ok: true,
    status: 200,
    json: async () => {
      calls++;
      throw new SyntaxError('html, not json');
    },
  });
  expect(await getLyrics(db, q, f)).toBeNull();
  expect(await getLyrics(db, q, f)).toBeNull();
  expect(calls).toBe(2);
});

test('versions of different length keep their own timing', async () => {
  const db = await openMigratedTestDb();
  const f = async (url: string) => ({
    ok: true,
    status: 200,
    json: async () => ({ syncedLyrics: url.includes('duration=266') ? '[00:33.00]Album' : '[00:05.00]Edit' }),
  });
  expect((await getLyrics(db, q, f))?.lines).toEqual([{ timeMs: 33_000, line: 'Album' }]);
  expect((await getLyrics(db, { ...q, title: 'Yellow - Radio Edit', durationMs: 200_000 }, f))?.lines).toEqual([{ timeMs: 5_000, line: 'Edit' }]);
});
