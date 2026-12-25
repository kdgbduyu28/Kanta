import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { Heart, Pencil, Play, Shuffle, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { Artwork } from '../../components/Artwork';
import { Dialog } from '../../components/Dialog';
import { EmptyState } from '../../components/EmptyState';
import { GradientButton } from '../../components/GradientButton';
import { IconButton } from '../../components/IconButton';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { openTrackMenu } from '../../components/TrackMenu';
import { TrackRow } from '../../components/TrackRow';
import type { Playlist } from '../../db/playlists';
import type { Track } from '../../db/tracks';
import { t } from '../../i18n';
import { heading } from '../../lib/a11y';
import { goBack } from '../../lib/nav';
import { sameSong } from '../../lib/normalize';
import { playTracks } from '../../lib/playback';
import { formatLong } from '../../lib/stats';
import { useLibrary } from '../../store/library';
import { usePlayer } from '../../store/player';
import { colors, fonts, gradient, icon, radius, type } from '../../theme';

export default function PlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isLiked = id === 'liked';
  const lib = useLibrary();
  const np = usePlayer((s) => s.nowPlaying);
  const [loaded, setLoaded] = useState<{ playlist: Playlist; tracks: Track[] } | null>(null);
  const [editing, setEditing] = useState(false);
  const { tracks: allTracks, getPlaylist, version } = lib;

  // Liked Songs comes straight from the library; other playlists load from the database.
  const liked = useMemo(
    () => ({
      playlist: { id: 'liked', name: t('Liked Songs'), description: null, createdAt: 0 },
      tracks: allTracks.filter((x) => x.liked),
    }),
    [allTracks],
  );
  useEffect(() => {
    if (isLiked) return;
    let live = true;
    void getPlaylist(id).then((d) => {
      if (live) setLoaded(d);
    });
    return () => {
      live = false;
    };
  }, [id, isLiked, getPlaylist, version]);
  const data = isLiked ? liked : loaded;

  if (!data) return <Screen><ScreenHeader title="" back /></Screen>;
  const { playlist, tracks } = data;
  const total = tracks.reduce((a, x) => a + x.durationMs, 0);
  const covers = tracks.map((x) => x.artworkUrl).filter((x): x is string => !!x);

  const remove = () =>
    Alert.alert(t('Delete playlist?'), t('"{name}" will be removed. Songs stay in your library.', { name: playlist.name }), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Delete'),
        style: 'destructive',
        onPress: async () => {
          await lib.deletePlaylist(playlist.id);
          goBack();
        },
      },
    ]);

  return (
    <Screen>
      <ScreenHeader
        title=""
        back
        right={
          isLiked ? null : (
            <View style={{ flexDirection: 'row', marginRight: -14 }}>
              <IconButton onPress={() => setEditing(true)} label={t('Edit playlist')}>
                <Pencil size={icon.size} color={colors.text} strokeWidth={icon.stroke} />
              </IconButton>
              <IconButton onPress={remove} label={t('Delete playlist')}>
                <Trash2 size={icon.size} color={colors.text} strokeWidth={icon.stroke} />
              </IconButton>
            </View>
          )
        }
      />
      <Text {...heading(1)} style={type.display}>
        {playlist.name}
      </Text>
      <Text style={[type.caption, { fontSize: 12, marginTop: 4 }]}>
        {t('Playlist • {n} songs • {time}', { n: tracks.length, time: formatLong(total) })}
      </Text>

      <View style={styles.cover}>
        {isLiked ? (
          <LinearGradient aria-hidden colors={gradient.primary} style={styles.coverBox}>
            <Heart size={64} color={colors.text} fill={colors.text} />
          </LinearGradient>
        ) : (
          <Artwork size={220} radius={radius.md} mosaic={covers} />
        )}
      </View>
      {playlist.description ? <Text style={[type.caption, styles.desc]}>{playlist.description}</Text> : null}

      <View style={styles.buttons}>
        <GradientButton label={t('Play')} icon={Play} onPress={() => void playTracks(tracks)} style={{ flex: 1 }} disabled={!tracks.length} />
        <GradientButton
          label={t('Shuffle')}
          icon={Shuffle}
          variant="secondary"
          onPress={() => void playTracks(tracks, undefined, { shuffle: true })}
          style={{ flex: 1 }}
          disabled={!tracks.length}
        />
      </View>

      {!tracks.length ? (
        <EmptyState
          title={isLiked ? t('No liked songs yet') : t('This playlist is empty')}
          body={isLiked ? t('Tap the heart on Now Playing to save a song here.') : t('Add songs with the ⋯ button on any song.')}
        />
      ) : (
        tracks.map((s, i) => (
          <TrackRow
            key={`${s.id}${i}`}
            title={s.title}
            artist={s.artist}
            source={s.source}
            showArtwork={false}
            playing={np != null && s.source === np.source && sameSong(s, np)}
            onPress={() => void playTracks(tracks, i)}
            onMore={() => openTrackMenu(s, isLiked ? undefined : { playlistId: playlist.id, position: i })}
          />
        ))
      )}

      {isLiked ? null : <EditPlaylist playlist={playlist} visible={editing} onClose={() => setEditing(false)} />}
    </Screen>
  );
}

function EditPlaylist({ playlist, visible, onClose }: { playlist: Playlist; visible: boolean; onClose: () => void }) {
  // Kept while the dialog is closed, so an accidental tap outside loses nothing. Cancel drops it.
  const [draft, setDraft] = useState<{ name: string; desc: string } | null>(null);
  const rename = useLibrary((s) => s.renamePlaylist);
  const { name, desc } = draft ?? { name: playlist.name, desc: playlist.description ?? '' };
  const done = () => {
    setDraft(null);
    onClose();
  };
  return (
    <Dialog title={t('Edit playlist')} visible={visible} onClose={onClose}>
      <TextInput
        value={name}
        onChangeText={(v) => setDraft({ name: v, desc })}
        style={styles.input}
        aria-label={t('Playlist name')}
        placeholder={t('Playlist name')}
        placeholderTextColor={colors.textMuted}
      />
      <TextInput
        value={desc}
        onChangeText={(v) => setDraft({ name, desc: v })}
        style={styles.input}
        aria-label={t('Description')}
        placeholder={t('Description')}
        placeholderTextColor={colors.textMuted}
      />
      <GradientButton
        label={t('Save')}
        disabled={!name.trim()}
        onPress={async () => {
          await rename(playlist.id, name, desc);
          done();
        }}
      />
      <GradientButton label={t('Cancel')} variant="secondary" onPress={done} />
    </Dialog>
  );
}

const styles = StyleSheet.create({
  cover: { alignItems: 'center', marginVertical: 20 },
  coverBox: { width: 220, height: 220, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  desc: { textAlign: 'center', fontSize: 12, marginBottom: 12 },
  buttons: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  input: { minHeight: 48, borderRadius: radius.sm, backgroundColor: colors.surfaceSunken, color: colors.text, paddingHorizontal: 12, fontFamily: fonts.regular },
});

