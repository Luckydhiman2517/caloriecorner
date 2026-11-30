module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      // `import { API_BASE_URL } from '@env'` — values come from .env
      // (.env.production for release builds) and are inlined at build time.
      'module:react-native-dotenv',
      {
        moduleName: '@env',
        path: '.env',
        // Only these names can be imported, so a secret that happens to be in
        // the build machine's environment can never end up in the bundle.
        allowlist: [
          'API_BASE_URL',
          'API_TIMEOUT_MS',
          'SHOW_DEV_CODE',
        ],
        safe: false,
        allowUndefined: true,
        quiet: true,
      },
    ],
  ],
};
