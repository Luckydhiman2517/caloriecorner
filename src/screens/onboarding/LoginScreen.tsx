import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppMark,
  Button,
  Screen,
  ScreenHeader,
  Text,
  TextField,
  Wordmark,
} from '../../components';
import { errorMessage } from '../../api/errors';
import { sendCode } from '../../auth/phoneVerifier';
import { useNav } from '../../navigation/types';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import {
  formatMobile,
  mobileError,
  normalizeMobile,
} from '../../utils/validation';
import { PhonePrefix } from './PhonePrefix';
import { TermsLine } from './TermsLine';

/** 1.2 Log in — design file: Onboard-Login.dc.html */
export default function LoginScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  /** National digits only; shown grouped as "98765 43210". */
  const [digits, setDigits] = useState('');
  /** Errors show after the field is left or Get OTP is tapped, then live. */
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  /** What the API said (rate limit, offline…); cleared when the number changes. */
  const [serverError, setServerError] = useState<string | null>(null);
  const error = (touched && digits ? mobileError(digits) : null) ?? serverError;

  /** "Get OTP": text a code (POST /auth/otp/request), then the code screen. */
  const getOtp = async () => {
    setTouched(true);
    if (mobileError(digits)) {
      return;
    }
    setSending(true);
    setServerError(null);
    try {
      const challenge = await sendCode(`+91${digits}`);
      nav.navigate('VerifyPhone', { phone: digits, challenge });
    } catch (e) {
      setServerError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen
      header={
        <ScreenHeader right={<View style={styles.headerSpacer} />}>
          <View style={styles.logo}>
            <AppMark size={32} />
            <Wordmark size={22} />
          </View>
        </ScreenHeader>
      }
      footer={
        <TermsLine
          style={[styles.legal, { paddingBottom: 24 + insets.bottom }]}
        />
      }
    >
      <View style={styles.body}>
        <Text style={type.h1} accessibilityRole="header">
          {"What's your number?"}
        </Text>
        <Text style={[type.body, styles.lede]}>
          {"We'll text you a 6-digit code."}
        </Text>

        <TextField
          label="Mobile number"
          containerStyle={styles.field}
          prefix={<PhonePrefix />}
          value={formatMobile(digits)}
          onChangeText={text => {
            setDigits(normalizeMobile(text));
            setServerError(null);
          }}
          editable={!sending}
          returnKeyType="done"
          onSubmitEditing={getOtp}
          onBlur={() => setTouched(true)}
          error={error ?? undefined}
          placeholder="10-digit mobile number"
          keyboardType="number-pad"
          autoComplete="tel-national"
          textContentType="telephoneNumber"
          accessibilityLabel="Mobile number"
          accessibilityHint="+91"
          style={styles.input}
        />

        <Button
          label="Get OTP"
          style={styles.otp}
          disabled={!digits}
          loading={sending}
          loadingLabel="Sending code…"
          onPress={getOtp}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  logo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  headerSpacer: { width: 44 },
  body: { paddingTop: 20, paddingHorizontal: 20 },
  lede: { marginTop: 8 },
  field: { marginTop: 28 },
  input: { ...ff('body', 400) },
  otp: { marginTop: 16 },
  legal: { paddingTop: 16, paddingHorizontal: 20 },
});
