import type { Diet } from '../theme/colors';
import { request } from './client';

/**
 * Orders (server docs/EASYECOM-ORDERS.md). The server prices every order
 * from the shop catalog, stores it and sends it to EasyEcom once the free
 * cancellation window has closed. Cash on delivery only for now.
 */

export type OrderItem = {
  productId: string;
  name: string;
  kind: 'meal' | 'grocery' | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  kcal: number | null;
  protein: number | null;
  diet: Diet | null;
  image: string | null;
};

export type OrderTotals = {
  itemTotal: number;
  discount: number;
  delivery: number;
  platform: number;
  gst: number;
  toPay: number;
};

export type Order = {
  id: string;
  /** e.g. CC261204K7QXM — also the order number in the shop's system. */
  orderNumber: string;
  status: 'placed' | 'cancelled';
  placedAt: string;
  /** Free cancellation in the app until then. */
  cancellableUntil: string;
  canCancel: boolean;
  /** By the server's clock; count down from when the answer arrived (phone clocks drift). */
  cancelSecondsLeft: number;
  cancelledAt: string | null;
  items: OrderItem[];
  totals: OrderTotals;
  couponCode: string | null;
  payment: { method: 'cod'; status: 'due_on_delivery' };
  instructions: string[];
  deliverTo: {
    label: string | null;
    flat: string | null;
    placeName: string | null;
    addressLine: string | null;
    landmark: string | null;
    city: string | null;
    pincode: string | null;
  };
  /** Whether the shop's system (EasyEcom) has it yet. */
  shopSync: 'pending' | 'synced' | 'failed' | 'skipped';
};

export type NewOrder = {
  items: { productId: string; quantity: number }[];
  addressId: string;
  paymentMethod: 'cod';
  couponCode?: string | null;
  instructions?: string[];
  /** The "To pay" on screen; the server refuses (PRICE_CHANGED) if its own differs. */
  expectedTotal: number;
  /** Made once per checkout, so a retried request can't place a second order. */
  clientOrderId: string;
};

/** POST /orders — 201 placed, or 200 with the order this clientOrderId already placed. */
export const placeOrder = (order: NewOrder) =>
  request<{ order: Order }>('POST', '/orders', {
    body: order,
    auth: true,
    silent: true, // the Place order button shows its own spinner
  });

/** GET /orders — newest first. */
export const listOrders = (opts: { silent?: boolean } = {}) =>
  request<{ orders: Order[] }>('GET', '/orders', { auth: true, ...opts });

/** GET /orders/:id */
export const getOrder = (id: string, opts: { silent?: boolean } = {}) =>
  request<{ order: Order }>('GET', `/orders/${encodeURIComponent(id)}`, {
    auth: true,
    ...opts,
  });

/** POST /orders/:id/cancel — only while order.canCancel (409 CANCEL_WINDOW_CLOSED after). */
export const cancelOrder = (id: string) =>
  request<{ order: Order }>(
    'POST',
    `/orders/${encodeURIComponent(id)}/cancel`,
    { auth: true, silent: true },
  );

/** A fresh id for one checkout attempt. */
export const newClientOrderId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
