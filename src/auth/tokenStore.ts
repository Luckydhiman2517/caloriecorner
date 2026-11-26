import { Platform, Settings } from 'react-native';
import * as Keychain from 'react-native-keychain';

/**
 * Where the refresh token lives between launches: the iOS Keychain or the
 * Android Keystore-backed store, readable only by this app on this device
 * while it is unlocked, and never included in backups. The short-lived
 * access token stays in memory only (api/client.ts). Never AsyncStorage.
 */

const SERVICE = 'org.caloriecorner.session';
const ACCOUNT = 'refresh-token';
const OPTIONS = {
  service: SERVICE,
  accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/**
 * iOS keeps Keychain items when the app is deleted, so a reinstall would sign
 * the old account back in. A flag in the app's own defaults (which deleting
 * the app does remove) tells a fresh install apart; then the item is wiped.
 */
const INSTALL_FLAG = 'cc.sessionStoreReady';
let installChecked = false;

async function forgetPreviousInstall() {
  if (installChecked || Platform.OS !== 'ios') {
    return;
  }
  installChecked = true;
  try {
    if (!Settings.get(INSTALL_FLAG)) {
      await Keychain.resetGenericPassword({ service: SERVICE });
      Settings.set({ [INSTALL_FLAG]: 1 });
    }
  } catch {
    // Settings unavailable: keep whatever is stored.
  }
}

export const tokenStore = {
  async get(): Promise<string | null> {
    await forgetPreviousInstall();
    try {
      const item = await Keychain.getGenericPassword({ service: SERVICE });
      return item ? item.password : null;
    } catch {
      // Unreadable (for example the Keystore key was reset): treat as signed out.
      return null;
    }
  },

  async set(refreshToken: string): Promise<void> {
    await forgetPreviousInstall();
    const ok = await Keychain.setGenericPassword(ACCOUNT, refreshToken, OPTIONS);
    if (!ok) {
      throw new Error('Could not save the session securely.');
    }
  },

  async clear(): Promise<void> {
    try {
      await Keychain.resetGenericPassword({ service: SERVICE });
    } catch {
      // Nothing stored.
    }
  },
};
