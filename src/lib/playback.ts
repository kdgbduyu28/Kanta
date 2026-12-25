import * as Media from '../../modules/kanta-media';
import type { Source } from '../../modules/kanta-media';
import type { Track } from '../db/tracks';
import { t } from '../i18n';
import { toQueueItem } from '../store/library';
import { usePlayer } from '../store/player';
import { toast } from '../store/toast';
import { queueFrom } from './queue';
import { sourceName } from './sources';

/** Plays a list as Kanta's queue, from the tapped song or from the top (songs without a link are skipped). */
export async function playTracks(tracks: Track[], index?: number, opts: { shuffle?: boolean } = {}): Promise<void> {
  const q = queueFrom(tracks, index);
  if (!q) {
    toast(t('Share this song to Kanta once to play it from here'));
    return;
  }
  Media.setShuffle(!!opts.shuffle);
  await Media.setQueue(q.songs.map(toQueueItem), opts.shuffle ? Math.floor(Math.random() * q.songs.length) : q.start);
  if (!Media.isNativeAvailable) toast(t('Playback works in the Android app'));
}

export async function playNext(track: Track): Promise<void> {
  if (!track.link) return toast(t('Share this song to Kanta once to play it from here'));
  await Media.insertNext(toQueueItem(track));
  toast(t('Playing next: {title}', { title: track.title }));
}

export function openInApp(track: Track): void {
  if (!track.link) return toast(t('Share this song to Kanta once to play it from here'));
  openSource(track.source, track.link);
}

/** Opens a link in its app, or the app itself without one. Says so when the app isn't there. */
export function openSource(source: Source, link = ''): void {
  const app = sourceName(source);
  if (!Media.isNativeAvailable) return toast(t('Opens in {app} on Android', { app }));
  if (!usePlayer.getState().installed.includes(source)) return toast(t("{app} isn't installed on this phone", { app }));
  Media.openInApp(source, link);
}

export function greetingKey(hour: number): string {
  if (hour < 5) return 'Good evening!';
  if (hour < 12) return 'Good morning!';
  if (hour < 18) return 'Good afternoon!';
  return 'Good evening!';
}
