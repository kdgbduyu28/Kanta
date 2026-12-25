import { Music2, Smartphone } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import type { Source } from '../../modules/kanta-media/src/types';
import { sourceLabel } from '../lib/sources';
import { colors, fonts } from '../theme';

type Props = { source: Source; size?: 'sm' | 'md'; showName?: boolean; named?: boolean };

const letter: Record<Source, string> = { spotify: 'S', ytmusic: '▶', applemusic: '♪', local: '' };

/**
 * Small coloured mark that tells which app a song lives in. Next to a song it is hidden from screen
 * readers, because the row's label names the app; set `named` where nothing else does.
 */
export function SourceBadge({ source, size = 'sm', showName, named }: Props) {
  const d = size === 'sm' ? 16 : 28;
  return (
    <View style={styles.row} {...(named ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: sourceLabel(source) } : {})}>
      <View
        aria-hidden
        style={[styles.dot, { width: d, height: d, borderRadius: d / 2, backgroundColor: colors.source[source] }]}
      >
        {source === 'local' ? (
          <Smartphone size={d * 0.6} color={colors.text} strokeWidth={2} />
        ) : source === 'applemusic' ? (
          <Music2 size={d * 0.6} color={colors.text} strokeWidth={2} />
        ) : (
          <Text allowFontScaling={false} style={[styles.letter, { fontSize: d * 0.55 }, source === 'spotify' && { color: colors.background }]}>{letter[source]}</Text>
        )}
      </View>
      {showName ? <Text style={styles.name}>{sourceLabel(source)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { alignItems: 'center', justifyContent: 'center' },
  letter: { color: colors.text, fontFamily: fonts.bold },
  name: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
});
