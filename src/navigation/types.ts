import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { Order } from '../api/orders';
import type { Address } from '../api/types';
import type { PhoneChallenge } from '../auth/phoneVerifier';
import type { Place } from '../screens/onboarding/places';

/**
 * One route per design artboard. Comment = the artboard file it recreates.
 */
export type RootStackParamList = {
  // 1 · Onboarding & sign-in
  Welcome: undefined; // Onboard-Welcome
  Login: undefined; // Onboard-Login
  /**
   * phone: 10 national digits the code went to; challenge: the code just
   * sent (its purpose: sign in, "verify it's you", or a new number);
   * newPhone: after "verify it's you", the new number to prove next.
   */
  VerifyPhone:
    | { phone: string; challenge?: PhoneChallenge; newPhone?: string }
    | undefined; // Onboard-OTP
  /**
   * returnTo: opened from outside onboarding — to change the delivery
   * address (Home header, Checkout) or to add one (Saved addresses);
   * saving goes back there instead of on to the goal.
   */
  Location: { returnTo?: AddressReturn } | undefined; // Onboard-Location
  /** address: edit this saved address (from Saved addresses). */
  LocationConfirm:
    | { place: Place; returnTo?: AddressReturn; address?: Address }
    | undefined; // Onboard-LocationConfirm
  PickGoal: undefined; // Onboard-Goal
  Diet: undefined; // Onboard-Diet
  SignInStates: undefined; // Onboard-States
  // 2 · Product
  Home: undefined; // Product-Home
  HomeGroceries: undefined; // Product-HomeGroceries
  Listing: undefined; // Product-Listing
  Menu: undefined; // Product-Menu
  /** productId: the meal to show (default: the first on the menu). */
  Meal: { productId?: string } | undefined; // Product-Meal
  /** productId: the grocery to show (default: the first on the menu). */
  Item: { productId?: string } | undefined; // Product-Item
  ProductStates: undefined; // Product-States
  // 3 · Cart
  Cart: undefined; // Cart-Cart
  Checkout: undefined; // Cart-Checkout
  /**
   * orderId: a placed order (order: what POST /orders returned, shown until
   * it reloads). Without it: the design's sample tracking board.
   */
  Tracking: { orderId: string; order?: Order } | undefined; // Cart-Tracking
  CartStates: undefined; // Cart-States
  // 4 · Account
  Account: undefined; // Account-Profile
  /** notice: one-off message, e.g. after the number changed. */
  EditProfile: { notice?: string } | undefined; // no board: built from the account parts
  ChangeNumber: undefined; // no board: Login's number field
  CompleteProfile: undefined; // Account-CompleteProfile
  Goal: undefined; // Account-Goal
  Calories: undefined; // Account-Calories
  Orders: undefined; // Account-Orders
  /** notice: one-off message, e.g. "Address added." */
  SavedAddresses: { notice?: string } | undefined; // no board: built from the account parts
  // Dev-only index of every screen
  Screens: undefined;
};

export type RouteName = keyof RootStackParamList;

/** Screens that open Location outside onboarding (see Location). */
export type AddressReturn =
  | 'Home'
  | 'HomeGroceries'
  | 'Checkout'
  | 'SavedAddresses';

export type Nav = NativeStackNavigationProp<RootStackParamList>;

/** Typed navigation hook: `const nav = useNav(); nav.navigate('Cart')`. */
export const useNav = () => useNavigation<Nav>();

/**
 * Navigate to a route held in a variable (`navigateTo(nav, item.route)`).
 * With more than 25 routes TypeScript can't match a union of names against
 * navigate's per-route signatures, so this calls it through one signature.
 * Every route's params are optional, so a name alone is always valid.
 */
export function navigateTo(nav: Nav, route: RouteName, params?: object) {
  (
    nav.navigate as (this: Nav, screen: RouteName, params?: object) => void
  ).call(nav, route, params);
}

/**
 * Go back to a route held in a variable, popping what is above it (or open
 * it if it is not in the stack). Same typing workaround as navigateTo.
 */
export function popToRoute(nav: Nav, route: RouteName, params?: object) {
  (
    nav.popTo as (this: Nav, screen: RouteName, params?: object) => void
  ).call(nav, route, params);
}

/** Typed route params: `const params = useParams<'VerifyPhone'>()`. */
export const useParams = <R extends RouteName>() =>
  useRoute<RouteProp<RootStackParamList, R>>().params;
