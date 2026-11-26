import { Platform } from 'react-native';
import { adoptAccessToken, request } from './client';
import type {
  AuthResult,
  OtpChallengeDto,
  PhoneProof,
  ProviderInfo,
} from './types';

/** Sign-in endpoints (docs/frontend-tracker.md §4.1–4.3, §4.12). */

/** Platform + a model name for the "signed-in devices" list. No identifiers. */
function device() {
  const c = (Platform as { constants?: Record<string, unknown> }).constants;
  if (Platform.OS === 'android') {
    const name = [c?.Brand, c?.Model].filter(Boolean).join(' ');
    return { platform: 'android' as const, ...(name ? { deviceName: name } : {}) };
  }
  if (Platform.OS === 'ios') {
    const idiom = c?.interfaceIdiom === 'pad' ? 'iPad' : 'iPhone';
    return { platform: 'ios' as const, deviceName: `${idiom} (iOS ${Platform.Version})` };
  }
  return { platform: 'other' as const };
}

/** GET /auth/providers — public; tells the app which phone verifier is on. */
export const getProviders = () =>
  request<{ providers: ProviderInfo[] }>('GET', '/auth/providers');

/** Why a code is sent. Account purposes need the signed-in user. */
export type CodePurpose = 'login' | 'reauth' | 'change_phone';

/**
 * POST /auth/otp/request — text a code (OTP mode).
 * - login: to `phoneNumber` (E.164, +91…)
 * - change_phone: to the NEW `phoneNumber` (needs a recent sign-in)
 * - reauth: to the number on the account (`phoneNumber` is not sent)
 */
export const requestOtp = (phoneNumber: string, purpose: CodePurpose = 'login') =>
  request<OtpChallengeDto>('POST', '/auth/otp/request', {
    body: {
      provider: 'phone',
      ...(purpose === 'login' ? {} : { purpose }),
      credentials: purpose === 'reauth' ? {} : { phoneNumber },
    },
    auth: purpose !== 'login',
  });

/** POST /auth/otp/resend — same challenge, new code (after the cooldown). */
export const resendOtp = (challengeId: string) =>
  request<OtpChallengeDto>('POST', '/auth/otp/resend', {
    body: { provider: 'phone', challengeId },
  });

/** POST /auth/login — log in or sign up with a verified number. */
export const login = (credentials: PhoneProof) =>
  request<AuthResult>('POST', '/auth/login', {
    body: { provider: 'phone', credentials, device: device() },
  });

/**
 * POST /auth/reauthenticate — "verify it's you" with a proof for the number
 * on the account. The response's access token carries a fresh sign-in time
 * and replaces the current one (the refresh token stays).
 */
export async function reauthenticate(credentials: PhoneProof) {
  const result = await request<{ tokens: { accessToken: string } }>(
    'POST',
    '/auth/reauthenticate',
    { body: { credentials }, auth: true },
  );
  adoptAccessToken(result.tokens.accessToken);
  return result;
}

/**
 * POST /auth/logout — revokes this device's session. Uses the refresh token
 * (no bearer needed), so it works even when the access token has expired.
 */
export const logout = (refreshToken: string) =>
  request<{ revokedSessions: number }>('POST', '/auth/logout', {
    body: { refreshToken, allDevices: false },
    timeoutMs: 5000,
  });
