/** Build-time settings from .env (see .env.example and babel.config.js). */
declare module '@env' {
  export const API_BASE_URL: string | undefined;
  export const API_TIMEOUT_MS: string | undefined;
  export const SHOW_DEV_CODE: string | undefined;
}
