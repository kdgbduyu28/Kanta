import { MoreHorizontal, Play } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Source } from '../../modules/kanta-media/src/types';
import { t } from '../i18n';
import { sourceLabel } from '../lib/sources';
import { colors, icon, type } from '../theme';
import { Artwork } from './Artwork';
import { IconButton } from './IconButton';
import { SourceBadge } from './SourceBadge';

type Props = {
  title: string;
  artist: string;
  source: Source;
  artworkUri?: string | null;
  onPress: () => void;
  onMore?: () => void;
  playing?: boolean;
  /** Search's trending-style rows end with a play arrow instead of ⋯. */
  trailingPlay?: boolean;
  showArtwork?: boolean;
};

export function TrackRow({ title, artist, source, artworkUri, onPress, onMore, playing, trailingPlay, showArtwork = true }: Props) {
  // The colour alone says "playing" on screen; the label says it for screen readers.
  const label = [title, artist, sourceLabel(source), playing ? t('Now playing') : ''].filter(Boolean).join(', ');
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        {showArtwork ? <Artwork uri={artworkUri} size={44} radius={8} /> : null}
        <View style={styles.text}>
          <Text style={[type.bodyStrong, playing && { color: colors.primaryText }]} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.sub}>
            <SourceBadge source={source} />
            <Text style={[type.caption, { flexShrink: 1 }]} numberOfLines={1}>
              {artist}
            </Text>
          </View>
        </View>
        {trailingPlay ? <Play size={18} color={colors.text} fill={colors.text} strokeWidth={icon.stroke} /> : null}
      </Pressable>
      {onMore ? (
        <IconButton onPress={onMore} label={t('More options for {title}', { title })} style={styles.more}>
          <MoreHorizontal size={20} color={colors.textMuted} strokeWidth={icon.stroke} />
        </IconButton>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  // Lines the icon up with the screen edge; the touch area reaches past it.
  more: { marginRight: -14 },
  text: { flex: 1, gap: 3 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
