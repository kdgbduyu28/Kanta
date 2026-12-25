export function snap(v: number, min: number, max: number, step?: number) {
  const c = Math.min(max, Math.max(min, v));
  return step ? Math.min(max, Math.round((c - min) / step) * step + min) : c;
}

/** How full the bar is, 0 to 100: screen readers want whole numbers, and balance runs from -1 to 1. */
export const percent = (v: number, min: number, max: number) =>
  max > min ? Math.round(((snap(v, min, max) - min) / (max - min)) * 100) : 0;

/** The value a key moves a slider to, or null for a key that does something else. */
export function valueForKey(key: string, v: number, min: number, max: number, by: number, step?: number): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return snap(v + by, min, max, step);
    case 'ArrowLeft':
    case 'ArrowDown':
      return snap(v - by, min, max, step);
    case 'Home':
      return min;
    case 'End':
      return max;
    default:
      return null;
  }
}
