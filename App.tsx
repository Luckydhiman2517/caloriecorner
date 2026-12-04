/**
 * Calorie Corner
 *
 * @format
 */

import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, SessionScope } from './src/auth/AuthProvider';
import { ErrorBoundary, GlobalLoader } from './src/components';
import { RootNavigator } from './src/navigation/RootNavigator';
import { CartProvider } from './src/state/cart';
import { CatalogProvider } from './src/state/catalog';
import { DietProvider } from './src/state/diet';
import { GoalProvider } from './src/state/goal';

function App() {
  return (
    <SafeAreaProvider>
      {/* Something unexpected breaks: "Try again" instead of the app closing. */}
      <ErrorBoundary>
        <AuthProvider>
          {/* The shop's menu (public): loaded once, kept across sign-outs. */}
          <CatalogProvider>
            {/* Re-mounted on sign-out: the next user starts with a clean slate. */}
            <SessionScope>
              <DietProvider>
                <GoalProvider>
                  <CartProvider>
                    <StatusBar barStyle="dark-content" />
                    <RootNavigator />
                  </CartProvider>
                </GoalProvider>
              </DietProvider>
            </SessionScope>
          </CatalogProvider>
          {/* The food loader, over everything, while an API call runs. */}
          <GlobalLoader />
        </AuthProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

export default App;
