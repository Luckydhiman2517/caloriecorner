/**
 * How many user-triggered API calls are in flight. The app shows the food
 * loader (components/FoodLoader → GlobalLoader) while it is above zero.
 *
 * api/client.ts counts every request except `silent` ones (background
 * refreshes and the "updates as you type" preview, which must not cover the
 * screen while the user types). A step made of several calls, such as asking
 * for a code (providers, then the request), is counted once with trackBusy().
 */

type Listener = (busy: boolean) => void;

let inFlight = 0;
const listeners = new Set<Listener>();

const emit = (busy: boolean) => listeners.forEach(l => l(busy));

export function beginBusy() {
  inFlight += 1;
  if (inFlight === 1) {
    emit(true);
  }
}

export function endBusy() {
  if (inFlight === 0) {
    return;
  }
  inFlight -= 1;
  if (inFlight === 0) {
    emit(false);
  }
}

/** Counts `work` as a user-triggered call while it runs. */
export async function trackBusy<T>(work: () => Promise<T>): Promise<T> {
  beginBusy();
  try {
    return await work();
  } finally {
    endBusy();
  }
}

export const isBusy = () => inFlight > 0;

export function subscribeBusy(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test hook. */
export function __resetBusyForTests() {
  inFlight = 0;
  listeners.clear();
}
