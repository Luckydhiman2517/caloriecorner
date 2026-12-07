import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  BottomBar,
  Button,
  DietMark,
  Icon,
  Screen,
  ScreenHeader,
  Tap,
  Text,
} from '../../components';
import { errorMessage } from '../../api/errors';
import { useAuth } from '../../auth/AuthProvider';
import { useNav } from '../../navigation/types';
import {
  ALLERGIES,
  DIETS,
  knownAllergies,
  primaryDiet,
  profileDiets,
  sortDiets,
  useDiet,
  type Allergy,
} from '../../state/diet';
import { colors, type Diet } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import { FormError } from './FormError';

type DietOption = (typeof DIETS)[number];

/** Diet tiles two to a row; an odd last tile (Jain) spans both columns. */
const DIET_ROWS = DIETS.reduce<DietOption[][]>((rows, d, i) => {
  if (i % 2 === 0) {
    rows.push([d]);
  } else {
    rows[rows.length - 1].push(d);
  }
  return rows;
}, []);

/**
 * 1.9 Diet & allergies — design file: Onboard-Diet.dc.html
 * Step 3 of onboarding, also opened from Account. More than one diet can be
 * picked ("Veg + Egg": the shop then shows what suits any of them). Picks
 * are a draft until "Show my food" saves them (PATCH /users/me; during
 * onboarding it also marks onboarding done); Back leaves without saving.
 *
 * A signed-in user starts from what they saved: nothing picked and no
 * allergies for a new account (never a pre-ticked allergy they didn't
 * choose). The screens-index preview shows the drawn Egg + Peanuts.
 */
export default function DietScreen() {
  const nav = useNav();
  const { diets, allergies, save } = useDiet();
  const { status, me, saveProfile } = useAuth();
  const signedIn = status === 'signedIn' && !!me;
  const [draftDiets, setDraftDiets] = useState<Diet[]>(
    signedIn ? profileDiets(me.profile) : diets,
  );
  const [draftAllergies, setDraftAllergies] = useState<Allergy[]>(
    signedIn ? knownAllergies(me.profile.allergies) : allergies,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleAllergy = (a: Allergy) => {
    setError(null);
    setDraftAllergies(list =>
      list.includes(a) ? list.filter(x => x !== a) : [...list, a],
    );
  };

  const toggleDiet = (d: Diet) => {
    setError(null);
    setDraftDiets(list =>
      sortDiets(list.includes(d) ? list.filter(x => x !== d) : [...list, d]),
    );
  };

  const showMyFood = async () => {
    if (!draftDiets.length) {
      return;
    }
    if (!signedIn) {
      save(draftDiets, draftAllergies); // design preview: local only
      nav.reset({ index: 0, routes: [{ name: 'Home' }] });
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveProfile({
        // A server from before multi-diet returns no `diets` and takes one
        // `diet`: send the one that covers them all.
        ...(me.profile.diets !== undefined
          ? { diets: draftDiets }
          : { diet: primaryDiet(draftDiets) }),
        allergies: draftAllergies,
        ...(me.onboarding.completed ? {} : { onboardingCompleted: true }),
      });
      nav.reset({ index: 0, routes: [{ name: 'Home' }] });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      // A resumed onboarding can start here, with nothing to go back to:
      // keep the header's height without the back button.
      header={
        nav.canGoBack() ? (
          <ScreenHeader />
        ) : (
          <ScreenHeader back={false} right={<View style={styles.noBack} />} />
        )
      }
      footer={
        <BottomBar>
          {error ? <FormError message={error} style={styles.error} /> : null}
          <Button
            label="Show my food"
            disabled={!draftDiets.length}
            loading={saving}
            loadingLabel="Saving…"
            onPress={showMyFood}
          />
        </BottomBar>
      }
    >
      <View style={styles.body}>
        <Text style={type.eyebrow}>STEP 3 OF 3 · FOOD</Text>
        <View
          style={styles.steps}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={styles.step} />
          <View style={styles.step} />
          <View style={styles.step} />
        </View>

        <Text style={[type.h1, styles.title]} accessibilityRole="header">
          How do you eat?
        </Text>
        <Text style={[type.small, styles.titleNote]}>
          Pick all that apply.
        </Text>
        <View style={styles.tiles} accessibilityLabel="How do you eat? Pick all that apply.">
          {DIET_ROWS.map(row => (
            <View key={row[0].value} style={styles.tileRow}>
              {row.map(d => (
                <DietTile
                  key={d.value}
                  diet={d.value}
                  label={d.label}
                  note={d.note}
                  selected={draftDiets.includes(d.value)}
                  onPress={() => toggleDiet(d.value)}
                />
              ))}
            </View>
          ))}
        </View>

        <Text style={[type.h3, styles.allergies]} accessibilityRole="header">
          Allergies
        </Text>
        <Text style={[type.small, styles.allergiesNote]}>
          {"We'll never show you these."}
        </Text>
        <View style={styles.chips}>
          {ALLERGIES.map(a => (
            <AllergyChip
              key={a.value}
              label={a.label}
              selected={draftAllergies.includes(a.value)}
              onPress={() => toggleAllergy(a.value)}
            />
          ))}
          <Tap style={styles.chipHit}>
            <View style={[styles.chip, styles.chipOff, styles.chipOther]}>
              <Icon name="plus" size={16} strokeWidth={2} color={colors.ink} />
              <Text style={styles.chipText}>Other</Text>
            </View>
          </Tap>
        </View>
      </View>
    </Screen>
  );
}

/**
 * Diet tile (a tick box: several can be on) · min 76, r18, padding 12 14,
 * in the diet's own fill; 16px mark + 16/22 700 name in its text colour,
 * 12/16 Ink-2 note. Selected: 2px border in the text colour and a 22px
 * check disc top-right.
 */
function DietTile({
  diet,
  label,
  note,
  selected,
  onPress,
}: {
  diet: Diet;
  label: string;
  note: string;
  selected: boolean;
  onPress: () => void;
}) {
  const c = colors.diet[diet];
  return (
    <Tap
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}, ${note}`}
      onPress={onPress}
      style={[
        styles.tile,
        { backgroundColor: c.bg },
        selected ? [styles.tileOn, { borderColor: c.fg }] : styles.tileOff,
      ]}
    >
      <View style={styles.tileHead}>
        <DietMark type={diet} size={16} />
        <Text style={[styles.tileLabel, { color: c.fg }]}>{label}</Text>
      </View>
      <Text style={styles.tileNote}>{note}</Text>
      {selected ? (
        <View style={[styles.tileCheck, { backgroundColor: c.fg }]}>
          <Icon name="check" size={14} strokeWidth={2.8} color="#FFFFFF" />
        </View>
      ) : null}
    </Tap>
  );
}

/**
 * Allergy chip · 36px pill in a 44px hit, 13px 600 Ink. Off: white, 1px
 * Line Strong. On: Lime with a 16px check (padding 0 14 0 12, gap 6).
 */
function AllergyChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Tap
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={styles.chipHit}
    >
      <View style={[styles.chip, selected ? styles.chipOn : styles.chipOff]}>
        {selected ? (
          <Icon name="check" size={16} strokeWidth={2} color={colors.ink} />
        ) : null}
        <Text style={styles.chipText}>{label}</Text>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 12, paddingHorizontal: 20 },
  steps: { flexDirection: 'row', gap: 4, marginTop: 8 },
  step: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.violet,
  },
  title: { marginTop: 16 },
  titleNote: { marginTop: 4 },
  tiles: { marginTop: 16, gap: 8 },
  tileRow: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    minHeight: 76,
    justifyContent: 'center',
    gap: 4,
    borderRadius: 18,
  },
  tileOff: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tileOn: { paddingVertical: 11, paddingHorizontal: 13, borderWidth: 2 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tileLabel: { ...ff('body', 700), fontSize: 16, lineHeight: 22 },
  tileNote: { fontSize: 12, lineHeight: 16, color: colors.ink2 },
  tileCheck: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 22,
    height: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allergies: { marginTop: 28 },
  allergiesNote: { marginTop: 4 },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 8,
    marginTop: 8,
  },
  chipHit: { height: 44, justifyContent: 'center' },
  chip: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  chipOff: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  chipOn: { gap: 6, paddingLeft: 12, backgroundColor: colors.lime },
  chipOther: { gap: 4, paddingLeft: 10 },
  chipText: { ...ff('body', 600), fontSize: 13, lineHeight: 18, color: colors.ink },
  noBack: { height: 44 },
  error: { marginTop: 0, marginBottom: 12 },
});
