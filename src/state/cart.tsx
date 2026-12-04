import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useCatalog } from './catalog';
import { macrosFor, useGoal } from './goal';
import { productById, type Product } from './products';

export {
  SAMPLE_PRODUCTS,
  SAMPLE_PRODUCTS as PRODUCTS,
  productById,
  suitsDiet,
  type Diet,
  type Product,
  type ProductId,
} from './products';

/**
 * Cart state shared by Cart, Checkout, Tracking and the shop cart bars.
 * Products come from the catalog (./products, ./catalog); fees and coupons
 * are still the design's sample values. Every total on screen is derived
 * here so they always agree.
 */

// Today, from the user's goal (Lose weight · 1,600 kcal, 120 g protein).
// The live target comes from the goal store; these are the design's defaults.
export const DAY_TARGET = 1600;
export const DAY_EATEN = 580;
export const PROTEIN_TARGET = 120;

export const DELIVERY_FEE = 25;
export const PLATFORM_FEE = 9;
/** "GST & charges": 5% of the item total after any coupon, rounded up. */
const GST_RATE = 0.05;
// The server prices orders with these same rules (calories_corner_backend
// src/modules/orders/order.pricing.js) and refuses a checkout whose total
// differs (PRICE_CHANGED). Change both together.

/** Rupees to the paisa, without floating-point dust (as the server does). */
const money = (n: number) => Math.round(n * 100) / 100;

export type Coupon = {
  code: string;
  title: string;
  detail: string;
  /** Item total needed to use the code. */
  minOrder: number;
  percentOff?: number;
  maxOff?: number;
  flatOff?: number;
  freeDelivery?: boolean;
};

export const COUPONS: Coupon[] = [
  {
    code: 'FIT50',
    title: '50% off up to ₹100',
    detail: 'On orders above ₹399',
    minOrder: 399,
    percentOff: 50,
    maxOff: 100,
  },
  {
    code: 'FIRST75',
    title: 'Flat ₹75 off',
    detail: 'On your first order above ₹299',
    minOrder: 299,
    flatOff: 75,
  },
  {
    code: 'FREEDEL',
    title: 'Free delivery',
    detail: 'On orders above ₹499',
    minOrder: 499,
    freeDelivery: true,
  },
];

/* ───────────── formatting ───────────── */

/** Indian digit grouping: 1520 → "1,520", 152000 → "1,52,000". */
export function groupDigits(n: number): string {
  const [whole, frac] = String(Math.abs(Math.round(n * 100) / 100)).split('.');
  const last3 = whole.slice(-3);
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = rest ? `${rest},${last3}` : last3;
  return `${n < 0 ? '-' : ''}${grouped}${frac ? `.${frac}` : ''}`;
}

export const inr = (n: number) => `₹${groupDigits(n)}`;

export const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/* ───────────── totals ───────────── */

export type CartLine = {
  product: Product;
  qty: number;
  /** True when "Swap & save" switched it to the Light portion. */
  isLight: boolean;
  /** 0 when the shop hasn't given the calories (see kcalKnown). */
  kcal: number;
  kcalKnown: boolean;
  price: number;
  protein: number;
};

export type Totals = {
  lines: CartLine[];
  meals: CartLine[];
  groceries: CartLine[];
  mealUnits: number;
  groceryUnits: number;
  items: number;
  kitchens: number;
  /** kcal counted toward today (meals only). */
  mealKcal: number;
  /** Meals in the cart whose calories the shop hasn't given (not in mealKcal). */
  unknownKcalMeals: number;
  protein: number;
  itemTotal: number;
  coupon: Coupon | null;
  /** Rupees still needed before the applied coupon works (0 = it works). */
  couponShortfall: number;
  discount: number;
  delivery: number;
  platform: number;
  gst: number;
  toPay: number;
  /** Today's calorie target (the user's goal). */
  dayTarget: number;
  /** Today's protein target, from the same 30% split. */
  proteinTarget: number;
  /** % of today's target this order adds. */
  dayPct: number;
  /** kcal left today after this order; negative when over. */
  dayLeft: number;
  /** Eaten today + this order's meals (the day ring: 580 + 680 = 1,260). */
  dayTotal: number;
  /** dayTotal as a % of today's target (79%); can pass 100. */
  dayTotalPct: number;
  proteinPct: number;
};

export function couponDiscount(c: Coupon, itemTotal: number): number {
  if (c.flatOff) {
    return Math.min(c.flatOff, itemTotal);
  }
  if (c.percentOff) {
    const off = Math.floor((itemTotal * c.percentOff) / 100);
    return c.maxOff ? Math.min(c.maxOff, off) : off;
  }
  return 0;
}

export function computeTotals(
  qty: Record<string, number>,
  light: Record<string, boolean>,
  couponCode: string | null,
  dayTarget: number = DAY_TARGET,
): Totals {
  // In the order they were added. A product no longer on the menu drops out.
  const lines: CartLine[] = Object.keys(qty)
    .filter(id => (qty[id] ?? 0) > 0)
    .map(id => productById(id))
    .filter((p): p is Product => !!p)
    .map(product => {
      const isLight = !!(light[product.id] && product.light);
      const v = isLight && product.light ? product.light : product;
      return {
        product,
        qty: qty[product.id],
        isLight,
        kcal: v.kcal ?? 0,
        kcalKnown: v.kcal != null,
        price: v.price,
        protein: v.protein ?? 0,
      };
    });
  const meals = lines.filter(l => l.product.kind === 'meal');
  const groceries = lines.filter(l => l.product.kind === 'grocery');
  const sum = (ls: CartLine[], f: (l: CartLine) => number) =>
    ls.reduce((t, l) => t + f(l), 0);

  const mealUnits = sum(meals, l => l.qty);
  const groceryUnits = sum(groceries, l => l.qty);
  const items = mealUnits + groceryUnits;
  const mealKcal = sum(meals, l => l.qty * l.kcal);
  const unknownKcalMeals = sum(meals, l => (l.kcalKnown ? 0 : l.qty));
  const protein = sum(meals, l => l.qty * l.protein);
  const itemTotal = money(sum(lines, l => l.qty * l.price));
  const proteinTarget = macrosFor(dayTarget).protein;

  const coupon = COUPONS.find(c => c.code === couponCode) ?? null;
  const couponShortfall = coupon ? Math.max(0, coupon.minOrder - itemTotal) : 0;
  const couponOn = !!coupon && couponShortfall === 0 && items > 0;
  const discount = couponOn && coupon ? couponDiscount(coupon, itemTotal) : 0;
  const delivery = couponOn && coupon?.freeDelivery ? 0 : DELIVERY_FEE;
  const gst = Math.ceil(money((itemTotal - discount) * GST_RATE));
  const toPay = items
    ? money(itemTotal - discount + delivery + PLATFORM_FEE + gst)
    : 0;

  return {
    lines,
    meals,
    groceries,
    mealUnits,
    groceryUnits,
    items,
    kitchens: new Set(meals.map(l => l.product.kitchen)).size,
    mealKcal,
    unknownKcalMeals,
    protein,
    itemTotal,
    coupon,
    couponShortfall,
    discount,
    delivery,
    platform: PLATFORM_FEE,
    gst,
    toPay,
    dayTarget,
    proteinTarget,
    dayPct: Math.round((mealKcal / dayTarget) * 100),
    dayLeft: dayTarget - DAY_EATEN - mealKcal,
    dayTotal: DAY_EATEN + mealKcal,
    dayTotalPct: Math.round(((DAY_EATEN + mealKcal) / dayTarget) * 100),
    proteinPct: Math.round((protein / proteinTarget) * 100),
  };
}

/** What the day ring needs: today's target and how far this order takes it. */
export type DayNumbers = Pick<
  Totals,
  'mealKcal' | 'dayTarget' | 'dayTotal' | 'dayTotalPct'
>;

/** Day ring numbers for an order's meal calories (e.g. a placed order). */
export function dayNumbers(mealKcal: number, dayTarget: number): DayNumbers {
  return {
    mealKcal,
    dayTarget,
    dayTotal: DAY_EATEN + mealKcal,
    dayTotalPct: Math.round(((DAY_EATEN + mealKcal) / dayTarget) * 100),
  };
}

/** "2 meals · 680 kcal + 1 grocery" */
export function orderSummary(t: Totals): string {
  const parts: string[] = [];
  if (t.mealUnits) {
    parts.push(
      `${plural(t.mealUnits, 'meal', 'meals')} · ${groupDigits(
        t.mealKcal,
      )} kcal`,
    );
  }
  if (t.groceryUnits) {
    parts.push(plural(t.groceryUnits, 'grocery', 'groceries'));
  }
  return parts.join(' + ') || 'Nothing added yet';
}

/* ───────────── store ───────────── */

type CartContextValue = Totals & {
  qtyOf: (id: string) => number;
  setQty: (id: string, qty: number) => void;
  add: (id: string) => void;
  setLight: (id: string, on: boolean) => void;
  /** Returns an error message, or null when the code was applied. */
  applyCoupon: (code: string) => string | null;
  removeCoupon: () => void;
  /** Empty the cart (after the order is placed). */
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

/** The cart starts empty. */
const INITIAL_QTY: Record<string, number> = {};

export function CartProvider({ children }: { children: ReactNode }) {
  const [qty, setQtyState] = useState(INITIAL_QTY);
  const [light, setLightState] = useState<Record<string, boolean>>({});
  const [couponCode, setCouponCode] = useState<string | null>(null);
  const { target } = useGoal();
  // Recount when the menu loads or refreshes (prices, names, stock).
  const { version } = useCatalog();

  const totals = useMemo(
    () => computeTotals(qty, light, couponCode, target),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qty, light, couponCode, target, version],
  );

  const setQty = useCallback((id: string, q: number) => {
    setQtyState(prev => ({ ...prev, [id]: Math.max(0, Math.min(20, q)) }));
  }, []);
  const add = useCallback((id: string) => {
    setQtyState(prev => ({ ...prev, [id]: Math.min(20, (prev[id] ?? 0) + 1) }));
  }, []);
  const setLight = useCallback((id: string, on: boolean) => {
    setLightState(prev => ({ ...prev, [id]: on }));
  }, []);

  const applyCoupon = useCallback(
    (raw: string) => {
      const code = raw.replace(/\s/g, '').toUpperCase();
      const c = COUPONS.find(x => x.code === code);
      if (!c) {
        return 'That code isn’t valid. Check it and try again.';
      }
      const short = c.minOrder - totals.itemTotal;
      if (short > 0) {
        return `Add ${inr(short)} more to use ${c.code}`;
      }
      setCouponCode(c.code);
      return null;
    },
    [totals.itemTotal],
  );
  const removeCoupon = useCallback(() => setCouponCode(null), []);
  const clear = useCallback(() => {
    setQtyState({});
    setLightState({});
    setCouponCode(null);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      ...totals,
      qtyOf: (id: string) => qty[id] ?? 0,
      setQty,
      add,
      setLight,
      applyCoupon,
      removeCoupon,
      clear,
    }),
    [totals, qty, setQty, add, setLight, applyCoupon, removeCoupon, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside <CartProvider>');
  }
  return ctx;
}
