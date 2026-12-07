import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import {
  listWholeCatalog,
  type CatalogProduct,
} from '../api/catalog';
import { ApiError, errorMessage } from '../api/errors';
import { useDiet } from './diet';
import {
  SAMPLE_PRODUCTS,
  currentMenu,
  setMenu,
  suitsDiet,
  type Product,
} from './products';

/**
 * The shop's menu. Loads every product from the server's catalog (EasyEcom)
 * once, then again when the app comes back after a while.
 *
 * - live:   the server's catalog.
 * - sample: the server's shop isn't connected yet (503
 *   CATALOG_NOT_CONFIGURED, or a server without the catalog): the design's
 *   sample menu, so the app still works end to end.
 * While loading or after a failure with nothing loaded, `products` is empty
 * and `status` says why.
 */

export type CatalogSource = 'live' | 'sample';
export type CatalogStatus = 'loading' | 'ready' | 'error';

type CatalogValue = {
  /** The menu in use (every diet). Screens usually want useShop(). */
  products: Product[];
  source: CatalogSource;
  status: CatalogStatus;
  /** What went wrong, for the "Try again" notice. */
  error: string | null;
  /** Bumped whenever the menu changes. */
  version: number;
  reload: () => void;
};

/** Read again when the app returns after this long. */
const REFRESH_AFTER_MS = 5 * 60 * 1000;

/** Server answers that mean "no shop connected": use the sample menu. */
const NOT_CONNECTED = ['CATALOG_NOT_CONFIGURED', 'NOT_FOUND', 'ROUTE_NOT_FOUND'];

/* ───────────── Server product → app product ───────────── */

/** "per 100 g" → "kcal/100 g" (groceries); meals are per item: "kcal". */
function unitFor(kind: Product['kind'], basis: string | null): string {
  if (kind === 'meal' || !basis) {
    return 'kcal';
  }
  const b = basis.trim().replace(/^per\s+/i, '');
  return b ? `kcal/${b}` : 'kcal';
}

const orUndefined = <T,>(v: T | null): T | undefined => (v == null ? undefined : v);

/** null when the product can't be sold here (no price). */
export function toProduct(c: CatalogProduct): Product | null {
  if (c.price == null || !(c.price > 0)) {
    return null;
  }
  const meta =
    c.kind === 'meal'
      ? c.kitchen ?? c.brand ?? ''
      : [c.serving, c.brand].filter(Boolean).join(' · ');
  return {
    id: c.id,
    sku: orUndefined(c.sku),
    kind: c.kind,
    name: c.name,
    diet: c.diet,
    image: c.image ? { uri: c.image } : undefined,
    photoLabel: c.name,
    meta,
    kitchen: orUndefined(c.kitchen),
    kcal: c.kcal,
    unit: unitFor(c.kind, c.nutritionBasis),
    price: c.price,
    protein: orUndefined(c.protein),
    usp: orUndefined(c.usp),
    description: orUndefined(c.description),
    category: orUndefined(c.category),
    brand: orUndefined(c.brand),
    carbs: orUndefined(c.carbs),
    fat: orUndefined(c.fat),
    fibre: orUndefined(c.fibre),
    serving: orUndefined(c.serving),
    nutritionBasis: orUndefined(c.nutritionBasis),
    mrp: orUndefined(c.mrp),
    inStock: c.inStock,
    ingredients: c.ingredients,
    allergens: c.allergens,
    prepMinutes: orUndefined(c.prepMinutes),
  };
}

/* ───────────── Store ───────────── */

const CatalogContext = createContext<CatalogValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<CatalogValue, 'reload'>>({
    products: [],
    source: 'live',
    status: 'loading',
    error: null,
    version: 0,
  });
  const loadedAt = useRef(0);
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (loading.current) {
      return;
    }
    loading.current = true;
    setState(s => (s.products.length ? s : { ...s, status: 'loading', error: null }));
    try {
      const page = await listWholeCatalog();
      const products = page.products
        .map(toProduct)
        .filter((p): p is Product => !!p);
      setMenu(products);
      loadedAt.current = Date.now();
      setState(s => ({
        products,
        source: 'live',
        status: 'ready',
        error: null,
        version: s.version + 1,
      }));
    } catch (e) {
      if (e instanceof ApiError && NOT_CONNECTED.includes(e.code)) {
        setMenu(SAMPLE_PRODUCTS);
        loadedAt.current = Date.now();
        setState(s => ({
          products: SAMPLE_PRODUCTS,
          source: 'sample',
          status: 'ready',
          error: null,
          version: s.version + 1,
        }));
      } else {
        // Keep a menu we already have; otherwise say what went wrong.
        setState(s =>
          s.products.length
            ? s
            : { ...s, status: 'error', error: errorMessage(e) },
        );
      }
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active' && Date.now() - loadedAt.current > REFRESH_AFTER_MS) {
        load();
      }
    });
    return () => sub.remove();
  }, [load]);

  const value = useMemo<CatalogValue>(() => ({ ...state, reload: load }), [state, load]);
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

/** Outside a provider (tests, design boards): the sample menu. */
const FALLBACK: CatalogValue = {
  products: currentMenu(),
  source: 'sample',
  status: 'ready',
  error: null,
  version: 0,
  reload: () => {},
};

export function useCatalog(): CatalogValue {
  return useContext(CatalogContext) ?? FALLBACK;
}

/**
 * The menu for the user's diets (07.2 diet pill): veg sees veg, vegan and
 * Jain dishes; egg adds egg; non-veg sees everything, including products
 * whose diet the shop hasn't given. Several diets: what suits any of them.
 * Pack sizes of one product show once.
 */
export function useShop() {
  const catalog = useCatalog();
  const { diets } = useDiet();
  return useMemo(() => {
    const products = catalog.products.filter(p => !p.packOf && suitsDiet(diets, p));
    return {
      ...catalog,
      diets,
      products,
      meals: products.filter(p => p.kind === 'meal'),
      groceries: products.filter(p => p.kind === 'grocery'),
    };
  }, [catalog, diets]);
}

/* ───────────── Picks ───────────── */

/** Protein per kcal, for "Picked for your goal"; unknown → -1 (last). */
const proteinPerKcal = (p: Product) =>
  p.kcal && p.protein != null ? p.protein / p.kcal : -1;

/**
 * "Picked for your goal": in stock, calories known first, the most protein
 * for the calories first.
 */
export function goalPicks(list: Product[], count: number): Product[] {
  return [...list]
    .filter(p => p.inStock !== false)
    .sort((a, b) => proteinPerKcal(b) - proteinPerKcal(a))
    .slice(0, count);
}

/** The lightest in-stock products with known calories, lightest first. */
export function lightest(list: Product[], count: number): Product[] {
  return list
    .filter(p => p.inStock !== false && p.kcal != null)
    .sort((a, b) => (a.kcal ?? 0) - (b.kcal ?? 0))
    .slice(0, count);
}
