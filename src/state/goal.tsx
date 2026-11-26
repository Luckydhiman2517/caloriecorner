import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../auth/AuthProvider';

/**
 * The daily calorie target: the estimate worked out from the goal and pace
 * (Lose weight · 0.5 kg/week → 1,600 kcal), or the user's own number set on
 * Daily calories. Home, Account and the cart's "vs your day" maths read it.
 *
 * Signed in, the numbers come from the API (GET /users/me → targets) and
 * saving goes to PATCH /users/me. The constants below are the design's
 * sample values, used before sign-in (screens index) and for the instant
 * feedback on Daily calories while the user taps − / +.
 */

export const MAINTENANCE_KCAL = 2100;
export const RECOMMENDED_KCAL = 1600;
export const MIN_KCAL = 1200;
export const MAX_KCAL = 4000;
/** One tap of the − / + buttons on Daily calories. */
export const KCAL_STEP = 50;
/** kcal in 1 kg of body weight, for "about 0.55 kg a week". */
const KCAL_PER_KG = 7700;

export type TargetMode = 'recommended' | 'custom';

export type Macros = { protein: number; carbs: number; fat: number };

/** Protein 30% · Carbs 40% · Fat 30% of calories, in grams (4 / 4 / 9 kcal per g). */
export function macrosFor(kcal: number): Macros {
  return {
    protein: Math.round((kcal * 0.3) / 4),
    carbs: Math.round((kcal * 0.4) / 4),
    fat: Math.round((kcal * 0.3) / 9),
  };
}

export const clampKcal = (kcal: number) =>
  Math.min(MAX_KCAL, Math.max(MIN_KCAL, kcal));

/**
 * Weight change a week from a daily gap to maintenance, rounded up to the
 * next 0.05 kg: 500 kcal → 0.5 kg (the goal's pace), 600 kcal → 0.55 kg.
 */
export const kgPerWeek = (dailyGap: number) =>
  Math.ceil(((Math.abs(dailyGap) * 7) / KCAL_PER_KG) * 20 - 1e-9) / 20;

type GoalContextValue = {
  mode: TargetMode;
  /** The user's own number; kept when they switch back to Recommended. */
  customKcal: number;
  /** The target in use. */
  target: number;
  macros: Macros;
  /** The estimate for the goal and pace ("Recommended · 1,600 kcal"). */
  recommended: number;
  /** Calories that keep the weight steady. */
  maintenance: number;
  /** False for "Eat healthier": no calorie number to show. */
  hasTarget: boolean;
  /** Saves (PATCH /users/me when signed in); rejects with an ApiError. */
  saveTarget: (mode: TargetMode, customKcal: number) => Promise<void>;
};

const GoalContext = createContext<GoalContextValue | null>(null);

export function GoalProvider({ children }: { children: ReactNode }) {
  const { me, saveProfile } = useAuth();
  // Before sign-in (screens index): the design's sample numbers.
  const [localMode, setLocalMode] = useState<TargetMode>('recommended');
  const [localCustom, setLocalCustom] = useState(RECOMMENDED_KCAL);

  const saveTarget = useCallback(
    async (m: TargetMode, kcal: number) => {
      const custom = clampKcal(kcal);
      if (me) {
        await saveProfile({
          calorieTarget:
            m === 'custom' ? { mode: 'custom', customKcal: custom } : { mode: 'recommended' },
        });
        return;
      }
      setLocalMode(m);
      setLocalCustom(custom);
    },
    [me, saveProfile],
  );

  const value = useMemo<GoalContextValue>(() => {
    if (me) {
      const t = me.targets;
      return {
        mode: t.mode,
        customKcal: me.profile.calorieTarget.customKcal ?? t.recommendedKcal,
        target: t.kcal,
        macros: {
          protein: t.macros.protein.grams,
          carbs: t.macros.carbs.grams,
          fat: t.macros.fat.grams,
        },
        recommended: t.recommendedKcal,
        maintenance: t.maintenanceKcal,
        hasTarget: t.hasCalorieTarget,
        saveTarget,
      };
    }
    const target = localMode === 'custom' ? localCustom : RECOMMENDED_KCAL;
    return {
      mode: localMode,
      customKcal: localCustom,
      target,
      macros: macrosFor(target),
      recommended: RECOMMENDED_KCAL,
      maintenance: MAINTENANCE_KCAL,
      hasTarget: true,
      saveTarget,
    };
  }, [me, localMode, localCustom, saveTarget]);

  return <GoalContext.Provider value={value}>{children}</GoalContext.Provider>;
}

export function useGoal(): GoalContextValue {
  const ctx = useContext(GoalContext);
  if (!ctx) {
    throw new Error('useGoal must be used inside <GoalProvider>');
  }
  return ctx;
}
