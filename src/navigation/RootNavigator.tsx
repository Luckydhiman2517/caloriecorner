import { useEffect } from 'react';
import { DevSettings, Platform, Settings } from 'react-native';
import {
  createNavigationContainerRef,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../auth/AuthProvider';
import { routeFor } from '../auth/routing';
import { colors } from '../theme/colors';
import type { RootStackParamList, RouteName } from './types';

import BootScreen from '../screens/onboarding/BootScreen';
import WelcomeScreen from '../screens/onboarding/WelcomeScreen';
import LoginScreen from '../screens/onboarding/LoginScreen';
import VerifyPhoneScreen from '../screens/onboarding/VerifyPhoneScreen';
import LocationScreen from '../screens/onboarding/LocationScreen';
import LocationConfirmScreen from '../screens/onboarding/LocationConfirmScreen';
import PickGoalScreen from '../screens/onboarding/PickGoalScreen';
import DietScreen from '../screens/onboarding/DietScreen';
import SignInStatesScreen from '../screens/onboarding/SignInStatesScreen';
import HomeScreen from '../screens/product/HomeScreen';
import HomeGroceriesScreen from '../screens/product/HomeGroceriesScreen';
import ListingScreen from '../screens/product/ListingScreen';
import MenuScreen from '../screens/product/MenuScreen';
import MealScreen from '../screens/product/MealScreen';
import ItemScreen from '../screens/product/ItemScreen';
import ProductStatesScreen from '../screens/product/ProductStatesScreen';
import CartScreen from '../screens/cart/CartScreen';
import CheckoutScreen from '../screens/cart/CheckoutScreen';
import TrackingScreen from '../screens/cart/TrackingScreen';
import CartStatesScreen from '../screens/cart/CartStatesScreen';
import AccountScreen from '../screens/account/AccountScreen';
import ChangeNumberScreen from '../screens/account/ChangeNumberScreen';
import EditProfileScreen from '../screens/account/EditProfileScreen';
import CompleteProfileScreen from '../screens/account/CompleteProfileScreen';
import GoalScreen from '../screens/account/GoalScreen';
import CaloriesScreen from '../screens/account/CaloriesScreen';
import OrdersScreen from '../screens/account/OrdersScreen';
import SavedAddressesScreen from '../screens/account/SavedAddressesScreen';
import ScreensIndexScreen from '../screens/dev/ScreensIndexScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.paper,
    card: colors.paper,
  },
};

/** Tab-like screens switch without the push animation. */
const tab = { animation: 'fade' as const };

const ROUTES: RouteName[] = [
  'Welcome',
  'Login',
  'VerifyPhone',
  'Location',
  'LocationConfirm',
  'PickGoal',
  'Diet',
  'SignInStates',
  'Home',
  'HomeGroceries',
  'Listing',
  'Menu',
  'Meal',
  'Item',
  'ProductStates',
  'Cart',
  'Checkout',
  'Tracking',
  'CartStates',
  'Account',
  'EditProfile',
  'ChangeNumber',
  'CompleteProfile',
  'Goal',
  'Calories',
  'Orders',
  'SavedAddresses',
  'Screens',
];

/**
 * QA hook (debug builds): launch straight into any screen with an iOS launch
 * argument, e.g. `xcrun simctl launch booted <bundle id> -ccInitialRoute Home`
 * (or add `-ccInitialRoute Home` to the Xcode scheme's arguments).
 */
function qaInitialRoute(): RouteName | null {
  if (!__DEV__ || Platform.OS !== 'ios') {
    return null;
  }
  try {
    const requested = Settings.get('ccInitialRoute');
    return ROUTES.includes(requested) ? requested : null;
  } catch {
    return null;
  }
}

export function RootNavigator() {
  const { status, me, bootError, retry } = useAuth();

  useEffect(() => {
    if (__DEV__) {
      DevSettings.addMenuItem('Calorie Corner: all screens', () => {
        if (navigationRef.isReady()) {
          navigationRef.navigate('Screens');
        }
      });
    }
  }, []);

  // Checking the saved session (or offline with one): no screens yet.
  if (status === 'loading' || status === 'offline') {
    return (
      <BootScreen error={status === 'offline' ? bootError : null} onRetry={retry} />
    );
  }

  // Signed in → Home or the next onboarding step; otherwise Welcome.
  // Sign-out re-mounts this navigator (SessionScope), so it starts over here.
  const initial =
    qaInitialRoute() ??
    (status === 'signedIn' && me ? routeFor(me) : 'Welcome');

  return (
    <NavigationContainer ref={navigationRef} theme={theme}>
      <Stack.Navigator
        initialRouteName={initial}
        screenOptions={{
          headerShown: false,
          statusBarStyle: 'dark',
          contentStyle: { backgroundColor: colors.paper },
        }}
      >
        {/* 1 · Onboarding & sign-in */}
        {/* Ink screen with a dark scrim at the top: light status bar. */}
        <Stack.Screen
          name="Welcome"
          component={WelcomeScreen}
          options={{ statusBarStyle: 'light' }}
        />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="VerifyPhone" component={VerifyPhoneScreen} />
        <Stack.Screen name="Location" component={LocationScreen} />
        <Stack.Screen
          name="LocationConfirm"
          component={LocationConfirmScreen}
        />
        <Stack.Screen name="PickGoal" component={PickGoalScreen} />
        <Stack.Screen name="Diet" component={DietScreen} />
        <Stack.Screen name="SignInStates" component={SignInStatesScreen} />
        {/* 2 · Product */}
        <Stack.Screen name="Home" component={HomeScreen} options={tab} />
        <Stack.Screen
          name="HomeGroceries"
          component={HomeGroceriesScreen}
          options={tab}
        />
        <Stack.Screen name="Listing" component={ListingScreen} options={tab} />
        <Stack.Screen name="Menu" component={MenuScreen} />
        <Stack.Screen name="Meal" component={MealScreen} />
        <Stack.Screen name="Item" component={ItemScreen} />
        <Stack.Screen name="ProductStates" component={ProductStatesScreen} />
        {/* 3 · Cart */}
        <Stack.Screen name="Cart" component={CartScreen} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} />
        <Stack.Screen name="Tracking" component={TrackingScreen} />
        <Stack.Screen name="CartStates" component={CartStatesScreen} />
        {/* 4 · Account */}
        <Stack.Screen name="Account" component={AccountScreen} options={tab} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen name="ChangeNumber" component={ChangeNumberScreen} />
        <Stack.Screen
          name="CompleteProfile"
          component={CompleteProfileScreen}
        />
        <Stack.Screen name="Goal" component={GoalScreen} />
        <Stack.Screen name="Calories" component={CaloriesScreen} />
        <Stack.Screen name="Orders" component={OrdersScreen} options={tab} />
        <Stack.Screen name="SavedAddresses" component={SavedAddressesScreen} />
        {/* Dev index */}
        <Stack.Screen name="Screens" component={ScreensIndexScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
