/**
 * Contract test: the app's own API code (client, verifier, routing) against
 * a REAL Calorie Corner API with the seeded personas. It asks the server
 * which phone verifier it runs and tests that mode:
 *
 * - OTP mode (PHONE_VERIFIER=otp): the full sign-in and onboarding, end to end.
 * - Firebase mode (PHONE_VERIFIER=firebase): the server side of the Firebase
 *   contract (project id, forged tokens refused, no API-sent codes). The
 *   Firebase sign-in itself needs the Firebase SDK on a device, so it is
 *   checked on the simulator with the Firebase test numbers instead.
 *
 * Skipped unless API_E2E_URL is set:
 *
 *   API_E2E_URL=http://localhost:3000 npx jest __tests__/e2e --runInBand
 *
 * The brand-new sign-up scenario also needs a number that is in the
 * server's OTP_TEST_CODES (code 123456) but has no account yet; it signs up,
 * onboards and then deletes that account so the test can run again:
 *
 *   API_E2E_NEW_NUMBER=+919000000099
 *
 * Each run asks for about 12 codes. The API allows 5 codes per number per
 * hour and 20 per IP per 15 min by default, so run it against an instance
 * with higher OTP_* limits (see docs) or wait between runs.
 */
import {
  changePhone,
  createAddress,
  getMe,
  previewTargets,
  updateProfile,
} from '../../src/api/account';
import { login, logout, reauthenticate } from '../../src/api/auth';
import {
  __resetClientForTests,
  endSession,
  onSessionEnded,
  refreshSession,
  request,
  secondsSinceSignIn,
  startSession,
} from '../../src/api/client';
import { ApiError, errorMessage, fieldErrors } from '../../src/api/errors';
import type { AuthResult } from '../../src/api/types';
import {
  __resetVerifierForTests,
  proofFor,
  resendCode,
  sendCode,
} from '../../src/auth/phoneVerifier';
import { routeFor } from '../../src/auth/routing';
import { tokenStore } from '../../src/auth/tokenStore';

/** The test runner's environment (no Node types in this React Native project). */
const ENV = (
  globalThis as unknown as { process: { env: Record<string, string | undefined> } }
).process.env;

jest.mock('../../src/config/env', () => ({
  ...jest.requireActual('../../src/config/env'),
  getConfig: () => ({
    apiBaseUrl: (globalThis as any).process.env.API_E2E_URL,
    timeoutMs: 10000,
  }),
}));

const URL = ENV.API_E2E_URL;
const NEW_NUMBER = ENV.API_E2E_NEW_NUMBER;
const CODE = '123456';
const persona = (i: number) => `+91900000${String(i).padStart(4, '0')}`;

const suite = URL ? describe : describe.skip;
jest.setTimeout(30000);

/** The server's phone verifier, read once before the tests. */
let verifier: string | undefined;

/** A test that only makes sense against a server in that verifier mode. */
const modeTest =
  (mode: 'otp' | 'firebase') =>
  (name: string, fn: () => Promise<void>, timeout?: number) =>
    test(
      `[${mode}] ${name}`,
      async () => {
        if (verifier !== mode) {
          return; // the server runs the other mode
        }
        await fn();
      },
      timeout,
    );
const otpTest = modeTest('otp');
const firebaseTest = modeTest('firebase');

async function failure(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ApiError) {
      return e;
    }
    throw e;
  }
  throw new Error('expected an API error');
}

/** Phone → code → POST /auth/login → session, like VerifyPhone does. */
async function signInAs(phone: string): Promise<AuthResult> {
  const challenge = await sendCode(phone);
  const result = await login(proofFor(challenge, CODE));
  await startSession(result.tokens);
  return result;
}

async function signOutEverywhere() {
  const token = await tokenStore.get();
  if (token) {
    await logout(token).catch(() => undefined);
  }
  await endSession();
}

beforeEach(() => {
  __resetClientForTests();
  __resetVerifierForTests();
  (require('react-native-keychain') as { __items: Map<string, unknown> }).__items.clear();
});

afterEach(signOutEverywhere);

suite(`onboarding API at ${URL}`, () => {
  beforeAll(async () => {
    const { providers } = await request<{ providers: any[] }>('GET', '/auth/providers');
    verifier = providers.find(p => p.name === 'phone')?.settings?.verifier;
  });

  test('the server signs in with mobile numbers only (+91)', async () => {
    const { providers } = await request<{ providers: any[] }>('GET', '/auth/providers');
    expect(providers.map(p => p.name)).toEqual(['phone']);
    expect(providers[0].settings.allowedCountryCodes).toEqual(['91']);
    expect(['otp', 'firebase']).toContain(verifier);
  });

  test('the server rejects account calls without a token', async () => {
    const local = await failure(getMe());
    expect(local.code).toBe('AUTHENTICATION_REQUIRED');
    const server = await failure(request('GET', '/users/me'));
    expect(server).toMatchObject({ status: 401, code: 'AUTHENTICATION_REQUIRED' });
  });

  /* ───────────── Firebase mode ───────────── */

  firebaseTest('the server checks tokens of the same Firebase project as the app', async () => {
    const { providers } = await request<{ providers: any[] }>('GET', '/auth/providers');
    // The project in android/app/google-services.json (and GoogleService-Info.plist).
    const appProject = require('../../android/app/google-services.json').project_info.project_id;
    expect(providers[0].settings.firebaseProjectId).toBe(appProject);
  });

  firebaseTest('codes come from Firebase, never from the API', async () => {
    const e = await failure(
      request('POST', '/auth/otp/request', {
        body: { provider: 'phone', credentials: { phoneNumber: persona(1) } },
      }),
    );
    expect(e.code).toBe('PROVIDER_OPERATION_UNSUPPORTED');
  });

  firebaseTest('a forged Firebase ID token is refused, with the app\'s wording', async () => {
    const b64 = (o: object) =>
      (globalThis as any).Buffer.from(JSON.stringify(o)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const idToken = [
      b64({ alg: 'RS256', kid: '0123456789abcdef0123456789abcdef01234567', typ: 'JWT' }),
      b64({
        iss: 'https://securetoken.google.com/calorie-corner',
        aud: 'calorie-corner',
        sub: 'forged-user',
        phone_number: persona(1),
        auth_time: now,
        iat: now,
        exp: now + 3600,
        firebase: { sign_in_provider: 'phone' },
      }),
      (globalThis as any).Buffer.from('not-a-real-signature-'.repeat(8)).toString('base64url'),
    ].join('.');
    const e = await failure(login({ idToken }));
    expect(e).toMatchObject({ status: 401, code: 'PHONE_PROOF_INVALID' });
    expect(errorMessage(e)).toBe('Verification failed. Request a new code.');
    expect(await tokenStore.get()).toBeNull();
  });

  /* ───────────── OTP mode ───────────── */

  otpTest('the server runs the OTP verifier for +91 numbers', async () => {
    const { providers } = await request<{ providers: any[] }>('GET', '/auth/providers');
    const phone = providers.find(p => p.name === 'phone');
    expect(phone.settings).toMatchObject({
      verifier: 'otp',
      allowedCountryCodes: ['91'],
      codeLength: 6,
    });
  });

  otpTest('numbers the app would never send are refused by the server too', async () => {
    for (const bad of ['+91123', '+14155550100']) {
      const e = await failure(
        request('POST', '/auth/otp/request', {
          body: { provider: 'phone', credentials: { phoneNumber: bad } },
        }),
      );
      expect(e.code).toBe('INVALID_PROVIDER_CREDENTIALS');
      expect(errorMessage(e)).toBe('Enter a 10-digit mobile number');
    }
  });

  for (const [i, route, completed] of [
    [1, 'Home', true],
    [2, 'Location', false],
    [3, 'PickGoal', false],
    [4, 'Diet', false],
  ] as const) {
    otpTest(`persona ${i} signs in with the texted code and lands on ${route}`, async () => {
      const result = await signInAs(persona(i));
      expect(result).toMatchObject({ status: 'AUTHENTICATED', provider: 'phone', isNewUser: false });
      expect(result.user.phone).toBe(persona(i));
      expect(result.tokens.refreshToken.length).toBeGreaterThanOrEqual(20);
      expect(await tokenStore.get()).toBe(result.tokens.refreshToken);

      const me = await getMe();
      expect(me.onboarding.completed).toBe(completed);
      expect(routeFor(me)).toBe(route);
    });
  }

  otpTest('a suspended account cannot sign in', async () => {
    const challenge = await sendCode(persona(10));
    const e = await failure(login(proofFor(challenge, CODE)));
    expect(e).toMatchObject({ status: 403, code: 'ACCOUNT_SUSPENDED' });
    expect(errorMessage(e)).toBe("This account can't be used. Contact support.");
  });

  otpTest('wrong codes count down, then lock; Resend starts over and the right code works', async () => {
    const challenge = await sendCode(persona(5));
    expect(challenge).toMatchObject({ codeLength: 6, resendsRemaining: 3 });
    expect(challenge.destination).toMatch(/^\+91 90•+005$/);

    let e = await failure(login(proofFor(challenge, '000000')));
    expect(e).toMatchObject({ code: 'INVALID_OTP', details: { attemptsRemaining: 2 } });
    expect(errorMessage(e)).toBe("That code didn't match. 2 tries left.");
    e = await failure(login(proofFor(challenge, '000001')));
    expect(errorMessage(e)).toBe("That code didn't match. 1 try left.");
    e = await failure(login(proofFor(challenge, '000002')));
    expect(e.details).toMatchObject({ attemptsRemaining: 0 });
    e = await failure(login(proofFor(challenge, CODE)));
    expect(e.code).toBe('OTP_ATTEMPTS_EXCEEDED');

    // The locked challenge can't be resent: resendCode asks for a new one.
    const fresh = await resendCode(challenge);
    expect(fresh.challengeId).not.toBe(challenge.challengeId);
    const result = await login(proofFor(fresh, CODE));
    expect(result.status).toBe('AUTHENTICATED');
  });

  otpTest('a code works once', async () => {
    const challenge = await sendCode(persona(6));
    await login(proofFor(challenge, CODE));
    const e = await failure(login(proofFor(challenge, CODE)));
    expect(e.code).toBe('OTP_CHALLENGE_NOT_FOUND');
    expect(errorMessage(e)).toBe('This code is no longer valid. Request a new one.');
  });

  otpTest('Resend waits for the cooldown, then resends on the same challenge', async () => {
    const challenge = await sendCode(persona(7));
    const tooSoon = await failure(resendCode(challenge));
    expect(tooSoon.code).toBe('OTP_RESEND_TOO_SOON');
    expect(tooSoon.retryAfterSeconds).toBeGreaterThan(0);
    expect(errorMessage(tooSoon)).toMatch(/^Wait \d+ s before asking for another code\.$/);

    await new Promise<void>(r =>
      setTimeout(r, Math.ceil(tooSoon.retryAfterSeconds ?? 1) * 1000 + 200),
    );
    const again = await resendCode(challenge);
    expect(again.challengeId).toBe(challenge.challengeId);
    expect(again.resendsRemaining).toBe(challenge.resendsRemaining - 1);
    await expect(login(proofFor(again, CODE))).resolves.toMatchObject({
      status: 'AUTHENTICATED',
    });
  }, 60000);

  otpTest('the refresh token rotates; reusing an old one revokes the session and the app notices', async () => {
    const { tokens } = await signInAs(persona(8));
    expect(await refreshSession()).toBe(true);
    const rotated = await tokenStore.get();
    expect(rotated).not.toBe(tokens.refreshToken);
    await expect(getMe()).resolves.toMatchObject({ user: { phone: persona(8) } });

    // Someone replays the old token (theft detection on the server)…
    const reuse = await failure(
      request('POST', '/auth/refresh', { body: { refreshToken: tokens.refreshToken } }),
    );
    expect(reuse.code).toBe('REFRESH_TOKEN_REUSED');

    // …so this device's session is gone too: the app signs out.
    const ended = jest.fn();
    onSessionEnded(ended);
    const e = await failure(getMe());
    expect(['SESSION_REVOKED', 'INVALID_REFRESH_TOKEN', 'REFRESH_TOKEN_REUSED']).toContain(e.code);
    expect(ended).toHaveBeenCalled();
    expect(await tokenStore.get()).toBeNull();
  });

  otpTest('log out revokes the session on the server', async () => {
    const { tokens } = await signInAs(persona(9));
    await expect(logout(tokens.refreshToken)).resolves.toEqual({ revokedSessions: 1 });
    const e = await failure(
      request('POST', '/auth/refresh', { body: { refreshToken: tokens.refreshToken } }),
    );
    expect(e.status).toBe(401);
  });

  (NEW_NUMBER ? otpTest : test.skip)(
    'a brand-new number: sign up → address → goal → diet → Home, then delete the account',
    async () => {
      const phone = NEW_NUMBER as string;
      const result = await signInAs(phone);
      expect(result.isNewUser).toBe(true);

      let me = await getMe();
      expect(me.onboarding).toMatchObject({ completed: false, nextStep: 'location', savedAddresses: 0 });
      expect(routeFor(me)).toBe('Location');

      // Step 1 · address, with the server's validation errors per field
      const base = {
        label: 'home' as const,
        placeName: 'HSR Layout Sector 2',
        addressLine: '27th Main, Bengaluru 560102',
        city: 'Bengaluru',
        pincode: '560102',
        location: { latitude: 12.9116, longitude: 77.6474 },
      };
      let e = await failure(createAddress({ ...base, flat: '' }));
      expect(e.code).toBe('VALIDATION_ERROR');
      expect(Object.keys(fieldErrors(e))).toContain('flat');
      e = await failure(createAddress({ ...base, flat: 'Flat 402', pincode: '0123' }));
      expect(fieldErrors(e).pincode).toBe('Enter a 6-digit pincode');

      const { address } = await createAddress({ ...base, flat: 'Flat 402, Sunrise Apartments', landmark: 'Near BDA Complex' });
      expect(address).toMatchObject({ label: 'home', isDefault: true, landmark: 'Near BDA Complex' });
      me = await getMe();
      expect(me.onboarding).toMatchObject({ nextStep: 'goal', savedAddresses: 1 });
      expect(routeFor(me)).toBe('PickGoal');

      // Step 2 · goal
      me = await updateProfile({ goal: 'lose' });
      expect(me.profile.goal).toBe('lose');
      expect(routeFor(me)).toBe('Diet');

      // Step 3 · diet (+ a bad value first)
      e = await failure(updateProfile({ diet: 'paleo' as never }));
      expect(e.code).toBe('VALIDATION_ERROR');
      me = await updateProfile({ diet: 'veg', allergies: ['peanuts', 'gluten'], onboardingCompleted: true });
      expect(me.profile).toMatchObject({ diet: 'veg', allergies: ['peanuts', 'gluten'] });
      expect(me.onboarding.completed).toBe(true);
      expect(routeFor(me)).toBe('Home');
      expect(me.targets.kcal).toBeGreaterThan(0);

      // Signing in again: same account, straight to Home.
      await signOutEverywhere();
      const again = await signInAs(phone);
      expect(again.isNewUser).toBe(false);
      expect(routeFor(await getMe())).toBe('Home');

      // Clean up: delete the account (needs a fresh code for this number).
      const del = await request<{ challengeId: string }>('POST', '/auth/otp/request', {
        auth: true,
        body: { provider: 'phone', purpose: 'account_deletion', credentials: {} },
      });
      await expect(
        request('DELETE', '/users/me', {
          auth: true,
          body: { credentials: { phoneNumber: phone, challengeId: del.challengeId, code: CODE } },
        }),
      ).resolves.toMatchObject({ deleted: true });
      await endSession();
    },
    60000,
  );

  /* ───────────── profile (needs OTP_DEV_SHOW_CODE on the server) ───────────── */

  otpTest('profile: name, body (ft/in), preview, goal, calories, then a number change', async () => {
    const phone = ENV.API_E2E_PROFILE_NUMBER ?? '+919000000077';
    const newPhone = ENV.API_E2E_PROFILE_NEW_NUMBER ?? '+919000000078';
    const first = await sendCode(phone);
    if (!first.devCode) {
      return; // the server doesn't hand out codes (OTP_DEV_SHOW_CODE off)
    }
    const signedIn = await login(proofFor(first, first.devCode));
    await startSession(signedIn.tokens);

    let me = await updateProfile({
      name: 'Test  Person',
      sex: 'female',
      age: 29,
      height: { unit: 'ft', feet: 5, inches: 4 },
      currentWeightKg: 64.5,
      targetWeightKg: 58,
      activityLevel: 'gym',
      healthHistory: { conditions: ['thyroid'], notes: 'recent surgery' },
    });
    expect(me.account).toMatchObject({ displayName: 'Test P.', initials: 'TP' });
    expect(me.profile).toMatchObject({
      sex: 'female',
      age: 29,
      currentWeightKg: 64.5,
      targetWeightKg: 58,
      activityLevel: 'gym',
      healthHistory: { conditions: ['thyroid'], notes: 'recent surgery' },
    });
    expect(me.profile.height).toMatchObject({ unit: 'ft', feet: 5, inches: 4 });
    expect(me.targets.basis).toBe('profile');

    // Preview stores nothing.
    const preview = await previewTargets({ currentWeightKg: 80 });
    expect(preview.targets.kcal).toEqual(expect.any(Number));
    expect((await getMe()).profile.currentWeightKg).toBe(64.5);

    // Goal and calories.
    me = await updateProfile({ goal: 'muscle', paceKgPerWeek: 0.5 });
    expect(me.summary.goal).toMatch(/^Build muscle/);
    me = await updateProfile({ calorieTarget: { mode: 'custom', customKcal: 2400 } });
    expect(me.targets).toMatchObject({ mode: 'custom', kcal: 2400 });

    // The server checks the ranges (shown under the field by the app).
    const bad = await failure(updateProfile({ age: 7 }));
    expect(bad.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(fieldErrors(bad))).toContain('age');

    // Just signed in, so the new number can be proved straight away.
    expect(secondsSinceSignIn()).toBeLessThan(60);
    const proveNew = await sendCode(newPhone, 'change_phone');
    const moved = await changePhone(proofFor(proveNew, proveNew.devCode as string));
    expect(moved.user.phone).toBe(newPhone);
    expect(moved.account.phoneMasked).toMatch(/^\+91 90XXX XX078$/);

    // "Verify it's you" with the (new) number on the account.
    const reauth = await sendCode(newPhone, 'reauth');
    const ok2 = await reauthenticate(proofFor(reauth, reauth.devCode as string));
    expect(ok2.tokens.accessToken).toEqual(expect.any(String));
    expect(secondsSinceSignIn()).toBeLessThan(5);

    // Clean up: delete the test account.
    const del = await request<{ challengeId: string; devCode?: string }>('POST', '/auth/otp/request', {
      auth: true,
      body: { provider: 'phone', purpose: 'account_deletion', credentials: {} },
    });
    await expect(
      request('DELETE', '/users/me', {
        auth: true,
        body: { credentials: { phoneNumber: newPhone, challengeId: del.challengeId, code: del.devCode } },
      }),
    ).resolves.toMatchObject({ deleted: true });
    await endSession();
  }, 60000);
});
