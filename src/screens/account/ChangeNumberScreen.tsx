import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { secondsSinceSignIn } from '../../api/client';
import { errorMessage, isApiError } from '../../api/errors';
import { useAuth } from '../../auth/AuthProvider';
import { sendCode } from '../../auth/phoneVerifier';
import {
  BottomBar,
  Button,
  Icon,
  Screen,
  ScreenHeader,
  Text,
  TextField,
} from '../../components';
import { useNav } from '../../navigation/types';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import {
  formatMobile,
  mobileError,
  normalizeMobile,
} from '../../utils/validation';
import { PhonePrefix } from '../onboarding/PhonePrefix';
import { goBackOr } from './parts';

/** The API wants a sign-in from the last 15 minutes; check a little earlier. */
const RECENT_SIGN_IN_S = 14 * 60;

/**
 * Change number (Edit profile → Change). No design board: Login's number
 * field. The new number is proved with a code (PUT /users/me/phone). When the
 * last sign-in is older than 15 minutes the API first wants "verify it's
 * you": a code to the current number (POST /auth/reauthenticate), then the
 * new number gets its code.
 */
export default function ChangeNumberScreen() {
  const nav = useNav();
  const { me } = useAuth();
  const current = me?.user.phone ?? null; // E.164, +91…
  const currentDigits = current?.replace(/^\+91/, '') ?? '';
  const [digits, setDigits] = useState('');
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const problem = (d: string) =>
    mobileError(d) ?? (d === currentDigits ? 'This is already your number.' : null);
  const error = (touched && digits ? problem(digits) : null) ?? serverError;

  /** "Verify it's you" first: a code to the number on the account. */
  const verifyCurrentFirst = async () => {
    if (!current) {
      return;
    }
    const challenge = await sendCode(current, 'reauth');
    nav.navigate('VerifyPhone', {
      phone: currentDigits,
      challenge,
      newPhone: digits,
    });
  };

  const send = async () => {
    setTouched(true);
    if (problem(digits)) {
      return;
    }
    if (!current) {
      return; // design preview, nobody signed in
    }
    setSending(true);
    setServerError(null);
    try {
      const since = secondsSinceSignIn();
      if (since !== null && since < RECENT_SIGN_IN_S) {
        try {
          const challenge = await sendCode(`+91${digits}`, 'change_phone');
          nav.navigate('VerifyPhone', { phone: digits, challenge });
          return;
        } catch (e) {
          if (!isApiError(e, 'REAUTHENTICATION_REQUIRED')) {
            throw e;
          }
        }
      }
      await verifyCurrentFirst();
    } catch (e) {
      setServerError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen
      header={
        <ScreenHeader
          title="Change number"
          backLabel="Back to edit profile"
          onBack={() => goBackOr(nav, 'EditProfile')}
        />
      }
      footer={
        <BottomBar>
          <Button
            label="Send code"
            disabled={!digits}
            loading={sending}
            loadingLabel="Sending code…"
            onPress={send}
          />
        </BottomBar>
      }
      contentStyle={styles.main}
    >
      <Text style={type.h2} accessibilityRole="header">
        Your new number
      </Text>
      <Text style={[type.body, styles.lede]}>
        {`Now: ${me?.account.phoneMasked ?? '+91 98XXX XX210'}`}
      </Text>

      <TextField
        label="New mobile number"
        containerStyle={styles.field}
        prefix={<PhonePrefix />}
        value={formatMobile(digits)}
        onChangeText={text => {
          setDigits(normalizeMobile(text));
          setServerError(null);
        }}
        onBlur={() => setTouched(true)}
        error={error ?? undefined}
        placeholder="10-digit mobile number"
        keyboardType="number-pad"
        autoComplete="tel-national"
        textContentType="telephoneNumber"
        accessibilityLabel="New mobile number"
        accessibilityHint="+91"
        editable={!sending}
        style={styles.input}
      />

      <View style={styles.note}>
        <Icon name="info" size={20} color={colors.ink2} />
        <Text style={styles.noteText}>
          {"We'll text a code to the new number. If you signed in a while ago, " +
            "we'll first check it's you with a code to your current number. " +
            'Other phones signed in to your account will be signed out.'}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  main: { paddingTop: 12, paddingHorizontal: 20 },
  lede: { marginTop: 8 },
  field: { marginTop: 24 },
  input: { ...ff('body', 400) },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 20,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.lilac,
  },
  noteText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.ink2 },
});
