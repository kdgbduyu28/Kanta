import { Platform, Switch } from 'react-native';
import { colors, TOUCH } from '../theme';

type Props = { value: boolean; onChange: (v: boolean) => void; label: string };

export function Toggle({ value, onChange, label }: Props) {
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      accessibilityLabel={label}
      trackColor={{ false: colors.surfaceRaised, true: colors.primary }}
      style={Platform.OS === 'android' ? { minHeight: TOUCH } : undefined}
      thumbColor={colors.text}
      ios_backgroundColor={colors.surfaceRaised}
    />
  );
}
