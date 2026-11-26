/* eslint-env jest */
/**
 * Fake `fetch` for API tests: route handlers by "METHOD /path" (path after
 * /api/v1), with replies shaped like the real API's envelope.
 */

export type Reply = {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
};

export const ok = (data: unknown, status = 200): Reply => ({
  status,
  body: { success: true, data },
});

export const fail = (
  status: number,
  code: string,
  extra: { message?: string; details?: unknown; headers?: Record<string, string> } = {},
): Reply => ({
  status,
  headers: extra.headers,
  body: {
    success: false,
    error: {
      code,
      message: extra.message ?? code,
      ...(extra.details !== undefined ? { details: extra.details } : {}),
      requestId: 'req-1234abcd-5678',
    },
  },
});

export type Call = {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: any;
};

type Handler = (call: Call) => Reply | Promise<Reply>;

const BASE = 'https://api.test/api/v1';

/** Installs a fake global fetch; returns the list of calls it received. */
export function installFetch(handler: Handler) {
  const calls: Call[] = [];
  const fetchMock = jest.fn(async (url: string, init: any = {}) => {
    const call: Call = {
      method: init.method ?? 'GET',
      path: String(url).startsWith(BASE) ? String(url).slice(BASE.length) : String(url),
      headers: init.headers ?? {},
      body: init.body ? JSON.parse(init.body) : undefined,
    };
    calls.push(call);
    if (init.signal?.aborted) {
      throw new Error('aborted');
    }
    const r = await handler(call);
    const status = r.status ?? 200;
    const headers = Object.fromEntries(
      Object.entries(r.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
    );
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: { get: (k: string) => headers[k.toLowerCase()] ?? null },
      json: async () => {
        if (r.body === undefined) {
          throw new SyntaxError('Unexpected end of JSON input');
        }
        return r.body;
      },
    };
  });
  (globalThis as any).fetch = fetchMock;
  return calls;
}

const b64 = (o: object) =>
  (globalThis as unknown as { btoa: (s: string) => string })
    .btoa(JSON.stringify(o))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/[=]+$/, '');

/** A JWT-shaped token that expires `inSeconds` from now (signature is fake). */
export const jwt = (inSeconds: number, sub = 'user-1') =>
  `${b64({ alg: 'ES256', typ: 'JWT' })}.${b64({
    sub,
    exp: Math.floor(Date.now() / 1000) + inSeconds,
  })}.sig`;

/** Refresh tokens must be ≥ 20 chars for the API. */
export const rt = (n: number) => `refresh-token-number-${n}`;

export const tokens = (n: number, accessIn = 900) => ({
  accessToken: jwt(accessIn),
  tokenType: 'Bearer',
  expiresIn: 900,
  refreshToken: rt(n),
  refreshTokenExpiresAt: '2026-12-11T00:00:00.000Z',
});

export function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>(r => {
    resolve = r;
  });
  return { promise, resolve };
}

/** Clears the in-memory Keychain from jest.setup.js. */
export function clearKeychain() {
  (require('react-native-keychain') as { __items: Map<string, unknown> }).__items.clear();
}
