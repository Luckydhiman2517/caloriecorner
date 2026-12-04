import type { Diet } from '../theme/colors';
import { request } from './client';

/**
 * The shop catalog: the server reads EasyEcom's product master and keeps a
 * copy (GET /catalog/products, public, no sign-in). See the server's
 * docs/EASYECOM-CATALOG.md for the fields. null = not set in EasyEcom.
 */
export type CatalogProduct = {
  id: string;
  sku: string | null;
  kind: 'meal' | 'grocery';
  name: string;
  description: string | null;
  brand: string | null;
  category: string | null;
  diet: Diet | null;
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fibre: number | null;
  serving: string | null;
  nutritionBasis: string | null;
  price: number | null;
  mrp: number | null;
  image: string | null;
  images: string[];
  inStock: boolean;
  stock: number | null;
  kitchen: string | null;
  usp: string | null;
  ingredients: string[];
  allergens: string[];
  prepMinutes: number | null;
  updatedAt: string | null;
};

export type CatalogQuery = {
  kind?: 'meal' | 'grocery';
  diet?: Diet;
  category?: string;
  q?: string;
  minKcal?: number;
  maxKcal?: number;
  minProtein?: number;
  inStock?: boolean;
  sort?: 'kcal' | 'protein' | 'price' | 'name' | 'proteinPerKcal';
  order?: 'asc' | 'desc';
  /** At most 200. */
  limit?: number;
  offset?: number;
};

export type CatalogPage = {
  products: CatalogProduct[];
  total: number;
  limit: number;
  offset: number;
  updatedAt: string | null;
};

const query = (q: CatalogQuery) =>
  Object.entries(q)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');

/** One page of products. Runs in the background (no food loader). */
export const listCatalog = (q: CatalogQuery = {}) =>
  request<CatalogPage>('GET', `/catalog/products?${query(q)}`, { silent: true });

/** Most pages read for one menu (200 each): 2,000 products. */
const MAX_PAGES = 10;

/** Every product in the shop (all pages), in the server's order. */
export async function listWholeCatalog(): Promise<CatalogPage> {
  const first = await listCatalog({ limit: 200 });
  const products = [...first.products];
  let page = 1;
  while (products.length < first.total && page < MAX_PAGES) {
    const next = await listCatalog({ limit: 200, offset: products.length });
    if (!next.products.length) {
      break;
    }
    products.push(...next.products);
    page += 1;
  }
  return { ...first, products, offset: 0, limit: products.length };
}

/** One product by id or SKU (404 PRODUCT_NOT_FOUND when it's gone). */
export const getCatalogProduct = (id: string) =>
  request<{ product: CatalogProduct }>(
    'GET',
    `/catalog/products/${encodeURIComponent(id)}`,
    { silent: true },
  ).then(r => r.product);
