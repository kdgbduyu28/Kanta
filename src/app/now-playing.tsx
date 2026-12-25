import { router } from 'expo-router';
import {
  ChevronDown,
  Heart,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SquareArrowOutUpRight,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Dimensions, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Media from '../../modules/kanta-media';
import { Artwork } from '../components/Artwork';
import { EmptyState } from '../components/EmptyState';
import { IconButton } from '../components/IconButton';
import { Slider } from '../components/Slider';
import { SourceBadge } from '../components/SourceBadge';
import { t } from '../i18n';
import { heading } from '../lib/a11y';
import { goBack } from '../lib/nav';
import { sameSong } from '../lib/normalize';
import { openSource } from '../lib/playback';
import { positionNow } from '../lib/position';
import { useNow } from '../lib/useNow';
import { sourceLabel, sourceName } from '../lib/sources';
import { formatClock } from '../lib/stats';
import { useLibrary } from '../store/library';
import { usePlayer } from '../store/player';
import { toast } from '../store/toast';
import { colors, fonts, icon, radius, TOUCH, type } from '../theme';

const ART = Math.min(Dimensions.get('window').width - 64, 340);

export default function NowPlaying() {
  const insets = useSafeAreaInsets();
  const np = usePlayer((s) => s.nowPlaying);
  const queue = usePlayer((s) => s.queue);
  const { tracks, likeNowPlaying, setLiked } = useLibrary();
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);
  const now = useNow(np?.state === 'playing', 250);

  const saved = useMemo(() => {
    if (!np) return null;
    const same = tracks.filter((x) => x.kind === 'track' && x.source === np.source && sameSong(x, np));
    return same.find((x) => x.liked) ?? same[0] ?? null;
  }, [np, tracks]);

  const playing = np?.state === 'playing' || np?.state === 'buffering';

  // Artwork shrinks a little on pause; a purple glow breathes behind it while playing.
  const scale = useSharedValue(1);
  const glow = useSharedValue(0.35);
  useEffect(() => {
    scale.value = reduceMotion ? 1 : withSpring(playing ? 1 : 0.92, { damping: 14, stiffness: 120 });
    glow.value = playing && !reduceMotion
      ? withRepeat(withTiming(0.75, { duration: 2200, easing: Easing.inOut(Easing.sin) }), -1, true)
      : withTiming(0.3, { duration: 400 });
  }, [playing, reduceMotion, scale, glow]);
  const artStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 0.9 + glow.value * 0.2 }] }));

  if (!np) {
    return (
      <View style={[styles.page, { paddingTop: insets.top + 8 }]}>
        <Header />
        <EmptyState
          icon={Music}
          title={t('Nothing is playing')}
          body={t('Play something in Spotify, YouTube Music or Apple Music, or pick a song in Kanta.')}
        />
      </View>
    );
  }

  const pos = positionNow(np, now);
  const upNext = queue.items.slice(queue.index + 1, queue.index + 21);

  const toggleLike = async () => {
    if (saved?.liked) return setLiked(saved.id, false);
    const tr = saved?.link ? await setLiked(saved.id, true).then(() => saved) : await likeNowPlaying(np);
    if (tr && tr.link === '') toast(t('Saved. Share this song to Kanta once to play it from here.'));
    else if (tr) toast(t('Added to Liked Songs'));
    else if (np.source === 'local') toast(t("Kanta can't find this file. Rescan your music files in Sources."));
  };

  const repeatLabel = queue.repeat === 'one' ? t('Repeat: this song') : queue.repeat === 'all' ? t('Repeat: all songs') : t('Repeat: off');

  return (
    <ScrollView style={styles.page} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}>
      <Header open={np.source !== 'local' ? { app: sourceName(np.source), onPress: () => openSource(np.source, saved?.link) } : undefined} />

      <View style={styles.artWrap}>
        <Animated.View style={[styles.glow, glowStyle]} />
        <Animated.View style={artStyle}>
          <Artwork uri={np.artworkUri} size={ART} radius={radius.lg} />
        </Animated.View>
      </View>

      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Text {...heading(2)} style={type.heading} numberOfLines={2}>
            {np.title}
          </Text>
          <View style={styles.sub}>
            <SourceBadge source={np.source} named />
            <Text style={[type.caption, { fontSize: 13, lineHeight: 18, flexShrink: 1 }]} numberOfLines={1}>
              {np.artist}
            </Text>
          </View>
          {np.format ? <Text style={[type.caption, { color: colors.primaryText, marginTop: 4 }]}>{np.format}</Text> : null}
        </View>
        <IconButton onPress={() => void toggleLike()} label={saved?.liked ? t('Remove from Liked Songs') : t('Add to Liked Songs')}>
          <Heart size={26} color={saved?.liked ? colors.primary : colors.text} fill={saved?.liked ? colors.primary : 'transparent'} strokeWidth={icon.stroke} />
        </IconButton>
      </View>

      <View style={{ marginTop: 10 }}>
        <Slider
          value={pos}
          min={0}
          max={Math.max(1, np.durationMs)}
          by={10_000}
          onCommit={(v) => Media.seekTo(v)}
          label={t('Position')}
          valueText={(v) => (np.durationMs ? t('{now} of {total}', { now: formatClock(v), total: formatClock(np.durationMs) }) : formatClock(v))}
        />
        <View style={styles.times} aria-hidden>
          <Text style={type.caption}>{formatClock(pos)}</Text>
          <Text style={type.caption}>{np.durationMs ? formatClock(np.durationMs) : '--:--'}</Text>
        </View>
      </View>

      <View style={styles.controls}>
        <IconButton label={t('Shuffle')} checked={queue.shuffle} onPress={() => Media.setShuffle(!queue.shuffle)}>
          <Shuffle size={22} color={queue.shuffle ? colors.primary : colors.text} strokeWidth={icon.stroke} />
        </IconButton>
        <IconButton label={t('Previous')} onPress={() => Media.previous()}>
          <SkipBack size={28} color={colors.text} fill={colors.text} strokeWidth={icon.stroke} />
        </IconButton>
        <Pressable accessibilityRole="button" style={styles.playBtn} onPress={() => (playing ? Media.pause() : Media.play())} accessibilityLabel={playing ? t('Pause') : t('Play')}>
          {playing ? <Pause size={30} color={colors.background} fill={colors.background} /> : <Play size={30} color={colors.background} fill={colors.background} />}
        </Pressable>
        <IconButton label={t('Next')} onPress={() => Media.next()}>
          <SkipForward size={28} color={colors.text} fill={colors.text} strokeWidth={icon.stroke} />
        </IconButton>
        <IconButton
          label={repeatLabel}
          onPress={() => Media.setRepeat(queue.repeat === 'off' ? 'all' : queue.repeat === 'all' ? 'one' : 'off')}
        >
          {queue.repeat === 'one' ? (
            <Repeat1 size={22} color={colors.primary} strokeWidth={icon.stroke} />
          ) : (
            <Repeat size={22} color={queue.repeat === 'all' ? colors.primary : colors.text} strokeWidth={icon.stroke} />
          )}
        </IconButton>
      </View>

      <Pressable accessibilityRole="button" style={styles.lyricsBtn} onPress={() => router.push('/lyrics')}>
        <Text style={styles.lyricsText}>♫ {t('Lyrics')}</Text>
      </Pressable>

      {upNext.length ? (
        <View style={{ marginTop: 28 }}>
          <Text {...heading(2)} style={[type.title, { marginBottom: 8 }]}>
            {t('Up next')}
          </Text>
          {upNext.map((q, i) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={[q.title, q.artist, sourceLabel(q.source)].filter(Boolean).join(', ')}
              key={`${q.trackId}${i}`}
              style={styles.upRow} onPress={() => void Media.jumpTo(queue.index + 1 + i)}>
              <SourceBadge source={q.source} />
              <View style={{ flex: 1 }}>
                <Text style={type.bodyStrong} numberOfLines={1}>
                  {q.title}
                </Text>
                <Text style={type.caption} numberOfLines={1}>
                  {[q.artist, sourceLabel(q.source)].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

function Header({ open }: { open?: { app: string; onPress: () => void } }) {
  return (
    <View style={styles.header}>
      <IconButton onPress={goBack} label={t('Close')} style={{ marginLeft: -11 }}>
        <ChevronDown size={26} color={colors.text} strokeWidth={icon.stroke} />
      </IconButton>
      <Text {...heading(1)} style={styles.headerTitle}>
        {t('NOW PLAYING')}
      </Text>
      {open ? (
        <IconButton onPress={open.onPress} label={t('Open in {app}', { app: open.app })} style={{ marginRight: -14 }}>
          <SquareArrowOutUpRight size={20} color={colors.text} strokeWidth={icon.stroke} />
        </IconButton>
      ) : (
        <View style={{ width: TOUCH }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  headerTitle: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.2, color: colors.textMuted },
  artWrap: { alignItems: 'center', justifyContent: 'center', marginVertical: 12 },
  glow: {
    position: 'absolute',
    width: ART * 0.9,
    height: ART * 0.9,
    borderRadius: ART,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOpacity: 1,
    shadowRadius: 60,
    elevation: 40,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 28, gap: 12 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  playBtn: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  lyricsBtn: { alignSelf: 'center', minHeight: TOUCH, justifyContent: 'center', marginTop: 24, backgroundColor: colors.surface, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24 },
  lyricsText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  upRow: { minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
});
