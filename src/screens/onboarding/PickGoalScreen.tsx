import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  BottomBar,
  Button,
  Icon,
  IconTile,
  Kcal,
  RadioRow,
  Screen,
  ScreenHeader,
  Text,
  TextLink,
  type IconName,
} from '../../components';
import { previewTargets } from '../../api/account';
import { errorMessage } from '../../api/errors';
import type { Goal } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { useNav } from '../../navigation/types';
import { groupDigits } from '../../state/cart';
import { useGoal } from '../../state/goal';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import { FormError } from './FormError';

const GOALS: { value: Goal; title: string; subtitle: string; icon: IconName }[] = [
  {
    value: 'lose',
    title: 'Lose weight',
    subtitle: 'Calorie deficit, filling meals first',
    icon: 'trendingDown',
  },
  {
    value: 'gain',
    title: 'Gain weight',
    subtitle: 'Calorie surplus, dense meals',
    icon: 'trendingUp',
  },
  {
    value: 'muscle',
    title: 'Build muscle',
    subtitle: 'High protein, 30 g+ per meal',
    icon: 'dumbbell',
  },
  {
    value: 'maintain',
    title: 'Maintain weight',
    subtitle: 'Balanced, steady energy',
    icon: 'maintain',
  },
  {
    value: 'healthier',
    title: 'Eat healthier',
    subtitle: 'Clean labels, no calorie target',
    icon: 'leaf',
  },
];

/**
 * Daily gap from maintenance per goal before any body details, as the
 * server works it out (0.5 kg/week = 500 kcal; muscle +250). null: "Eat
 * healthier" has no calorie number.
 */
const GOAL_GAP: Record<Goal, number | null> = {
  lose: -500,
  gain: 500,
  muscle: 250,
  maintain: 0,
  healthier: null,
};

/** 1.8 Pick your goal — design file: Onboard-Goal.dc.html */
export default function PickGoalScreen() {
  const nav = useNav();
  const { maintenance } = useGoal();
  const { status, me, saveProfile } = useAuth();
  const [goal, setGoal] = useState<Goal>(me?.profile.goal ?? 'lose');
  // "Starting target" follows the goal being picked: an instant estimate,
  // then the server's own number for it (POST /users/me/targets/preview,
  // nothing saved).
  const [preview, setPreview] = useState<{ goal: Goal; kcal: number | null }>();
  useEffect(() => {
    if (status !== 'signedIn') {
      return;
    }
    let live = true;
    previewTargets({ goal })
      .then(({ targets }) => {
        if (live) {
          setPreview({ goal, kcal: targets.hasCalorieTarget ? targets.kcal : null });
        }
      })
      .catch(() => {}); // keep the estimate
    return () => {
      live = false;
    };
  }, [goal, status]);
  const gap = GOAL_GAP[goal];
  const target =
    preview?.goal === goal
      ? preview.kcal
      : gap === null
      ? null
      : maintenance + gap;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toDiet = () => nav.navigate('Diet');

  /** Continue: save the goal (PATCH /users/me), then step 3. Skip saves nothing. */
  const saveAndContinue = async () => {
    if (status !== 'signedIn') {
      toDiet(); // design preview, nobody signed in
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveProfile({ goal });
      toDiet();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      // A resumed onboarding starts here, with nothing to go back to: keep
      // the header's height without the back button.
      header={
        nav.canGoBack() ? (
          <ScreenHeader />
        ) : (
          <ScreenHeader back={false} right={<View style={styles.noBack} />} />
        )
      }
      footer={
        <BottomBar border={false} background={colors.paper} style={styles.footer}>
          {error ? <FormError message={error} style={styles.error} /> : null}
          <Button
            label="Continue"
            loading={saving}
            loadingLabel="Saving…"
            onPress={saveAndContinue}
          />
          <View style={styles.center}>
            <TextLink label="Skip for now" onPress={toDiet} style={styles.skip} />
          </View>
        </BottomBar>
      }
    >
      <View style={styles.body}>
        <Text style={type.eyebrow}>STEP 2 OF 3 · GOAL</Text>
        <View
          style={styles.steps}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={[styles.step, styles.stepOn]} />
          <View style={[styles.step, styles.stepOn]} />
          <View style={styles.step} />
        </View>

        <Text style={[type.h1, styles.title]} accessibilityRole="header">
          What are you eating for?
        </Text>
        <Text style={[type.body, styles.lede]}>Change it any time.</Text>
        <View
          style={styles.goals}
          accessibilityRole="radiogroup"
          accessibilityLabel="What are you eating for?"
        >
          {GOALS.map(g => (
            <RadioRow
              key={g.value}
              title={g.title}
              subtitle={g.subtitle}
              selected={goal === g.value}
              onPress={() => {
                setGoal(g.value);
                setError(null);
              }}
              leading={<IconTile icon={g.icon} />}
            />
          ))}
        </View>

        <View style={styles.target}>
          <View style={styles.targetTile}>
            <Icon name="flame" size={20} color={colors.violetDeep} />
          </View>
          <View style={styles.targetBody}>
            <Text style={type.fieldLabel}>Starting target</Text>
            {target === null ? (
              <Text style={[type.h3, styles.noTarget]}>No calorie target</Text>
            ) : (
              <Kcal
                value={`≈ ${groupDigits(target)}`}
                unit="kcal/day"
                size="L"
                style={styles.targetValue}
                unitStyle={styles.targetUnit}
              />
            )}
            <Text style={styles.targetNote}>
              {target === null
                ? 'We pick clean, balanced food for you.'
                : 'Fine-tune it later in your profile.'}
            </Text>
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 12, paddingHorizontal: 20 },
  steps: { flexDirection: 'row', gap: 4, marginTop: 8 },
  step: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.lilac,
  },
  stepOn: { backgroundColor: colors.violet },
  title: { marginTop: 16 },
  lede: { marginTop: 8 },
  goals: { marginTop: 24, gap: 8 },
  target: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 28,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.violetMist,
  },
  targetTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetBody: { flex: 1, minWidth: 0 },
  targetValue: { marginTop: 2 },
  noTarget: { marginTop: 4, color: colors.violetDeep },
  // The design's unit is 12px 700 in the number's Violet Deep.
  targetUnit: { ...ff('body', 700), fontSize: 12, color: colors.violetDeep },
  targetNote: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink2,
  },
  footer: { paddingTop: 28 },
  center: { alignItems: 'center', marginTop: 4 },
  skip: { alignSelf: 'center' },
  error: { marginTop: 0, marginBottom: 12 },
  noBack: { height: 44 },
});
