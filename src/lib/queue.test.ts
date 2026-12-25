import { expect, test } from 'vitest';
import type { Track } from '../db/tracks';
import { queueFrom } from './queue';

const track = (id: string, link = `https://x/${id}`) => ({ id, link }) as Track;
const [a, b, c] = [track('a'), track('b', ''), track('c')];

test('Play starts at the first song that can start', () => {
  expect(queueFrom([b, a, c])).toEqual({ songs: [a, c], start: 0 });
});

test('a tapped song starts at its place among the playable ones', () => {
  expect(queueFrom([a, b, c], 2)).toEqual({ songs: [a, c], start: 1 });
});

test('a tapped song without a link never starts another one', () => {
  expect(queueFrom([a, b, c], 1)).toBeNull();
  expect(queueFrom([b])).toBeNull();
  expect(queueFrom([])).toBeNull();
});

test('the same song twice starts at the one that was tapped', () => {
  expect(queueFrom([a, c, a], 2)).toEqual({ songs: [a, c, a], start: 2 });
});
