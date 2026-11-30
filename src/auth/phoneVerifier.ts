import {
  getAuth,
  getIdToken,
  onAuthStateChanged,
  signInWithPhoneNumber,
  signOut,
} from '@react-native-firebase/auth';
import { Platform } from 'react-native';
import {
  getProviders,
  requestOtp,
  resendOtp,
  type CodePurpose,
} from '../api/auth';
import { trackBusy } from '../api/busy';
import { ApiError, isApiError } from '../api/errors';
import type { OtpChallengeDto, PhoneProof } from '../api/types';
import { devCodeEnabled } from '../config/env';
import { FIREBASE_TEST_CODE, FIREBASE_TEST_NUMBERS } from './firebaseTestNumbers';

/**
 * Verifies a mobile number and turns it into a proof for the API
 * (POST /auth/login, /auth/reauthenticate, PUT /users/me/phone, DELETE /users/me).
 *
 * The server decides how (GET /auth/providers → settings.verifier):
 * - "firebase": Firebase Phone Auth on the device texts the code and checks
 *   it; the proof is { idToken } — single use, and it must reach the API
 *   within 5 minutes of the code being confirmed.
 * - "otp": the API texts its own 6-digit code (/auth/otp/request); the proof
 *   is { phoneNumber, challengeId, code } and the server checks it at login.
 *
 * Screens call sendCode → (resendCode) → confirmCode; both modes look the same
 * to them. docs: calories_corner_backend/docs/firebase-frontend-guide.md
 */

type Verifier = 'firebase' | 'otp';
type Confirmation = Awaited<ReturnType<typeof signInWithPhoneNumber>>;

export type { CodePurpose };

export type PhoneChallenge = {
  verifier: Verifier;
  /** Sign in, "verify it's you" (current number), or prove a new number. */
  purpose: CodePurpose;
  /** E.164, e.g. +919000000001. */
  phoneNumber: string;
  /** OTP: the server's challenge id. Firebase: a local key into `confirmations`. */
  challengeId: string;
  /** Masked number to show, e.g. "+91 90•••••001". */
  destination: string;
  codeLength: number;
  /** Device-clock times (ms), so a skewed phone clock can't break the countdown. */
  resendAt: number;
  expiresAt: number;
  resendsRemaining: number;
  /**
   * Dev builds only: the code to show on screen, when it is known. OTP mode
   * with OTP_DEV_SHOW_CODE on the API (every number), or a Firebase test
   * number (fixed code). Never set in release builds.
   */
  devCode?: string;
};

/** Our own resend countdown in Firebase mode (Firebase applies its own limits too). */
const FIREBASE_RESEND_SECONDS = 30;
const FIREBASE_MAX_RESENDS = 3;
/**
 * Wrong codes allowed per Firebase verification, like the API's OTP mode.
 * Firebase doesn't say how many tries are left, so the app counts them.
 */
const FIREBASE_MAX_TRIES = 3;
/**
 * The API takes a Firebase ID token up to 5 minutes after the code was
 * confirmed. A confirmed proof is kept a little less than that, so a login
 * that failed on the network can be retried without confirming the (now
 * used) code again.
 */
const PROOF_REUSE_MS = 4 * 60 * 1000;

/**
 * Firebase ConfirmationResult objects aren't serialisable, so they never go
 * into navigation params: the challenge carries only `challengeId`.
 */
const confirmations = new Map<string, Confirmation>();
/** Wrong codes so far, per Firebase verification. */
const wrongTries = new Map<string, number>();
/** Confirmed but not yet accepted by the API, per Firebase verification. */
const confirmedProofs = new Map<string, { proof: PhoneProof; at: number }>();

let mode: Promise<string | undefined> | null = null;

/** The phone verifier the server uses; cached, re-asked after a failure or a mode switch. */
function verifierMode(refresh = false) {
  if (!mode || refresh) {
    mode = getProviders().then(
      r => r.providers.find(p => p.name === 'phone')?.settings.verifier,
    );
    mode.catch(() => {
      mode = null; // ask again next time
    });
  }
  return mode;
}

/** "+919000000001" → "+91 90•••••001" (same shape as the server's mask). */
function mask(e164: string) {
  const national = e164.replace(/^\+91/, '');
  return `+91 ${national.slice(0, 2)}${'•'.repeat(Math.max(0, national.length - 5))}${national.slice(-3)}`;
}

function toChallenge(
  phoneNumber: string,
  dto: OtpChallengeDto,
  purpose: CodePurpose,
): PhoneChallenge {
  const now = Date.now();
  return {
    verifier: 'otp',
    purpose,
    phoneNumber,
    challengeId: dto.challengeId,
    destination: dto.destination,
    codeLength: dto.codeLength,
    resendAt: now + Math.max(0, dto.resendAfterSeconds) * 1000,
    expiresAt: now + Math.max(0, dto.expiresInSeconds) * 1000,
    resendsRemaining: dto.resendsRemaining,
    ...(devCodeEnabled && dto.devCode ? { devCode: dto.devCode } : {}),
  };
}

let seq = 0;

/** Firebase texts the code (a Firebase test number gets no SMS; its code is fixed). */
async function firebaseChallenge(
  phoneNumber: string,
  resendsRemaining: number,
  purpose: CodePurpose,
): Promise<PhoneChallenge> {
  const auth = getAuth();
  // Start clean: a Firebase sign-in left over from an earlier attempt (app
  // killed between the code and the API login) would carry an old sign-in
  // time, and Android's auto-verify listener would pick it up.
  if (auth.currentUser) {
    await signOut(auth).catch(() => {});
  }
  if (__DEV__) {
    // A Firebase test number skips the app check (no reCAPTCHA page, no SMS).
    // A real number always gets it: silent push on a real iPhone, Play
    // Integrity on a Play-installed Android app, a reCAPTCHA page otherwise.
    auth.settings.appVerificationDisabledForTesting =
      FIREBASE_TEST_NUMBERS.has(phoneNumber);
  }
  let confirmation: Confirmation;
  try {
    confirmation = await signInWithPhoneNumber(auth, phoneNumber);
  } catch (e) {
    throw fromFirebase(e);
  }
  seq += 1;
  const challengeId = `fb-${Date.now().toString(36)}-${seq}`;
  confirmations.set(challengeId, confirmation);
  const now = Date.now();
  return {
    verifier: 'firebase',
    purpose,
    phoneNumber,
    challengeId,
    destination: mask(phoneNumber),
    codeLength: 6,
    resendAt: now + FIREBASE_RESEND_SECONDS * 1000,
    expiresAt: now + 10 * 60 * 1000, // display only; Firebase decides the real expiry
    resendsRemaining,
    ...(__DEV__ && FIREBASE_TEST_NUMBERS.has(phoneNumber)
      ? { devCode: FIREBASE_TEST_CODE }
      : {}),
  };
}

const unavailable = (verifier: string | undefined) =>
  new ApiError({
    status: 0,
    code: 'VERIFIER_UNAVAILABLE',
    message: `Phone verifier "${verifier ?? 'none'}" is not supported by this build.`,
  });

/**
 * Text a code to the number (E.164).
 * - login: the number typed on Login
 * - reauth: the number on the account ("verify it's you")
 * - change_phone: the new number (needs a recent sign-in)
 */
export function sendCode(
  phoneNumber: string,
  purpose: CodePurpose = 'login',
): Promise<PhoneChallenge> {
  // One loader for the whole step (providers, then the API or Firebase).
  return trackBusy(() => startCode(phoneNumber, purpose));
}

async function startCode(
  phoneNumber: string,
  purpose: CodePurpose,
): Promise<PhoneChallenge> {
  // Ask every time: the server can switch between Firebase and its own codes
  // (PHONE_VERIFIER) while the app is open. Resend keeps the same verifier.
  const verifier = await verifierMode(true);
  if (verifier === 'firebase') {
    return firebaseChallenge(phoneNumber, FIREBASE_MAX_RESENDS, purpose);
  }
  if (verifier !== 'otp') {
    throw unavailable(verifier);
  }
  try {
    return toChallenge(phoneNumber, await requestOtp(phoneNumber, purpose), purpose);
  } catch (e) {
    // The server switched to Firebase since we asked (the mode is cached): ask again once.
    if (isApiError(e, 'PROVIDER_OPERATION_UNSUPPORTED')) {
      const now = await verifierMode(true);
      if (now === 'firebase') {
        return firebaseChallenge(phoneNumber, FIREBASE_MAX_RESENDS, purpose);
      }
    }
    throw e;
  }
}

/**
 * Send another code. OTP: when the old challenge can't be resent any more
 * (too many wrong tries, or already replaced) this starts a fresh one.
 * Firebase: a new signInWithPhoneNumber sends a new code (no forceResend flag
 * in the modular API).
 */
export function resendCode(challenge: PhoneChallenge): Promise<PhoneChallenge> {
  return trackBusy(() => resendCodeNow(challenge));
}

async function resendCodeNow(
  challenge: PhoneChallenge,
): Promise<PhoneChallenge> {
  if (challenge.verifier === 'firebase') {
    if (challenge.resendsRemaining <= 0) {
      throw new ApiError({
        status: 429,
        code: 'OTP_RESEND_LIMIT',
        message: 'Too many codes were sent. Go back and request a new code.',
      });
    }
    forget(challenge.challengeId);
    return firebaseChallenge(
      challenge.phoneNumber,
      challenge.resendsRemaining - 1,
      challenge.purpose,
    );
  }
  try {
    return toChallenge(
      challenge.phoneNumber,
      await resendOtp(challenge.challengeId),
      challenge.purpose,
    );
  } catch (e) {
    if (isApiError(e, 'OTP_CHALLENGE_NOT_FOUND')) {
      return sendCode(challenge.phoneNumber, challenge.purpose);
    }
    throw e;
  }
}

/** OTP mode only: the credentials for the API once the user typed the code. */
export function proofFor(challenge: PhoneChallenge, code: string): PhoneProof {
  return {
    phoneNumber: challenge.phoneNumber,
    challengeId: challenge.challengeId,
    code,
  };
}

/**
 * The user typed the code: the proof for the API, in either mode.
 * Firebase: confirms the code with Firebase and returns a fresh ID token.
 */
export function confirmCode(
  challenge: PhoneChallenge,
  code: string,
): Promise<PhoneProof> {
  return trackBusy(() => confirmCodeNow(challenge, code));
}

async function confirmCodeNow(
  challenge: PhoneChallenge,
  code: string,
): Promise<PhoneProof> {
  if (challenge.verifier !== 'firebase') {
    return proofFor(challenge, code);
  }
  const id = challenge.challengeId;
  // Already confirmed, but the API login didn't go through (e.g. offline):
  // send the same proof again. The code itself can't be confirmed twice.
  const kept = confirmedProofs.get(id);
  if (kept && Date.now() - kept.at < PROOF_REUSE_MS) {
    return kept.proof;
  }
  confirmedProofs.delete(id);
  const confirmation = confirmations.get(id);
  if (!confirmation) {
    throw new ApiError({
      status: 0,
      code: 'OTP_CHALLENGE_NOT_FOUND',
      message: 'This code is no longer valid. Request a new one.',
    });
  }
  try {
    const credential = await confirmation.confirm(code);
    if (!credential?.user) {
      throw Object.assign(new Error('no user'), {
        code: 'auth/invalid-verification-code',
      });
    }
    const proof = { idToken: await getIdToken(credential.user, true) };
    confirmations.delete(id);
    wrongTries.delete(id);
    confirmedProofs.set(id, { proof, at: Date.now() });
    return proof;
  } catch (e) {
    const err = fromFirebase(e);
    if (isApiError(err, 'INVALID_OTP')) {
      throw wrongCode(id);
    }
    throw err;
  }
}

/**
 * Counts a wrong code like the API does in OTP mode, with the same words:
 * "That code didn't match. 2 tries left." After the last try the
 * verification is dropped, so only a new code helps.
 */
function wrongCode(id: string): ApiError {
  const tries = (wrongTries.get(id) ?? 0) + 1;
  wrongTries.set(id, tries);
  const left = Math.max(0, FIREBASE_MAX_TRIES - tries);
  if (left === 0) {
    confirmations.delete(id);
    wrongTries.delete(id);
  }
  return new ApiError({
    status: 401,
    code: 'INVALID_OTP',
    message:
      left > 0
        ? `That code didn't match. ${left} ${left === 1 ? 'try' : 'tries'} left.`
        : "That code didn't match. Request a new code.",
    details: { attemptsRemaining: left },
  });
}

/**
 * Android can read the SMS and finish the Firebase sign-in by itself. While
 * the code screen is open this calls `done` with the proof; the screen then
 * skips the code boxes (the same code can't be confirmed twice).
 */
export function onAutoVerified(
  challenge: PhoneChallenge,
  done: (proof: PhoneProof) => void,
): () => void {
  // iOS never verifies by itself: there the listener would only see the
  // sign-in that confirmCode() just did, and the screen would log in twice
  // with one single-use token (401 PHONE_PROOF_ALREADY_USED).
  if (challenge.verifier !== 'firebase' || Platform.OS !== 'android') {
    return () => {};
  }
  return onAuthStateChanged(getAuth(), user => {
    if (user?.phoneNumber === challenge.phoneNumber) {
      getIdToken(user, true).then(idToken => done({ idToken }), () => {});
    }
  });
}

/**
 * Firebase only verifies the number: the API's tokens are the real session.
 * Call once the API accepted the proof, and on sign-out.
 */
export async function endFirebaseSession(challenge?: PhoneChallenge) {
  if (challenge) {
    forget(challenge.challengeId);
  }
  const auth = getAuth();
  if (auth.currentUser) {
    await signOut(auth).catch(() => {});
  }
}

/** Drops everything kept for one Firebase verification. */
function forget(id: string) {
  confirmations.delete(id);
  wrongTries.delete(id);
  confirmedProofs.delete(id);
}

/** Firebase errors ("auth/…") → the app's ApiError codes, so screens show one style of message. */
function fromFirebase(e: unknown): unknown {
  const code = (e as { code?: unknown } | null)?.code;
  if (e instanceof ApiError || typeof code !== 'string' || !code.startsWith('auth/')) {
    return e;
  }
  const known: Record<string, [string, string]> = {
    'auth/invalid-verification-code': ['INVALID_OTP', "That code didn't match."],
    'auth/missing-verification-code': ['INVALID_OTP', 'Enter the 6-digit code.'],
    'auth/code-expired': ['OTP_EXPIRED', 'This code has expired. Request a new one.'],
    'auth/session-expired': ['OTP_EXPIRED', 'This code has expired. Request a new one.'],
    'auth/invalid-phone-number': ['INVALID_PROVIDER_CREDENTIALS', 'Enter a 10-digit mobile number'],
    'auth/too-many-requests': ['RATE_LIMITED', 'Too many attempts. Try again later.'],
    'auth/quota-exceeded': ['OTP_SEND_LIMIT', 'Too many codes were requested today. Try again later.'],
    'auth/network-request-failed': ['NETWORK_ERROR', "Can't reach Calorie Corner. Check your connection."],
    // The user closed Firebase's reCAPTCHA page (the fallback check).
    'auth/web-context-cancelled': ['PHONE_VERIFICATION_CANCELLED', 'Verification was cancelled. Try again.'],
    'auth/user-disabled': ['ACCOUNT_DISABLED', "This account can't be used. Contact support."],
    // Firebase couldn't send the SMS. The iOS SDK reports server errors it
    // doesn't know as internal-error, e.g. BILLING_NOT_ENABLED: a project on
    // the free Spark plan can't send real SMS (test numbers still work).
    'auth/internal-error': ['PHONE_SMS_UNAVAILABLE', "We couldn't send the code right now. Try again later."],
  };
  const [appCode, message] = known[code] ?? [
    'PHONE_VERIFICATION_FAILED',
    'We could not verify your number. Try again.',
  ];
  // Dev builds keep Firebase's own sentence too: unmapped setup errors (e.g.
  // "The reCAPTCHA SDK is not linked…") arrive as auth/unknown.
  const native = (e as { message?: unknown }).message;
  return new ApiError({
    status: 0,
    code: appCode,
    message,
    details: {
      firebaseCode: code,
      ...(__DEV__ && typeof native === 'string'
        ? { firebaseMessage: native.replace(/^\[[^\]]*\]\s*/, '').slice(0, 200) }
        : {}),
    },
  });
}

/** Test hook. */
export function __resetVerifierForTests() {
  mode = null;
  confirmations.clear();
  wrongTries.clear();
  confirmedProofs.clear();
}
