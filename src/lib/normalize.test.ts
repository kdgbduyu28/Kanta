import { expect, test } from 'vitest';
import { normalizeArtist, normalizeTitle, sameSong } from './normalize';

test('titles that are the same song', () => {
  for (const s of ['Yellow', 'Yellow - Remastered 2021', 'Yellow (Official Audio)', 'YELLOW', 'Yellow [Official Video]']) {
    expect(normalizeTitle(s)).toBe('yellow');
  }
  expect(normalizeTitle('Fix You')).not.toBe('yellow');
});

test('artist variants', () => {
  for (const s of ['Coldplay', 'Coldplay - Topic', 'Coldplay, Someone', 'ColdplayVEVO', 'Coldplay feat. X']) {
    expect(normalizeArtist(s)).toBe('coldplay');
  }
  expect(normalizeArtist('Beyoncé')).toBe('beyonce');
});

test('same song needs both title and artist', () => {
  const halo = { title: 'Halo', artist: 'Beyoncé' };
  expect(sameSong(halo, { title: 'HALO (Official Video)', artist: 'Beyonce - Topic' })).toBe(true);
  expect(sameSong(halo, { title: 'Halo', artist: 'Depeche Mode' })).toBe(false);
  expect(sameSong({ title: '???', artist: 'A' }, { title: '!!!', artist: 'A' })).toBe(false);
});
