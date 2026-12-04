import type { CatalogProduct } from '../src/api/catalog';
import { computeTotals } from '../src/state/cart';
import { goalPicks, lightest, toProduct } from '../src/state/catalog';
import {
  SAMPLE_PRODUCTS,
  productById,
  setMenu,
  suitsDiet,
  type Product,
} from '../src/state/products';

/** A product as GET /catalog/products returns it. */
const server = (over: Partial<CatalogProduct> = {}): CatalogProduct => ({
  id: '101',
  sku: 'CC-PANEER',
  kind: 'meal',
  name: 'Paneer tikka millet bowl',
  description: 'Smoky paneer',
  brand: 'Calorie Corner',
  category: 'Bowls',
  diet: 'veg',
  kcal: 420,
  protein: 28,
  carbs: null,
  fat: null,
  fibre: null,
  serving: '350 g',
  nutritionBasis: null,
  price: 249,
  mrp: null,
  image: 'https://cdn.example/paneer.jpg',
  images: [],
  inStock: true,
  stock: 10,
  kitchen: 'Green Fork Kitchen',
  usp: 'Gluten-free',
  ingredients: ['Paneer'],
  allergens: [],
  prepMinutes: 25,
  updatedAt: null,
  ...over,
});

afterEach(() => setMenu([]));

describe('server product → app product', () => {
  it('keeps what the shop gave and leaves the rest unset', () => {
    const p = toProduct(server())!;
    expect(p).toMatchObject({
      id: '101',
      kind: 'meal',
      diet: 'veg',
      kcal: 420,
      protein: 28,
      price: 249,
      unit: 'kcal',
      meta: 'Green Fork Kitchen',
      image: { uri: 'https://cdn.example/paneer.jpg' },
      inStock: true,
    });
    expect(p.carbs).toBeUndefined();
    expect(p.mrp).toBeUndefined();
  });

  it('never guesses calories or diet', () => {
    const p = toProduct(server({ kcal: null, diet: null, protein: null }))!;
    expect(p.kcal).toBeNull();
    expect(p.diet).toBeNull();
    expect(p.protein).toBeUndefined();
  });

  it('labels a grocery by its nutrition basis', () => {
    const p = toProduct(
      server({ kind: 'grocery', nutritionBasis: 'per 100 g', serving: '400 g', kitchen: null }),
    )!;
    expect(p.unit).toBe('kcal/100 g');
    expect(p.meta).toBe('400 g · Calorie Corner');
  });

  it('drops products without a price', () => {
    expect(toProduct(server({ price: null }))).toBeNull();
    expect(toProduct(server({ price: 0 }))).toBeNull();
  });
});

describe('diet filter', () => {
  const of = (diet: Product['diet']) => ({ diet });

  it('shows veg eaters only veg, vegan and Jain food', () => {
    expect(suitsDiet('veg', of('veg'))).toBe(true);
    expect(suitsDiet('veg', of('jain'))).toBe(true);
    expect(suitsDiet('veg', of('egg'))).toBe(false);
    expect(suitsDiet('veg', of('nonveg'))).toBe(false);
  });

  it('adds egg for egg eaters', () => {
    expect(suitsDiet('egg', of('egg'))).toBe(true);
    expect(suitsDiet('egg', of('nonveg'))).toBe(false);
  });

  it('shows food of unknown diet only to non-veg eaters', () => {
    expect(suitsDiet('nonveg', of(null))).toBe(true);
    expect(suitsDiet('veg', of(null))).toBe(false);
    expect(suitsDiet('egg', of(null))).toBe(false);
    expect(suitsDiet('vegan', of(null))).toBe(false);
  });
});

describe('picks', () => {
  const list = [
    toProduct(server({ id: 'a', kcal: 500, protein: 20 }))!, // 0.04 g/kcal
    toProduct(server({ id: 'b', kcal: 260, protein: 24 }))!, // 0.09
    toProduct(server({ id: 'c', kcal: null, protein: 30 }))!, // unknown
    toProduct(server({ id: 'd', kcal: 180, protein: 11, inStock: false }))!,
  ];

  it('ranks by protein for the calories, unknown last, sold out never', () => {
    expect(goalPicks(list, 4).map(p => p.id)).toEqual(['b', 'a', 'c']);
  });

  it('finds the lightest in-stock items with known calories', () => {
    expect(lightest(list, 2).map(p => p.id)).toEqual(['b', 'a']);
  });
});

describe('cart with the live menu', () => {
  it('finds live products by id, and sample ids still resolve', () => {
    setMenu([toProduct(server({ id: '555' }))!]);
    expect(productById('555')?.name).toBe('Paneer tikka millet bowl');
    expect(productById('omelette')?.name).toBe(
      SAMPLE_PRODUCTS.find(p => p.id === 'omelette')?.name,
    );
    expect(productById('gone')).toBeUndefined();
  });

  it('leaves meals without calories out of the day total and counts them', () => {
    setMenu([
      toProduct(server({ id: 'x', kcal: 400, protein: 30, price: 200 }))!,
      toProduct(server({ id: 'y', kcal: null, protein: null, price: 150 }))!,
    ]);
    const t = computeTotals({ x: 1, y: 2 }, {}, null);
    expect(t.items).toBe(3);
    expect(t.itemTotal).toBe(500);
    expect(t.mealKcal).toBe(400);
    expect(t.unknownKcalMeals).toBe(2);
    expect(t.protein).toBe(30);
  });

  it('drops a product that is no longer on the menu', () => {
    setMenu([toProduct(server({ id: 'x' }))!]);
    const t = computeTotals({ x: 1, removed: 3 }, {}, null);
    expect(t.items).toBe(1);
  });
});
