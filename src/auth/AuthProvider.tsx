import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createAddress, getMe, updateProfile } from '../api/account';
import { logout } from '../api/auth';
import {
  endSession,
  hasStoredSession,
  onSessionEnded,
  startSession,
} from '../api/client';
import { ApiError, errorMessage } from '../api/errors';
import type {
  AccountView,
  Address,
  AuthResult,
  NewAddress,
  ProfilePatch,
} from '../api/types';
import { endFirebaseSession } from './phoneVerifier';
import { tokenStore } from './tokenStore';

/**
 * Who is signed in, and their account view (GET /users/me).
 *
 * - On launch: a stored refresh token → refresh + GET /users/me → signed in;
 *   no token → signed out; a token but no network → "offline" (Retry).
 * - signIn() after POST /auth/login, signOut() from Account.
 * - When the server ends the session (revoked, reused or expired refresh
 *   token, suspended account) the app returns to Welcome with a notice.
 */

export type AuthStatus = 'loading' | 'offline' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  status: AuthStatus;
  me: AccountView | null;
  /** Why start-up could not reach the API (status "offline"). */
  bootError: string | null;
  /** One-off message for Welcome, e.g. "You were signed out…". */
  notice: string | null;
  clearNotice: () => void;
  /** Changes on every sign-out, so per-user state (cart, diet) starts fresh. */
  sessionKey: number;
  retry: () => void;
  signIn: (result: AuthResult) => Promise<AccountView>;
  signOut: () => Promise<void>;
  /** GET /users/me again; `silent` for background refreshes (no loader). */
  refreshMe: (opts?: { silent?: boolean }) => Promise<AccountView>;
  saveProfile: (patch: ProfilePatch) => Promise<AccountView>;
  addAddress: (address: NewAddress) => Promise<Address>;
  /** Use an account view another call returned (e.g. PUT /users/me/phone). */
  replaceMe: (view: AccountView) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [me, setMe] = useState<AccountView | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sessionKey, setSessionKey] = useState(0);

  const signedOutLocally = useCallback((message: string | null) => {
    setMe(null);
    setStatus('signedOut');
    setNotice(message);
    setSessionKey(k => k + 1);
  }, []);

  useEffect(
    () =>
      onSessionEnded(code =>
        signedOutLocally(
          errorMessage(new ApiError({ status: 401, code, message: '' })),
        ),
      ),
    [signedOutLocally],
  );

  const boot = useCallback(async () => {
    setStatus('loading');
    setBootError(null);
    if (!(await hasStoredSession())) {
      setStatus('signedOut');
      return;
    }
    try {
      setMe(await getMe({ silent: true })); // the boot screen shows its own loader
      setStatus('signedIn');
    } catch (e) {
      if (await hasStoredSession()) {
        setBootError(errorMessage(e));
        setStatus('offline');
      } else {
        setStatus('signedOut'); // the server ended the session
      }
    }
  }, []);

  useEffect(() => {
    boot();
  }, [boot]);

  const refreshMe = useCallback(async (opts: { silent?: boolean } = {}) => {
    const view = await getMe(opts);
    setMe(view);
    setStatus('signedIn');
    return view;
  }, []);

  const signIn = useCallback(
    async (result: AuthResult) => {
      await startSession(result.tokens);
      setNotice(null);
      return refreshMe();
    },
    [refreshMe],
  );

  const signOut = useCallback(async () => {
    const refreshToken = await tokenStore.get();
    if (refreshToken) {
      try {
        await logout(refreshToken);
      } catch {
        // Offline or already revoked: still sign out on this device.
      }
    }
    await endSession();
    // A half-finished phone verification must not leave a Firebase user signed in.
    await endFirebaseSession();
    signedOutLocally(null);
  }, [signedOutLocally]);

  const saveProfile = useCallback(async (patch: ProfilePatch) => {
    const view = await updateProfile(patch);
    setMe(view);
    return view;
  }, []);

  const addAddress = useCallback(async (address: NewAddress) => {
    const { address: saved } = await createAddress(address);
    try {
      setMe(await getMe({ silent: true })); // onboarding.nextStep moves on to "goal"
    } catch {
      // The address is saved; the view catches up on the next call.
    }
    return saved;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      me,
      bootError,
      notice,
      clearNotice: () => setNotice(null),
      sessionKey,
      retry: boot,
      signIn,
      signOut,
      refreshMe,
      saveProfile,
      addAddress,
      replaceMe: setMe,
    }),
    [
      status,
      me,
      bootError,
      notice,
      sessionKey,
      boot,
      signIn,
      signOut,
      refreshMe,
      saveProfile,
      addAddress,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}

/**
 * Re-mounts its children on every sign-out, so the next person on this
 * phone never sees the previous person's cart, diet or screens.
 */
export function SessionScope({ children }: { children: ReactNode }) {
  const { sessionKey } = useAuth();
  return <Fragment key={sessionKey}>{children}</Fragment>;
}
