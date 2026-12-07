import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/AuthProvider';
import {
  Button,
  Icon,
  LogoPill,
  Screen,
  Span,
  Text,
  Toast,
} from '../../components';
import { useNav } from '../../navigation/types';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em } from '../../theme/type';
import { TermsLine } from './TermsLine';
import { WelcomePhotos } from './WelcomePhotos';

/**
 * 1.1 Welcome — design file: Onboard-Welcome.dc.html
 * One fixed page, never a scroll: the photos take whatever height the Ink
 * sheet leaves (the sheet overlaps their last 28px), so the CTA is always on
 * screen, from a small phone to a tall one.
 */
export default function WelcomeScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  // "You were signed out…" after the server ended the session.
  const { notice, clearNotice } = useAuth();
  useEffect(() => {
    if (!notice) {
      return;
    }
    const id = setTimeout(clearNotice, 6000);
    return () => clearTimeout(id);
  }, [notice, clearNotice]);

  return (
    <Screen
      scroll={false}
      background={colors.ink}
      bottomGap={0}
      contentStyle={styles.content}
    >
      <View style={styles.hero}>
        <WelcomePhotos />

        <LogoPill style={[styles.logo, { top: 28 + insets.top }]} />

        {notice ? (
          <Toast
            message={notice}
            action="OK"
            onAction={clearNotice}
            style={[styles.notice, { top: 88 + insets.top }]}
          />
        ) : null}
      </View>

      <View style={styles.sheet}>
        <Text style={styles.h1} accessibilityRole="header">
          Welcome to{'\n'}
          <Span style={styles.h1Accent}>Calorie Corner</Span>
        </Text>

        <View style={styles.spacer} />

        <Button
          label="Continue with phone"
          left={<Icon name="mobile" size={20} color="#FFFFFF" />}
          style={styles.cta}
          onPress={() => nav.navigate('Login')}
        />
        <TermsLine onDark style={styles.terms} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1 },
  hero: { flex: 1, overflow: 'hidden' },
  logo: { position: 'absolute', left: 16 },
  notice: { position: 'absolute', left: 16, right: 16 },
  sheet: {
    marginTop: -28,
    paddingTop: 28,
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.ink,
  },
  h1: {
    ...ff('display', 800),
    fontSize: 34,
    lineHeight: 34,
    letterSpacing: em(-0.03, 34),
    textTransform: 'uppercase',
    color: '#FFFFFF',
  },
  h1Accent: { color: colors.lime },
  spacer: { height: 28 },
  cta: { gap: 10 },
  terms: { marginTop: 12 },
});
