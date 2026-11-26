/**
 * Firebase "Phone numbers for testing" (console → Authentication → Sign-in
 * method → Phone): +91 90000 00001 … +91 90000 00010, code 123456. Firebase
 * never texts them. They are the seeded personas in the local database and
 * match the backend's OTP_TEST_CODES; keep all three in step.
 *
 * Dev builds only. For these numbers the app turns off Firebase's app check,
 * so the simulator signs in with no browser (reCAPTCHA) page. Release builds
 * get an empty set, so no test number ships in the app and real numbers
 * always go through Firebase's normal checks.
 */
/** The fixed code of every Firebase test number (set in the Firebase console). */
export const FIREBASE_TEST_CODE = '123456';

export const FIREBASE_TEST_NUMBERS: ReadonlySet<string> = new Set(
  __DEV__
    ? Array.from(
        { length: 10 },
        (_, i) => `+9190000000${String(i + 1).padStart(2, '0')}`,
      )
    : [],
);
