import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../theme/colors';
import { ff } from '../theme/fonts';
import { em } from '../theme/type';
import { Span, Text } from './Text';

/**
 * App mark (Brand guidelines · 02 Logo): a Lime bitten-cookie smiley on a
 * Violet tile. Never smaller than 24px; the bite and the face stay at
 * every size. Never swap the tile and cookie colours.
 */
export function AppMark({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Rect width={40} height={40} rx={12} fill={colors.violet} />
      <Path
        d="M25.909 9.689A13 13 0 1 0 32.499 20.874A4.2 4.2 0 0 1 31.257 15.595A5.6 5.6 0 0 1 25.909 9.689Z"
        fill={colors.lime}
      />
      <Circle cx={14.6} cy={19.6} r={1.9} fill={colors.ink} />
      <Circle cx={21.8} cy={19.6} r={1.9} fill={colors.ink} />
      <Path
        d="M13.6 24.6 Q18.2 29 22.8 24.6"
        fill="none"
        stroke={colors.ink}
        strokeWidth={2.1}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/**
 * One-word, two-colour wordmark: "calorie" + "corner", Schibsted 800,
 * −0.04em, line-height 1.
 * On light: Ink + Violet. On Ink: white + Lime (never Violet text on Ink).
 */
export function Wordmark({
  size = 22,
  onDark = false,
}: {
  size?: number;
  onDark?: boolean;
}) {
  return (
    <Text
      style={[
        styles.word,
        onDark ? styles.calorieDark : styles.calorieLight,
        {
          fontSize: size,
          lineHeight: Math.round(size * 1.15),
          letterSpacing: em(-0.04, size),
        },
      ]}
    >
      calorie
      <Span style={onDark ? styles.cornerDark : styles.cornerLight}>corner</Span>
    </Text>
  );
}

/**
 * Mark + wordmark on an Ink pill (44 high, padding 0 14 0 6, gap 8) —
 * used over the Welcome photo.
 */
export function LogoPill({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.pill, style]}>
      <AppMark size={32} />
      <Wordmark size={22} onDark />
    </View>
  );
}

const styles = StyleSheet.create({
  word: {
    ...ff('display', 800),
  },
  calorieLight: { color: colors.ink },
  calorieDark: { color: '#FFFFFF' },
  cornerLight: { color: colors.violet },
  cornerDark: { color: colors.lime },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingLeft: 6,
    paddingRight: 14,
    borderRadius: 999,
    backgroundColor: colors.ink,
    alignSelf: 'flex-start',
  },
});
