/* eslint-env jest */
// Native-module mocks for the test renderer.
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

// The dev-menu "all screens" item needs the native DevSettings module.
jest.mock('react-native/Libraries/Utilities/DevSettings', () => ({
  __esModule: true,
  default: { addMenuItem: jest.fn(), reload: jest.fn() },
}));

// `-ccInitialRoute` launch argument is read through iOS Settings.
jest.mock('react-native/Libraries/Settings/Settings', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    set: jest.fn(),
    watchKeys: jest.fn(),
    clearWatch: jest.fn(),
  },
}));

// Keychain (native): an in-memory stand-in, one item per service.
jest.mock('react-native-keychain', () => {
  const items = new Map();
  return {
    __esModule: true,
    ACCESSIBLE: {
      WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly',
    },
    __items: items,
    setGenericPassword: jest.fn(async (username, password, options = {}) => {
      items.set(options.service, { username, password, options });
      return { service: options.service, storage: 'memory' };
    }),
    getGenericPassword: jest.fn(async (options = {}) => {
      const item = items.get(options.service);
      return item
        ? { username: item.username, password: item.password, service: options.service, storage: 'memory' }
        : false;
    }),
    resetGenericPassword: jest.fn(async (options = {}) => items.delete(options.service)),
  };
});

// React Native Firebase Auth (native): a stand-in for phone sign-in. By default
// any code except "000000" confirms; tests override the jest.fn()s as needed.
jest.mock('@react-native-firebase/auth', () => {
  const state = {
    currentUser: null,
    settings: { appVerificationDisabledForTesting: false },
  };
  const auth = state;
  const fakeError = code => Object.assign(new Error(code), { code });
  return {
    __esModule: true,
    getAuth: jest.fn(() => auth),
    signInWithPhoneNumber: jest.fn(async (a, phoneNumber) => ({
      verificationId: `vid-${phoneNumber}`,
      // What the app check setting was when this verification started.
      appVerificationDisabled: a.settings.appVerificationDisabledForTesting,
      confirm: jest.fn(async code => {
        if (code === '000000') {
          throw fakeError('auth/invalid-verification-code');
        }
        state.currentUser = { uid: `uid-${phoneNumber}`, phoneNumber };
        return { user: state.currentUser };
      }),
    })),
    getIdToken: jest.fn(async user => `firebase-id-token-for-${user.phoneNumber}`),
    onAuthStateChanged: jest.fn(() => () => {}),
    signOut: jest.fn(async () => {
      state.currentUser = null;
    }),
  };
});
