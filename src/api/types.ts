/**
 * Shapes of the Calorie Corner API (calories_corner_backend,
 * docs/frontend-tracker.md §4 and §6.1). Only what the app reads or sends.
 */

import type { Diet } from '../theme/colors';

export type UserStatus =
  | 'active'
  | 'suspended'
  | 'disabled'
  | 'deleted'
  | 'pending_verification';

export type User = {
  id: string;
  name: string | null;
  phone: string | null;
  phoneVerified: boolean;
  status: UserStatus;
};

export type Tokens = {
  accessToken: string;
  tokenType: 'Bearer';
  /** Seconds the access token lives (900). */
  expiresIn: number;
  /** Rotates on every refresh; reusing an old one revokes the session. */
  refreshToken: string;
  refreshTokenExpiresAt: string;
};

export type AuthResult = {
  status: 'AUTHENTICATED';
  provider: 'phone';
  isNewUser: boolean;
  user: User;
  session: { id: string; expiresAt: string };
  tokens: Tokens;
};

/** GET /auth/providers — which phone verifier the server uses. */
export type ProviderInfo = {
  name: string;
  displayName?: string;
  capabilities: string[];
  settings: {
    /** "otp" (the API texts its own codes) is the only one this app supports. */
    verifier?: string;
    allowedCountryCodes?: string[];
    codeLength?: number;
  };
};

/** POST /auth/otp/request and /auth/otp/resend. */
export type OtpChallengeDto = {
  challengeId: string;
  provider: 'phone';
  channel: 'sms';
  /** "+91 90•••••001" — safe to show. */
  destination: string;
  codeLength: number;
  expiresAt: string;
  resendAvailableAt: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
  attemptsAllowed: number;
  resendsRemaining: number;
  /** Development API only (OTP_DEV_SHOW_CODE): the code itself, shown by dev builds. */
  devCode?: string;
};

/** What `credentials` holds on /auth/login for a phone sign-in. */
export type PhoneProof = { phoneNumber: string; challengeId: string; code: string };

export type Goal = 'lose' | 'gain' | 'muscle' | 'maintain' | 'healthier';
export type Activity = 'desk' | 'casual' | 'gym' | 'beast';
export type Sex = 'female' | 'male' | 'other';
export type Health =
  | 'diabetes'
  | 'pcos-pcod'
  | 'thyroid'
  | 'high-bp'
  | 'high-cholesterol'
  | 'pregnant-breastfeeding'
  | 'kidney-condition'
  | 'none';
export type HeightInput =
  | { unit: 'cm'; cm: number }
  | { unit: 'ft'; feet: number; inches?: number };

/** PATCH /users/me — send only what changed; null clears a field. */
export type ProfilePatch = Partial<{
  name: string;
  goal: Goal | null;
  paceKgPerWeek: 0.25 | 0.5 | 0.75;
  /** One diet (servers before multi-diet). */
  diet: Diet | null;
  /** Every diet picked; wins over `diet`. null clears. */
  diets: Diet[] | null;
  allergies: string[];
  sex: Sex | null;
  age: number | null;
  height: HeightInput | null;
  currentWeightKg: number | null;
  targetWeightKg: number | null;
  activityLevel: Activity | null;
  healthHistory: { conditions: Health[]; notes?: string | null } | null;
  calorieTarget: { mode: 'recommended' | 'custom'; customKcal?: number };
  onboardingCompleted: true;
}>;

type Macro = { grams: number; percent: number };

export type Targets = {
  basis: 'estimate' | 'profile';
  hasCalorieTarget: boolean;
  mode: 'recommended' | 'custom';
  kcal: number;
  recommendedKcal: number;
  maintenanceKcal: number;
  dailyGapKcal: number;
  direction: 'deficit' | 'surplus' | 'maintenance';
  kgPerWeek: number;
  bmrKcal: number | null;
  macros: { protein: Macro; carbs: Macro; fat: Macro };
  forecast: {
    targetWeightKg: number;
    kgPerWeek: number;
    weeks: number;
    reachBy: string;
  } | null;
  advisories: { code: string; message: string }[];
  limits: { minKcal: number; maxKcal: number; stepKcal: number };
};

export type CompletionItem = {
  key: string;
  label: string;
  value: string;
  done: boolean;
  optional: boolean;
};

export type OnboardingStep = 'location' | 'goal' | 'diet';

/** GET /users/me — everything the Account screen and routing need. */
export type AccountView = {
  user: User;
  account: {
    displayName: string | null;
    initials: string | null;
    phoneMasked: string | null;
    memberSince: string | null;
  };
  profile: {
    goal: Goal | null;
    paceKgPerWeek: number | null;
    /** The one diet that covers every diet picked. */
    diet: Diet | null;
    /** Every diet picked; missing from servers before multi-diet. */
    diets?: Diet[];
    allergies: string[];
    sex: Sex | null;
    age: number | null;
    height: {
      cm: number;
      unit: 'cm' | 'ft';
      feet: number;
      inches: number;
      display: string;
    } | null;
    currentWeightKg: number | null;
    targetWeightKg: number | null;
    activityLevel: Activity | null;
    healthHistory: {
      conditions: Health[];
      notes: string | null;
      updatedAt: string | null;
    } | null;
    calorieTarget: {
      mode: 'recommended' | 'custom';
      customKcal: number | null;
    };
    updatedAt: string | null;
  };
  summary: {
    goal: string | null;
    diet: string | null;
    allergies: string;
    activityLevel: string | null;
  };
  completion: {
    percent: number;
    completed: number;
    total: number;
    items: CompletionItem[];
  };
  targets: Targets;
  onboarding: {
    completed: boolean;
    completedAt: string | null;
    nextStep: OnboardingStep | null;
    steps: Record<OnboardingStep, boolean>;
    savedAddresses: number;
  };
};

export type AddressLabel = 'home' | 'work' | 'other';

export type Address = {
  id: string;
  label: AddressLabel;
  placeName: string;
  addressLine: string;
  flat: string;
  landmark: string | null;
  city: string | null;
  pincode: string | null;
  location: { latitude: number; longitude: number } | null;
  isDefault: boolean;
};

export type NewAddress = {
  label: AddressLabel;
  placeName: string;
  addressLine: string;
  flat: string;
  landmark?: string;
  city?: string;
  pincode?: string;
  location?: { latitude: number; longitude: number };
  /** Deliver here from now on (the first address is always the default). */
  isDefault?: boolean;
};

/** PATCH /users/me/addresses/:id — any subset; null clears the landmark. */
export type AddressPatch = {
  label?: AddressLabel;
  flat?: string;
  landmark?: string | null;
  isDefault?: true;
};
