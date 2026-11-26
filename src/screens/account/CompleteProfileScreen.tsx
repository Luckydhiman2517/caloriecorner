import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  BottomBar,
  Button,
  Icon,
  RadioRow,
  Screen,
  ScreenHeader,
  Segmented,
  Span,
  Tap,
  Text,
  TextField,
} from '../../components';
import { previewTargets } from '../../api/account';
import { errorMessage, fieldErrors } from '../../api/errors';
import type { ProfilePatch, Targets } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { useNav } from '../../navigation/types';
import { groupDigits } from '../../state/cart';
import { macrosFor, RECOMMENDED_KCAL } from '../../state/goal';
import { colors, shadows } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import { FormError } from '../onboarding/FormError';
import { ActivityTile, goBackOr, InlineLink, type ActivityGlyph } from './parts';

type Sex = 'female' | 'male' | 'other';
type Activity = 'desk' | 'casual' | 'gym' | 'beast';
type HeightUnit = 'cm' | 'ft';
type ProfileDraft = Omit<ProfilePatch, 'name' | 'onboardingCompleted'>;
type Health =
  | 'diabetes'
  | 'pcos-pcod'
  | 'thyroid'
  | 'high-bp'
  | 'high-cholesterol'
  | 'pregnant-breastfeeding'
  | 'kidney-condition'
  | 'none';

const SEXES: { value: Sex; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other' },
];

const ACTIVITIES: {
  value: Activity;
  icon: ActivityGlyph;
  title: string;
  subtitle: string;
}[] = [
  {
    value: 'desk',
    icon: 'monitor',
    title: 'Desk mode',
    subtitle: 'Mostly sitting, little exercise',
  },
  {
    value: 'casual',
    icon: 'walk',
    title: 'Casual mover',
    subtitle: 'Some walks, 1–3 workouts a week',
  },
  { value: 'gym', icon: 'barbell', title: 'Gym Bro', subtitle: 'Gym 4–5 times a week' },
  {
    value: 'beast',
    icon: 'bolt',
    title: 'Beast mode',
    subtitle: 'Hard training 6–7 days a week',
  },
];

const HEALTH: { value: Health; label: string }[] = [
  { value: 'diabetes', label: 'Diabetes' },
  { value: 'pcos-pcod', label: 'PCOS / PCOD' },
  { value: 'thyroid', label: 'Thyroid' },
  { value: 'high-bp', label: 'High BP' },
  { value: 'high-cholesterol', label: 'High cholesterol' },
  { value: 'pregnant-breastfeeding', label: 'Pregnant / breastfeeding' },
  { value: 'kidney-condition', label: 'Kidney condition' },
  { value: 'none', label: 'None' },
];

/** Typed text → number; null when empty, NaN when it isn't a number. */
function parse(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!t) {
    return null;
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

const CM_PER_INCH = 2.54;
const toFeet = (cm: number) => {
  const totalIn = cm / CM_PER_INCH;
  let feet = Math.floor(totalIn / 12);
  let inches = Math.round(totalIn - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
};
const toCm = (feet: number, inches: number) =>
  Math.round((feet * 12 + inches) * CM_PER_INCH);

/** Server field paths → words for the field. */
const FIELD_COPY: Record<string, string> = {
  age: 'Enter an age between 13 and 100',
  'height.cm': 'Enter a height between 100 and 250 cm',
  'height.feet': 'Feet: a whole number from 3 to 8',
  'height.inches': 'Inches: 0 to 11',
  currentWeightKg: 'Enter a weight between 25 and 300 kg',
  targetWeightKg: 'Enter a weight between 25 and 300 kg',
  'healthHistory.notes': 'Keep it under 300 characters',
};

/** "2027-02-14" → "mid-Feb" (or "mid-Feb 2028" when it isn't next year or this year). */
function reachLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  const part = d.getDate() <= 10 ? 'early' : d.getDate() <= 20 ? 'mid' : 'late';
  const month = d.toLocaleString('en-IN', { month: 'short' });
  const year = d.getFullYear();
  const now = new Date().getFullYear();
  return `${part}-${month}${year > now + 1 ? ` ${year}` : ''}`;
}

/**
 * 4.2 Complete profile — design file: Account-CompleteProfile.dc.html
 *
 * Signed in, it starts from the saved profile (GET /users/me), the target
 * card follows the draft (POST /users/me/targets/preview, 400 ms after the
 * last change, nothing stored), and "Save & see my picks" saves every field
 * (PATCH /users/me). Emptying a saved field clears it. The server checks the
 * ranges; its errors show under the field.
 */
export default function CompleteProfileScreen() {
  const nav = useNav();
  const { status, me, saveProfile } = useAuth();
  const saved = status === 'signedIn' ? me?.profile ?? null : null;
  // Opened from the screens index (nobody signed in): the design's sample.
  const demo = !saved;
  const savedHeight = saved?.height ?? null;
  const [sex, setSex] = useState<Sex | null>(demo ? 'male' : saved.sex);
  const [age, setAge] = useState(demo ? '28' : saved.age?.toString() ?? '');
  const [heightUnit, setHeightUnit] = useState<HeightUnit>(savedHeight?.unit ?? 'cm');
  const [heightCm, setHeightCm] = useState(
    demo ? '172' : savedHeight ? String(Math.round(savedHeight.cm)) : '',
  );
  const [feet, setFeet] = useState(savedHeight ? String(savedHeight.feet) : '');
  const [inches, setInches] = useState(
    savedHeight ? String(Math.round(savedHeight.inches)) : '',
  );
  const [weight, setWeight] = useState(
    demo ? '78' : saved.currentWeightKg?.toString() ?? '',
  );
  const [target, setTarget] = useState(
    demo ? '72' : saved.targetWeightKg?.toString() ?? '',
  );
  const [activity, setActivity] = useState<Activity | null>(
    demo ? 'casual' : saved.activityLevel,
  );
  const [health, setHealth] = useState<Health[]>(
    saved?.healthHistory?.conditions ?? [],
  );
  const [healthOther, setHealthOther] = useState(saved?.healthHistory?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [targets, setTargets] = useState<Targets | null>(me?.targets ?? null);

  // "None" stands alone: picking it clears the rest, and vice versa.
  const toggleHealth = (h: Health) => {
    setErrors(e => ({ ...e, 'healthHistory.conditions': '' }));
    setHealth(list => {
      if (list.includes(h)) {
        return list.filter(x => x !== h);
      }
      return h === 'none' ? ['none'] : [...list.filter(x => x !== 'none'), h];
    });
  };

  const switchUnit = (u: HeightUnit) => {
    if (u === heightUnit) {
      return;
    }
    // Carry the number over, so switching never loses what was typed.
    if (u === 'ft') {
      const cm = parse(heightCm);
      if (cm !== null && !Number.isNaN(cm)) {
        const f = toFeet(cm);
        setFeet(String(f.feet));
        setInches(String(f.inches));
      }
    } else {
      const f = parse(feet);
      const i = parse(inches) ?? 0;
      if (f !== null && !Number.isNaN(f) && !Number.isNaN(i)) {
        setHeightCm(String(toCm(f, i)));
      }
    }
    setErrors({});
    setHeightUnit(u);
  };

  /** What would be saved, plus fields that aren't numbers at all. */
  const draft = useMemo(() => {
    const patch: ProfileDraft = {};
    const problems: Record<string, string> = {};
    const numberField = (
      key: 'age' | 'currentWeightKg' | 'targetWeightKg',
      text: string,
      had: number | null | undefined,
    ) => {
      const n = parse(text);
      if (n === null) {
        if (had != null) {
          patch[key] = null; // emptied: clear it
        }
      } else if (Number.isNaN(n) || (key === 'age' && !Number.isInteger(n))) {
        problems[key] = FIELD_COPY[key];
      } else {
        patch[key] = key === 'age' ? n : Math.round(n * 10) / 10;
      }
    };
    if (sex) {
      patch.sex = sex;
    }
    numberField('age', age, saved?.age);
    if (heightUnit === 'cm') {
      const cm = parse(heightCm);
      if (cm === null) {
        if (savedHeight) {
          patch.height = null;
        }
      } else if (Number.isNaN(cm)) {
        problems['height.cm'] = FIELD_COPY['height.cm'];
      } else {
        patch.height = { unit: 'cm', cm };
      }
    } else {
      const f = parse(feet);
      const i = parse(inches);
      if (f === null && i === null) {
        if (savedHeight) {
          patch.height = null;
        }
      } else if (f === null || Number.isNaN(f) || !Number.isInteger(f)) {
        problems['height.feet'] = FIELD_COPY['height.feet'];
      } else if (i !== null && Number.isNaN(i)) {
        problems['height.inches'] = FIELD_COPY['height.inches'];
      } else {
        patch.height = { unit: 'ft', feet: f, inches: i ?? 0 };
      }
    }
    numberField('currentWeightKg', weight, saved?.currentWeightKg);
    numberField('targetWeightKg', target, saved?.targetWeightKg);
    if (activity) {
      patch.activityLevel = activity;
    }
    const notes = healthOther.trim();
    if (health.length || notes) {
      patch.healthHistory = { conditions: health, notes: notes || null };
    } else if (saved?.healthHistory?.conditions?.length || saved?.healthHistory?.notes) {
      patch.healthHistory = null;
    }
    return { patch, problems };
  }, [sex, age, heightUnit, heightCm, feet, inches, weight, target, activity, health, healthOther, saved, savedHeight]);

  // "Updates as you type": preview the draft's targets (nothing is stored).
  const draftKey = JSON.stringify(draft.patch);
  useEffect(() => {
    if (demo || !Object.keys(draft.patch).length) {
      return;
    }
    let live = true;
    const id = setTimeout(() => {
      previewTargets(draft.patch).then(
        r => live && setTargets(r.targets),
        () => {}, // keep the last good numbers (e.g. a value out of range)
      );
    }, 400);
    return () => {
      live = false;
      clearTimeout(id);
    };
    // draftKey stands in for draft.patch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, demo]);

  const save = async () => {
    if (demo) {
      nav.navigate('Home');
      return;
    }
    if (Object.keys(draft.problems).length) {
      setErrors(draft.problems);
      return;
    }
    setSaving(true);
    setErrors({});
    setFormError(null);
    try {
      if (Object.keys(draft.patch).length) {
        await saveProfile(draft.patch);
      }
      nav.navigate('Home');
    } catch (e) {
      const f = fieldErrors(e);
      if (Object.keys(f).length) {
        setErrors(
          Object.fromEntries(
            Object.entries(f).map(([path, message]) => [path, FIELD_COPY[path] ?? message]),
          ),
        );
        setFormError('Check the highlighted fields.');
      } else {
        setFormError(errorMessage(e));
      }
    } finally {
      setSaving(false);
    }
  };

  /** Clear a field's error as soon as it is edited. */
  const edited = (...paths: string[]) =>
    setErrors(e => {
      const next = { ...e };
      paths.forEach(p => delete next[p]);
      return next;
    });

  // The dark target card: the preview, or the design's sample before sign-in.
  const kcal = targets?.kcal ?? RECOMMENDED_KCAL;
  const hasTarget = targets?.hasCalorieTarget ?? true;
  const sample = macrosFor(RECOMMENDED_KCAL);
  const macro = targets
    ? {
        protein: targets.macros.protein,
        carbs: targets.macros.carbs,
        fat: targets.macros.fat,
      }
    : {
        protein: { grams: sample.protein, percent: 30 },
        carbs: { grams: sample.carbs, percent: 40 },
        fat: { grams: sample.fat, percent: 30 },
      };
  const forecast = !targets
    ? '~0.5 kg/week · 72 kg by mid-Feb'
    : targets.forecast
    ? `~${targets.forecast.kgPerWeek} kg/week · ${targets.forecast.targetWeightKg} kg by ${reachLabel(targets.forecast.reachBy)}`
    : targets.direction === 'maintenance'
    ? 'Keeps your weight steady'
    : `~${targets.kgPerWeek} kg/week`;
  const heightError =
    errors['height.cm'] ?? errors['height.feet'] ?? errors['height.inches'] ?? errors.height;

  return (
    <Screen
      header={
        <ScreenHeader
          title="Complete profile"
          backLabel="Back to account"
          onBack={() => goBackOr(nav, 'Account')}
          right={<InlineLink label="Skip" onPress={() => nav.navigate('Home')} />}
        />
      }
      footer={
        <BottomBar>
          {formError ? <FormError message={formError} style={styles.formError} /> : null}
          <Button
            label="Save & see my picks"
            loading={saving}
            loadingLabel="Saving…"
            onPress={save}
          />
        </BottomBar>
      }
      contentStyle={styles.main}
    >
      <View style={styles.stepRow}>
        <Text style={type.eyebrow}>STEP 2 OF 2 · BODY & ACTIVITY</Text>
        <Text style={styles.stepTime}>About 1 min</Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Profile steps"
        accessibilityValue={{ min: 1, max: 2, now: 2 }}
        style={styles.steps}
      >
        <View style={styles.stepBar} />
        <View style={styles.stepBar} />
      </View>

      <Text style={[type.h2, styles.title]} accessibilityRole="header">
        A few numbers, one exact target
      </Text>
      <View style={styles.privacy}>
        <View style={styles.privacyIcon}>
          <Icon name="lock" size={16} strokeWidth={1.8} color={colors.leaf} />
        </View>
        <Text style={styles.privacyText}>
          Only used for your calories. Never shared.
        </Text>
      </View>

      {/* Sex */}
      <View style={styles.sex}>
        <Text style={[type.fieldLabel, styles.label]}>Sex</Text>
        <Segmented
          accessibilityLabel="Sex"
          options={SEXES}
          value={(sex ?? '') as Sex}
          onChange={setSex}
        />
      </View>

      {/* Age */}
      <TextField
        label="Age"
        accessibilityLabel="Age"
        unit="years"
        value={age}
        onChangeText={t => {
          setAge(t.replace(/[^0-9]/g, '').slice(0, 3));
          edited('age');
        }}
        placeholder="e.g. 28"
        keyboardType="number-pad"
        autoComplete="off"
        error={errors.age}
        style={styles.num}
        containerStyle={styles.field}
      />

      {/* Height */}
      <View style={styles.field}>
        <View style={styles.heightHead}>
          <Text style={type.fieldLabel}>Height</Text>
          <UnitToggle value={heightUnit} onChange={switchUnit} />
        </View>
        {heightUnit === 'cm' ? (
          <TextField
            accessibilityLabel="Height in centimetres"
            unit="cm"
            value={heightCm}
            onChangeText={t => {
              setHeightCm(t.replace(/[^0-9.]/g, '').slice(0, 5));
              edited('height', 'height.cm');
            }}
            placeholder="e.g. 172"
            keyboardType="decimal-pad"
            autoComplete="off"
            error={heightError}
            style={styles.num}
          />
        ) : (
          <>
            <View style={styles.weights}>
              <TextField
                accessibilityLabel="Height, feet"
                unit="ft"
                value={feet}
                onChangeText={t => {
                  setFeet(t.replace(/[^0-9]/g, '').slice(0, 1));
                  edited('height', 'height.feet');
                }}
                placeholder="5"
                keyboardType="number-pad"
                autoComplete="off"
                style={styles.num}
                containerStyle={styles.half}
              />
              <TextField
                accessibilityLabel="Height, inches"
                unit="in"
                value={inches}
                onChangeText={t => {
                  setInches(t.replace(/[^0-9.]/g, '').slice(0, 4));
                  edited('height', 'height.inches');
                }}
                placeholder="8"
                keyboardType="decimal-pad"
                autoComplete="off"
                style={styles.num}
                containerStyle={styles.half}
              />
            </View>
            {heightError ? <FormError message={heightError} /> : null}
          </>
        )}
      </View>

      {/* Weights */}
      <View style={[styles.field, styles.weights]}>
        <TextField
          label="Current weight"
          accessibilityLabel="Current weight"
          unit="kg"
          value={weight}
          onChangeText={t => {
            setWeight(t.replace(/[^0-9.]/g, '').slice(0, 5));
            edited('currentWeightKg');
          }}
          placeholder="e.g. 78"
          keyboardType="decimal-pad"
          autoComplete="off"
          error={errors.currentWeightKg}
          style={styles.num}
          containerStyle={styles.half}
        />
        <TextField
          label="Target weight"
          accessibilityLabel="Target weight"
          unit="kg"
          value={target}
          onChangeText={t => {
            setTarget(t.replace(/[^0-9.]/g, '').slice(0, 5));
            edited('targetWeightKg');
          }}
          placeholder="e.g. 72"
          keyboardType="decimal-pad"
          autoComplete="off"
          error={errors.targetWeightKg}
          style={styles.num}
          containerStyle={styles.half}
        />
      </View>

      {/* Activity */}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="How active are you?"
        style={styles.section}
      >
        <Text style={[type.h3, styles.legend]} accessibilityRole="header">
          How active are you?
        </Text>
        <View style={styles.rows}>
          {ACTIVITIES.map(a => (
            <RadioRow
              key={a.value}
              title={a.title}
              subtitle={a.subtitle}
              selected={activity === a.value}
              onPress={() => setActivity(a.value)}
              leading={<ActivityTile name={a.icon} />}
            />
          ))}
        </View>
      </View>

      {/* Health history */}
      <View style={styles.section}>
        <View style={styles.healthHead}>
          <Text style={type.h3} accessibilityRole="header">
            Health history
          </Text>
          <View style={styles.optional}>
            <Text style={styles.optionalText}>Optional</Text>
          </View>
        </View>
        <Text style={styles.healthHint}>
          Private to you. Helps us flag dishes to check with your doctor.
        </Text>
        <View style={styles.chips}>
          {HEALTH.map(h => (
            <CheckChip
              key={h.value}
              label={h.label}
              checked={health.includes(h.value)}
              onPress={() => toggleHealth(h.value)}
            />
          ))}
        </View>
        {errors['healthHistory.conditions'] ? (
          <FormError message={errors['healthHistory.conditions']} />
        ) : null}
        <TextField
          label="Anything else?"
          accessibilityLabel="Anything else?"
          placeholder="e.g. recent surgery"
          value={healthOther}
          onChangeText={t => {
            setHealthOther(t);
            edited('healthHistory.notes');
          }}
          maxLength={300}
          autoComplete="off"
          error={errors['healthHistory.notes']}
          style={styles.input}
          containerStyle={styles.other}
        />
      </View>

      {/* Daily target */}
      <View accessibilityLiveRegion="polite" style={styles.result}>
        <View style={styles.resultHead}>
          <Text
            style={[type.eyebrow, styles.resultEyebrow]}
            accessibilityRole="header"
          >
            Your daily target
          </Text>
          <View style={styles.live}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Updates as you type</Text>
          </View>
        </View>
        {hasTarget ? (
          <>
            <View style={styles.kcalRow}>
              <Text style={styles.kcal}>{groupDigits(kcal)}</Text>
              <Text style={styles.kcalUnit}>kcal/day</Text>
            </View>
            <Text style={styles.forecast}>{forecast}</Text>
          </>
        ) : (
          <Text style={styles.forecast}>
            Eat healthier has no calorie target: we pick clean labels first.
          </Text>
        )}
        {(targets?.advisories ?? []).map(a => (
          <Text key={a.code} style={styles.forecast}>
            {a.message}
          </Text>
        ))}
        <View style={styles.macros}>
          <Macro
            label="Protein"
            grams={`${macro.protein.grams} g`}
            share={`${macro.protein.percent}%`}
            first
          />
          <Macro label="Carbs" grams={`${macro.carbs.grams} g`} share={`${macro.carbs.percent}%`} />
          <Macro label="Fat" grams={`${macro.fat.grams} g`} share={`${macro.fat.percent}%`} />
        </View>
      </View>
    </Screen>
  );
}

/**
 * Small cm / ft switch: Lilac track 32 high (padding 3, gap 2, r14);
 * 26px segments, min-width 40, r11; active white with e1. 44px hit.
 */
function UnitToggle({
  value,
  onChange,
}: {
  value: HeightUnit;
  onChange: (v: HeightUnit) => void;
}) {
  return (
    <View accessibilityLabel="Height unit" style={styles.unitTrack}>
      {(['cm', 'ft'] as const).map(u => {
        const on = u === value;
        return (
          <Tap
            key={u}
            accessibilityRole="togglebutton"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(u)}
            pressScale={1}
            hitSlop={{ top: 9, bottom: 9 }}
            style={[styles.unitSeg, on ? styles.unitSegOn : null]}
          >
            <Text style={[styles.unitText, on ? styles.unitTextOn : null]}>
              {u}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

/**
 * Health-history checkbox chip: 36px pill in a 44px hit. Off: white, 1px
 * Line Strong, Ink 13/600. On: Lime with a 16px check (as the allergy
 * chips on Diet & allergies).
 */
function CheckChip({
  label,
  checked,
  onPress,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
}) {
  return (
    <Tap
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.chipHit}
    >
      <View style={[styles.chip, checked ? styles.chipOn : styles.chipOff]}>
        {checked ? (
          <Icon name="check" size={16} strokeWidth={2} color={colors.ink} />
        ) : null}
        <Text style={styles.chipText} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Tap>
  );
}

/** One macro column on the dark card: "Protein / 120 g 30%". */
function Macro({
  label,
  grams,
  share,
  first = false,
}: {
  label: string;
  grams: string;
  share: string;
  first?: boolean;
}) {
  return (
    <View style={[styles.macro, first ? null : styles.macroDivided]}>
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>
        {grams} <Span style={styles.macroShare}>{share}</Span>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  main: { paddingTop: 12, paddingHorizontal: 20 },
  stepRow: {
    height: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepTime: { fontSize: 12, lineHeight: 16, color: colors.ink3 },
  steps: { marginTop: 8, flexDirection: 'row', gap: 6 },
  stepBar: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.violet,
  },
  title: { marginTop: 24 },
  privacy: { marginTop: 8, flexDirection: 'row', gap: 8 },
  privacyIcon: { marginTop: 2 },
  privacyText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.ink2 },
  sex: { marginTop: 24 },
  label: { marginBottom: 8 },
  field: { marginTop: 20 },
  input: ff('body', 500),
  num: { ...ff('body', 500), fontVariant: ['tabular-nums'] },
  heightHead: {
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unitTrack: {
    height: 32,
    padding: 3,
    gap: 2,
    borderRadius: 14,
    backgroundColor: colors.lilac,
    flexDirection: 'row',
  },
  unitSeg: {
    height: 26,
    minWidth: 40,
    paddingHorizontal: 10,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitSegOn: { backgroundColor: colors.surface, boxShadow: shadows.e1 },
  unitText: { ...ff('body', 600), fontSize: 13, color: colors.ink2 },
  unitTextOn: { color: colors.ink },
  weights: { flexDirection: 'row', gap: 12 },
  half: { flex: 1, minWidth: 0 },
  section: { marginTop: 28 },
  legend: { marginBottom: 12 },
  rows: { gap: 8 },
  healthHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optional: {
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: colors.lilac,
    justifyContent: 'center',
  },
  optionalText: {
    ...ff('body', 600),
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink2,
  },
  healthHint: { marginTop: 4, fontSize: 13, lineHeight: 18, color: colors.ink3 },
  chips: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  chipHit: { height: 44, justifyContent: 'center' },
  chip: {
    height: 36,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipOff: {
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  chipOn: { paddingLeft: 12, paddingRight: 14, backgroundColor: colors.lime },
  chipText: { ...ff('body', 600), fontSize: 13, lineHeight: 18, color: colors.ink },
  other: { marginTop: 12 },
  formError: { marginTop: 0, marginBottom: 12 },
  result: {
    marginTop: 28,
    padding: 18,
    borderRadius: 20,
    backgroundColor: colors.ink,
  },
  resultHead: {
    height: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultEyebrow: { color: colors.lime },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.lime,
  },
  liveText: { fontSize: 12, lineHeight: 16, color: colors.onDarkMuted },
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
    color: colors.lime,
  },
  kcalUnit: {
    ...ff('display', 700),
    fontSize: 16,
    lineHeight: 22,
    color: colors.lime,
  },
  forecast: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 18,
    color: colors.onDarkMuted,
  },
  macros: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.white12,
    flexDirection: 'row',
  },
  macro: { flex: 1, minWidth: 0 },
  macroDivided: {
    paddingLeft: 12,
    borderLeftWidth: 1,
    borderLeftColor: colors.white12,
  },
  macroLabel: { fontSize: 12, lineHeight: 16, color: colors.onDarkMuted },
  macroValue: {
    marginTop: 2,
    ...ff('body', 700),
    fontSize: 16,
    lineHeight: 22,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  macroShare: { ...ff('body', 500), fontSize: 12, color: colors.onDarkMuted },
});
