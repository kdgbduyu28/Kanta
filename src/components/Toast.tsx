import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '../store/toast';
import { colors, radius, type } from '../theme';

/** The outer view is always there: screen readers only announce changes inside a region they already know. */
export function Toast() {
  const { message, id } = useToast();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.region, { bottom: insets.bottom + 140 }]} pointerEvents="none" aria-live="polite">
      {message ? (
        <Animated.View key={id} entering={FadeInDown.duration(180)} exiting={FadeOutDown.duration(180)} style={styles.toast}>
          <Text style={type.bodyStrong}>{message}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  region: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: {
    maxWidth: '88%',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
