import { expect, test } from 'vitest';
import { colors, gradient, icon, radius, space, type } from './theme';

type Rgb = [number, number, number];
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
/** A colour as it looks on `under`: hex, or rgba(...) mixed with what is behind it. */
function on(color: string, under: Rgb): Rgb {
  if (color.startsWith('#')) return hex(color);
  const [r, g, b, a] = color.match(/[\d.]+/g)!.map(Number);
  return [r, g, b].map((c, i) => c * a + under[i] * (1 - a)) as Rgb;
}
function luminance(c: Rgb): number {
  const [r, g, b] = c.map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(fg: string, bg: string): number {
  const under = hex(bg);
  const [a, b] = [luminance(on(fg, under)), luminance(under)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test('text is readable on every surface (WCAG AA, 4.5:1)', () => {
  for (const bg of [colors.background, colors.surface, colors.surfaceRaised, colors.surfaceSunken])
    for (const fg of [colors.text, colors.textMuted, colors.primaryText, colors.danger])
      expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  for (const bg of [...gradient.button, ...gradient.hero, colors.primaryFill])
    expect(contrast(colors.onPrimary, bg), bg).toBeGreaterThanOrEqual(4.5);
});

test('icons, bars and check marks stand out (3:1)', () => {
  for (const bg of [colors.background, colors.surface, colors.surfaceRaised]) expect(contrast(colors.primary, bg), bg).toBeGreaterThanOrEqual(3);
});

test('tokens match the design system', () => {
  expect(colors).toMatchObject({ primary: '#A855F7', accent: '#6826F5', background: '#08090E', surface: '#24222E', text: '#F8F6FC' });
  expect(space).toEqual([4, 8, 12, 16, 24, 32]);
  expect(radius).toEqual({ sm: 12, md: 16, lg: 24, xl: 32 });
  expect(type.display).toMatchObject({ fontFamily: 'Inter-Bold', fontSize: 28 });
  expect(type.heading).toMatchObject({ fontFamily: 'Inter-SemiBold', fontSize: 22 });
  expect(type.body).toMatchObject({ fontFamily: 'Inter-Regular', fontSize: 14 });
  expect(type.caption).toMatchObject({ fontFamily: 'Inter-Regular', fontSize: 11 });
  expect(icon).toEqual({ size: 20, stroke: 1.8 });
  expect(gradient.primary).toEqual(['#A855F7', '#6826F5']);
});
