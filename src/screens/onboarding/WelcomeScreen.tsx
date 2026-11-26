import { useEffect } from 'react';
import {
  Image,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { images } from '../../assets/images';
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

/** Photo block height; the Ink sheet overlaps its last 28px. */
const HERO_H = 612;
/** muesli-bowl-hero.jpg is 1179×640. */
const PHOTO_W = 1179;
const PHOTO_H = 640;
/** CSS `object-position: 38% 50%`. */
const PHOTO_X = 0.38;
const PHOTO_Y = 0.5;

/** 1.1 Welcome — design file: Onboard-Welcome.dc.html */
export default function WelcomeScreen() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // "You were signed out…" after the server ended the session.
  const { notice, clearNotice } = useAuth();
  useEffect(() => {
    if (!notice) {
      return;
    }
    const id = setTimeout(clearNotice, 6000);
    return () => clearTimeout(id);
  }, [notice, clearNotice]);

  // object-fit: cover, positioned 38% across like the design.
  const scale = Math.max(width / PHOTO_W, HERO_H / PHOTO_H);
  const photo = {
    width: PHOTO_W * scale,
    height: PHOTO_H * scale,
    left: (width - PHOTO_W * scale) * PHOTO_X,
    top: (HERO_H - PHOTO_H * scale) * PHOTO_Y,
  };

  return (
    <Screen background={colors.ink} bottomGap={0} contentStyle={styles.content}>
      <View style={styles.hero}>
        <Image
          source={images.muesliBowlHero}
          accessible
          accessibilityRole="image"
          accessibilityLabel="Top-down bowl of yogurt with muesli, berries and dates"
          style={[styles.photo, photo]}
          resizeMode="cover"
        />
        <Svg
          width="100%"
          height={160 + insets.top}
          style={styles.scrim}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Defs>
            <LinearGradient id="welcomeScrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.ink} stopOpacity={0.6} />
              <Stop offset="1" stopColor={colors.ink} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#welcomeScrim)" />
        </Svg>

        {/* 3-step progress strip: photo 1 of 3 */}
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel="Photo 1 of 3"
          style={[styles.strip, { top: 12 + insets.top }]}
        >
          <View style={[styles.stripStep, styles.stripOn]} />
          <View style={styles.stripStep} />
          <View style={styles.stripStep} />
        </View>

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
        <Text style={styles.lede}>{"India's calorie-first food app."}</Text>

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
  content: { flexGrow: 1 },
  hero: { height: HERO_H, overflow: 'hidden' },
  photo: { position: 'absolute' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0 },
  strip: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    gap: 4,
  },
  stripStep: {
    flex: 1,
    height: 3,
    borderRadius: 999,
    backgroundColor: colors.white35,
  },
  stripOn: { backgroundColor: '#FFFFFF' },
  logo: { position: 'absolute', left: 16 },
  notice: { position: 'absolute', left: 16, right: 16 },
  sheet: {
    flexGrow: 1,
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
  lede: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: colors.onDarkMuted,
  },
  spacer: { flexGrow: 1, minHeight: 24 },
  cta: { gap: 10 },
  terms: { marginTop: 12 },
});
