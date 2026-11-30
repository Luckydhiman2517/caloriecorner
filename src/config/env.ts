import { Platform } from 'react-native';
import { API_BASE_URL, API_TIMEOUT_MS, SHOW_DEV_CODE } from '@env';

/**
 * Build-time app settings, read from `.env` (`.env.production` for release
 * builds) by react-native-dotenv. They are compiled into the bundle, so they
 * are public: the API address and a timeout, never secrets.
 *
 * Metro caches compiled files, so after editing .env restart it with
 * `npx react-native start --reset-cache` (or change this file) to pick up
 * the new values.
 */

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

export type AppConfig = {
  /** e.g. "https://api.caloriecorner.in" — no trailing slash. */
  apiBaseUrl: string;
  timeoutMs: number;
};

const DEFAULT_TIMEOUT_MS = 15000;

/**
 * Checks and normalises API_BASE_URL:
 * - must be http(s)://host[:port][/path] with no credentials, query or hash;
 * - release builds accept https only, so tokens never travel in clear text;
 * - in development on Android, localhost / 127.0.0.1 is the emulator itself,
 *   so it is mapped to 10.0.2.2 (the host computer).
 */
export function resolveApiBaseUrl(
  raw: string | undefined,
  { dev, os }: { dev: boolean; os: string },
): string {
  const value = (raw ?? '').trim().replace(/\/+$/, '');
  if (!value) {
    throw new ConfigError(
      'API_BASE_URL is not set. Copy .env.example to .env, then restart Metro with --reset-cache.',
    );
  }
  const match = /^(https?):\/\/([^/?#@\s]+)(\/[^?#\s]*)?$/i.exec(value);
  if (!match) {
    throw new ConfigError(
      'API_BASE_URL must look like https://api.example.com (no user, query or #).',
    );
  }
  const scheme = match[1].toLowerCase();
  if (!dev && scheme !== 'https') {
    throw new ConfigError('Release builds need an https:// API_BASE_URL.');
  }
  let host = match[2];
  if (dev && os === 'android') {
    host = host.replace(/^(localhost|127\.0\.0\.1)(?=:|$)/i, '10.0.2.2');
  }
  return `${scheme}://${host}${match[3] ?? ''}`;
}

export function resolveTimeout(raw: string | undefined): number {
  const n = Number(raw);
  if (!raw || !Number.isFinite(n)) {
    return DEFAULT_TIMEOUT_MS;
  }
  return Math.min(60000, Math.max(1000, Math.round(n)));
}

/**
 * Whether the code screen shows the code the API returns (OTP_DEV_SHOW_CODE,
 * "DEV BUILD · YOUR CODE" + Fill in): always in development; in a release
 * build only when its .env sets SHOW_DEV_CODE=true (internal test builds
 * while no SMS is sent — never the store build). A production API never
 * returns the code either way.
 */
export const devCodeEnabled =
  __DEV__ || /^(1|true|yes)$/i.test((SHOW_DEV_CODE ?? '').trim());

let cached: AppConfig | null = null;

/** The checked settings. Throws ConfigError when .env is missing or unsafe. */
export function getConfig(): AppConfig {
  if (!cached) {
    cached = {
      apiBaseUrl: resolveApiBaseUrl(API_BASE_URL, {
        dev: __DEV__,
        os: Platform.OS,
      }),
      timeoutMs: resolveTimeout(API_TIMEOUT_MS),
    };
  }
  return cached;
}
