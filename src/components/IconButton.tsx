import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type ViewStyle } from 'react-native';
import { choice } from '../lib/a11y';
import { TOUCH } from '../theme';

type Props = {
  label: string;
  onPress: () => void;
  children: ReactNode;
  /** Set for buttons that turn something on or off, like Shuffle. */
  checked?: boolean;
  style?: ViewStyle;
};

/** An icon with a name for screen readers and a 48 dp touch area. */
export function IconButton({ label, onPress, children, checked, style }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      {...(checked == null ? { accessibilityRole: 'button' as const } : choice('checkbox', checked))}
      style={({ pressed }) => [styles.box, style, pressed && { opacity: 0.6 }]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
