import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { choice } from '../lib/a11y';
import { colors, fonts, TOUCH } from '../theme';

type Props = { label: string; active: boolean; onPress: () => void };

/** One of a group of chips, of which one is chosen (wrap them in a radiogroup): filled purple when active, dark surface otherwise (cross-fades 150 ms). */
export function Chip({ label, active, onPress }: Props) {
  const on = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    on.value = withTiming(active ? 1 : 0, { duration: 150 });
  }, [active, on]);
  const bg = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [colors.surface, colors.primaryFill]),
  }));
  return (
    <Pressable onPress={onPress} style={styles.hit} {...choice('radio', active)}>
      <Animated.View style={[styles.chip, bg]}>
        <Animated.Text style={[styles.label, active && styles.labelActive]}>{label}</Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { minHeight: TOUCH, justifyContent: 'center' },
  chip: { paddingHorizontal: 16, paddingVertical: 6, minHeight: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted },
  labelActive: { color: colors.text, fontFamily: fonts.semibold },
});
