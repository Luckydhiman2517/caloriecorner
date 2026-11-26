#!/usr/bin/env node
/**
 * Is the Firebase project ready for phone sign-in with real numbers and
 * no browser (reCAPTCHA) page?   npm run firebase:check
 *
 * Reads the app's own config (ios/CalorieCorner/GoogleService-Info.plist,
 * android/app/google-services.json) and asks Firebase two things:
 *
 * 1. Billing: can the project send real SMS? A send request with a fake
 *    reCAPTCHA token is refused before any SMS goes out; the reason says
 *    whether billing is on (BILLING_NOT_ENABLED = free Spark plan).
 * 2. reCAPTCHA SMS defense for phone auth: with "ENFORCE" the iOS and
 *    Android SDKs get an invisible reCAPTCHA Enterprise token and never
 *    open the web page; otherwise the simulator, sideloaded Android builds
 *    and iPhones without silent push fall back to the web page.
 *
 * Sends no SMS and stores nothing. Exit code 0 only when both are ready.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const plist = readFileSync(join(root, 'ios/CalorieCorner/GoogleService-Info.plist'), 'utf8');
const plistValue = key =>
  new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`).exec(plist)?.[1];
const ios = { apiKey: plistValue('API_KEY'), bundleId: plistValue('BUNDLE_ID'), project: plistValue('PROJECT_ID') };
const gs = JSON.parse(readFileSync(join(root, 'android/app/google-services.json'), 'utf8'));
const androidPackage = gs.client?.[0]?.client_info?.android_client_info?.package_name;

const headers = {
  'Content-Type': 'application/json',
  'X-Ios-Bundle-Identifier': ios.bundleId, // the iOS key is restricted to the app
};

async function call(method, url, body) {
  const res = await fetch(url, { method, headers, body: body && JSON.stringify(body) });
  return res.json().catch(() => ({}));
}

const ok = s => `\u001b[32m✔\u001b[0m ${s}`;
const bad = s => `\u001b[31m✘\u001b[0m ${s}`;

console.log(`Firebase project ${ios.project} · iOS ${ios.bundleId} · Android ${androidPackage}\n`);

// 1 · Billing (fictional number, fake token: refused before anything is sent)
const send = await call(
  'POST',
  `https://www.googleapis.com/identitytoolkit/v3/relyingparty/sendVerificationCode?key=${ios.apiKey}`,
  { phoneNumber: '+919000000099', recaptchaToken: 'firebase-check-not-a-real-token' },
);
const sendError = send.error?.message ?? '';
const billingOn = !/BILLING_NOT_ENABLED/.test(sendError);
console.log(
  billingOn
    ? ok(`Billing: real SMS can be sent (Firebase answered "${sendError || 'OK'}" to the fake token)`)
    : bad('Billing: OFF (BILLING_NOT_ENABLED). Real numbers fail with auth/internal-error.\n' +
          '  Fix: Firebase console → ⚙ Usage and billing → Details & settings → Modify plan → Blaze.'),
);

// 2 · reCAPTCHA SMS defense for phone auth
const cfg = await call(
  'GET',
  `https://identitytoolkit.googleapis.com/v2/recaptchaConfig?key=${ios.apiKey}&clientType=CLIENT_TYPE_IOS&version=RECAPTCHA_ENTERPRISE`,
);
const phone = (cfg.recaptchaEnforcementState ?? []).find(p => p.provider === 'PHONE_PROVIDER');
const state = phone?.enforcementState ?? 'unknown';
const enforce = state === 'ENFORCE';
const hasKey = typeof cfg.recaptchaKey === 'string' && cfg.recaptchaKey.length > 0;
console.log(
  enforce && hasKey
    ? ok(`reCAPTCHA SMS defense: ENFORCE, iOS key ready (toll-fraud protection: ${cfg.useSmsTollFraudProtection === true})`)
    : bad(`reCAPTCHA SMS defense for phone: ${state}${hasKey ? '' : ', no iOS reCAPTCHA key yet'}.\n` +
          '  The simulator, sideloaded Android builds and iPhones without silent push will open the\n' +
          '  web reCAPTCHA page. Fix: see "No browser, anywhere" in\n' +
          '  calories_corner_backend/docs/firebase-otp-without-browser.md (§10).'),
);

console.log(
  '\n' +
    (billingOn && enforce && hasKey
      ? ok('Ready: real numbers get an SMS and no browser page opens.')
      : bad('Not ready yet. Test numbers (+91 90000 00001…010, code 123456) still work in dev builds.')),
);
process.exit(billingOn && enforce && hasKey ? 0 : 1);
