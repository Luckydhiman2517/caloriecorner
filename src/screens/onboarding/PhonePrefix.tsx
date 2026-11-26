import { StyleSheet, View } from 'react-native';
import { Text } from '../../components';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';

/** "+91" block before a phone input, 1px Line divider on its right. */
export function PhonePrefix() {
  return (
    <View style={styles.prefix}>
      <Text style={styles.prefixText}>+91</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  prefix: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRightWidth: 1,
    borderRightColor: colors.line,
  },
  prefixText: { ...ff('body', 600), fontSize: 16, color: colors.ink },
});
