import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { ff } from '../theme/fonts';
import { Icon } from './Icon';
import { Tap } from './Tap';
import { Text } from './Text';

/**
 * Chip · 36px visual inside a 44px hit (07.5, 07.7).
 * off    · white + 1px Line Strong, Ink 13px 600
 * on     · Ink, white text
 * kcal   · selected kcal shelf / allergy: Lime with Ink text and a
 *          16px check before the label
 */
export function Chip({
  label,
  state = 'off',
  left,
  right,
  onPress,
  style,
  accessibilityLabel,
}: {
  label: string;
  state?: 'off' | 'on' | 'kcal';
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const s = STATES[state];
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: state !== 'off' }}
      style={[styles.hit, style]}
    >
      <View
        style={[
          styles.chip,
          s.box,
          left || state === 'kcal' ? styles.withLeft : null,
          right ? styles.withRight : null,
        ]}
      >
        {left ??
          (state === 'kcal' ? (
            <Icon name="check" size={16} strokeWidth={2} color={colors.ink} />
          ) : null)}
        <Text style={[styles.text, s.text]} numberOfLines={1}>
          {label}
        </Text>
        {right}
      </View>
    </Tap>
  );
}

const STATES = {
  off: StyleSheet.create({
    box: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.lineStrong,
    },
    text: { color: colors.ink },
  }),
  on: StyleSheet.create({
    box: { backgroundColor: colors.ink, borderWidth: 1, borderColor: colors.ink },
    text: { color: '#FFFFFF' },
  }),
  kcal: StyleSheet.create({
    box: { backgroundColor: colors.lime, borderWidth: 1, borderColor: colors.lime },
    text: { color: colors.ink },
  }),
};

const styles = StyleSheet.create({
  hit: { height: 44, justifyContent: 'center' },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  withLeft: { paddingLeft: 12 },
  withRight: { paddingRight: 10 },
  text: { ...ff('body', 600), fontSize: 13, lineHeight: 18 },
});
