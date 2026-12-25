import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { heading } from '../lib/a11y';
import { goBack } from '../lib/nav';
import { colors, icon, type } from '../theme';
import { IconButton } from './IconButton';

type Props = { title: string; subtitle?: string; back?: boolean; right?: ReactNode };

export function ScreenHeader({ title, subtitle, back, right }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {back ? (
          <IconButton onPress={goBack} label={t('Back')} style={styles.back}>
            <ChevronLeft size={26} color={colors.text} strokeWidth={icon.stroke} />
          </IconButton>
        ) : null}
        {/* Without a title here, the screen shows its own heading below. */}
        {title ? (
          <Text {...heading(1)} style={[type.heading, styles.title]} numberOfLines={2}>
            {title}
          </Text>
        ) : (
          <View style={styles.title} />
        )}
        {right}
      </View>
      {subtitle ? <Text style={[type.caption, { fontSize: 12 }, back && { marginLeft: 34 }]}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The arrow keeps its place at the edge; only its touch area is larger.
  back: { marginLeft: -11, marginRight: -11 },
  wrap: { paddingBottom: 16, gap: 4 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1 },
});
