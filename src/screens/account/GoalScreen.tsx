import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Badge,
  BottomBar,
  Button,
  Icon,
  IconTile,
  RadioRow,
  Screen,
  ScreenHeader,
  Segmented,
  Span,
  Tap,
  Text,
  type IconName,
} from '../../components';
import { previewTargets } from '../../api/account';
import { errorMessage } from '../../api/errors';
import type { Targets } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { useNav } from '../../navigation/types';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import { groupDigits } from '../../state/cart';
import {
  MAINTENANCE_KCAL,
  macrosFor,
  RECOMMENDED_KCAL,
} from '../../state/goal';
import { FormError } from '../onboarding/FormError';
import { DayRingIcon, goBackOr, MacroTiles } from './parts';

type Goal = 'lose' | 'gain' | 'muscle' | 'maintain' | 'healthier';
type Pace = '0.25' | '0.5' | '0.75';

const GOALS: { value: Goal; icon: IconName; title: string; subtitle: string }[] = [
  {
    value: 'lose',
    icon: 'trendingDown',
    title: 'Lose weight',
    subtitle: 'Eat a little less, stay full',
  },
  {
    value: 'gain',
    icon: 'trendingUp',
    title: 'Gain weight',
    subtitle: 'Eat a little more',
  },
  {
    value: 'muscle',
    icon: 'dumbbell',
    title: 'Build muscle',
    subtitle: '30 g+ protein per meal',
  },
  {
    value: 'maintain',
    icon: 'maintain',
    title: 'Maintain weight',
    subtitle: 'Steady energy',
  },
  {
    value: 'healthier',
    icon: 'leaf',
    title: 'Eat healthier',
    subtitle: 'No calorie target',
  },
];

const PACES: { value: Pace; label: string }[] = [
  { value: '0.25', label: '0.25' },
  { value: '0.5', label: '0.5' },
  { value: '0.75', label: '0.75' },
];

const USES: { icon: IconName | 'dayRing'; text: string }[] = [
  { icon: 'sortDown', text: 'Best picks for this goal first' },
  { icon: 'flame', text: 'Kcal left today on Home' },
  { icon: 'dayRing', text: 'Show where each item puts your day' },
];

const asPace = (n: number | null | undefined): Pace =>
  n === 0.25 ? '0.25' : n === 0.75 ? '0.75' : '0.5';

/**
 * 4.3 Goal settings — design file: Account-Goal.dc.html
 * Signed in: starts from the saved goal and pace, the target card previews
 * the choice (POST /users/me/targets/preview), "Save goal" saves it
 * (PATCH /users/me { goal, paceKgPerWeek }).
 */
export default function GoalScreen() {
  const nav = useNav();
  const { status, me, saveProfile } = useAuth();
  const signedIn = status === 'signedIn' && !!me;
  const [goal, setGoal] = useState<Goal>(me?.profile.goal ?? 'lose');
  const [pace, setPace] = useState<Pace>(asPace(me?.profile.paceKgPerWeek));
  const [targets, setTargets] = useState<Targets | null>(me?.targets ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Preview the target for the choice on screen (nothing is stored).
  useEffect(() => {
    if (!signedIn) {
      return;
    }
    let live = true;
    const id = setTimeout(() => {
      previewTargets({ goal, paceKgPerWeek: Number(pace) as 0.25 | 0.5 | 0.75 }).then(
        r => live && setTargets(r.targets),
        () => {},
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [goal, pace, signedIn]);

  const save = async () => {
    if (!signedIn) {
      goBackOr(nav, 'Account');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveProfile({ goal, paceKgPerWeek: Number(pace) as 0.25 | 0.5 | 0.75 });
      goBackOr(nav, 'Account');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  // The card: the preview, or the design's sample before sign-in.
  const kcal = targets?.kcal ?? RECOMMENDED_KCAL;
  const maintenance = targets?.maintenanceKcal ?? MAINTENANCE_KCAL;
  const hasTarget = targets?.hasCalorieTarget ?? true;
  const macros = targets
    ? {
        protein: targets.macros.protein.grams,
        carbs: targets.macros.carbs.grams,
        fat: targets.macros.fat.grams,
      }
    : macrosFor(RECOMMENDED_KCAL);
  const shares = targets
    ? [targets.macros.protein.percent, targets.macros.carbs.percent, targets.macros.fat.percent]
    : [30, 40, 30];
  const badge = targets?.mode === 'custom' ? 'Custom' : targets?.basis === 'profile' ? 'Exact' : 'Estimate';
  const gap = maintenance - kcal;

  return (
    <Screen
      header={
        <ScreenHeader
          title="Your goal"
          backLabel="Back to account"
          onBack={() => goBackOr(nav, 'Account')}
        />
      }
      footer={
        <BottomBar>
          {error ? <FormError message={error} style={styles.formError} /> : null}
          <Button
            label="Save goal"
            loading={saving}
            loadingLabel="Saving…"
            onPress={save}
          />
        </BottomBar>
      }
      contentStyle={styles.main}
    >
      {/* Goal */}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="What are you aiming for?"
      >
        <Text style={[type.fieldLabel, styles.legend]}>
          What are you aiming for?
        </Text>
        <View style={styles.rows}>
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
      </View>

      {/* Pace */}
      <View style={styles.pace}>
        <Text style={[type.fieldLabel, styles.paceLabel]}>
          Pace <Span style={styles.paceUnit}>· kg per week</Span>
        </Text>
        <Segmented
          accessibilityLabel="Pace, kg per week"
          options={PACES}
          value={pace}
          onChange={setPace}
          renderOption={(o, active) => (
            <Text style={[styles.paceText, active ? styles.paceTextOn : null]}>
              {o.label}
            </Text>
          )}
        />
        <Text style={styles.paceHint}>Steady and sustainable</Text>
      </View>

      {/* Daily target */}
      <View style={styles.target}>
        <View style={styles.targetHead}>
          <Text style={type.eyebrow} accessibilityRole="header">
            Your daily target
          </Text>
          {hasTarget ? <Badge tone="white" label={badge} /> : null}
        </View>
        {hasTarget ? (
          <>
            <View style={styles.kcalRow}>
              <Text style={styles.kcal}>{groupDigits(kcal)}</Text>
              <Text style={styles.kcalUnit}>kcal/day</Text>
            </View>
            <Text style={styles.maintenance}>
              {gap === 0
                ? `Same as maintenance (${groupDigits(maintenance)})`
                : `${groupDigits(Math.abs(gap))} ${gap > 0 ? 'below' : 'above'} maintenance (${groupDigits(maintenance)})`}
            </Text>
          </>
        ) : (
          <Text style={styles.maintenance}>
            No calorie target: we pick clean labels first.
          </Text>
        )}
        {(targets?.advisories ?? []).map(a => (
          <Text key={a.code} style={styles.maintenance}>
            {a.message}
          </Text>
        ))}
        <MacroTiles {...macros} style={styles.tiles} />
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.split}
        >
          <View style={styles.splitProtein} />
          <View style={styles.splitCarbs} />
          <View style={styles.splitFat} />
        </View>
        <Text style={styles.splitNote}>
          {`Protein ${shares[0]}% · Carbs ${shares[1]}% · Fat ${shares[2]}%`}
        </Text>
        <Tap
          accessibilityRole="link"
          onPress={() => nav.navigate('Calories')}
          style={styles.ownTarget}
        >
          <Icon name="pencil" size={20} color={colors.ink} />
          <Text style={styles.ownTargetText}>Set my own calorie target</Text>
          <Icon name="chevronRight" size={20} color={colors.ink} />
        </Tap>
      </View>

      {/* How we'll use it */}
      <View style={styles.uses}>
        <Text style={type.h3} accessibilityRole="header">
          {"How we'll use it"}
        </Text>
        <View style={styles.useList}>
          {USES.map(u => (
            <View key={u.icon} style={styles.use}>
              <View style={styles.useIcon}>
                {u.icon === 'dayRing' ? (
                  <DayRingIcon />
                ) : (
                  <Icon name={u.icon} size={20} color={colors.ink} />
                )}
              </View>
              <Text style={styles.useText}>{u.text}</Text>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  main: { paddingTop: 12, paddingHorizontal: 20 },
  legend: { marginBottom: 10 },
  rows: { gap: 8 },
  formError: { marginTop: 0, marginBottom: 12 },
  pace: { marginTop: 28 },
  paceLabel: { marginBottom: 8 },
  paceUnit: { ...ff('body', 500), color: colors.ink3 },
  paceText: {
    ...ff('body', 600),
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink2,
    fontVariant: ['tabular-nums'],
  },
  paceTextOn: { color: colors.ink },
  paceHint: { marginTop: 8, fontSize: 12, lineHeight: 16, color: colors.ink3 },
  target: {
    marginTop: 28,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.violetMist,
  },
  targetHead: {
    height: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kcalRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  kcal: {
    ...ff('display', 800),
    fontSize: 44,
    lineHeight: 44,
    letterSpacing: em(-0.02, 44),
    color: colors.violetDeep,
  },
  kcalUnit: {
    ...ff('display', 700),
    fontSize: 16,
    lineHeight: 22,
    color: colors.violetDeep,
  },
  maintenance: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink2,
  },
  tiles: { marginTop: 16 },
  split: {
    marginTop: 14,
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 2,
  },
  splitProtein: { width: '30%', backgroundColor: colors.proteinBlue },
  splitCarbs: { width: '40%', backgroundColor: colors.carbs },
  splitFat: { flex: 1, backgroundColor: colors.ink2 },
  splitNote: { marginTop: 8, fontSize: 12, lineHeight: 16, color: colors.ink2 },
  ownTarget: {
    marginTop: 14,
    height: 44,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: 14,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ownTargetText: { flex: 1, ...ff('body', 600), fontSize: 14, lineHeight: 20 },
  uses: { marginTop: 28 },
  useList: { marginTop: 12, gap: 10 },
  use: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  useIcon: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  useText: { ...type.ui, flexShrink: 1 },
});
