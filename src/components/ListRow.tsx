import { Check, ChevronRight } from 'lucide-react-native';
import type { ComponentType, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { choice } from '../lib/a11y';
import { colors, icon as iconTok, radius, TOUCH, type } from '../theme';

type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

type Props = {
  title: string;
  subtitle?: string;
  /** Purple caption under the subtitle, like "FLAC • Lossless" in the PDF. */
  note?: string;
  icon?: IconType;
  /** A control of its own (a Toggle) at the end. It sits beside the pressable part, not inside it. */
  control?: ReactNode;
  onPress?: () => void;
  /** Set for a row that is one option of several; the chosen one gets a check mark. */
  selected?: boolean;
  /** Rows inside a grouped card drop their own background. */
  grouped?: boolean;
  chevron?: boolean;
};

/** Settings/library row on a dark card with a chevron (PDF Settings, Profile). */
export function ListRow({ title, subtitle, note, icon: Icon, control, onPress, selected, grouped, chevron = !!onPress && !control && selected == null }: Props) {
  const content = (
    <>
      {Icon ? (
        <View style={styles.iconWrap}>
          <Icon size={iconTok.size} color={colors.primary} strokeWidth={iconTok.stroke} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Text style={type.bodyStrong} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? <Text style={type.caption}>{subtitle}</Text> : null}
        {note ? <Text style={[type.caption, { color: colors.primaryText, marginTop: 2 }]}>{note}</Text> : null}
      </View>
      {selected ? <Check size={20} color={colors.primary} /> : null}
      {chevron ? <ChevronRight size={18} color={colors.textMuted} strokeWidth={iconTok.stroke} /> : null}
    </>
  );
  return (
    <View style={[styles.outer, !grouped && styles.card]}>
      {onPress ? (
        <Pressable
          onPress={onPress}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
          {...(selected == null ? { accessibilityRole: 'button' as const } : choice('radio', selected))}
        >
          {content}
        </Pressable>
      ) : (
        <View style={styles.row}>{content}</View>
      )}
      {control ? <View style={styles.control}>{control}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flexDirection: 'row', alignItems: 'center' },
  row: { flex: 1, minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  card: { backgroundColor: colors.surface, borderRadius: radius.sm },
  control: { paddingRight: 16 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(168,85,247,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
});
