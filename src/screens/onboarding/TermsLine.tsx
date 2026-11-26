import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Tap, Text } from '../../components';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';

/**
 * "By continuing you agree to our Terms & Privacy Policy" — the legal line
 * under Welcome and Log in. 12/16, centred. The two links are 600 +
 * underline with a 44px hit (14px above and below, 4px each side).
 * Light: Ink-3 text, Ink-2 links. `onDark`: On-dark muted text, white links.
 */
export function TermsLine({
  onDark = false,
  style,
}: {
  onDark?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const text = [styles.text, { color: onDark ? colors.onDarkMuted : colors.ink3 }];
  const link = onDark ? '#FFFFFF' : colors.ink2;
  return (
    <View style={[styles.row, style]}>
      <Text style={text}>{'By continuing you agree to our '}</Text>
      <TermsLink label="Terms" color={link} />
      <Text style={text}>{' & '}</Text>
      <TermsLink label="Privacy Policy" color={link} />
    </View>
  );
}

function TermsLink({ label, color }: { label: string; color: string }) {
  return (
    <Tap accessibilityRole="link" hitSlop={HIT} pressScale={1}>
      <Text style={[styles.text, styles.link, { color }]}>{label}</Text>
    </Tap>
  );
}

const HIT = { top: 14, bottom: 14, left: 4, right: 4 };

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: { fontSize: 12, lineHeight: 16 },
  link: { ...ff('body', 600), textDecorationLine: 'underline' },
});
