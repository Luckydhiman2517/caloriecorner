/**
 * The real screens, driven like a user, against a fake Calorie Corner API:
 * sign-in with a texted code, every onboarding step saving to the API,
 * launch with a saved session, forced sign-out, offline start and log out.
 */
import ReactTestRenderer, {
  act,
  type ReactTestInstance,
  type ReactTestRenderer as Renderer,
} from 'react-test-renderer';
import App from '../App';
import { __resetClientForTests } from '../src/api/client';
import { tokenStore } from '../src/auth/tokenStore';
import {
  clearKeychain,
  deferred,
  fail,
  installFetch,
  jwt,
  ok,
  rt,
  type Call,
  type Reply,
} from './helpers/http';

jest.mock('../src/config/env', () => ({
  ...jest.requireActual('../src/config/env'),
  getConfig: () => ({ apiBaseUrl: 'https://api.test', timeoutMs: 2000 }),
}));

/* ───────────── fake API ───────────── */

type Account = {
  phone: string;
  name: string | null;
  suspended?: boolean;
  addresses: any[];
  /** Index of the default address (the first one unless changed). */
  defaultAddress?: number;
  goal: string | null;
  diet: string | null;
  /** Every diet picked (servers with multi-diet). */
  diets?: string[];
  allergies: string[];
  completedAt: string | null;
  /** Body & activity: whatever PATCH /users/me stored. */
  body?: Record<string, any>;
  calorieTarget?: { mode: 'recommended' | 'custom'; customKcal: number | null };
};

/** The estimate per goal, like the API's before a profile exists. */
const GOAL_KCAL: Record<string, number> = {
  lose: 1600,
  gain: 2600,
  muscle: 2350,
  maintain: 2100,
  healthier: 2100,
};
const GOAL_LABEL: Record<string, string> = {
  lose: 'Lose weight',
  gain: 'Gain weight',
  muscle: 'Build muscle',
  maintain: 'Maintain weight',
  healthier: 'Eat healthier',
};
const macrosOf = (kcal: number) => ({
  protein: { grams: Math.round((kcal * 0.3) / 4), percent: 30 },
  carbs: { grams: Math.round((kcal * 0.4) / 4), percent: 40 },
  fat: { grams: Math.round((kcal * 0.3) / 9), percent: 30 },
});

/** Targets shaped like the API's: "exact" (50 kcal less) once a weight is saved. */
function targetsOf(a: Pick<Account, 'goal' | 'body' | 'calorieTarget'>) {
  const goal = a.goal ?? 'lose';
  const recommended = GOAL_KCAL[goal] - (a.body?.currentWeightKg ? 50 : 0);
  const custom = a.calorieTarget?.mode === 'custom' ? a.calorieTarget.customKcal : null;
  const kcal = custom ?? recommended;
  return {
    basis: a.body?.currentWeightKg ? 'profile' : 'estimate',
    hasCalorieTarget: goal !== 'healthier',
    mode: custom ? 'custom' : 'recommended',
    kcal,
    recommendedKcal: recommended,
    maintenanceKcal: 2100,
    dailyGapKcal: 2100 - kcal,
    direction: kcal < 2100 ? 'deficit' : kcal > 2100 ? 'surplus' : 'maintenance',
    kgPerWeek: 0.5,
    bmrKcal: null,
    macros: macrosOf(kcal),
    forecast: a.body?.targetWeightKg
      ? { targetWeightKg: a.body.targetWeightKg, kgPerWeek: 0.5, weeks: 12, reachBy: '2027-02-14' }
      : null,
    advisories: [],
    limits: { minKcal: 1200, maxKcal: 4000, stepKcal: 50 },
  };
}

/** `multiDiet: false` acts like a server from before "pick more than one diet". */
function fakeApi(accounts: Account[], { multiDiet = true } = {}) {
  const byPhone = new Map(accounts.map(a => [a.phone, a]));
  const challenges = new Map<
    string,
    { phone: string; tries: number; resends: number; purpose?: string }
  >();
  const reauthed = new Set<string>(); // access tokens from POST /auth/reauthenticate
  const patches: any[] = []; // bodies of PATCH /users/me
  const sessions = new Map<string, Account>(); // refresh token → account
  const access = new Map<string, Account>(); // access token → account
  let n = 0;

  const issue = (acc: Account) => {
    n += 1;
    const t = { accessToken: jwt(900, `u${n}`), refreshToken: rt(n) };
    sessions.set(t.refreshToken, acc);
    access.set(t.accessToken, acc);
    return { ...t, tokenType: 'Bearer', expiresIn: 900, refreshTokenExpiresAt: 'x' };
  };

  const view = (a: Account) => {
    const steps = {
      location: a.addresses.length > 0,
      goal: !!a.goal,
      diet: !!a.diet,
    };
    const completed = !!a.completedAt || Object.values(steps).every(Boolean);
    const b = a.body ?? {};
    const parts = a.name ? a.name.split(' ') : [];
    const items = [
      { key: 'goal', label: 'Goal', value: a.goal ? GOAL_LABEL[a.goal] : 'Not added', done: !!a.goal, optional: false },
      { key: 'diet', label: 'Diet', value: a.diet ?? 'Not added', done: !!a.diet, optional: false },
      { key: 'age', label: 'Age', value: b.age ? `${b.age}` : 'Not added', done: !!b.age, optional: false },
      {
        key: 'heightWeight',
        label: 'Height & weight',
        value: b.height && b.currentWeightKg ? 'Added' : 'Not added',
        done: !!(b.height && b.currentWeightKg),
        optional: false,
      },
      { key: 'activityLevel', label: 'Activity level', value: b.activityLevel ?? 'Not added', done: !!b.activityLevel, optional: false },
      { key: 'healthHistory', label: 'Health history', value: 'Optional', done: !!b.healthHistory, optional: true },
    ];
    const required = items.filter(i => !i.optional);
    const done = required.filter(i => i.done).length;
    return {
      user: { id: a.phone, name: a.name, phone: a.phone, phoneVerified: true, status: 'active' },
      account: {
        displayName: parts.length ? `${parts[0]}${parts[1] ? ` ${parts[1][0]}.` : ''}` : null,
        initials: parts.length ? parts.map(p => p[0]).join('').slice(0, 2).toUpperCase() : null,
        phoneMasked: `+91 ${a.phone.slice(3, 5)}XXX XX${a.phone.slice(-3)}`,
        memberSince: null,
      },
      profile: {
        goal: a.goal,
        paceKgPerWeek: 0.5,
        diet: a.diet,
        ...(multiDiet ? { diets: a.diets ?? (a.diet ? [a.diet] : []) } : {}),
        allergies: a.allergies,
        sex: b.sex ?? null,
        age: b.age ?? null,
        height: b.height
          ? { cm: b.height.cm ?? 172, unit: b.height.unit, feet: 5, inches: 8, display: 'x' }
          : null,
        currentWeightKg: b.currentWeightKg ?? null,
        targetWeightKg: b.targetWeightKg ?? null,
        activityLevel: b.activityLevel ?? null,
        healthHistory: b.healthHistory ?? null,
        calorieTarget: a.calorieTarget ?? { mode: 'recommended', customKcal: null },
        updatedAt: null,
      },
      summary: {
        goal: a.goal ? `${GOAL_LABEL[a.goal]} · 0.5 kg/week` : null,
        diet: a.diet ? 'Veg · No meat, fish, egg' : null,
        allergies: a.allergies.length ? a.allergies.join(', ') : 'None',
        activityLevel: b.activityLevel ?? null,
      },
      completion: {
        percent: Math.round((done / required.length) * 100),
        completed: done,
        total: required.length,
        items,
      },
      targets: targetsOf(a),
      onboarding: {
        completed,
        completedAt: a.completedAt,
        nextStep: completed
          ? null
          : (['location', 'goal', 'diet'] as const).find(s => !steps[s]) ?? null,
        steps,
        savedAddresses: a.addresses.length,
      },
    };
  };

  /** GET /users/me/addresses as the API sends it (ids are positions here). */
  const addressList = (a: Account) =>
    a.addresses.map((x, i) => ({
      id: `a${i}`,
      city: null,
      landmark: null,
      ...x,
      isDefault: i === (a.defaultAddress ?? 0),
    }));

  const handler = (c: Call): Reply => {
    const me = access.get(String(c.headers.Authorization ?? '').slice(7));
    const addressId = /^\/users\/me\/addresses\/a(\d+)$/.exec(c.path);
    if (addressId && (c.method === 'PATCH' || c.method === 'DELETE')) {
      const i = Number(addressId[1]);
      if (!me) {
        return fail(401, 'INVALID_TOKEN');
      }
      if (!me.addresses[i]) {
        return fail(404, 'ADDRESS_NOT_FOUND');
      }
      const current = me.defaultAddress ?? 0;
      if (c.method === 'DELETE') {
        me.addresses.splice(i, 1);
        // The default went: the newest remaining address takes over.
        me.defaultAddress =
          i === current ? me.addresses.length - 1 : current > i ? current - 1 : current;
        return ok({ deleted: true, addresses: addressList(me) });
      }
      const { isDefault, ...fields } = c.body;
      me.addresses[i] = { ...me.addresses[i], ...fields };
      if (isDefault) {
        me.defaultAddress = i;
      }
      return ok({ address: addressList(me)[i] });
    }
    switch (`${c.method} ${c.path}`) {
      case 'GET /auth/providers':
        return ok({ providers: [{ name: 'phone', capabilities: [], settings: { verifier: 'otp' } }] });
      case 'POST /auth/otp/request': {
        const id = String(challenges.size + 1 + n * 7).padStart(24, 'a');
        const purpose: string = c.body.purpose ?? 'login';
        if (purpose !== 'login' && !me) {
          return fail(401, 'AUTHENTICATION_REQUIRED');
        }
        // "Verify it's you" codes go to the number on the account.
        const phone = purpose === 'reauth' && me ? me.phone : c.body.credentials.phoneNumber;
        challenges.set(id, { phone, tries: 0, resends: 0, purpose });
        return ok({
          challengeId: id, provider: 'phone', channel: 'sms', destination: '+91 90•••••002',
          codeLength: 6, expiresAt: 'x', resendAvailableAt: 'x', expiresInSeconds: 600,
          resendAfterSeconds: 30, attemptsAllowed: 3, resendsRemaining: 3,
        });
      }
      case 'POST /auth/otp/resend': {
        const ch = challenges.get(c.body.challengeId);
        if (!ch) {
          return fail(401, 'OTP_CHALLENGE_NOT_FOUND');
        }
        if (ch.resends >= 3) {
          return fail(429, 'OTP_RESEND_LIMIT');
        }
        ch.resends += 1;
        return ok({
          challengeId: c.body.challengeId, provider: 'phone', channel: 'sms', destination: '+91 90•••••002',
          codeLength: 6, expiresAt: 'x', resendAvailableAt: 'x', expiresInSeconds: 600,
          resendAfterSeconds: 30, attemptsAllowed: 3, resendsRemaining: 3 - ch.resends,
        });
      }
      case 'POST /auth/login': {
        const { phoneNumber, challengeId, code } = c.body.credentials;
        const ch = challenges.get(challengeId);
        if (!ch || ch.phone !== phoneNumber) {
          return fail(401, 'OTP_CHALLENGE_NOT_FOUND');
        }
        if (code !== '123456') {
          ch.tries += 1;
          const left = 3 - ch.tries;
          return fail(401, 'INVALID_OTP', {
            message: `That code didn't match. ${left} ${left === 1 ? 'try' : 'tries'} left.`,
            details: { attemptsRemaining: left },
          });
        }
        challenges.delete(challengeId);
        let acc = byPhone.get(phoneNumber);
        const isNewUser = !acc;
        if (!acc) {
          acc = { phone: phoneNumber, name: null, addresses: [], goal: null, diet: null, allergies: [], completedAt: null };
          byPhone.set(phoneNumber, acc);
        }
        if (acc.suspended) {
          return fail(403, 'ACCOUNT_SUSPENDED');
        }
        return ok({ status: 'AUTHENTICATED', provider: 'phone', isNewUser, user: {}, session: {}, tokens: issue(acc) });
      }
      case 'POST /auth/refresh': {
        const acc = sessions.get(c.body.refreshToken);
        if (!acc) {
          return fail(401, 'REFRESH_TOKEN_EXPIRED');
        }
        sessions.delete(c.body.refreshToken); // rotation
        return ok({ tokens: issue(acc) });
      }
      case 'POST /auth/logout':
        sessions.delete(c.body.refreshToken);
        return ok({ revokedSessions: 1 });
      case 'GET /users/me':
        return me ? ok(view(me)) : fail(401, 'INVALID_TOKEN');
      case 'POST /users/me/addresses':
        if (!me) {
          return fail(401, 'INVALID_TOKEN');
        }
        me.addresses.push(c.body);
        if (c.body.isDefault || me.addresses.length === 1) {
          me.defaultAddress = me.addresses.length - 1;
        }
        return ok({ address: { id: `a${me.addresses.length - 1}`, ...c.body, isDefault: true } }, 201);
      case 'POST /users/me/targets/preview':
        return me
          ? ok({
              targets: targetsOf({
                goal: c.body.goal ?? me.goal,
                body: { ...me.body, ...c.body },
                calorieTarget: me.calorieTarget,
              }),
            })
          : fail(401, 'INVALID_TOKEN');
      case 'GET /users/me/addresses':
        return me ? ok({ addresses: addressList(me) }) : fail(401, 'INVALID_TOKEN');
      case 'POST /auth/reauthenticate': {
        if (!me) {
          return fail(401, 'INVALID_TOKEN');
        }
        const { phoneNumber, challengeId, code } = c.body.credentials;
        const ch = challenges.get(challengeId);
        if (!ch || ch.purpose !== 'reauth' || phoneNumber !== me.phone || code !== '123456') {
          return fail(401, 'INVALID_OTP', { details: { attemptsRemaining: 2 } });
        }
        challenges.delete(challengeId);
        const t = issue(me);
        reauthed.add(t.accessToken);
        return ok({ status: 'REAUTHENTICATED', tokens: { accessToken: t.accessToken, tokenType: 'Bearer', expiresIn: 900 } });
      }
      case 'PUT /users/me/phone': {
        if (!me) {
          return fail(401, 'INVALID_TOKEN');
        }
        if (!reauthed.has(String(c.headers.Authorization ?? '').slice(7))) {
          return fail(401, 'REAUTHENTICATION_REQUIRED', { details: { purpose: 'reauth' } });
        }
        const { phoneNumber, challengeId, code } = c.body.credentials;
        const ch = challenges.get(challengeId);
        if (!ch || ch.purpose !== 'change_phone' || ch.phone !== phoneNumber || code !== '123456') {
          return fail(401, 'OTP_CHALLENGE_NOT_FOUND');
        }
        if (byPhone.has(phoneNumber)) {
          return fail(409, 'PHONE_ALREADY_REGISTERED');
        }
        challenges.delete(challengeId);
        byPhone.delete(me.phone);
        me.phone = phoneNumber;
        byPhone.set(phoneNumber, me);
        return ok({ ...view(me), revokedSessions: 1 });
      }
      case 'PATCH /users/me':
        if (!me) {
          return fail(401, 'INVALID_TOKEN');
        }
        patches.push(c.body);
        if (c.body.age === 7) {
          return fail(400, 'VALIDATION_ERROR', {
            details: [{ path: 'age', message: 'Too small: expected number to be >=13' }],
          });
        }
        if (c.body.name) {
          me.name = c.body.name;
        }
        if (c.body.calorieTarget) {
          me.calorieTarget = {
            mode: c.body.calorieTarget.mode,
            customKcal: c.body.calorieTarget.customKcal ?? me.calorieTarget?.customKcal ?? null,
          };
        }
        for (const k of ['sex', 'age', 'height', 'currentWeightKg', 'targetWeightKg', 'activityLevel', 'healthHistory']) {
          if (k in c.body) {
            me.body = { ...me.body, [k]: c.body[k] };
          }
        }
        if (c.body.goal) {
          me.goal = c.body.goal;
        }
        if (c.body.diets && multiDiet) {
          me.diets = c.body.diets;
          me.diet = c.body.diets.includes('egg') ? 'egg' : c.body.diets[0];
        } else if (c.body.diets) {
          return fail(400, 'VALIDATION_ERROR');
        }
        if (c.body.diet) {
          me.diet = c.body.diet;
          me.diets = [c.body.diet];
        }
        if (c.body.allergies) {
          me.allergies = c.body.allergies;
        }
        if (c.body.onboardingCompleted) {
          me.completedAt = 'now';
        }
        return ok(view(me));
      default:
        return fail(404, 'NOT_FOUND');
    }
  };

  return { handler, sessions, byPhone, view, patches };
}

const blank = (phone: string): Account => ({
  phone, name: null, addresses: [], goal: null, diet: null, allergies: [], completedAt: null,
});
const finished = (phone: string): Account => ({
  phone, name: 'Aarav Kumar', addresses: [{}], goal: 'lose', diet: 'veg', allergies: [], completedAt: 'then',
});

/* ───────────── driving the screens ───────────── */

let app: Renderer;

function strings(node: ReactTestInstance | string): string[] {
  if (typeof node === 'string') {
    return [node];
  }
  return node.children.flatMap(strings);
}

const visible = (text: string) => strings(app.root).some(s => s.includes(text));

async function flush() {
  for (let i = 0; i < 5; i += 1) {
    await act(async () => {
      await new Promise<void>(r => setTimeout(r, 0));
    });
  }
}

/** Taps the deepest pressable whose text is exactly `label`. */
async function tap(label: string) {
  const hits = app.root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      typeof n.type !== 'string' &&
      strings(n).some(s => s.trim() === label),
  );
  if (!hits.length) {
    throw new Error(`Nothing to tap labelled "${label}"`);
  }
  await act(async () => {
    await hits[hits.length - 1].props.onPress();
  });
  await flush();
}

async function type(accessibilityLabel: string, text: string) {
  const [input] = app.root.findAll(
    n =>
      n.props.accessibilityLabel === accessibilityLabel &&
      typeof n.props.onChangeText === 'function',
  );
  if (!input) {
    throw new Error(`No field "${accessibilityLabel}"`);
  }
  await act(async () => {
    input.props.onChangeText(text);
  });
}

async function launch() {
  await act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
  await flush();
}

let calls: Call[];
const sent = (method: string, path: string) =>
  calls.filter(c => c.method === method && c.path === path);

beforeEach(() => {
  __resetClientForTests();
  clearKeychain();
});

afterEach(async () => {
  await act(async () => app?.unmount());
});

/* ───────────── scenarios ───────────── */

test('new user: phone → code (wrong, then right) → address → goal → diet → Home', async () => {
  const api = fakeApi([]);
  calls = installFetch(api.handler);
  await launch();
  expect(visible('Continue with phone')).toBe(true);

  await tap('Continue with phone');
  await type('Mobile number', '90000 00002');
  await tap('Get OTP');
  expect(sent('POST', '/auth/otp/request')[0].body).toEqual({
    provider: 'phone',
    credentials: { phoneNumber: '+919000000002' },
  });
  expect(visible('Enter the code')).toBe(true);
  expect(visible('Resend code in')).toBe(true);

  await type('6-digit code', '111111');
  await tap('Verify & continue');
  expect(visible("That code didn't match. 2 tries left.")).toBe(true);

  await type('6-digit code', '123456');
  await tap('Verify & continue');
  expect(sent('POST', '/auth/login').at(-1)?.body).toMatchObject({
    provider: 'phone',
    credentials: { phoneNumber: '+919000000002', code: '123456' },
    device: { platform: 'ios' },
  });
  expect(await tokenStore.get()).toBe(rt(1));
  expect(visible('Where should we deliver?')).toBe(true);

  // Step 1 · address
  await tap('Koramangala 5th Block');
  expect(visible('80 Feet Rd, Bengaluru 560095')).toBe(true);
  await tap('Confirm location');
  expect(visible('Enter your flat or house number')).toBe(true);
  expect(sent('POST', '/users/me/addresses')).toHaveLength(0);
  await type('Flat / house no. & building', 'Flat 12, Palm Grove');
  await type('Landmark (optional)', 'Near Forum Mall');
  await tap('Work');
  await tap('Confirm location');
  const address = sent('POST', '/users/me/addresses')[0];
  expect(address.headers.Authorization).toMatch(/^Bearer /);
  expect(address.body).toEqual({
    label: 'work',
    placeName: 'Koramangala 5th Block',
    addressLine: '80 Feet Rd, Bengaluru 560095',
    flat: 'Flat 12, Palm Grove',
    landmark: 'Near Forum Mall',
    city: 'Bengaluru',
    pincode: '560095',
    location: { latitude: 12.9352, longitude: 77.6245 },
  });
  expect(visible('What are you eating for?')).toBe(true);

  // Step 2 · goal
  await tap('Build muscle');
  await tap('Continue');
  expect(sent('PATCH', '/users/me')[0].body).toEqual({ goal: 'muscle' });

  // Step 3 · diet: nothing pre-picked for a new account
  expect(visible('How do you eat?')).toBe(true);
  await tap('Show my food');
  expect(sent('PATCH', '/users/me')).toHaveLength(1);
  // More than one diet: Veg + Egg (tapping Vegan twice leaves it off).
  await tap('Egg');
  await tap('Vegan');
  await tap('Veg');
  await tap('Vegan');
  await tap('Gluten');
  await tap('Show my food');
  expect(sent('PATCH', '/users/me')[1].body).toEqual({
    diets: ['veg', 'egg'],
    allergies: ['gluten'],
    onboardingCompleted: true,
  });
  expect(visible('kcal left today')).toBe(true);
  expect(api.byPhone.get('+919000000002')?.completedAt).toBe('now');
});

test('returning user with a finished profile goes straight Home after the code', async () => {
  calls = installFetch(fakeApi([finished('+919000000001')]).handler);
  await launch();
  await tap('Continue with phone');
  await type('Mobile number', '9000000001');
  await tap('Get OTP');
  await type('6-digit code', '123456');
  await tap('Verify & continue');
  expect(visible('kcal left today')).toBe(true);
  expect(sent('PATCH', '/users/me')).toHaveLength(0);
});

test('half-onboarded account resumes at its next step (diet)', async () => {
  calls = installFetch(
    fakeApi([{ ...blank('+919000000004'), addresses: [{}], goal: 'lose' }]).handler,
  );
  await launch();
  await tap('Continue with phone');
  await type('Mobile number', '9000000004');
  await tap('Get OTP');
  await type('6-digit code', '123456');
  await tap('Verify & continue');
  expect(visible('How do you eat?')).toBe(true);
  expect(visible('STEP 3 OF 3 · FOOD')).toBe(true);
});

test('a server from before multi-diet gets the one diet that covers the picks', async () => {
  calls = installFetch(
    fakeApi([{ ...blank('+919000000005'), addresses: [{}], goal: 'lose' }], {
      multiDiet: false,
    }).handler,
  );
  await launch();
  await tap('Continue with phone');
  await type('Mobile number', '9000000005');
  await tap('Get OTP');
  await type('6-digit code', '123456');
  await tap('Verify & continue');
  expect(visible('How do you eat?')).toBe(true);
  await tap('Vegan');
  await tap('Jain');
  await tap('Show my food');
  expect(sent('PATCH', '/users/me')[0].body).toEqual({
    diet: 'veg',
    allergies: [],
    onboardingCompleted: true,
  });
  expect(visible('kcal left today')).toBe(true);
});

test('suspended account gets the support message and stays signed out', async () => {
  calls = installFetch(
    fakeApi([{ ...finished('+919000000010'), suspended: true }]).handler,
  );
  await launch();
  await tap('Continue with phone');
  await type('Mobile number', '9000000010');
  await tap('Get OTP');
  await type('6-digit code', '123456');
  await tap('Verify & continue');
  expect(visible("This account can't be used. Contact support.")).toBe(true);
  expect(await tokenStore.get()).toBeNull();
});

test('invalid numbers never reach the API; server limits show under the field', async () => {
  const api = fakeApi([]);
  calls = installFetch(c =>
    c.path === '/auth/otp/request'
      ? fail(429, 'OTP_SEND_LIMIT', { details: { retryAfterSeconds: 1800 } })
      : api.handler(c),
  );
  await launch();
  await tap('Continue with phone');
  await type('Mobile number', '12345');
  await tap('Get OTP');
  expect(visible('Enter a 10-digit mobile number')).toBe(true);
  await type('Mobile number', '5000000000');
  await tap('Get OTP');
  expect(visible('Mobile numbers start with 6, 7, 8 or 9')).toBe(true);
  expect(sent('POST', '/auth/otp/request')).toHaveLength(0);

  await type('Mobile number', '9000000003');
  await tap('Get OTP');
  expect(visible('Too many codes were requested. Try again in 30 min.')).toBe(true);
  expect(visible('Enter the code')).toBe(false);
});

test('a saved session opens Home at launch, refreshing (and rotating) the token', async () => {
  const api = fakeApi([finished('+919000000001')]);
  api.sessions.set(rt(99), api.byPhone.get('+919000000001')!);
  await tokenStore.set(rt(99));
  calls = installFetch(api.handler);
  await launch();
  expect(visible('kcal left today')).toBe(true);
  expect(sent('POST', '/auth/refresh')[0].body).toEqual({ refreshToken: rt(99) });
  expect(await tokenStore.get()).toBe(rt(1));
});

test('a refused saved session returns to Welcome with a notice', async () => {
  await tokenStore.set(rt(42));
  calls = installFetch(fakeApi([]).handler);
  await launch();
  expect(visible('Continue with phone')).toBe(true);
  expect(visible('You were signed out. Please sign in again.')).toBe(true);
  expect(await tokenStore.get()).toBeNull();
});

test('offline at launch with a saved session: Try again once the network is back', async () => {
  const api = fakeApi([finished('+919000000001')]);
  api.sessions.set(rt(7), api.byPhone.get('+919000000001')!);
  await tokenStore.set(rt(7));
  (globalThis as any).fetch = jest.fn(async () => {
    throw new TypeError('Network request failed');
  });
  await launch();
  expect(visible("Can't reach Calorie Corner. Check your connection.")).toBe(true);
  expect(await tokenStore.get()).toBe(rt(7)); // kept for the retry

  calls = installFetch(api.handler);
  await tap('Try again');
  expect(visible('kcal left today')).toBe(true);
});

test('Log out revokes the session on the server and clears the Keychain', async () => {
  const api = fakeApi([finished('+919000000001')]);
  api.sessions.set(rt(5), api.byPhone.get('+919000000001')!);
  await tokenStore.set(rt(5));
  calls = installFetch(api.handler);
  await launch();
  await tap('Account');
  await tap('Log out'); // the row only asks
  expect(visible('Log out?')).toBe(true);
  expect(sent('POST', '/auth/logout')).toHaveLength(0);
  await tap('Log out'); // the dialog's button
  const logout = sent('POST', '/auth/logout')[0];
  expect(logout.body).toEqual({ refreshToken: rt(1), allDevices: false });
  expect(api.sessions.has(rt(1))).toBe(false);
  expect(await tokenStore.get()).toBeNull();
  expect(visible('Continue with phone')).toBe(true);
  expect(visible('You were signed out')).toBe(false);
});

test('Log out asks first; Cancel keeps you signed in', async () => {
  const api = fakeApi([finished('+919000000001')]);
  api.sessions.set(rt(6), api.byPhone.get('+919000000001')!);
  await tokenStore.set(rt(6));
  calls = installFetch(api.handler);
  await launch();
  await tap('Account');
  await tap('Log out');
  expect(visible('Log out?')).toBe(true);
  expect(visible("Are you sure you want to log out? You'll need a code sent to your number to sign back in.")).toBe(true);
  await tap('Cancel');
  expect(visible('Log out?')).toBe(false);
  expect(sent('POST', '/auth/logout')).toHaveLength(0);
  expect(await tokenStore.get()).not.toBeNull();
  expect(visible('Aarav K.')).toBe(true); // still on Account, signed in
});

test('dev builds show the code the development API returns, and Fill in signs in', async () => {
  const api = fakeApi([finished('+919000000001')]);
  calls = installFetch(c => {
    const r = api.handler(c);
    // The development API (OTP_DEV_SHOW_CODE) adds the code to the challenge.
    if (c.path === '/auth/otp/request' && (r.body as any)?.success) {
      (r.body as any).data.devCode = '123456';
    }
    return r;
  });
  await launch();
  await tap('Continue with phone');
  await type('Mobile number', '9000000001');
  await tap('Get OTP');
  expect(visible('DEV BUILD · YOUR CODE')).toBe(true);
  expect(visible('123456')).toBe(true);
  await tap('Fill in');
  await tap('Verify & continue');
  expect(visible('kcal left today')).toBe(true);
});

test('Resend code: the API resends on the same challenge, the screen starts over, the code still works', async () => {
  const api = fakeApi([finished('+919000000001')]);
  let challengeId = '';
  calls = installFetch(c => {
    const r = api.handler(c);
    const data = (r.body as any)?.success ? (r.body as any).data : null;
    if (data && c.path === '/auth/otp/request') {
      challengeId = data.challengeId;
      data.devCode = '123456';
      data.resendAfterSeconds = 0; // "Didn't get it?" straight away
    }
    if (data && c.path === '/auth/otp/resend') {
      data.devCode = '123456';
    }
    return r;
  });
  await launch();
  await tap('Continue with phone');
  await type('Mobile number', '9000000001');
  await tap('Get OTP');
  expect(visible('DEV BUILD · YOUR CODE')).toBe(true);
  expect(visible("Didn't get it?")).toBe(true);

  await type('6-digit code', '111111');
  await tap('Verify & continue');
  expect(visible("That code didn't match. 2 tries left.")).toBe(true);

  await tap('Resend code');
  expect(sent('POST', '/auth/otp/resend')).toHaveLength(1);
  expect(sent('POST', '/auth/otp/resend')[0].body).toEqual({ provider: 'phone', challengeId });
  expect(visible("That code didn't match.")).toBe(false); // the error is cleared
  expect(visible('Resend code in')).toBe(true); // a new countdown
  expect(visible('DEV BUILD · YOUR CODE')).toBe(true);

  await tap('Fill in');
  await tap('Verify & continue');
  expect(sent('POST', '/auth/login').at(-1)?.body.credentials).toEqual({
    phoneNumber: '+919000000001',
    challengeId,
    code: '123456',
  });
  expect(visible('kcal left today')).toBe(true);
});


/* ───────────── profile: Account, Edit, Complete profile, Goal, Calories ───────────── */

/** Taps the pressable with this accessibility label. */
async function tapLabel(label: string) {
  const [hit] = app.root.findAll(
    n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
  );
  if (!hit) {
    throw new Error(`Nothing to tap with label "${label}"`);
  }
  await act(async () => {
    await hit.props.onPress();
  });
  await flush();
}

/** Signed in (saved session) as `acc`, on Home. */
async function signedInAs(acc: Account) {
  const api = fakeApi([acc]);
  api.sessions.set(rt(99), api.byPhone.get(acc.phone)!);
  await tokenStore.set(rt(99));
  calls = installFetch(api.handler);
  await launch();
  return api;
}

/** Lets the 250–400 ms preview debounce run. */
const settle = () =>
  act(async () => {
    await new Promise<void>(r => setTimeout(r, 450));
  });

test('Account shows the signed-in profile; Edit saves the name (PATCH /users/me)', async () => {
  const api = await signedInAs(finished('+919000000001'));
  await tap('Account');
  expect(visible('Aarav K.')).toBe(true);
  expect(visible('AK')).toBe(true);
  expect(visible('+91 90XXX XX001')).toBe(true);
  expect(visible('Your profile is 40% done')).toBe(true);
  expect(visible('Lose weight · 0.5 kg/week')).toBe(true);

  await tapLabel('Edit profile');
  expect(visible('Edit profile')).toBe(true);
  await type('Name', '  Aarav   Sharma ');
  await tap('Save name');
  expect(api.patches.at(-1)).toEqual({ name: 'Aarav Sharma' });
  // Saved: straight back to Account, which shows the new name.
  expect(visible('Edit profile')).toBe(false);
  expect(visible('Aarav S.')).toBe(true);
  expect(visible('AS')).toBe(true);
});

/** The food loader card is on screen. */
const loaderShown = () =>
  app.root.findAll(n => n.props.accessibilityRole === 'progressbar' && n.props.accessibilityLabel === 'Loading').length > 0;

test('the food loader covers the screen while a call runs; background previews never show it', async () => {
  const api = await signedInAs(finished('+919000000001'));
  const gate = deferred<Reply>();
  calls = installFetch(c => (c.method === 'PATCH' ? gate.promise : api.handler(c)));
  await tap('Account');
  expect(loaderShown()).toBe(false); // the refresh on open is a background call
  await tapLabel('Edit profile');
  await type('Name', 'Meera Joshi');
  let saving: Promise<void> | undefined;
  await act(async () => {
    const [save] = app.root.findAll(
      n => typeof n.props.onPress === 'function' && strings(n).some(x => x === 'Save name'),
    );
    saving = save.props.onPress();
  });
  await flush();
  expect(loaderShown()).toBe(true);
  expect(visible('Prepping your plate…')).toBe(true);
  gate.resolve(api.handler({ method: 'PATCH', path: '/users/me', headers: {}, body: { name: 'Meera Joshi' } } as Call));
  await act(async () => {
    await saving;
  });
  // Shown at least 600 ms (no flicker), then gone.
  await act(async () => {
    await new Promise<void>(r => setTimeout(r, 650));
  });
  expect(loaderShown()).toBe(false);

  // Typing on Complete profile previews targets in the background: no loader.
  await tap('Complete profile');
  await type('Age', '33');
  await act(async () => {
    await new Promise<void>(r => setTimeout(r, 420));
  });
  expect(sent('POST', '/users/me/targets/preview').length).toBeGreaterThan(0);
  expect(loaderShown()).toBe(false);
});

test('Complete profile saves every field (cm), and the target card previews the draft', async () => {
  const api = await signedInAs(finished('+919000000001'));
  await tap('Account');
  await tap('Complete profile');
  expect(visible('A few numbers, one exact target')).toBe(true);
  await tap('Female');
  await type('Age', '29');
  await type('Height in centimetres', '163');
  await type('Current weight', '64.5');
  await type('Target weight', '58');
  await tap('Gym Bro');
  await tap('Thyroid');
  await type('Anything else?', 'recent surgery');
  await settle();
  expect(sent('POST', '/users/me/targets/preview').length).toBeGreaterThan(0);
  expect(visible('1,550')).toBe(true); // "exact" once a weight is in the draft
  expect(visible('58 kg by mid-Feb')).toBe(true);

  await tap('Save & see my picks');
  expect(api.patches.at(-1)).toEqual({
    sex: 'female',
    age: 29,
    height: { unit: 'cm', cm: 163 },
    currentWeightKg: 64.5,
    targetWeightKg: 58,
    activityLevel: 'gym',
    healthHistory: { conditions: ['thyroid'], notes: 'recent surgery' },
  });
  expect(visible('kcal left today')).toBe(true); // "see my picks": Home
});

test('Complete profile in ft/in sends feet + inches; server errors show under the field', async () => {
  const api = await signedInAs(finished('+919000000001'));
  await tap('Account');
  await tap('Complete profile');
  await type('Height in centimetres', '172');
  await tap('ft');
  await type('Height, feet', '5');
  await type('Height, inches', '9');
  await type('Age', '7'); // the fake API refuses it like the real one
  await tap('Save & see my picks');
  expect(api.patches.at(-1)).toMatchObject({ height: { unit: 'ft', feet: 5, inches: 9 }, age: 7 });
  expect(visible('Enter an age between 13 and 100')).toBe(true);
  expect(visible('Check the highlighted fields.')).toBe(true);
  expect(visible('A few numbers, one exact target')).toBe(true); // still here
});

test('Your goal previews and saves; Daily calories saves a custom target', async () => {
  const api = await signedInAs(finished('+919000000001'));
  await tap('Account');
  await tap('Change goal');
  await tap('Build muscle');
  await settle();
  expect(sent('POST', '/users/me/targets/preview').at(-1)?.body).toEqual({
    goal: 'muscle',
    paceKgPerWeek: 0.5,
  });
  expect(visible('2,350')).toBe(true);
  await tap('Save goal');
  expect(api.patches.at(-1)).toEqual({ goal: 'muscle', paceKgPerWeek: 0.5 });
  expect(visible('Build muscle · 0.5 kg/week')).toBe(true); // back on Account

  await tap('Edit calories');
  expect(visible('Recommended · 2,350 kcal')).toBe(true);
  await tap('Custom');
  await tapLabel('Increase target by 50 kcal');
  await tap('Save 2,400 kcal target');
  expect(api.patches.at(-1)).toEqual({ calorieTarget: { mode: 'custom', customKcal: 2400 } });
});

test('Change number: verify the current number first, then the new one; the account moves', async () => {
  const api = await signedInAs(finished('+919000000001'));
  await tap('Account');
  await tapLabel('Edit profile');
  await tapLabel('Change mobile number');
  await type('New mobile number', '9000000001');
  await tap('Send code');
  expect(visible('This is already your number.')).toBe(true);

  await type('New mobile number', '98765 43210');
  await tap('Send code');
  // The sign-in is not recent: a "verify it's you" code to the current number first.
  expect(sent('POST', '/auth/otp/request').at(-1)?.body).toEqual({
    provider: 'phone',
    purpose: 'reauth',
    credentials: {},
  });
  expect(visible("Verify it's you")).toBe(true);
  await type('6-digit code', '123456');
  await tap('Verify & continue');
  expect(sent('POST', '/auth/reauthenticate')).toHaveLength(1);
  // …then the new number gets its code.
  expect(sent('POST', '/auth/otp/request').at(-1)?.body).toEqual({
    provider: 'phone',
    purpose: 'change_phone',
    credentials: { phoneNumber: '+919876543210' },
  });
  await type('6-digit code', '123456');
  await tap('Verify new number');
  expect(sent('PUT', '/users/me/phone')[0].body.credentials).toMatchObject({
    phoneNumber: '+919876543210',
    code: '123456',
  });
  expect(api.byPhone.has('+919876543210')).toBe(true);
  expect(visible('Number updated. 1 other device was signed out.')).toBe(true);
  expect(visible('+91 98XXX XX210')).toBe(true); // Edit profile shows the new number
});

/* ───────────── delivery address from the Home header ───────────── */

const HSR = { label: 'home', placeName: 'HSR Layout Sector 2', addressLine: '27th Main, Bengaluru 560102', flat: 'Flat 402', city: 'Bengaluru' };
const OFFICE = { label: 'work', placeName: 'Indiranagar', addressLine: '100 Feet Road, Bengaluru 560038', flat: 'Floor 3, Tech Park', city: 'Bengaluru' };

test('Home location opens the saved addresses; picking one makes it the default and Home shows it', async () => {
  const api = await signedInAs({ ...finished('+919000000001'), addresses: [HSR, OFFICE] });
  expect(visible('HSR Layout Sector 2, Bengaluru')).toBe(true);

  await tapLabel('Change delivery location: Home · HSR Layout Sector 2, Bengaluru');
  // Change mode: a back button and the saved addresses, not onboarding step 1.
  expect(visible('Saved addresses')).toBe(true);
  expect(visible('Pick a saved address or add a new one.')).toBe(true);
  expect(visible('STEP 1 OF 3')).toBe(false);

  await tapLabel('Work: Floor 3, Tech Park · Indiranagar');
  const patch = calls.filter(c => c.method === 'PATCH' && c.path === '/users/me/addresses/a1');
  expect(patch.map(c => c.body)).toEqual([{ isDefault: true }]);
  expect(api.byPhone.get('+919000000001')!.defaultAddress).toBe(1);
  // Back on Home, which shows the new default.
  expect(visible('Saved addresses')).toBe(false);
  expect(visible('Indiranagar, Bengaluru')).toBe(true);
  expect(visible('What are you eating for?')).toBe(false);
});

test('a new address added from Home becomes the default and returns Home, not to onboarding', async () => {
  await signedInAs({ ...finished('+919000000001'), addresses: [HSR] });
  await tapLabel('Change delivery location: Home · HSR Layout Sector 2, Bengaluru');
  await tap('Koramangala 5th Block');
  expect(visible('NEW DELIVERY ADDRESS')).toBe(true);
  await type('Flat / house no. & building', 'Flat 9, Lake View');
  await tap('Deliver here');

  const [saved] = sent('POST', '/users/me/addresses');
  expect(saved.body).toMatchObject({ placeName: 'Koramangala 5th Block', flat: 'Flat 9, Lake View', isDefault: true });
  expect(visible('What are you eating for?')).toBe(false);
  expect(visible('NEW DELIVERY ADDRESS')).toBe(false);
  expect(visible('Koramangala 5th Block, Bengaluru')).toBe(true);
});

/* ───────────── Account → Saved addresses ───────────── */

test('Saved addresses lists every address and makes another the delivery address', async () => {
  const api = await signedInAs({ ...finished('+919000000001'), addresses: [HSR, OFFICE] });
  await tap('Account');
  expect(visible('2 saved')).toBe(true);
  await tap('Saved addresses');

  expect(visible('Flat 402')).toBe(true);
  expect(visible('Floor 3, Tech Park')).toBe(true);
  expect(visible('Delivering here')).toBe(true);

  await tapLabel('Deliver to Work: Floor 3, Tech Park · Indiranagar');
  expect(sent('PATCH', '/users/me/addresses/a1').map(c => c.body)).toEqual([{ isDefault: true }]);
  expect(api.byPhone.get('+919000000001')!.defaultAddress).toBe(1);
  expect(visible("We'll deliver to Work from now on.")).toBe(true);
});

test('Saved addresses: edit sends only what changed and comes back with a notice', async () => {
  const api = await signedInAs({ ...finished('+919000000001'), addresses: [HSR, OFFICE] });
  await tap('Account');
  await tap('Saved addresses');

  await tapLabel('Edit Work: Floor 3, Tech Park · Indiranagar');
  expect(visible('EDIT ADDRESS')).toBe(true);
  await type('Flat / house no. & building', 'Floor 4, Tech Park');
  await type('Landmark (optional)', 'Opposite the metro');
  await tap('Other');
  await tap('Save changes');

  expect(sent('PATCH', '/users/me/addresses/a1').map(c => c.body)).toEqual([
    { label: 'other', flat: 'Floor 4, Tech Park', landmark: 'Opposite the metro' },
  ]);
  expect(api.byPhone.get('+919000000001')!.addresses[1].flat).toBe('Floor 4, Tech Park');
  expect(visible('EDIT ADDRESS')).toBe(false);
  expect(visible('Address updated.')).toBe(true);
  expect(visible('Opposite the metro')).toBe(true); // the refreshed list
});

test('Saved addresses: delete asks first; Cancel keeps it, Delete removes it', async () => {
  const api = await signedInAs({ ...finished('+919000000001'), addresses: [HSR, OFFICE] });
  await tap('Account');
  await tap('Saved addresses');

  await tapLabel('Delete Work: Floor 3, Tech Park · Indiranagar');
  expect(visible('Delete this address?')).toBe(true);
  await tap('Cancel');
  expect(visible('Delete this address?')).toBe(false);
  expect(calls.filter(c => c.method === 'DELETE')).toHaveLength(0);

  await tapLabel('Delete Work: Floor 3, Tech Park · Indiranagar');
  await tap('Delete');
  expect(sent('DELETE', '/users/me/addresses/a1')).toHaveLength(1);
  expect(api.byPhone.get('+919000000001')!.addresses).toHaveLength(1);
  expect(visible('Floor 3, Tech Park')).toBe(false);
  expect(visible('Address deleted.')).toBe(true);
});

test('Saved addresses: Add new address saves it (not as the default) and comes back', async () => {
  const api = await signedInAs({ ...finished('+919000000001'), addresses: [HSR] });
  await tap('Account');
  await tap('Saved addresses');
  await tap('Add new address');
  expect(visible('Add an address')).toBe(true);
  expect(visible('Pick a saved address or add a new one.')).toBe(false);

  await tap('Koramangala 5th Block');
  expect(visible('NEW ADDRESS')).toBe(true);
  await type('Flat / house no. & building', 'Flat 9, Lake View');
  await tap('Work');
  await tap('Save address');

  const [saved] = sent('POST', '/users/me/addresses');
  expect(saved.body).toMatchObject({ label: 'work', flat: 'Flat 9, Lake View' });
  expect(saved.body.isDefault).toBeUndefined();
  expect(api.byPhone.get('+919000000001')!.defaultAddress ?? 0).toBe(0);
  expect(visible('Address added.')).toBe(true);
  expect(visible('Flat 9, Lake View')).toBe(true);
  expect(visible('What are you eating for?')).toBe(false);
});

/* ───────────── Login: server not answering ───────────── */

test('Login: when a tunnel or host answers instead of the API, it says the server is not answering', async () => {
  calls = installFetch(c =>
    c.path === '/auth/providers' ? ok({ providers: [{ name: 'phone', capabilities: [], settings: { verifier: 'otp' } }] }) : { status: 530, body: '<html>Cloudflare tunnel error</html>' },
  );
  await launch();
  await tap('Continue with phone');
  expect(visible('Server address')).toBe(false); // no server box on Login
  await type('Mobile number', '90000 00002');
  await tap('Get OTP');
  expect(visible("Calorie Corner's server isn't answering right now. Try again in a moment.")).toBe(true);
  expect(visible('Something went wrong on our side')).toBe(false);
});
