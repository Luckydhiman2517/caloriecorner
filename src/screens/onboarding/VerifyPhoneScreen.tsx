import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { changePhone } from '../../api/account';
import { login, reauthenticate } from '../../api/auth';
import { errorMessage, isApiError } from '../../api/errors';
import type { AccountView, PhoneProof } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import {
  confirmCode,
  endFirebaseSession,
  onAutoVerified,
  resendCode,
  sendCode,
} from '../../auth/phoneVerifier';
import { routeFor } from '../../auth/routing';
import { devCodeEnabled } from '../../config/env';
import {
  Button,
  Icon,
  Screen,
  ScreenHeader,
  Span,
  Tap,
  Text,
} from '../../components';
import { useNav, useParams } from '../../navigation/types';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import { formatMobile } from '../../utils/validation';
import { FormError } from './FormError';

/** Re-renders every `ms` (0 = never) so countdowns tick. */
function useNow(ms: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!ms) {
      return;
    }
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** 24 → "0:24" */
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Errors after which this code can't be used any more: only a new one helps. */
const SPENT = [
  'OTP_ATTEMPTS_EXCEEDED',
  'OTP_EXPIRED',
  'OTP_CHALLENGE_NOT_FOUND',
  // Firebase mode: the API refused the ID token (too old, already used, or
  // not a phone sign-in). A new verification gives a new token.
  'PHONE_PROOF_EXPIRED',
  'PHONE_PROOF_ALREADY_USED',
  'PHONE_PROOF_INVALID',
];

/**
 * 1.4 Verify code · phone — design file: Onboard-OTP.dc.html; error and
 * resend states from Onboard-States.dc.html ("CODE · WRONG").
 *
 * The code's purpose decides what Verify does:
 * - login: POST /auth/login → signed in → Home, or the next onboarding step.
 * - reauth ("verify it's you", current number): POST /auth/reauthenticate,
 *   then a code goes to the new number (Change number).
 * - change_phone (new number): PUT /users/me/phone → back to Edit profile.
 */
export default function VerifyPhoneScreen() {
  const nav = useNav();
  const params = useParams<'VerifyPhone'>();
  const { signIn, refreshMe, me: account, replaceMe } = useAuth();
  const [challenge, setChallenge] = useState(params?.challenge);
  const purpose = challenge?.purpose ?? 'login';
  // Opened from the screens index there is no code request: show the drawn
  // screen (number and code) and just move on.
  const preview = !challenge;
  const sentTo = params
    ? `+91 ${formatMobile(params.phone)}`
    : '+91 98XXX XX210';
  const codeLength = challenge?.codeLength ?? 6;
  const [code, setCode] = useState(preview ? '482719' : '');
  const [error, setError] = useState<string | null>(null);
  const [spent, setSpent] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  /**
   * The proof was accepted (signed in, or "verify it's you" passed) but a
   * later step failed: retry that step, never the used code.
   */
  const loggedIn = useRef(false);
  /**
   * A login is in flight. The proof is single use, so the typed code and
   * Android's auto-verification must never both send one.
   */
  const busy = useRef(false);

  // Leaving without signing in (Edit number, Back): end any Firebase sign-in
  // a confirmed code left behind. Firebase only verifies; it never keeps a
  // session of its own.
  useEffect(
    () => () => {
      if (!loggedIn.current) {
        endFirebaseSession();
      }
    },
    [],
  );

  const now = useNow(preview ? 0 : 1000);
  const wait = challenge
    ? Math.max(0, Math.ceil((challenge.resendAt - now) / 1000))
    : 24;
  const canResend = !preview && (spent || wait === 0);

  /** "Verify it's you" passed: now prove the new number. */
  const continueToNewNumber = async () => {
    const newPhone = params?.newPhone;
    if (!newPhone) {
      nav.goBack();
      return;
    }
    const next = await sendCode(`+91${newPhone}`, 'change_phone');
    nav.replace('VerifyPhone', { phone: newPhone, challenge: next });
  };

  /** The API wants "verify it's you" before the number can change. */
  const verifyCurrentNumberFirst = async () => {
    const current = account?.user.phone;
    if (!current || !params) {
      return;
    }
    const reauth = await sendCode(current, 'reauth');
    nav.replace('VerifyPhone', {
      phone: current.replace(/^\+91/, ''),
      challenge: reauth,
      newPhone: params.phone,
    });
  };

  /** A verified number does what the code was for. */
  const complete = async (proof: PhoneProof) => {
    if (!challenge) {
      return;
    }
    if (purpose === 'reauth') {
      await reauthenticate(proof);
      loggedIn.current = true;
      await endFirebaseSession(challenge);
      await continueToNewNumber();
      return;
    }
    if (purpose === 'change_phone') {
      const { revokedSessions, ...view } = await changePhone(proof);
      loggedIn.current = true;
      await endFirebaseSession(challenge);
      replaceMe(view);
      nav.popTo('EditProfile', {
        notice:
          revokedSessions > 0
            ? `Number updated. ${revokedSessions} other ${
                revokedSessions === 1 ? 'device was' : 'devices were'
              } signed out.`
            : 'Number updated.',
      });
      return;
    }
    const result = await login(proof);
    loggedIn.current = true;
    // Firebase only verified the number; the API's tokens are the session.
    await endFirebaseSession(challenge);
    const me = await signIn(result);
    nav.reset({ index: 0, routes: [{ name: routeFor(me) }] });
  };

  // Firebase on Android can read the SMS and finish verification by itself:
  // sign in with that proof without waiting for the code to be typed.
  useEffect(() => {
    if (!challenge) {
      return;
    }
    return onAutoVerified(challenge, async proof => {
      if (loggedIn.current || busy.current) {
        return;
      }
      busy.current = true;
      setVerifying(true);
      setError(null);
      try {
        await complete(proof);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        busy.current = false;
        setVerifying(false);
      }
    });
    // complete() reads the latest render's values; re-subscribe per challenge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge]);

  const verify = async () => {
    if (!challenge) {
      nav.navigate('Location');
      return;
    }
    if (code.length !== codeLength) {
      setError(`Enter the ${codeLength}-digit code`);
      return;
    }
    if (busy.current) {
      return;
    }
    busy.current = true;
    setVerifying(true);
    setError(null);
    try {
      if (loggedIn.current && purpose === 'login') {
        const me: AccountView = await refreshMe();
        nav.reset({ index: 0, routes: [{ name: routeFor(me) }] });
      } else if (loggedIn.current && purpose === 'reauth') {
        await continueToNewNumber();
      } else {
        // OTP mode: the typed code; Firebase mode: a fresh ID token from Firebase.
        await complete(await confirmCode(challenge, code));
      }
    } catch (e) {
      if (purpose === 'change_phone' && isApiError(e, 'REAUTHENTICATION_REQUIRED')) {
        try {
          await endFirebaseSession(challenge);
          await verifyCurrentNumberFirst();
          return;
        } catch (inner) {
          setError(errorMessage(inner));
          return;
        }
      }
      setError(errorMessage(e));
      const left = isApiError(e, 'INVALID_OTP')
        ? (e.details as { attemptsRemaining?: number } | undefined)
            ?.attemptsRemaining
        : undefined;
      if (isApiError(e, ...SPENT) || left === 0) {
        setSpent(true);
        endFirebaseSession(challenge); // drop the used verification
      }
    } finally {
      busy.current = false;
      setVerifying(false);
    }
  };

  const resend = async () => {
    if (!challenge || resending) {
      return;
    }
    setResending(true);
    setError(null);
    try {
      setChallenge(await resendCode(challenge));
      setCode('');
      setSpent(false);
    } catch (e) {
      setError(errorMessage(e));
      if (isApiError(e, 'OTP_RESEND_TOO_SOON') && e.retryAfterSeconds) {
        const resendAt = Date.now() + e.retryAfterSeconds * 1000;
        setChallenge(c => (c ? { ...c, resendAt } : c));
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <Screen header={<ScreenHeader />}>
      <View style={styles.body}>
        <Text style={type.h1} accessibilityRole="header">
          {purpose === 'reauth' ? "Verify it's you" : 'Enter the code'}
        </Text>
        <View style={styles.sent}>
          <Text style={[type.body, styles.sentText]}>
            Sent to <Span style={styles.sentTo}>{sentTo}</Span> ·
          </Text>
          <Tap
            accessibilityRole="link"
            accessibilityLabel="Edit number"
            onPress={() =>
              purpose === 'login'
                ? nav.navigate('Login', undefined, { pop: true })
                : nav.goBack()
            }
            style={styles.edit}
          >
            <Text style={styles.editText}>{' Edit'}</Text>
          </Tap>
        </View>

        <Text style={[type.fieldLabel, styles.codeLabel]}>
          {codeLength}-digit code
        </Text>
        <CodeInput
          value={code}
          length={codeLength}
          error={error}
          autoFocus={!preview}
          onChange={t => {
            setCode(t);
            if (!spent) {
              setError(null);
            }
          }}
        />
        {error ? <FormError message={error} /> : null}
        {devCodeEnabled && challenge?.devCode ? (
          <DevCode
            code={challenge.devCode}
            onFill={() => {
              setCode((challenge.devCode ?? '').slice(0, codeLength));
              if (!spent) {
                setError(null);
              }
            }}
          />
        ) : null}

        {canResend ? (
          <View style={styles.resendLink}>
            <Text style={styles.resendText}>{"Didn't get it?"}</Text>
            <Tap
              accessibilityRole="button"
              accessibilityState={{ disabled: resending, busy: resending }}
              onPress={resend}
              hitSlop={{ left: 8, right: 8 }}
              style={styles.resendButton}
            >
              <Text style={styles.resendButtonText}>
                {resending ? 'Sending…' : 'Resend code'}
              </Text>
            </Tap>
          </View>
        ) : (
          <View style={styles.resend} accessibilityLiveRegion="none">
            <Icon name="clock" size={16} color={colors.ink3} />
            <Text style={type.small}>
              Resend code in <Span style={styles.tabular}>{clock(wait)}</Span>
            </Text>
          </View>
        )}

        {purpose === 'reauth' ? (
          <Text style={[type.small, styles.purposeNote]}>
            {"Then we'll text a code to your new number."}
          </Text>
        ) : null}
        <Button
          label={purpose === 'change_phone' ? 'Verify new number' : 'Verify & continue'}
          style={styles.cta}
          disabled={spent}
          loading={verifying}
          loadingLabel="Verifying…"
          onPress={verify}
        />
      </View>
    </Screen>
  );
}

/**
 * Dev builds, and internal release builds with SHOW_DEV_CODE=true
 * (config/env devCodeEnabled): the code, when the app knows it — the
 * development API returns it (OTP_DEV_SHOW_CODE) or it is a Firebase test
 * number. Lets you sign in with any number while no SMS is sent. Other
 * builds never get a code (PhoneChallenge.devCode is dropped there).
 */
function DevCode({ code, onFill }: { code: string; onFill: () => void }) {
  const build = __DEV__ ? 'DEV BUILD' : 'TEST BUILD';
  return (
    <View style={styles.devCode}>
      <View
        style={styles.devCodeBody}
        accessible
        accessibilityLabel={`${__DEV__ ? 'Development' : 'Test'} build. Your code is ${code.split('').join(' ')}`}
      >
        <Text style={styles.devCodeLabel}>{`${build} · YOUR CODE`}</Text>
        <Text style={styles.devCodeValue} selectable>
          {code}
        </Text>
      </View>
      <Tap
        accessibilityRole="button"
        accessibilityLabel="Fill in the code"
        onPress={onFill}
        style={styles.devCodeFill}
      >
        <Text style={styles.devCodeFillText}>Fill in</Text>
      </Tap>
    </View>
  );
}

/**
 * Six 48×56 code boxes (r14, 1px Line Strong; the next box to fill gets
 * 2px Ink; 1.5px Chili while there is an error) over a transparent
 * one-time-code input.
 */
function CodeInput({
  value,
  length,
  error,
  autoFocus,
  onChange,
}: {
  value: string;
  length: number;
  error: string | null;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}) {
  const active = Math.min(value.length, length - 1);
  return (
    <View style={styles.code}>
      <View
        style={styles.codeRow}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {Array.from({ length }, (_, i) => (
          <View
            key={i}
            style={[
              styles.codeBox,
              error
                ? styles.codeBoxError
                : i === active
                ? styles.codeBoxActive
                : null,
            ]}
          >
            <Text style={styles.codeDigit}>{value.charAt(i)}</Text>
          </View>
        ))}
      </View>
      <TextInput
        value={value}
        onChangeText={t => onChange(t.replace(/[^0-9]/g, '').slice(0, length))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus={autoFocus}
        maxLength={length}
        accessibilityLabel={`${length}-digit code`}
        accessibilityHint={error ?? undefined}
        caretHidden
        contextMenuHidden
        selectionColor="transparent"
        underlineColorAndroid="transparent"
        style={styles.codeInput}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 20, paddingHorizontal: 20 },
  sent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 8,
  },
  sentText: { flexShrink: 1 },
  sentTo: { ...ff('body', 600), color: colors.ink },
  edit: {
    minHeight: 44,
    marginVertical: -11,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    justifyContent: 'center',
  },
  editText: { ...type.body, ...ff('body', 600), color: colors.violetDeep },
  codeLabel: { marginTop: 28, marginBottom: 8 },
  code: { height: 56 },
  codeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    height: 56,
  },
  codeBox: {
    width: 48,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeBoxActive: { borderWidth: 2, borderColor: colors.ink },
  codeBoxError: { borderWidth: 1.5, borderColor: colors.chili },
  codeDigit: { ...ff('display', 700), fontSize: 22, color: colors.ink },
  codeInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'transparent',
    // Android ignores a transparent text colour on inputs, so hide the whole
    // field there (it still takes taps). iOS stops hit-testing at opacity 0.
    opacity: Platform.OS === 'android' ? 0 : 1,
    ...ff('body', 400),
    fontSize: 16,
  },
  resend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  devCode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 4,
    borderRadius: 14,
    backgroundColor: colors.lilac,
  },
  devCodeBody: { flex: 1, minWidth: 0 },
  devCodeLabel: {
    ...ff('mono', 500),
    fontSize: 11,
    lineHeight: 14,
    color: colors.ink3,
  },
  devCodeValue: {
    ...ff('display', 800),
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 4,
    color: colors.ink,
  },
  devCodeFill: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  devCodeFillText: { ...ff('body', 600), fontSize: 14, color: colors.violetDeep },
  resendLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  resendText: { fontSize: 14, lineHeight: 20, color: colors.ink2 },
  resendButton: { minHeight: 44, justifyContent: 'center' },
  resendButtonText: {
    ...ff('body', 600),
    fontSize: 14,
    color: colors.violetDeep,
  },
  cta: { marginTop: 28 },
  purposeNote: { marginTop: 20 },
});
