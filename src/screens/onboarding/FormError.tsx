import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, Text } from '../../components';
import { colors } from '../../theme/colors';

/**
 * Error message from the States board (Onboard-States.dc.html):
 * 16px alert icon + 13/18 Chili. Chili is for form errors only.
 */
export function FormError({
  message,
  style,
}: {
  message: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.error, style]}
    >
      <View style={styles.icon}>
        <Icon name="alertCircle" size={16} color={colors.chili} />
      </View>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  error: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 8,
  },
  icon: { marginTop: 1 },
  text: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.chili },
});
