/**
 * Errors from the Calorie Corner API, and the words the app shows for them.
 * The API answers `{ success: false, error: { code, message, details?,
 * requestId } }`; network problems become NETWORK_ERROR or TIMEOUT.
 */

export type FieldIssue = { path: string; message: string; code?: string };

export class ApiError extends Error {
  /** HTTP status; 0 when the request never got an answer. */
  readonly status: number;
  /** Stable machine code, e.g. INVALID_OTP, RATE_LIMITED, NETWORK_ERROR. */
  readonly code: string;
  readonly details?: unknown;
  /** Quote this to support (it is in the server logs). */
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;

  constructor(init: {
    status: number;
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
    retryAfterSeconds?: number;
  }) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.details = init.details;
    this.requestId = init.requestId;
    this.retryAfterSeconds = init.retryAfterSeconds;
  }
}

export const isApiError = (e: unknown, ...codes: string[]): e is ApiError =>
  e instanceof ApiError && (codes.length === 0 || codes.includes(e.code));

/** Codes that mean "this device is no longer signed in". */
export const SESSION_ENDED_CODES = [
  'SESSION_REVOKED',
  'SESSION_EXPIRED',
  'REFRESH_TOKEN_REUSED',
  'REFRESH_TOKEN_EXPIRED',
  'REFRESH_TOKEN_REQUIRED',
  'INVALID_REFRESH_TOKEN',
  'AUTHENTICATION_REQUIRED',
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_DISABLED',
];

function issues(e: ApiError): FieldIssue[] {
  return Array.isArray(e.details)
    ? e.details.filter(
        (d): d is FieldIssue =>
          !!d && typeof d.path === 'string' && typeof d.message === 'string',
      )
    : [];
}

/**
 * Validation messages by field path ("flat", "height.cm"), for showing each
 * one under its field. Empty for any other kind of error.
 */
export function fieldErrors(e: unknown): Record<string, string> {
  if (!isApiError(e, 'VALIDATION_ERROR', 'INVALID_PROVIDER_CREDENTIALS')) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const d of issues(e)) {
    if (d.path && !out[d.path]) {
      out[d.path] = d.message;
    }
  }
  return out;
}

/** 45 → "45 s", 600 → "10 min", 5400 → "2 h". */
export function formatWait(seconds: number): string {
  const s = Math.max(1, Math.ceil(seconds));
  if (s < 60) {
    return `${s} s`;
  }
  if (s < 3600) {
    return `${Math.ceil(s / 60)} min`;
  }
  return `${Math.ceil(s / 3600)} h`;
}

const NETWORK = "Can't reach Calorie Corner. Check your connection.";
const SIGNED_OUT = 'You were signed out. Please sign in again.';

/** One short sentence for the user, in the app's voice. */
export function errorMessage(e: unknown): string {
  if (!(e instanceof ApiError)) {
    return 'Something went wrong. Try again.';
  }
  const wait = e.retryAfterSeconds ? formatWait(e.retryAfterSeconds) : null;
  switch (e.code) {
    case 'NETWORK_ERROR':
      return NETWORK;
    case 'TIMEOUT':
      return 'Calorie Corner is taking too long to answer. Try again.';
    case 'SERVER_UNREACHABLE':
      // A tunnel or host answered instead of the API (api/client.ts).
      return "Calorie Corner's server isn't answering right now. Try again in a moment.";
    case 'CONFIG_ERROR':
      return e.message;
    case 'RATE_LIMITED':
      return wait
        ? `Too many attempts. Try again in ${wait}.`
        : 'Too many attempts. Try again later.';
    case 'OTP_SEND_LIMIT':
      return wait
        ? `Too many codes were requested. Try again in ${wait}.`
        : 'Too many codes were requested. Try again later.';
    case 'OTP_RESEND_TOO_SOON':
      return wait
        ? `Wait ${wait} before asking for another code.`
        : 'Wait a moment before asking for another code.';
    case 'OTP_RESEND_LIMIT':
      return 'Too many codes were sent. Go back and request a new code.';
    case 'INVALID_OTP':
      // The server's copy matches the design: "That code didn't match. 2 tries left."
      return e.message || "That code didn't match.";
    case 'OTP_ATTEMPTS_EXCEEDED':
      return 'Too many incorrect attempts. Request a new code.';
    case 'OTP_EXPIRED':
      return 'This code has expired. Request a new one.';
    case 'OTP_CHALLENGE_NOT_FOUND':
      return 'This code is no longer valid. Request a new one.';
    case 'OTP_DELIVERY_FAILED':
      return "We couldn't send the code. Try again in a moment.";
    case 'PHONE_COUNTRY_NOT_SUPPORTED':
      return 'Only Indian (+91) numbers are supported right now.';
    case 'INVALID_PROVIDER_CREDENTIALS':
      return 'Enter a 10-digit mobile number';
    case 'PHONE_PROOF_INVALID':
    case 'PHONE_PROOF_EXPIRED':
    case 'PHONE_PROOF_ALREADY_USED':
    case 'PHONE_VERIFICATION_FAILED': {
      // Dev builds name Firebase's own error code, so a setup problem (APNs
      // key, URL scheme, SHA fingerprint) can be read straight off the screen.
      const d = __DEV__
        ? (e.details as { firebaseCode?: unknown; firebaseMessage?: unknown } | undefined)
        : undefined;
      const firebaseCode = typeof d?.firebaseCode === 'string' ? d.firebaseCode : null;
      // auth/unknown says nothing; Firebase's own sentence does.
      const detail =
        firebaseCode === 'auth/unknown' && typeof d?.firebaseMessage === 'string'
          ? `${firebaseCode}: ${d.firebaseMessage}`
          : firebaseCode;
      return `Verification failed. Request a new code.${detail ? ` (${detail})` : ''}`;
    }
    case 'PHONE_SMS_UNAVAILABLE':
      // Dev builds name the usual cause so it can be fixed from the screen.
      return __DEV__
        ? "We couldn't send the code right now. (auth/internal-error: Firebase couldn't send the SMS. Real numbers need the Firebase project on the Blaze plan.)"
        : "We couldn't send the code right now. Try again later.";
    case 'PHONE_VERIFICATION_CANCELLED':
      return 'Verification was cancelled. Try again.';
    case 'REAUTHENTICATION_REQUIRED':
      return 'For your security, verify your current number first.';
    case 'PHONE_ALREADY_REGISTERED':
      return 'This number is already used by another Calorie Corner account.';
    case 'PHONE_UNCHANGED':
      return 'This is already your number.';
    case 'PHONE_MISMATCH':
      return 'Verify the number on your account.';
    case 'PROVIDER_OPERATION_UNSUPPORTED':
      // The server's phone verifier changed (e.g. to Firebase) while the app was open.
      return 'Phone sign-in was updated. Close and reopen the app, then try again.';
    case 'ACCOUNT_SUSPENDED':
    case 'ACCOUNT_DISABLED':
      return "This account can't be used. Contact support.";
    case 'ADDRESS_LIMIT_REACHED':
      return 'You can save up to 20 addresses.';
    case 'VERIFIER_UNAVAILABLE':
      return "Phone sign-in isn't available in this version of the app yet.";
    case 'VALIDATION_ERROR':
      return issues(e)[0]?.message ?? 'Check the highlighted fields.';
    default:
      if (SESSION_ENDED_CODES.includes(e.code)) {
        return SIGNED_OUT;
      }
      if (e.status >= 500 || e.code === 'DATABASE_UNAVAILABLE') {
        const ref = e.requestId ? ` (ref ${e.requestId.slice(0, 8)})` : '';
        return `Something went wrong on our side. Try again.${ref}`;
      }
      return e.message || 'Something went wrong. Try again.';
  }
}
