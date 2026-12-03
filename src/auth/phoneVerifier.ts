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

/**
 * Verifies a mobile number and turns it into a proof for the API
 * (POST /auth/login, /auth/reauthenticate, PUT /users/me/phone, DELETE /users/me).
 *
 * The API texts its own 6-digit code (/auth/otp/request, /auth/otp/resend);
 * the proof is { phoneNumber, challengeId, code } and the server checks it
 * when the proof is used. GET /auth/providers must report the phone verifier
 * as "otp": any other verifier is VERIFIER_UNAVAILABLE in this build.
 *
 * Screens call sendCode → (resendCode) → proofFor.
 */

export type { CodePurpose };

export type PhoneChallenge = {
  /** Sign in, "verify it's you" (current number), or prove a new number. */
  purpose: CodePurpose;
  /** E.164, e.g. +919000000001. */
  phoneNumber: string;
  /** The server's challenge id. */
  challengeId: string;
  /** Masked number to show, e.g. "+91 90•••••001". */
  destination: string;
  codeLength: number;
  /** Device-clock times (ms), so a skewed phone clock can't break the countdown. */
  resendAt: number;
  expiresAt: number;
  resendsRemaining: number;
  /**
   * The code to show on screen, when the API returns it (development API
   * with OTP_DEV_SHOW_CODE). Only kept when devCodeEnabled (config/env).
   */
  devCode?: string;
};

/** The phone verifier the server uses (GET /auth/providers). */
async function verifierMode() {
  const { providers } = await getProviders();
  return providers.find(p => p.name === 'phone')?.settings.verifier;
}

function toChallenge(
  phoneNumber: string,
  dto: OtpChallengeDto,
  purpose: CodePurpose,
): PhoneChallenge {
  const now = Date.now();
  return {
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
  // One loader for the whole step (providers, then the code request).
  return trackBusy(() => startCode(phoneNumber, purpose));
}

async function startCode(
  phoneNumber: string,
  purpose: CodePurpose,
): Promise<PhoneChallenge> {
  // Asked for every new code, so a server that stops offering its own codes
  // is noticed without restarting the app.
  const verifier = await verifierMode();
  if (verifier !== 'otp') {
    throw unavailable(verifier);
  }
  return toChallenge(phoneNumber, await requestOtp(phoneNumber, purpose), purpose);
}

/**
 * Send another code on the same challenge. When it can't be resent any more
 * (too many wrong tries, or already replaced) this starts a fresh one.
 */
export function resendCode(challenge: PhoneChallenge): Promise<PhoneChallenge> {
  return trackBusy(() => resendCodeNow(challenge));
}

async function resendCodeNow(
  challenge: PhoneChallenge,
): Promise<PhoneChallenge> {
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

/** The credentials for the API once the user typed the code. */
export function proofFor(challenge: PhoneChallenge, code: string): PhoneProof {
  return {
    phoneNumber: challenge.phoneNumber,
    challengeId: challenge.challengeId,
    code,
  };
}
