import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Badge,
  BottomBar,
  Button,
  Icon,
  RadioRow,
  Screen,
  ScreenHeader,
  Span,
  Tap,
  Text,
  type IconName,
} from '../../components';
import { useNav } from '../../navigation/types';
import { groupDigits } from '../../state/cart';
import { errorMessage } from '../../api/errors';
import {
  KCAL_STEP,
  MAX_KCAL,
  MIN_KCAL,
  clampKcal,
  kgPerWeek,
  macrosFor,
  useGoal,
  type TargetMode,
} from '../../state/goal';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import { FormError } from '../onboarding/FormError';
import { goBackOr, MacroTiles } from './parts';

/**
 * 4.4 Daily calories — design file: Account-Calories.dc.html.
 * Opened from "Edit calories" (Account) and "Set my own calorie target"
 * (Goal). Recommended uses the estimate from the goal and pace; Custom lets
 * the user set their own in 50 kcal steps between 1,200 and 4,000.
 * Signed in, Recommended and maintenance come from the API's targets and
 * Save goes to PATCH /users/me { calorieTarget }.
 */
export default function CaloriesScreen() {
  const nav = useNav();
  const goal = useGoal();
  const [mode, setMode] = useState<TargetMode>(goal.mode);
  const [custom, setCustom] = useState(goal.customKcal);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recommended = goal.recommended;
  const maintenance = goal.maintenance;

  const value = mode === 'custom' ? custom : recommended;
  const macros = macrosFor(value);
  const vsRecommended = value - recommended;
  const gap = maintenance - value;

  // Stepping starts from the number on screen and switches to Custom.
  const step = (delta: number) => {
    setCustom(clampKcal(value + delta));
    setMode('custom');
  };
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await goal.saveTarget(mode, custom);
      goBackOr(nav, 'Goal');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      header={
        <ScreenHeader
          title="Daily calories"
          backLabel="Back to your goal"
          onBack={() => goBackOr(nav, 'Goal')}
        />
      }
      footer={
        <BottomBar>
          {error ? <FormError message={error} style={styles.formError} /> : null}
          <Button
            label={`Save ${groupDigits(value)} kcal target`}
            loading={saving}
            loadingLabel="Saving…"
            onPress={save}
          />
        </BottomBar>
      }
      contentStyle={styles.main}
    >
      {/* How should we set it? */}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="How should we set it?"
      >
        <Text style={[type.fieldLabel, styles.legend]}>
          How should we set it?
        </Text>
        <View style={styles.rows}>
          <RadioRow
            minHeight={60}
            title={`Recommended · ${groupDigits(recommended)} kcal`}
            subtitle="From your goal & pace"
            selected={mode === 'recommended'}
            onPress={() => setMode('recommended')}
          />
          <RadioRow
            minHeight={60}
            title="Custom"
            subtitle="Your own number"
            selected={mode === 'custom'}
            onPress={() => setMode('custom')}
          />
        </View>
      </View>

      {/* Your daily target */}
      <View style={styles.target}>
        <View style={styles.targetHead}>
          <Text style={type.eyebrow} accessibilityRole="header">
            Your daily target
          </Text>
          <Badge
            tone="white"
            label={mode === 'custom' ? 'Custom' : 'Recommended'}
          />
        </View>

        <View style={styles.stepper}>
          <StepButton
            icon="minus"
            accessibilityLabel={`Decrease target by ${KCAL_STEP} kcal`}
            disabled={value <= MIN_KCAL}
            onPress={() => step(-KCAL_STEP)}
          />
          <Text
            accessibilityLiveRegion="polite"
            accessibilityLabel={`${groupDigits(value)} kcal a day`}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.kcal}
          >
            {groupDigits(value)}
            <Span style={styles.kcalUnit}> kcal/day</Span>
          </Text>
          <StepButton
            icon="plus"
            accessibilityLabel={`Increase target by ${KCAL_STEP} kcal`}
            disabled={value >= MAX_KCAL}
            onPress={() => step(KCAL_STEP)}
          />
        </View>
        <Text style={styles.perTap}>
          {vsRecommended === 0
            ? 'Same as recommended'
            : `${groupDigits(Math.abs(vsRecommended))} ${
                vsRecommended < 0 ? 'below' : 'above'
              } recommended`}
        </Text>

        <View style={styles.divider}>
          <Text style={styles.maintenance}>
            {gap === 0 ? (
              `Same as maintenance (${groupDigits(maintenance)})`
            ) : (
              <>
                {`${groupDigits(Math.abs(gap))} ${
                  gap > 0 ? 'below' : 'above'
                } maintenance · about `}
                <Span style={styles.strong}>{`${kgPerWeek(gap)} kg/week`}</Span>
              </>
            )}
          </Text>
        </View>

        <MacroTiles {...macros} style={styles.tiles} />
        <Text style={styles.split}>Protein 30% · Carbs 40% · Fat 30%</Text>
      </View>

      {/* Safe range */}
      <View accessibilityRole="text" style={styles.note}>
        <View style={styles.noteIcon}>
          <Icon name="info" size={20} color={colors.ink2} />
        </View>
        <Text style={styles.noteText}>
          Range{' '}
          <Span style={styles.strong}>
            {`${groupDigits(MIN_KCAL)}–${groupDigits(MAX_KCAL)} kcal`}
          </Span>
          . Going lower? Ask your doctor first.
        </Text>
      </View>
    </Screen>
  );
}

/** 52px round − / + button: 1.5px Ink ring, white, 24px icon. */
function StepButton({
  icon,
  accessibilityLabel,
  disabled,
  onPress,
}: {
  icon: IconName;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Tap
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.stepBtn, disabled ? styles.stepBtnOff : null]}
    >
      <Icon name={icon} size={24} strokeWidth={1.6} color={colors.ink} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  formError: { marginTop: 0, marginBottom: 12 },
  main: { paddingTop: 12, paddingHorizontal: 20 },
  legend: { marginBottom: 10 },
  rows: { gap: 8 },

  target: {
    marginTop: 24,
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
  stepper: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stepBtn: {
    width: 52,
    height: 52,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnOff: { opacity: 0.4 },
  kcal: {
    flex: 1,
    minWidth: 0,
    textAlign: 'center',
    ...ff('display', 800),
    fontSize: 44,
    lineHeight: 52,
    letterSpacing: em(-0.02, 44),
    color: colors.violetDeep,
  },
  kcalUnit: {
    ...ff('display', 700),
    fontSize: 16,
    letterSpacing: 0,
  },
  perTap: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink2,
  },
  divider: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.violetLine,
  },
  maintenance: { fontSize: 13, lineHeight: 18, color: colors.ink2 },
  strong: { ...ff('body', 600), color: colors.ink },
  tiles: { marginTop: 14 },
  split: { marginTop: 8, fontSize: 12, lineHeight: 16, color: colors.ink2 },

  note: {
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  noteIcon: { marginTop: 1 },
  noteText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.ink2 },
});
