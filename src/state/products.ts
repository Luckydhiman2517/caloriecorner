import type { ImageSourcePropType } from 'react-native';
import { images } from '../assets/images';
import type { Diet } from '../theme/colors';

/**
 * Shop products. The live menu comes from the server's catalog
 * (GET /catalog/products, read from EasyEcom) through CatalogProvider;
 * SAMPLE_PRODUCTS is the design's sample menu, used while the server's
 * shop isn't connected yet and by the design-state boards.
 *
 * Nothing is guessed: a live product without calories has `kcal: null`
 * and one without a diet has `diet: null` (shown only to non-veg eaters).
 */

/** Diet mark of a product (07.2): egg dishes get the Egg mark. */
export type { Diet };

type PortionValues = { kcal: number; price: number; protein: number };

/** A product id: EasyEcom's id for live products, a short name for samples. */
export type ProductId = string;

export type Product = {
  id: ProductId;
  kind: 'meal' | 'grocery';
  name: string;
  /** null: the shop hasn't said (never shown under a veg or egg diet). */
  diet: Diet | null;
  image?: ImageSourcePropType;
  photoLabel: string;
  /** Kitchen (meals) or brand line shown under the name. */
  meta: string;
  kitchen?: string;
  /**
   * Meals: kcal per item. Groceries: kcal per their `unit` basis (per 100 g,
   * per egg). null: the shop hasn't given the calories.
   */
  kcal: number | null;
  unit?: string;
  price: number;
  /** g protein. Meals: per item. Groceries: per the `unit` basis (per 100 g, per egg). */
  protein?: number;
  /** The card's one USP chip (07.5): two to three words, never protein. */
  usp?: string;
  /** Shows the "Edit" portion link (→ Meal). */
  editable?: boolean;
  /** Lighter portion offered by "Swap & save" (Meal screen: Light). */
  light?: PortionValues;
  /** Name used in the Swap & save card, e.g. "paneer bowl". */
  shortName?: string;

  /* Detail screens (Meal, Item). All optional. */
  sku?: string;
  description?: string;
  /** Menu section (meals) or aisle (groceries), e.g. "Bowls". */
  category?: string;
  brand?: string;
  carbs?: number;
  fat?: number;
  fibre?: number;
  /** e.g. "350 g", "1 bowl". */
  serving?: string;
  /** What kcal and macros are for, e.g. "per 100 g", "per bowl". */
  nutritionBasis?: string;
  /** Printed price when it's higher than `price`. */
  mrp?: number;
  /** false: sold out right now. */
  inStock?: boolean;
  ingredients?: string[];
  allergens?: string[];
  prepMinutes?: number;
  /** Another pack size of this product (listed once, picked on Item). */
  packOf?: ProductId;
};

/* ───────────── Diet ───────────── */

/** Product diets each diet eats. Unknown (null) only suits non-veg. */
const SUITS: Record<Diet, (Diet | null)[]> = {
  veg: ['veg', 'vegan', 'jain'],
  egg: ['veg', 'vegan', 'jain', 'egg'],
  nonveg: ['veg', 'vegan', 'jain', 'egg', 'nonveg', null],
  vegan: ['vegan'],
  jain: ['jain'],
};

/**
 * True when someone eating `diet` can be shown `product`. With several
 * diets ("Veg + Egg"), anything that suits one of them.
 */
export const suitsDiet = (
  diet: Diet | readonly Diet[],
  product: Pick<Product, 'diet'>,
) =>
  (typeof diet === 'string' ? [diet] : diet).some(d =>
    SUITS[d].includes(product.diet),
  );

/* ───────────── The menu in use ───────────── */

let menu: Product[] = [];
let byId = new Map<string, Product>();
let sampleById: Map<string, Product> | null = null;

/** CatalogProvider sets the menu it loaded (live or the sample). */
export function setMenu(products: Product[]) {
  menu = products;
  byId = new Map(products.map(p => [p.id, p]));
}

/** The menu in use: the live catalog once loaded, else the sample menu. */
export const currentMenu = () => (menu.length ? menu : SAMPLE_PRODUCTS);

/**
 * A product by id from the menu in use. Sample ids still resolve when the
 * live menu is on, so the design-state boards keep working.
 */
export function productById(id: string): Product | undefined {
  const live = byId.get(id);
  if (live) {
    return live;
  }
  sampleById ??= new Map(SAMPLE_PRODUCTS.map(p => [p.id, p]));
  return sampleById.get(id);
}

/* ───────────── Sample menu (the design's data) ───────────── */

export const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'paneer',
    category: 'Bowls',
    kind: 'meal',
    name: 'Paneer tikka millet bowl',
    diet: 'veg',
    photoLabel: 'Paneer tikka millet bowl, photo coming soon',
    meta: 'Green Fork Kitchen',
    kitchen: 'Green Fork Kitchen',
    kcal: 420,
    price: 249,
    protein: 28,
    editable: true,
    light: { kcal: 330, price: 229, protein: 24 },
    shortName: 'paneer bowl',
    description: 'Smoky paneer, foxtail millet, mint chutney.',
    carbs: 38,
    fat: 17,
    fibre: 7,
    nutritionBasis: 'per bowl',
    ingredients: ['Foxtail millet', 'Paneer', 'Bell peppers', 'Mint chutney', 'Mustard oil'],
    allergens: ['dairy'],
    prepMinutes: 25,
    usp: 'Gluten-free',
  },
  {
    id: 'omelette',
    category: 'Breakfast',
    kind: 'meal',
    name: 'Egg white veggie omelette',
    diet: 'egg',
    image: images.eggsThumb,
    photoLabel: 'Egg white veggie omelette',
    meta: 'Protein Pot · Contains egg',
    kitchen: 'Protein Pot',
    kcal: 260,
    price: 179,
    protein: 24,
    usp: 'Low fat',
  },
  {
    id: 'chaat',
    category: 'Snacks',
    kind: 'meal',
    name: 'Moong sprout chaat',
    diet: 'veg',
    image: images.moongSproutsThumb,
    photoLabel: 'Moong sprout chaat',
    meta: 'Millet Mama',
    kitchen: 'Millet Mama',
    kcal: 180,
    price: 149,
    protein: 11,
    usp: 'Lightest',
  },
  {
    id: 'berryBowl',
    category: 'Bowls',
    kind: 'meal',
    name: 'Berry muesli yogurt bowl',
    diet: 'veg',
    image: images.berryMuesliBowl,
    photoLabel: 'Berry muesli yogurt bowl',
    meta: 'Green Fork Kitchen',
    kitchen: 'Green Fork Kitchen',
    kcal: 340,
    price: 199,
    protein: 14,
    usp: 'No added sugar',
  },
  {
    id: 'hummusBowl',
    category: 'Bowls',
    kind: 'meal',
    name: 'Roasted veg hummus bowl',
    diet: 'veg',
    photoLabel: 'Roasted veg hummus bowl, photo coming soon',
    meta: 'Green Fork Kitchen',
    kitchen: 'Green Fork Kitchen',
    kcal: 390,
    price: 229,
    protein: 13,
    usp: 'High fibre',
  },
  {
    id: 'upma',
    category: 'Breakfast',
    kind: 'meal',
    name: 'Masala oats upma',
    diet: 'veg',
    photoLabel: 'Masala oats upma, photo coming soon',
    meta: 'Green Fork Kitchen',
    kitchen: 'Green Fork Kitchen',
    kcal: 280,
    price: 149,
    protein: 8,
    usp: 'Whole grains',
  },
  {
    id: 'pancakes',
    category: 'Breakfast',
    kind: 'meal',
    name: 'Ragi banana pancakes',
    diet: 'veg',
    photoLabel: 'Ragi banana pancakes, photo coming soon',
    meta: 'Green Fork Kitchen',
    kitchen: 'Green Fork Kitchen',
    kcal: 330,
    price: 189,
    protein: 9,
    usp: 'No refined sugar',
  },
  {
    id: 'khichdi',
    category: 'Bowls',
    kind: 'meal',
    name: 'Light dal khichdi',
    diet: 'veg',
    photoLabel: 'Light dal khichdi, photo coming soon',
    meta: 'Millet Mama',
    kitchen: 'Millet Mama',
    kcal: 310,
    price: 169,
    protein: 12,
    usp: 'High fibre',
  },
  {
    id: 'eggWrap',
    category: 'Wraps',
    kind: 'meal',
    name: 'Masala egg bhurji wrap',
    diet: 'egg',
    image: images.eggsThumb,
    photoLabel: 'Masala egg bhurji wrap',
    meta: 'Protein Pot',
    kitchen: 'Protein Pot',
    kcal: 380,
    price: 209,
    protein: 26,
    usp: 'Whole wheat',
  },
  {
    id: 'rajmaBowl',
    category: 'Bowls',
    kind: 'meal',
    name: 'Rajma quinoa bowl',
    diet: 'veg',
    photoLabel: 'Rajma quinoa bowl, photo coming soon',
    meta: 'Green Fork Kitchen',
    kitchen: 'Green Fork Kitchen',
    kcal: 450,
    price: 229,
    protein: 19,
    usp: 'High fibre',
  },
  {
    id: 'yogurt',
    category: 'Dairy',
    kind: 'grocery',
    name: 'Unsweetened Greek yogurt',
    diet: 'veg',
    image: images.greekYogurtThumb,
    photoLabel: 'Unsweetened Greek yogurt',
    meta: '400 g · 380 kcal pack',
    kcal: 95,
    unit: 'kcal/100 g',
    price: 180,
    protein: 9,
    usp: 'Probiotic',
  },
  {
    id: 'eggs',
    category: 'Eggs',
    kind: 'grocery',
    name: 'Pasture-raised eggs',
    diet: 'egg',
    image: images.eggsCarton,
    photoLabel: 'Pasture-raised eggs',
    meta: '6 pcs · 420 kcal pack',
    kcal: 70,
    unit: 'kcal/egg',
    price: 120,
    protein: 6,
    usp: 'Farm fresh',
  },
  {
    id: 'sprouts',
    category: 'Fresh produce',
    kind: 'grocery',
    name: 'Fresh moong sprouts',
    diet: 'veg',
    image: images.moongSproutsThumb,
    photoLabel: 'Fresh moong sprouts',
    meta: '200 g · 120 kcal pack',
    kcal: 60,
    unit: 'kcal/100 g',
    price: 45,
    protein: 5,
    usp: 'High fibre',
  },
  {
    id: 'muesli',
    category: 'Breakfast cereals',
    kind: 'grocery',
    name: 'No-added-sugar muesli',
    diet: 'veg',
    image: images.muesliBowlHero,
    photoLabel: 'No-added-sugar muesli',
    meta: '400 g · 1,520 kcal pack',
    kcal: 152,
    unit: 'kcal/serving',
    price: 349,
    protein: 4,
    usp: 'High fibre',
  },
  {
    id: 'muesli750',
    category: 'Breakfast cereals',
    packOf: 'muesli',
    kind: 'grocery',
    name: 'No-added-sugar muesli',
    diet: 'veg',
    image: images.muesliBowlHero,
    photoLabel: 'No-added-sugar muesli',
    meta: '750 g · 2,850 kcal pack',
    kcal: 152,
    unit: 'kcal/serving',
    price: 599,
    protein: 4,
    usp: 'High fibre',
  },
  {
    id: 'muesli1kg',
    category: 'Breakfast cereals',
    packOf: 'muesli',
    kind: 'grocery',
    name: 'No-added-sugar muesli',
    diet: 'veg',
    image: images.muesliBowlHero,
    photoLabel: 'No-added-sugar muesli',
    meta: '1 kg · 3,800 kcal pack',
    kcal: 152,
    unit: 'kcal/serving',
    price: 749,
    protein: 4,
    usp: 'High fibre',
  },
  {
    id: 'blueberries',
    category: 'Fresh produce',
    kind: 'grocery',
    name: 'Blueberries',
    diet: 'veg',
    image: images.blueberriesThumb,
    photoLabel: 'Blueberries',
    meta: '125 g · 71 kcal pack',
    kcal: 57,
    unit: 'kcal/100 g',
    price: 299,
    protein: 0.7,
    usp: 'Lightest',
  },
];
