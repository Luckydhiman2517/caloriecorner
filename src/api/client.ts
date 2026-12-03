import { tokenStore } from '../auth/tokenStore';
import { getConfig } from '../config/env';
import { trackBusy } from './busy';
import { ApiError, SESSION_ENDED_CODES } from './errors';
import type { Tokens } from './types';

/**
 * The one way the app talks to the API.
 *
 * - JSON envelope: `{ success: true, data }` → data; anything else → ApiError.
 * - `X-Client-Type: mobile`, so tokens come back in the body (no cookies).
 * - Access token in memory only; refresh token in the Keychain (tokenStore).
 * - Refresh is single-flight: refresh tokens rotate on every use and reusing
 *   one revokes the session, so concurrent 401s share one refresh call, and
 *   the rotated token is saved before it is used.
 * - Never logs tokens, codes or request bodies.
 */

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export type RequestOptions = {
  body?: unknown;
  /** Send the bearer token (refreshing it first if it is about to expire). */
  auth?: boolean;
  timeoutMs?: number;
  /**
   * Don't show the food loader: background calls (refresh on focus, the
   * "updates as you type" preview) must not cover the screen.
   */
  silent?: boolean;
};

const NETWORK = "Can't reach Calorie Corner. Check your connection.";
const SERVER_UNREACHABLE =
  "Calorie Corner's server isn't answering right now. Try again in a moment.";

let accessToken: string | null = null;
/** Bumped whenever the session starts or ends, so stale refreshes are dropped. */
let generation = 0;
let refreshing: Promise<boolean> | null = null;
let sessionEndedListener: ((code: string) => void) | null = null;

/** Called once when the server says this device is no longer signed in. */
export function onSessionEnded(listener: (code: string) => void) {
  sessionEndedListener = listener;
  return () => {
    if (sessionEndedListener === listener) {
      sessionEndedListener = null;
    }
  };
}

/** After a successful login: keep the refresh token safe, the access token in memory. */
export async function startSession(
  tokens: Pick<Tokens, 'accessToken' | 'refreshToken'>,
) {
  generation += 1;
  refreshing = null;
  await tokenStore.set(tokens.refreshToken);
  accessToken = tokens.accessToken;
}

/** Forget the session on this device (local only; see auth.logout for the server). */
export async function endSession() {
  generation += 1;
  refreshing = null;
  accessToken = null;
  await tokenStore.clear();
}

export async function hasStoredSession() {
  return !!(await tokenStore.get());
}

function base64UrlDecode(part: string): string | null {
  const atob = (globalThis as { atob?: (s: string) => string }).atob;
  if (!atob) {
    return null;
  }
  const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
  return atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
}

/** The JWT payload, unverified (display and timing decisions only). */
function payloadOf(token: string): Record<string, unknown> | null {
  try {
    const json = base64UrlDecode(token.split('.')[1] ?? '');
    return json ? JSON.parse(json) : null;
  } catch {
    return null;
  }
}

/**
 * After POST /auth/reauthenticate: use the new access token (it carries a
 * fresh sign-in time). The refresh token is unchanged.
 */
export function adoptAccessToken(token: string) {
  accessToken = token;
}

/**
 * Seconds since this session last proved the phone number (the access
 * token's auth_time), or null when unknown. Number changes need ≤ 15 min.
 */
export function secondsSinceSignIn(): number | null {
  const authTime = accessToken ? payloadOf(accessToken)?.auth_time : undefined;
  return typeof authTime === 'number' ? Date.now() / 1000 - authTime : null;
}

/**
 * True when the JWT expires within `marginS` seconds. Reads the payload
 * without verifying it: this only decides when to refresh, the server
 * checks the token itself.
 */
export function expiresSoon(token: string, marginS = 30): boolean {
  try {
    const json = base64UrlDecode(token.split('.')[1] ?? '');
    const exp = json ? JSON.parse(json).exp : undefined;
    return typeof exp === 'number' && exp - Date.now() / 1000 < marginS;
  } catch {
    return false;
  }
}

function retryAfterOf(res: Response, details: unknown): number | undefined {
  const header = Number(res.headers.get('Retry-After'));
  if (Number.isFinite(header) && header > 0) {
    return header;
  }
  const fromBody = (details as { retryAfterSeconds?: unknown } | undefined)
    ?.retryAfterSeconds;
  return typeof fromBody === 'number' && fromBody > 0 ? fromBody : undefined;
}

/**
 * Waits before each retry while the server is briefly out of reach (a deploy
 * or the server's watchdog restarting the API takes a few seconds). The food
 * loader stays up meanwhile, so the user sees a wait, not an error.
 */
const RETRY_DELAYS_MS = [1000, 2000, 3000, 4000];
let retryDelaysMs = RETRY_DELAYS_MS;

/**
 * Worth sending again? Only when repeating can't do anything twice:
 * - 502/503 from the proxy in front of the API: it never reached the API
 *   (restarting), so any method is safe;
 * - a dropped connection or a proxy timeout (504): reads only. A write may
 *   already have happened, and a refresh token sent twice ends the session.
 */
function retryable(e: unknown, method: Method): boolean {
  if (!(e instanceof ApiError) || e.status !== 0) {
    return false;
  }
  const httpStatus = (e.details as { httpStatus?: unknown } | undefined)
    ?.httpStatus;
  if (e.code === 'SERVER_UNREACHABLE' && (httpStatus === 502 || httpStatus === 503)) {
    return true;
  }
  return (
    method === 'GET' &&
    (e.code === 'NETWORK_ERROR' ||
      (e.code === 'SERVER_UNREACHABLE' && httpStatus === 504))
  );
}

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

async function send<T>(
  method: Method,
  path: string,
  opts: RequestOptions,
  token: string | null,
): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await sendOnce<T>(method, path, opts, token);
    } catch (e) {
      const wait = retryDelaysMs[attempt];
      if (wait === undefined || !retryable(e, method)) {
        throw e;
      }
      await sleep(wait);
    }
  }
}

async function sendOnce<T>(
  method: Method,
  path: string,
  opts: RequestOptions,
  token: string | null,
): Promise<T> {
  let config;
  try {
    config = getConfig();
  } catch (e) {
    throw new ApiError({
      status: 0,
      code: 'CONFIG_ERROR',
      message: (e as Error).message,
    });
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, opts.timeoutMs ?? config.timeoutMs);

  try {
    let res: Response;
    let json: any;
    try {
      res = await fetch(`${config.apiBaseUrl}/api/v1${path}`, {
        method,
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'X-Client-Type': 'mobile',
          ...(opts.body !== undefined
            ? { 'Content-Type': 'application/json' }
            : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      });
      json = await res.json().catch(() => null);
    } catch {
      throw new ApiError(
        timedOut
          ? {
              status: 0,
              code: 'TIMEOUT',
              message: 'Calorie Corner is taking too long to answer.',
            }
          : { status: 0, code: 'NETWORK_ERROR', message: NETWORK },
      );
    }

    if (res.ok && json?.success === true) {
      return json.data as T;
    }
    // The API always answers with its { success, … } envelope. A failure
    // without one came from something in front of it — a tunnel that's down
    // (Cloudflare 530, ngrok "endpoint offline"), a sleeping or missing host
    // (Render 404/502) — so the API wasn't reached. Treat it like being
    // offline (status 0): it says "server isn't answering" and never ends the
    // session.
    if (!res.ok && typeof json?.success !== 'boolean') {
      throw new ApiError({
        status: 0,
        code: 'SERVER_UNREACHABLE',
        message: SERVER_UNREACHABLE,
        details: { httpStatus: res.status },
      });
    }
    const err = (json?.error ?? {}) as {
      code?: string;
      message?: string;
      details?: unknown;
      requestId?: string;
    };
    throw new ApiError({
      status: res.status,
      code:
        err.code ?? (res.ok ? 'INVALID_RESPONSE' : `HTTP_${res.status}`),
      message: err.message ?? `Request failed (${res.status})`,
      details: err.details,
      requestId: err.requestId ?? res.headers.get('x-request-id') ?? undefined,
      retryAfterSeconds: retryAfterOf(res, err.details),
    });
  } finally {
    clearTimeout(timer);
  }
}

function sessionEnded(code: string) {
  sessionEndedListener?.(code);
}

/** The refresh token was refused (revoked, reused, expired or malformed). */
const refusedRefresh = (e: unknown) =>
  e instanceof ApiError && [400, 401, 403].includes(e.status);

/**
 * Swap the stored refresh token for a new pair. Resolves false when there is
 * no session. When the server refuses the token the session is cleared and
 * onSessionEnded fires; network errors leave it in place for a later retry.
 */
export function refreshSession(): Promise<boolean> {
  if (refreshing) {
    return refreshing;
  }
  const gen = generation;
  const run = (async () => {
    const refreshToken = await tokenStore.get();
    if (!refreshToken) {
      return false;
    }
    try {
      const data = await send<{ tokens: Tokens }>(
        'POST',
        '/auth/refresh',
        { body: { refreshToken } },
        null,
      );
      if (gen !== generation) {
        return false; // signed out (or in again) meanwhile: drop it
      }
      await tokenStore.set(data.tokens.refreshToken); // rotated: save first
      accessToken = data.tokens.accessToken;
      return true;
    } catch (e) {
      if (refusedRefresh(e) && gen === generation) {
        await endSession();
        sessionEnded((e as ApiError).code);
      }
      throw e;
    }
  })();
  refreshing = run;
  const clear = () => {
    if (refreshing === run) {
      refreshing = null;
    }
  };
  run.then(clear, clear);
  return run;
}

/**
 * Call the API: `request<AccountView>('GET', '/users/me', { auth: true })`.
 * The food loader shows while it runs, unless `silent`.
 */
export function request<T>(
  method: Method,
  path: string,
  opts: RequestOptions = {},
): Promise<T> {
  return opts.silent
    ? callApi<T>(method, path, opts)
    : trackBusy(() => callApi<T>(method, path, opts));
}

async function callApi<T>(
  method: Method,
  path: string,
  opts: RequestOptions,
): Promise<T> {
  if (!opts.auth) {
    return send<T>(method, path, opts, null);
  }
  if (!accessToken || expiresSoon(accessToken)) {
    if (!(await refreshSession())) {
      throw new ApiError({
        status: 401,
        code: 'AUTHENTICATION_REQUIRED',
        message: 'Sign in to continue.',
      });
    }
  }
  const gen = generation;
  try {
    return await send<T>(method, path, opts, accessToken);
  } catch (e) {
    if (!(e instanceof ApiError) || gen !== generation) {
      throw e;
    }
    if (
      e.status === 401 &&
      (e.code === 'TOKEN_EXPIRED' || e.code === 'INVALID_TOKEN') &&
      (await refreshSession())
    ) {
      return send<T>(method, path, opts, accessToken);
    }
    if (
      (e.status === 401 || e.status === 403) &&
      SESSION_ENDED_CODES.includes(e.code)
    ) {
      await endSession();
      sessionEnded(e.code);
    }
    throw e;
  }
}

/** Test hook: forget everything held in memory. */
export function __resetClientForTests() {
  accessToken = null;
  generation += 1;
  refreshing = null;
  sessionEndedListener = null;
  // Retries still happen in tests, without the real waits.
  retryDelaysMs = RETRY_DELAYS_MS.map(() => 0);
}
