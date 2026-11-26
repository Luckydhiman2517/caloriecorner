/**
 * .env handling, error copy, the phone verifier and post-login routing.
 */
import { errorMessage, fieldErrors, formatWait, ApiError } from '../src/api/errors';
import {
  getAuth,
  onAuthStateChanged,
  signInWithPhoneNumber,
  signOut,
} from '@react-native-firebase/auth';
import { Platform } from 'react-native';
import {
  __resetVerifierForTests,
  confirmCode,
  endFirebaseSession,
  onAutoVerified,
  proofFor,
  resendCode,
  sendCode,
} from '../src/auth/phoneVerifier';
import { routeFor } from '../src/auth/routing';
import {
  ConfigError,
  resolveApiBaseUrl,
  resolveTimeout,
} from '../src/config/env';
import { __resetClientForTests } from '../src/api/client';
import { fail, installFetch, ok } from './helpers/http';

jest.mock('../src/config/env', () => ({
  ...jest.requireActual('../src/config/env'),
  getConfig: () => ({ apiBaseUrl: 'https://api.test', timeoutMs: 1000 }),
}));

const dev = { dev: true, os: 'ios' };
const release = { dev: false, os: 'ios' };

describe('API_BASE_URL', () => {
  test('trims and drops trailing slashes', () => {
    expect(resolveApiBaseUrl(' http://localhost:3000/ ', dev)).toBe(
      'http://localhost:3000',
    );
    expect(resolveApiBaseUrl('https://api.example.com/base//', release)).toBe(
      'https://api.example.com/base',
    );
  });

  test('is required', () => {
    expect(() => resolveApiBaseUrl(undefined, dev)).toThrow(ConfigError);
    expect(() => resolveApiBaseUrl('  ', dev)).toThrow(/Copy .env.example/);
  });

  test('release builds accept https only', () => {
    expect(() => resolveApiBaseUrl('http://api.example.com', release)).toThrow(
      /https/,
    );
    expect(resolveApiBaseUrl('HTTPS://api.example.com', release)).toBe(
      'https://api.example.com',
    );
  });

  test('rejects credentials, queries, fragments and other schemes', () => {
    for (const bad of [
      'https://user:pass@api.example.com',
      'https://api.example.com?x=1',
      'https://api.example.com/#a',
      'ftp://api.example.com',
      'api.example.com',
    ]) {
      expect(() => resolveApiBaseUrl(bad, dev)).toThrow(ConfigError);
    }
  });

  test('Android emulator in development: localhost is the host computer', () => {
    expect(
      resolveApiBaseUrl('http://localhost:3000', { dev: true, os: 'android' }),
    ).toBe('http://10.0.2.2:3000');
    expect(
      resolveApiBaseUrl('http://127.0.0.1:3000', { dev: true, os: 'android' }),
    ).toBe('http://10.0.2.2:3000');
    expect(
      resolveApiBaseUrl('http://192.168.1.20:3000', { dev: true, os: 'android' }),
    ).toBe('http://192.168.1.20:3000');
  });

  test('timeout defaults to 15 s and stays within 1–60 s', () => {
    expect(resolveTimeout(undefined)).toBe(15000);
    expect(resolveTimeout('abc')).toBe(15000);
    expect(resolveTimeout('10')).toBe(1000);
    expect(resolveTimeout('999999')).toBe(60000);
    expect(resolveTimeout('8000')).toBe(8000);
  });
});

describe('error copy', () => {
  const err = (code: string, extra: Partial<ConstructorParameters<typeof ApiError>[0]> = {}) =>
    new ApiError({ status: 400, code, message: '', ...extra });

  test('uses the design wording for a wrong code', () => {
    expect(
      errorMessage(
        err('INVALID_OTP', { message: "That code didn't match. 2 tries left." }),
      ),
    ).toBe("That code didn't match. 2 tries left.");
  });

  test('says how long to wait when the server tells us', () => {
    expect(errorMessage(err('RATE_LIMITED', { retryAfterSeconds: 900 }))).toBe(
      'Too many attempts. Try again in 15 min.',
    );
    expect(errorMessage(err('OTP_RESEND_TOO_SOON', { retryAfterSeconds: 24 }))).toBe(
      'Wait 24 s before asking for another code.',
    );
    expect(errorMessage(err('OTP_SEND_LIMIT', { retryAfterSeconds: 3000 }))).toBe(
      'Too many codes were requested. Try again in 50 min.',
    );
    expect(formatWait(5400)).toBe('2 h');
  });

  test('network, sign-out, suspension and server errors', () => {
    expect(errorMessage(err('NETWORK_ERROR'))).toBe(
      "Can't reach Calorie Corner. Check your connection.",
    );
    expect(errorMessage(err('REFRESH_TOKEN_REUSED'))).toBe(
      'You were signed out. Please sign in again.',
    );
    expect(errorMessage(err('ACCOUNT_SUSPENDED'))).toBe(
      "This account can't be used. Contact support.",
    );
    expect(
      errorMessage(
        new ApiError({
          status: 503,
          code: 'DATABASE_UNAVAILABLE',
          message: 'x',
          requestId: '0f1e2d3c-aaaa',
        }),
      ),
    ).toBe('Something went wrong on our side. Try again. (ref 0f1e2d3c)');
    expect(errorMessage(new Error('boom'))).toBe('Something went wrong. Try again.');
  });

  test('field errors by path, first message wins', () => {
    const e = err('VALIDATION_ERROR', {
      details: [
        { path: 'pincode', message: 'Enter a 6-digit pincode' },
        { path: 'pincode', message: 'second' },
        { path: 'flat', message: 'Required' },
      ],
    });
    expect(fieldErrors(e)).toEqual({
      pincode: 'Enter a 6-digit pincode',
      flat: 'Required',
    });
    expect(errorMessage(e)).toBe('Enter a 6-digit pincode');
    expect(fieldErrors(err('RATE_LIMITED'))).toEqual({});
  });
});

describe('phone verifier', () => {
  const PHONE = '+919000000002';
  const challenge = (id: string, resendAfterSeconds = 30) => ({
    challengeId: id,
    provider: 'phone',
    channel: 'sms',
    destination: '+91 90•••••002',
    codeLength: 6,
    expiresAt: '2026-11-27T00:10:00.000Z',
    resendAvailableAt: '2026-11-27T00:00:30.000Z',
    expiresInSeconds: 600,
    resendAfterSeconds,
    attemptsAllowed: 3,
    resendsRemaining: 3,
  });
  const otpMode = ok({
    providers: [{ name: 'phone', capabilities: [], settings: { verifier: 'otp' } }],
  });

  beforeEach(() => {
    __resetClientForTests();
    __resetVerifierForTests();
  });

  test('OTP mode: asks which verifier is on, then texts a code', async () => {
    const calls = installFetch(c =>
      c.path === '/auth/providers' ? otpMode : ok(challenge('a'.repeat(24))),
    );
    const before = Date.now();
    const ch = await sendCode(PHONE);
    await sendCode(PHONE);
    // Asked for every new code: the server can switch Firebase ⇄ its own codes.
    expect(calls.filter(c => c.path === '/auth/providers')).toHaveLength(2);
    expect(calls[1]).toMatchObject({
      method: 'POST',
      path: '/auth/otp/request',
      body: { provider: 'phone', credentials: { phoneNumber: PHONE } },
    });
    expect(ch).toMatchObject({
      phoneNumber: PHONE,
      destination: '+91 90•••••002',
      codeLength: 6,
    });
    // Device-clock countdown from resendAfterSeconds.
    expect(ch.resendAt - before).toBeGreaterThanOrEqual(30000);
    expect(ch.resendAt - Date.now()).toBeLessThanOrEqual(30000);
    expect(proofFor(ch, '123456')).toEqual({
      phoneNumber: PHONE,
      challengeId: 'a'.repeat(24),
      code: '123456',
    });
  });

  const firebaseMode = ok({
    providers: [
      { name: 'phone', capabilities: [], settings: { verifier: 'firebase' } },
    ],
  });

  test('dev builds keep the code the development API returns (OTP_DEV_SHOW_CODE)', async () => {
    installFetch(c =>
      c.path === '/auth/providers'
        ? otpMode
        : ok({ ...challenge('9'.repeat(24)), devCode: '482719' }),
    );
    await expect(sendCode(PHONE)).resolves.toMatchObject({ devCode: '482719' });
    // Without it there is nothing to show.
    installFetch(c => (c.path === '/auth/providers' ? otpMode : ok(challenge('8'.repeat(24)))));
    expect(await sendCode(PHONE)).not.toHaveProperty('devCode');
  });

  test('Firebase mode: Firebase texts the code, the proof is a Firebase ID token', async () => {
    const calls = installFetch(() => firebaseMode);
    const ch = await sendCode(PHONE);
    expect(signInWithPhoneNumber).toHaveBeenLastCalledWith(expect.anything(), PHONE);
    expect(calls.map(c => c.path)).toEqual(['/auth/providers']); // no /auth/otp/request
    expect(ch).toMatchObject({
      verifier: 'firebase',
      phoneNumber: PHONE,
      destination: '+91 90•••••002',
      codeLength: 6,
      resendsRemaining: 3,
      devCode: '123456', // a Firebase test number: its fixed code (dev builds)
    });
    // A real number's code is only in the SMS.
    expect(await sendCode('+919876543210')).not.toHaveProperty('devCode');
    await expect(confirmCode(ch, '123456')).resolves.toEqual({
      idToken: `firebase-id-token-for-${PHONE}`,
    });
  });

  test('Firebase mode: a wrong code maps to INVALID_OTP; resend starts a new Firebase verification', async () => {
    installFetch(() => firebaseMode);
    const ch = await sendCode(PHONE);
    await expect(confirmCode(ch, '000000')).rejects.toMatchObject({ code: 'INVALID_OTP' });
    const again = await resendCode(ch);
    expect(again.challengeId).not.toBe(ch.challengeId);
    expect(again.resendsRemaining).toBe(2);
    await expect(confirmCode(again, '123456')).resolves.toHaveProperty('idToken');
    // The replaced verification can't be used any more.
    await expect(confirmCode(ch, '123456')).rejects.toMatchObject({ code: 'OTP_CHALLENGE_NOT_FOUND' });
  });

  test('Firebase mode: wrong codes count down like the API (3 tries), then a new code is needed', async () => {
    installFetch(() => firebaseMode);
    const ch = await sendCode(PHONE);
    const wrong = async () => {
      try {
        await confirmCode(ch, '000000');
      } catch (err) {
        return err as ApiError;
      }
      throw new Error('expected a wrong code');
    };
    let e = await wrong();
    expect(e).toMatchObject({ code: 'INVALID_OTP', details: { attemptsRemaining: 2 } });
    expect(errorMessage(e)).toBe("That code didn't match. 2 tries left.");
    expect(errorMessage(await wrong())).toBe("That code didn't match. 1 try left.");
    e = await wrong();
    expect(e.details).toEqual({ attemptsRemaining: 0 });
    expect(errorMessage(e)).toBe("That code didn't match. Request a new code.");
    // The verification is gone, even with the right code.
    await expect(confirmCode(ch, '123456')).rejects.toMatchObject({
      code: 'OTP_CHALLENGE_NOT_FOUND',
    });
    // A new code starts a fresh count.
    const again = await resendCode(ch);
    await expect(confirmCode(again, '000000')).rejects.toMatchObject({
      details: { attemptsRemaining: 2 },
    });
  });

  test('Firebase mode: a confirmed code is kept for a retry (login failed offline), not confirmed twice', async () => {
    installFetch(() => firebaseMode);
    const ch = await sendCode(PHONE);
    const first = await confirmCode(ch, '123456');
    const confirmation = await jest.mocked(signInWithPhoneNumber).mock.results.at(-1)?.value;
    const second = await confirmCode(ch, '123456');
    expect(second).toEqual(first);
    expect(confirmation.confirm).toHaveBeenCalledTimes(1);
    // Ending the Firebase session drops the kept proof and signs Firebase out.
    await endFirebaseSession(ch);
    expect(getAuth().currentUser).toBeNull();
    await expect(confirmCode(ch, '123456')).rejects.toMatchObject({
      code: 'OTP_CHALLENGE_NOT_FOUND',
    });
  });

  test('Firebase mode: a Firebase sign-in left from an earlier attempt is ended before a new code', async () => {
    installFetch(() => firebaseMode);
    const auth = getAuth() as unknown as { currentUser: unknown };
    auth.currentUser = { uid: 'stale', phoneNumber: PHONE };
    jest.mocked(signOut).mockClear();
    await sendCode(PHONE);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(auth.currentUser).toBeNull();
  });

  test('Firebase errors read like the rest of the app', async () => {
    installFetch(() => firebaseMode);
    const failWith = (code: string) =>
      jest
        .mocked(signInWithPhoneNumber)
        .mockRejectedValueOnce(Object.assign(new Error(code), { code }));
    failWith('auth/web-context-cancelled');
    expect(errorMessage(await sendCode(PHONE).catch(e => e))).toBe(
      'Verification was cancelled. Try again.',
    );
    failWith('auth/too-many-requests');
    expect(errorMessage(await sendCode(PHONE).catch(e => e))).toBe(
      'Too many attempts. Try again later.',
    );
    failWith('auth/invalid-app-credential');
    // Dev builds add Firebase's code, so setup problems are readable on screen.
    expect(errorMessage(await sendCode(PHONE).catch(e => e))).toBe(
      'Verification failed. Request a new code. (auth/invalid-app-credential)',
    );
    // BILLING_NOT_ENABLED (free Spark plan) reaches the app as internal-error.
    failWith('auth/internal-error');
    const sms = await sendCode(PHONE).catch(e => e);
    expect(sms).toMatchObject({ code: 'PHONE_SMS_UNAVAILABLE' });
    expect(errorMessage(sms)).toMatch(/^We couldn't send the code right now\. \(auth\/internal-error: .*Blaze/);
    // Unmapped setup errors arrive as auth/unknown: dev builds show Firebase's sentence.
    jest
      .mocked(signInWithPhoneNumber)
      .mockRejectedValueOnce(
        Object.assign(
          new Error('[auth/unknown] The reCAPTCHA SDK is not linked to your app.'),
          { code: 'auth/unknown' },
        ),
      );
    expect(errorMessage(await sendCode(PHONE).catch(e => e))).toBe(
      'Verification failed. Request a new code. (auth/unknown: The reCAPTCHA SDK is not linked to your app.)',
    );
  });

  test('Firebase mode (dev): only Firebase test numbers skip the app check (no reCAPTCHA page)', async () => {
    installFetch(() => firebaseMode);
    const started = async (phone: string) => {
      await sendCode(phone);
      const result = jest.mocked(signInWithPhoneNumber).mock.results.at(-1);
      return (await result?.value) as { appVerificationDisabled: boolean };
    };
    // Persona numbers +91 90000 00001…010 are Firebase test numbers (code 123456).
    expect(await started('+919000000001')).toMatchObject({ appVerificationDisabled: true });
    expect(await started('+919000000010')).toMatchObject({ appVerificationDisabled: true });
    // A real number always goes through Firebase's check, even right after a test number.
    expect(await started('+919876543210')).toMatchObject({ appVerificationDisabled: false });
    expect(await started('+919000000011')).toMatchObject({ appVerificationDisabled: false });
  });

  test('auto-verification listens on Android only (iOS would log in twice with one token)', async () => {
    installFetch(() => firebaseMode);
    const ch = await sendCode(PHONE);
    const listen = jest.mocked(onAuthStateChanged);
    listen.mockClear();
    const os = Platform.OS;
    try {
      Platform.OS = 'ios';
      onAutoVerified(ch, () => {})();
      expect(listen).not.toHaveBeenCalled();
      Platform.OS = 'android';
      onAutoVerified(ch, () => {})();
      expect(listen).toHaveBeenCalledTimes(1);
    } finally {
      Platform.OS = os;
    }
  });

  test('the server switching from OTP to Firebase while the app runs is picked up', async () => {
    let firebase = false;
    installFetch(c => {
      if (c.path === '/auth/providers') {
        return firebase ? firebaseMode : otpMode;
      }
      return firebase
        ? fail(422, 'PROVIDER_OPERATION_UNSUPPORTED')
        : ok(challenge('f'.repeat(24)));
    });
    await expect(sendCode(PHONE)).resolves.toMatchObject({ verifier: 'otp' });
    firebase = true; // backend restarted with PHONE_VERIFIER=firebase
    await expect(sendCode(PHONE)).resolves.toMatchObject({ verifier: 'firebase' });
  });

  test('an unknown verifier is reported as unavailable', async () => {
    installFetch(() =>
      ok({ providers: [{ name: 'phone', capabilities: [], settings: {} }] }),
    );
    await expect(sendCode(PHONE)).rejects.toMatchObject({
      code: 'VERIFIER_UNAVAILABLE',
    });
  });

  test('a failed providers call is retried next time', async () => {
    let n = 0;
    installFetch(c => {
      if (c.path === '/auth/providers') {
        n += 1;
        return n === 1 ? fail(503, 'DATABASE_UNAVAILABLE') : otpMode;
      }
      return ok(challenge('b'.repeat(24)));
    });
    await expect(sendCode(PHONE)).rejects.toMatchObject({ status: 503 });
    await expect(sendCode(PHONE)).resolves.toMatchObject({
      challengeId: 'b'.repeat(24),
    });
  });

  test('resend reuses the challenge; a dead one starts a new request', async () => {
    const calls = installFetch(c => {
      if (c.path === '/auth/providers') {
        return otpMode;
      }
      if (c.path === '/auth/otp/resend') {
        return c.body.challengeId === 'c'.repeat(24)
          ? ok({ ...challenge('c'.repeat(24)), resendsRemaining: 2 })
          : fail(401, 'OTP_CHALLENGE_NOT_FOUND');
      }
      return ok(challenge('d'.repeat(24)));
    });
    const first = await sendCode(PHONE);
    const again = await resendCode({ ...first, challengeId: 'c'.repeat(24) });
    expect(again).toMatchObject({ challengeId: 'c'.repeat(24), resendsRemaining: 2 });
    expect(calls.at(-1)).toMatchObject({
      path: '/auth/otp/resend',
      body: { provider: 'phone', challengeId: 'c'.repeat(24) },
    });

    const fresh = await resendCode({ ...first, challengeId: 'e'.repeat(24) });
    expect(fresh.challengeId).toBe('d'.repeat(24));
    expect(calls.at(-1)?.path).toBe('/auth/otp/request');
  });
});

describe('after sign-in', () => {
  const view = (completed: boolean, nextStep: 'location' | 'goal' | 'diet' | null) => ({
    onboarding: {
      completed,
      completedAt: null,
      nextStep,
      steps: { location: false, goal: false, diet: false },
      savedAddresses: 0,
    },
  });

  test('completed accounts go Home, others to their next step', () => {
    expect(routeFor(view(true, null))).toBe('Home');
    expect(routeFor(view(false, 'location'))).toBe('Location');
    expect(routeFor(view(false, 'goal'))).toBe('PickGoal');
    expect(routeFor(view(false, 'diet'))).toBe('Diet');
    expect(routeFor(view(false, null))).toBe('Location');
  });
});
