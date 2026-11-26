import { StyleSheet, View } from 'react-native';
import { AppMark, Button, FoodLoader, Text } from '../../components';
import { colors } from '../../theme/colors';
import { type } from '../../theme/type';

/**
 * Shown while the app checks the saved session at launch. It repeats the
 * native launch screen (96px mark centred on Paper), so the hand-over is
 * invisible. With a saved session but no connection it offers a retry.
 */
export default function BootScreen({
  error,
  onRetry,
}: {
  error?: string | null;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.root}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel="Calorie Corner"
      >
        <AppMark size={96} />
      </View>
      {error ? (
        <View style={styles.offline}>
          <Text style={[type.body, styles.message]} accessibilityRole="alert">
            {error}
          </Text>
          <Button label="Try again" onPress={onRetry} style={styles.retry} />
        </View>
      ) : (
        <FoodLoader caption="Setting the table…" style={styles.loading} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: colors.paper,
  },
  // Absolutely placed under the mark so the mark stays where the launch
  // screen drew it.
  offline: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: '62%',
    alignItems: 'stretch',
  },
  message: { textAlign: 'center' },
  loading: { position: 'absolute', top: '62%', left: 20, right: 20 },
  retry: { marginTop: 16 },
});
