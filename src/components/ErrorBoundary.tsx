import { Component, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../theme/colors';
import { type } from '../theme/type';
import { AppMark } from './Logo';
import { Button } from './Button';
import { Text } from './Text';

/**
 * Keeps the app open when something unexpected breaks: instead of React
 * Native closing the app, the user sees a short message and "Try again",
 * which draws the screens afresh (the signed-in session is kept).
 *
 * Catches errors while drawing a screen, and, in release builds, uncaught
 * errors from taps, timers and promises (via the global error handler).
 * Development builds keep React Native's red error screen for those.
 */

type ErrorGlobal = {
  ErrorUtils?: {
    getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
    setGlobalHandler: (h: (error: unknown, isFatal?: boolean) => void) => void;
  };
};

let showError: ((error: unknown) => void) | null = null;
let installed = false;

function installGlobalHandler() {
  const utils = (globalThis as ErrorGlobal).ErrorUtils;
  if (installed || !utils || __DEV__) {
    return;
  }
  installed = true;
  const fallback = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    if (isFatal && showError) {
      showError(error); // the "Try again" screen instead of closing the app
      return;
    }
    // Non-fatal errors (they never close the app), or before the app drew
    // anything: React Native's own handling.
    fallback(error, isFatal);
  });
}

type Props = { children: ReactNode };
type State = { failed: boolean; attempt: number };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  componentDidMount() {
    installGlobalHandler();
    showError = () => this.setState({ failed: true });
  }

  componentWillUnmount() {
    showError = null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (__DEV__) {
      console.error('Screen failed to draw', error, info.componentStack);
    }
  }

  private retry = () =>
    this.setState(s => ({ failed: false, attempt: s.attempt + 1 }));

  render() {
    if (!this.state.failed) {
      // A new key draws everything afresh after "Try again".
      return <View key={this.state.attempt} style={styles.fill}>{this.props.children}</View>;
    }
    return (
      <View style={styles.screen} accessibilityRole="alert">
        <AppMark size={56} />
        <Text style={[type.h2, styles.title]}>Something went wrong</Text>
        <Text style={[type.body, styles.body]}>
          Sorry about that. Your account and data are safe.
        </Text>
        <Button label="Try again" onPress={this.retry} style={styles.button} />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: colors.paper,
  },
  title: { marginTop: 20, textAlign: 'center' },
  body: { marginTop: 8, textAlign: 'center' },
  button: { marginTop: 28, alignSelf: 'stretch' },
});
