import type { Track } from '../db/tracks';

/**
 * The songs of a list that Kanta can start, and where to begin. `index` is the song that was tapped;
 * without it (the Play button) the first playable song starts. null when nothing can start, or when
 * the tapped song has no link yet: starting a different song instead would only confuse.
 */
export function queueFrom(tracks: Track[], index?: number): { songs: Track[]; start: number } | null {
  const songs = tracks.filter((x) => x.link !== '');
  if (!songs.length) return null;
  if (index == null) return { songs, start: 0 };
  if (!tracks[index]?.link) return null;
  // Counted, not searched for: the same song can be in a list twice.
  return { songs, start: tracks.slice(0, index).filter((x) => x.link !== '').length };
}
