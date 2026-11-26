import {
  MAX_KCAL,
  MIN_KCAL,
  RECOMMENDED_KCAL,
  clampKcal,
  kgPerWeek,
  macrosFor,
} from '../src/state/goal';

describe('goal maths', () => {
  it('splits calories 30 / 40 / 30 as the design shows', () => {
    expect(macrosFor(RECOMMENDED_KCAL)).toEqual({
      protein: 120,
      carbs: 160,
      fat: 53,
    });
    // Daily calories at 1,500: 113 g · 150 g · 50 g.
    expect(macrosFor(1500)).toEqual({ protein: 113, carbs: 150, fat: 50 });
  });

  it('turns the gap to maintenance into kg a week', () => {
    // "≈ 600 kcal below your maintenance of 2,100, about 0.55 kg a week"
    expect(kgPerWeek(600)).toBe(0.55);
    // The recommended 1,600 is the goal's 0.5 kg/week pace.
    expect(kgPerWeek(500)).toBe(0.5);
    expect(kgPerWeek(-300)).toBe(0.3);
  });

  it('keeps targets between 1,200 and 4,000 kcal', () => {
    expect(clampKcal(1150)).toBe(MIN_KCAL);
    expect(clampKcal(4050)).toBe(MAX_KCAL);
    expect(clampKcal(1500)).toBe(1500);
  });
});
