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
 * How the user eats (1.7 Diet & allergies): one diet or several ("Veg +
 * Egg"). Picked during onboarding and edited from Account; Home and Listing
 * show it in the diet pill, and the shop shows what suits any of them.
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

/** Diets in the app's order (Veg, Egg, Non-veg, Vegan, Jain), no repeats. */
export const sortDiets = (list: readonly Diet[]): Diet[] =>
  DIETS.map(d => d.value).filter(d => list.includes(d));

/** "Veg + Egg". */
export const dietsLabel = (list: readonly Diet[]) =>
  sortDiets(list).map(dietLabel).join(' + ');

/** Short form for the pill: "Veg + Egg", or "Veg +2" for three or more. */
export const dietsShortLabel = (list: readonly Diet[]) => {
  const sorted = sortDiets(list);
  return sorted.length > 2
    ? `${dietLabel(sorted[0])} +${sorted.length - 1}`
    : dietsLabel(sorted);
};

/**
 * The one diet that covers every diet picked (the server's `profile.diet`,
 * and the colours of the diet pill): Non-veg if picked, else Egg if picked,
 * else the only one, else Veg (Veg covers Vegan and Jain).
 */
export function primaryDiet(list: readonly Diet[]): Diet {
  if (list.includes('nonveg')) {
    return 'nonveg';
  }
  if (list.includes('egg')) {
    return 'egg';
  }
  return list.length === 1 ? list[0] : 'veg';
}

/** A saved profile's diets; a server older than multi-diet sends only `diet`. */
export const profileDiets = (p: {
  diet: Diet | null;
  diets?: Diet[] | null;
}): Diet[] => (p.diets?.length ? sortDiets(p.diets) : p.diet ? [p.diet] : []);

export const allergyLabel = (a: Allergy) =>
  ALLERGIES.find(x => x.value === a)?.label ?? a;

type DietContextValue = {
  /** Every diet picked (at least one), in the app's order. */
  diets: Diet[];
  /** The one that covers them all (pill colours, single-diet places). */
  diet: Diet;
  allergies: Allergy[];
  setDiets: (list: Diet[]) => void;
  toggleAllergy: (a: Allergy) => void;
  /** Save both at once (the Diet screen's "Show my food"). */
  save: (diets: Diet[], allergies: Allergy[]) => void;
};

const DietContext = createContext<DietContextValue | null>(null);

/**
 * Starts as drawn in the design (Egg, allergic to peanuts) until a signed-in
 * profile says otherwise.
 */
export function DietProvider({ children }: { children: ReactNode }) {
  const [diets, setDietList] = useState<Diet[]>(['egg']);
  const [allergies, setAllergies] = useState<Allergy[]>(['peanuts']);
  const profile = useAuth().me?.profile;

  useEffect(() => {
    if (profile) {
      const saved = profileDiets(profile);
      if (saved.length) {
        setDietList(saved);
      }
      setAllergies(knownAllergies(profile.allergies));
    }
  }, [profile]);

  // Never empty: an empty pick keeps the previous diets.
  const setDiets = useCallback((list: Diet[]) => {
    if (list.length) {
      setDietList(sortDiets(list));
    }
  }, []);

  const toggleAllergy = useCallback((a: Allergy) => {
    setAllergies(list =>
      list.includes(a) ? list.filter(x => x !== a) : [...list, a],
    );
  }, []);

  const save = useCallback(
    (list: Diet[], allergyList: Allergy[]) => {
      setDiets(list);
      setAllergies(allergyList);
    },
    [setDiets],
  );

  const value = useMemo<DietContextValue>(
    () => ({
      diets,
      diet: primaryDiet(diets),
      allergies,
      setDiets,
      toggleAllergy,
      save,
    }),
    [diets, allergies, setDiets, toggleAllergy, save],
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
