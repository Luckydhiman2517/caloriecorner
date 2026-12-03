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

