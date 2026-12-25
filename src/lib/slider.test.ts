import { expect, test } from 'vitest';
import { percent, snap, valueForKey } from './slider';

test('snap stays inside the range and on a step', () => {
  expect(snap(-3, 0, 12, 1)).toBe(0);
  expect(snap(3.4, 0, 12, 1)).toBe(3);
  expect(snap(11, 0, 10, 4)).toBe(10);
  expect(snap(3.4, 0, 12)).toBe(3.4);
});

test('percent works for ranges below zero and for an empty range', () => {
  expect(percent(0, -1, 1)).toBe(50);
  expect(percent(-12, -12, 12)).toBe(0);
  expect(percent(99, 0, 10)).toBe(100);
  expect(percent(5, 0, 0)).toBe(0);
});

test('keys move a slider, other keys are left alone', () => {
  expect(valueForKey('ArrowRight', 3, 0, 12, 1, 1)).toBe(4);
  expect(valueForKey('ArrowDown', 0, 0, 12, 1, 1)).toBe(0);
  expect(valueForKey('Home', 5, -12, 12, 1)).toBe(-12);
  expect(valueForKey('End', 5, -12, 12, 1)).toBe(12);
  expect(valueForKey('Tab', 5, 0, 12, 1)).toBeNull();
});
