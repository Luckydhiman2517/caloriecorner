import {
  dietsLabel,
  dietsShortLabel,
  primaryDiet,
  profileDiets,
  sortDiets,
} from '../src/state/diet';
import { suitsDiet } from '../src/state/products';

describe('several diets ("How do you eat?" takes more than one)', () => {
  test('kept in the app order without repeats', () => {
    expect(sortDiets(['egg', 'veg'])).toEqual(['veg', 'egg']);
    expect(sortDiets(['jain', 'nonveg', 'vegan', 'jain'])).toEqual(['nonveg', 'vegan', 'jain']);
  });

  test('labels: "Veg + Egg"; the pill shortens three or more', () => {
    expect(dietsLabel(['egg', 'veg'])).toBe('Veg + Egg');
    expect(dietsLabel(['vegan'])).toBe('Vegan');
    expect(dietsShortLabel(['egg', 'veg'])).toBe('Veg + Egg');
    expect(dietsShortLabel(['jain', 'veg', 'egg'])).toBe('Veg +2');
  });

  test('the one diet that covers them all (same rule as the server)', () => {
    expect(primaryDiet(['veg', 'egg'])).toBe('egg');
    expect(primaryDiet(['vegan', 'nonveg'])).toBe('nonveg');
    expect(primaryDiet(['vegan', 'jain'])).toBe('veg');
    expect(primaryDiet(['jain'])).toBe('jain');
  });

  test('a saved profile: diets, or the single diet an older server sends', () => {
    expect(profileDiets({ diet: 'egg', diets: ['egg', 'veg'] })).toEqual(['veg', 'egg']);
    expect(profileDiets({ diet: 'vegan' })).toEqual(['vegan']);
    expect(profileDiets({ diet: null, diets: [] })).toEqual([]);
  });

  test('the shop shows what suits any picked diet', () => {
    const of = (diet: any) => ({ diet });
    expect(suitsDiet(['vegan', 'jain'], of('jain'))).toBe(true);
    expect(suitsDiet(['vegan', 'jain'], of('veg'))).toBe(false);
    expect(suitsDiet(['veg', 'egg'], of('egg'))).toBe(true);
    expect(suitsDiet(['veg', 'egg'], of('nonveg'))).toBe(false);
    expect(suitsDiet(['vegan', 'nonveg'], of(null))).toBe(true);
    expect(suitsDiet('veg', of('vegan'))).toBe(true);
  });
});
