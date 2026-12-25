import { Platform, type AccessibilityActionEvent } from 'react-native';
import { percent, valueForKey } from './slider';

// react-native-web ignores accessibilityState, accessibilityValue and accessibilityHint,
// so state is always given as aria-* props. React Native understands those too.

/** Props for a title. Level 1 names the screen, 2 a section or dialog. */
export function heading(level: 1 | 2 | 3 = 2) {
  return { accessibilityRole: 'header' as const, 'aria-level': level };
}

type WebKeyEvent = { key: string; repeat: boolean; target: unknown; preventDefault: () => void; currentTarget: { click: () => void } };

/** onKeyDown exists only on the web and is missing from React Native's types. */
const onWebKey = (onKeyDown: (e: WebKeyEvent) => void): object => (Platform.OS === 'web' ? { onKeyDown } : {});

// Pressable on the web only answers Space for buttons; radios and checkboxes need it too.
const spaceToPress = onWebKey((e) => {
  if (e.key !== ' ' || e.target !== e.currentTarget) return;
  e.preventDefault();
  if (!e.repeat) e.currentTarget.click();
});

/** Props for a Pressable that is one of several options: `radio` for pick-one, `checkbox` for on or off. */
export function choice(kind: 'radio' | 'checkbox', on: boolean) {
  return { accessibilityRole: kind, 'aria-checked': on, ...spaceToPress };
}

type SliderInfo = {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** How far one swipe up/down (screen reader) or arrow key moves it. */
  by: number;
  /** The value in words, like "3 sec". */
  text?: string;
  disabled?: boolean;
  onSet: (v: number) => void;
};

/** Props that let a screen reader or the keyboard move a drag-only slider. */
export function slider({ label, value, min, max, step, by, text, disabled, onSet }: SliderInfo) {
  const press = (key: string) => {
    const v = disabled ? null : valueForKey(key, value, min, max, by, step);
    if (v == null) return false;
    if (v !== value) onSet(v);
    return true;
  };
  return {
    accessible: true,
    accessibilityRole: 'adjustable' as const,
    accessibilityLabel: label,
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-valuenow': percent(value, min, max),
    'aria-valuetext': text,
    'aria-disabled': !!disabled,
    accessibilityActions: disabled ? [] : [{ name: 'increment' }, { name: 'decrement' }],
    onAccessibilityAction: (e: AccessibilityActionEvent) => {
      press(e.nativeEvent.actionName === 'increment' ? 'ArrowUp' : 'ArrowDown');
    },
    ...(Platform.OS === 'web' ? { tabIndex: disabled ? (-1 as const) : (0 as const) } : {}),
    ...onWebKey((e) => {
      if (press(e.key)) e.preventDefault();
    }),
  };
}
