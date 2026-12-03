/**
 * API client: envelope, errors, timeouts, and the session rules — bearer
 * token, proactive and reactive refresh, single-flight refresh (tokens
 * rotate), and what ends a session.
 */
import {
  __resetClientForTests,
  endSession,
  onSessionEnded,
  request,
  startSession,
} from '../src/api/client';
import { ApiError, errorMessage } from '../src/api/errors';
import { tokenStore } from '../src/auth/tokenStore';
import {
  clearKeychain,
  deferred,
  fail,
  installFetch,
  jwt,
  ok,
  rt,
  tokens,
  type Reply,
} from './helpers/http';

jest.mock('../src/config/env', () => ({
  getConfig: () => ({ apiBaseUrl: 'https://api.test', timeoutMs: 150 }),
}));

const ME = { user: { id: 'user-1' } };

beforeEach(() => {
  __resetClientForTests();
  clearKeychain();
});

async function rejection(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError);
    return e as ApiError;
  }
  throw new Error('expected the request to fail');
}

describe('requests', () => {
  test('unwraps { success, data } and sends mobile JSON headers, no bearer on public calls', async () => {
    const calls = installFetch(() => ok({ providers: [] }));
    await expect(request('GET', '/auth/providers')).resolves.toEqual({
      providers: [],
    });
    expect(calls[0].path).toBe('/auth/providers');
    expect(calls[0].headers['X-Client-Type']).toBe('mobile');
    expect(calls[0].headers.Accept).toBe('application/json');
    expect(calls[0].headers.Authorization).toBeUndefined();
    expect(calls[0].headers['Content-Type']).toBeUndefined();
  });

  test('sends a JSON body with Content-Type', async () => {
    const calls = installFetch(() => ok({}));
    await request('POST', '/auth/otp/request', { body: { a: 1 } });
    expect(calls[0].headers['Content-Type']).toBe('application/json');
    expect(calls[0].body).toEqual({ a: 1 });
  });

  test('turns an error envelope into ApiError with code, details and request id', async () => {
    installFetch(() =>
      fail(401, 'INVALID_OTP', {
        message: "That code didn't match. 2 tries left.",
        details: { attemptsRemaining: 2 },
      }),
    );
    const e = await rejection(request('POST', '/auth/login', { body: {} }));
    expect(e).toMatchObject({
      status: 401,
      code: 'INVALID_OTP',
      message: "That code didn't match. 2 tries left.",
      details: { attemptsRemaining: 2 },
      requestId: 'req-1234abcd-5678',
    });
  });

  test('reads Retry-After from the header, or details.retryAfterSeconds', async () => {
    installFetch(() =>
      fail(429, 'RATE_LIMITED', { headers: { 'Retry-After': '900' } }),
    );
    expect((await rejection(request('POST', '/x'))).retryAfterSeconds).toBe(900);

    installFetch(() =>
      fail(429, 'RATE_LIMITED', { details: { retryAfterSeconds: 60 } }),
    );
    expect((await rejection(request('POST', '/x'))).retryAfterSeconds).toBe(60);
  });

  test('an error page from a tunnel or host (no API envelope) means the server is not answering', async () => {
    // Cloudflare tunnel down (530), host up but API down (502), ngrok/Render "nothing here" (404).
    for (const status of [530, 502, 503, 404]) {
      installFetch(() => ({ status, body: status === 404 ? undefined : '<html>error</html>' }));
      const e = await rejection(request('POST', '/auth/otp/request', { body: {} }));
      expect(e).toMatchObject({ status: 0, code: 'SERVER_UNREACHABLE', details: { httpStatus: status } });
      expect(errorMessage(e)).toBe(
        "Calorie Corner's server isn't answering right now. Try again in a moment.",
      );
    }
    // The API's own errors keep their code.
    installFetch(() => fail(500, 'INTERNAL_ERROR'));
    expect(await rejection(request('GET', '/x'))).toMatchObject({ status: 500, code: 'INTERNAL_ERROR' });
  });

  test('a tunnel error while refreshing keeps the session (it is not a refused token)', async () => {
    await startSession({ accessToken: jwt(-5), refreshToken: rt(1) });
    const ended = jest.fn();
    onSessionEnded(ended);
    installFetch(() => ({ status: 403, body: '<html>blocked</html>' }));
    expect(await rejection(request('GET', '/users/me', { auth: true }))).toMatchObject({
      code: 'SERVER_UNREACHABLE',
    });
    expect(ended).not.toHaveBeenCalled();
    expect(await tokenStore.get()).toBe(rt(1));
  });

  test('retries while the proxy says the API is restarting (502/503), for any method', async () => {
    for (const method of ['GET', 'POST'] as const) {
      let n = 0;
      const calls = installFetch(() =>
        ++n <= 2 ? { status: n === 1 ? 502 : 503, body: '<html>bad gateway</html>' } : ok({ done: true }),
      );
      await expect(request(method, '/x', method === 'POST' ? { body: {} } : {})).resolves.toEqual({ done: true });
      expect(calls).toHaveLength(3);
    }
  });

  test('gives up after 4 retries and says the server is not answering', async () => {
    const calls = installFetch(() => ({ status: 502, body: '<html>bad gateway</html>' }));
    expect(await rejection(request('GET', '/x'))).toMatchObject({ code: 'SERVER_UNREACHABLE' });
    expect(calls).toHaveLength(5);
  });

  test('a dropped connection is retried for reads only (a write may already have happened)', async () => {
    let n = 0;
    (globalThis as any).fetch = jest.fn(async () => {
      n += 1;
      if (n === 1) {
        throw new TypeError('Network request failed');
      }
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ success: true, data: 'read' }) };
    });
    await expect(request('GET', '/x')).resolves.toBe('read');
    expect(n).toBe(2);

    const post = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    (globalThis as any).fetch = post;
    expect(await rejection(request('POST', '/orders', { body: {} }))).toMatchObject({ code: 'NETWORK_ERROR' });
    expect(post).toHaveBeenCalledTimes(1);
  });

  test('API errors are never retried', async () => {
    const calls = installFetch(() => fail(500, 'INTERNAL_ERROR'));
    await rejection(request('GET', '/x'));
    expect(calls).toHaveLength(1);
  });

  test('NETWORK_ERROR when the request cannot be sent', async () => {
    (globalThis as any).fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    expect(await rejection(request('GET', '/x'))).toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });

  test('TIMEOUT when the server never answers', async () => {
    (globalThis as any).fetch = jest.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) =>
          init.signal.addEventListener('abort', () =>
            reject(new Error('Aborted')),
          ),
        ),
    );
    expect(await rejection(request('GET', '/slow'))).toMatchObject({
      code: 'TIMEOUT',
    });
  });
});

describe('session', () => {
  test('authed call without a session fails locally, without calling the API', async () => {
    const calls = installFetch(() => ok(ME));
    expect(
      await rejection(request('GET', '/users/me', { auth: true })),
    ).toMatchObject({ status: 401, code: 'AUTHENTICATION_REQUIRED' });
    expect(calls).toHaveLength(0);
  });

  test('startSession keeps the refresh token in the Keychain and sends the access token', async () => {
    const t = tokens(1);
    await startSession(t);
    expect(await tokenStore.get()).toBe(rt(1));
    const calls = installFetch(() => ok(ME));
    await request('GET', '/users/me', { auth: true });
    expect(calls[0].headers.Authorization).toBe(`Bearer ${t.accessToken}`);
  });

  test('an access token about to expire is refreshed first, and the rotated token saved', async () => {
    await startSession({ accessToken: jwt(10), refreshToken: rt(1) });
    const fresh = tokens(2);
    const calls = installFetch(c =>
      c.path === '/auth/refresh' ? ok({ tokens: fresh }) : ok(ME),
    );
    await request('GET', '/users/me', { auth: true });
    expect(calls.map(c => `${c.method} ${c.path}`)).toEqual([
      'POST /auth/refresh',
      'GET /users/me',
    ]);
    expect(calls[0].body).toEqual({ refreshToken: rt(1) });
    expect(calls[0].headers.Authorization).toBeUndefined();
    expect(calls[1].headers.Authorization).toBe(`Bearer ${fresh.accessToken}`);
    expect(await tokenStore.get()).toBe(rt(2));
  });

  test('TOKEN_EXPIRED from the server → one refresh, then the call is retried', async () => {
    await startSession({ accessToken: jwt(600), refreshToken: rt(1) });
    let first = true;
    const calls = installFetch(c => {
      if (c.path === '/auth/refresh') {
        return ok({ tokens: tokens(2) });
      }
      if (first) {
        first = false;
        return fail(401, 'TOKEN_EXPIRED');
      }
      return ok(ME);
    });
    await expect(request('GET', '/users/me', { auth: true })).resolves.toEqual(
      ME,
    );
    expect(calls.map(c => c.path)).toEqual([
      '/users/me',
      '/auth/refresh',
      '/users/me',
    ]);
  });

  test('concurrent calls share a single refresh (refresh tokens rotate)', async () => {
    await startSession({ accessToken: jwt(-5), refreshToken: rt(1) });
    const gate = deferred<Reply>();
    const calls = installFetch(c =>
      c.path === '/auth/refresh' ? gate.promise : ok(ME),
    );
    const all = Promise.all([
      request('GET', '/users/me', { auth: true }),
      request('GET', '/users/me/addresses', { auth: true }),
      request('PATCH', '/users/me', { auth: true, body: { goal: 'lose' } }),
    ]);
    await new Promise<void>(r => setTimeout(r, 10));
    gate.resolve(ok({ tokens: tokens(2) }));
    await all;
    expect(calls.filter(c => c.path === '/auth/refresh')).toHaveLength(1);
    expect(calls.filter(c => c.path !== '/auth/refresh')).toHaveLength(3);
  });

  test('a refused refresh token ends the session: Keychain cleared, listener told', async () => {
    await startSession({ accessToken: jwt(-5), refreshToken: rt(1) });
    const ended = jest.fn();
    onSessionEnded(ended);
    installFetch(() => fail(401, 'REFRESH_TOKEN_REUSED'));
    expect(
      await rejection(request('GET', '/users/me', { auth: true })),
    ).toMatchObject({ code: 'REFRESH_TOKEN_REUSED' });
    expect(ended).toHaveBeenCalledWith('REFRESH_TOKEN_REUSED');
    expect(await tokenStore.get()).toBeNull();
  });

  test('a network failure during refresh keeps the session for later', async () => {
    await startSession({ accessToken: jwt(-5), refreshToken: rt(1) });
    const ended = jest.fn();
    onSessionEnded(ended);
    (globalThis as any).fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    expect(
      await rejection(request('GET', '/users/me', { auth: true })),
    ).toMatchObject({ code: 'NETWORK_ERROR' });
    expect(ended).not.toHaveBeenCalled();
    expect(await tokenStore.get()).toBe(rt(1));
  });

  test('SESSION_REVOKED on a call ends the session', async () => {
    await startSession(tokens(1));
    const ended = jest.fn();
    onSessionEnded(ended);
    installFetch(() => fail(401, 'SESSION_REVOKED'));
    await rejection(request('GET', '/users/me', { auth: true }));
    expect(ended).toHaveBeenCalledWith('SESSION_REVOKED');
    expect(await tokenStore.get()).toBeNull();
  });

  test('ACCOUNT_SUSPENDED (403) ends the session; other 403s do not', async () => {
    await startSession(tokens(1));
    const ended = jest.fn();
    onSessionEnded(ended);
    installFetch(() => fail(403, 'PHONE_MISMATCH'));
    await rejection(request('DELETE', '/users/me', { auth: true }));
    expect(ended).not.toHaveBeenCalled();

    installFetch(() => fail(403, 'ACCOUNT_SUSPENDED'));
    await rejection(request('GET', '/users/me', { auth: true }));
    expect(ended).toHaveBeenCalledWith('ACCOUNT_SUSPENDED');
  });

  test('a refresh that finishes after sign-out is thrown away', async () => {
    await startSession({ accessToken: jwt(-5), refreshToken: rt(1) });
    const gate = deferred<Reply>();
    installFetch(c => (c.path === '/auth/refresh' ? gate.promise : ok(ME)));
    const pending = request('GET', '/users/me', { auth: true });
    await new Promise<void>(r => setTimeout(r, 10));
    await endSession();
    gate.resolve(ok({ tokens: tokens(2) }));
    expect(await rejection(pending)).toMatchObject({
      code: 'AUTHENTICATION_REQUIRED',
    });
    expect(await tokenStore.get()).toBeNull();
  });
});

describe('food loader (busy) tracking', () => {
  test('user-triggered calls count as busy; silent ones and finished ones do not', async () => {
    const { isBusy, subscribeBusy } = require('../src/api/busy');
    const seen: boolean[] = [];
    const stop = subscribeBusy((b: boolean) => seen.push(b));
    const gate = deferred<Reply>();
    installFetch(c => (c.path === '/slow' ? gate.promise : ok({})));

    const pending = request('POST', '/slow', { body: {} });
    expect(isBusy()).toBe(true);
    await request('GET', '/quiet', { silent: true });
    expect(isBusy()).toBe(true); // still only the slow one
    gate.resolve(ok({}));
    await pending;
    expect(isBusy()).toBe(false);
    expect(seen).toEqual([true, false]);

    // A failure ends it too.
    installFetch(() => fail(500, 'SERVER_ERROR'));
    await request('GET', '/x').catch(() => {});
    expect(isBusy()).toBe(false);
    stop();
  });
});
