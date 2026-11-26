import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../auth/AuthProvider';
import type { Diet } from '../theme/colors';

/**
 * How the user eats (1.7 Diet & allergies). Picked during onboarding and
 * edited from Account; Home and Listing show it in the diet pill
 * ("Diet: Egg. Change"), and Account shows "Egg · Peanuts".
 * When someone is signed in it follows their saved profile (GET /users/me).
 */

export const DIETS: { value: Diet; label: string; note: string }[] = [
  { value: 'veg', label: 'Veg', note: 'No meat, fish, egg' },
  { value: 'egg', label: 'Egg', note: 'Veg + eggs' },
  { value: 'nonveg', label: 'Non-veg', note: 'Everything' },
  { value: 'vegan', label: 'Vegan', note: 'No dairy or egg' },
  { value: 'jain', label: 'Jain', note: 'No onion, garlic, roots' },
];

export const ALLERGIES = [
  { value: 'peanuts', label: 'Peanuts' },
  { value: 'tree-nuts', label: 'Tree nuts' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'gluten', label: 'Gluten' },
  { value: 'soy', label: 'Soy' },
  { value: 'sesame', label: 'Sesame' },
  { value: 'shellfish', label: 'Shellfish' },
  { value: 'mustard', label: 'Mustard' },
] as const;

export type Allergy = (typeof ALLERGIES)[number]['value'];

const ALLERGY_VALUES: readonly string[] = ALLERGIES.map(a => a.value);

/** The server's allergy list, keeping only values this app knows. */
export const knownAllergies = (list: readonly string[]): Allergy[] =>
  list.filter((a): a is Allergy => ALLERGY_VALUES.includes(a));

export const dietLabel = (d: Diet) =>
  DIETS.find(x => x.value === d)?.label ?? d;

export const allergyLabel = (a: Allergy) =>
  ALLERGIES.find(x => x.value === a)?.label ?? a;

type DietContextValue = {
  diet: Diet;
  allergies: Allergy[];
  setDiet: (d: Diet) => void;
  toggleAllergy: (a: Allergy) => void;
  /** Save both at once (the Diet screen's "Show my food"). */
  save: (d: Diet, allergies: Allergy[]) => void;
};

const DietContext = createContext<DietContextValue | null>(null);

/**
 * Starts as drawn in the design (Egg, allergic to peanuts) until a signed-in
 * profile says otherwise.
 */
export function DietProvider({ children }: { children: ReactNode }) {
  const [diet, setDiet] = useState<Diet>('egg');
  const [allergies, setAllergies] = useState<Allergy[]>(['peanuts']);
  const profile = useAuth().me?.profile;

  useEffect(() => {
    if (profile) {
      if (profile.diet) {
        setDiet(profile.diet);
      }
      setAllergies(knownAllergies(profile.allergies));
    }
  }, [profile]);

  const toggleAllergy = useCallback((a: Allergy) => {
    setAllergies(list =>
      list.includes(a) ? list.filter(x => x !== a) : [...list, a],
    );
  }, []);

  const save = useCallback((d: Diet, list: Allergy[]) => {
    setDiet(d);
    setAllergies(list);
  }, []);

  const value = useMemo<DietContextValue>(
    () => ({ diet, allergies, setDiet, toggleAllergy, save }),
    [diet, allergies, toggleAllergy, save],
  );

  return <DietContext.Provider value={value}>{children}</DietContext.Provider>;
}

export function useDiet(): DietContextValue {
  const ctx = useContext(DietContext);
  if (!ctx) {
    throw new Error('useDiet must be used inside <DietProvider>');
  }
  return ctx;
}
