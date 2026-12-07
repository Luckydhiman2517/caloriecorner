import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';
import {
  BottomNav,
  Button,
  ConfirmDialog,
  DietMark,
  Icon,
  IconCircleButton,
  Screen,
  ScreenHeader,
  Span,
  Tap,
  Text,
  type IconName,
} from '../../components';
import { useAuth } from '../../auth/AuthProvider';
import { useNav } from '../../navigation/types';
import { DAY_EATEN, groupDigits } from '../../state/cart';
import { allergyLabel, DIETS, dietsLabel, useDiet } from '../../state/diet';
import { useGoal } from '../../state/goal';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import { DashedOutline, InlineLink } from './parts';

/** The design's sample account, shown before sign-in (screens index). */
const SAMPLE_STEPS = [
  { key: 'goal', label: 'Goal', value: 'Lose weight', done: true, optional: false },
  { key: 'diet', label: 'Diet', value: 'Egg', done: true, optional: false },
  { key: 'age', label: 'Age', value: 'Not added', done: false, optional: false },
  { key: 'heightWeight', label: 'Height & weight', value: 'Not added', done: false, optional: false },
  { key: 'activityLevel', label: 'Activity level', value: 'Not added', done: false, optional: false },
  { key: 'healthHistory', label: 'Health history', value: 'Optional', done: false, optional: true },
];

/**
 * 4.1 Account — design file: Account-Profile.dc.html
 * Signed in, everything comes from GET /users/me (refreshed each time the
 * screen opens): name, initials and masked number, the completion ring and
 * checklist, and the goal card's target, macros and notes.
 */
export default function AccountScreen() {
  const nav = useNav();
  const goal = useGoal();
  const { diet, diets, allergies } = useDiet();
  const { status, me, signOut, refreshMe } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const custom = goal.mode === 'custom';
  const signedIn = status === 'signedIn';

  useFocusEffect(
    useCallback(() => {
      if (signedIn) {
        // Background refresh: no loader over a screen that already shows data.
        refreshMe({ silent: true }).catch(() => {}); // keep the last view if offline
      }
    }, [signedIn, refreshMe]),
  );

  const initials = me ? me.account.initials : 'AK';
  const displayName = me ? me.account.displayName ?? 'Add your name' : 'Aarav K.';
  const phone = me ? me.account.phoneMasked ?? '' : '+91 98XXX XX210';
  const percent = me ? me.completion.percent : 40;
  const savedCount = me ? me.onboarding.savedAddresses : 2;
  const steps = (me ? me.completion.items : SAMPLE_STEPS).map(i =>
    i.key === 'diet' && !me ? { ...i, value: dietsLabel(diets) } : i,
  );
  const goalName = me ? me.summary.goal ?? 'No goal yet' : 'Lose weight · 0.5 kg/week';
  const basis = me?.targets.basis ?? 'estimate';
  const pill = custom ? 'custom' : basis === 'estimate' ? 'estimate' : null;
  const note = custom
    ? 'Your own number'
    : basis === 'estimate'
    ? "Exact once your profile's done"
    : 'Worked out from your profile';
  const advisories = me?.targets.advisories ?? [];
  // One diet: "Veg · No meat, fish, egg"; several: "Veg + Egg".
  const dietNote =
    diets.length === 1 ? DIETS.find(d => d.value === diets[0])?.note : null;
  const dietColors = colors.diet[diet];

  return (
    <Screen
      header={
        <ScreenHeader
          back={false}
          title="Account"
          right={
            <IconCircleButton icon="sliders" size={20} accessibilityLabel="Settings" />
          }
        />
      }
      bottomNav={<BottomNav active="account" iconStrokeWidth={1.8} />}
      contentStyle={styles.main}
    >

      {/* Profile */}
      <View accessibilityLabel="Your profile" style={[styles.card, styles.profile]}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.avatar}
        >
          {initials ? (
            <Text style={styles.avatarText}>{initials}</Text>
          ) : (
            <Icon name="user" size={28} color={colors.ink} />
          )}
        </View>
        <View style={styles.flex}>
          <Text style={[styles.name, me && !me.account.displayName ? styles.nameMissing : null]}>
            {displayName}
          </Text>
          <Text style={[styles.meta, styles.phone]}>{phone}</Text>
        </View>
        <InlineLink
          label="Edit"
          accessibilityLabel="Edit profile"
          onPress={() => nav.navigate('EditProfile')}
        />
      </View>

      {/* Profile completion (hidden once everything is added) */}
      {percent < 100 ? (
      <View style={[styles.card, styles.completion]}>
        <View style={styles.completionHead}>
          <ProgressRing percent={percent} />
          <View style={styles.flex}>
            <Text style={styles.completionTitle} accessibilityRole="header">
              {`Your profile is ${percent}% done`}
            </Text>
            <Text style={styles.completionBody}>
              Add a few details for an exact target.
            </Text>
          </View>
        </View>
        <View style={styles.steps}>
          {steps.map(i => (
            <Step
              key={i.key}
              label={i.label}
              value={i.value ?? (i.done ? 'Added' : 'Optional')}
              done={i.done}
              optional={i.optional && !i.done}
            />
          ))}
        </View>
        <Button
          onPress={() => nav.navigate('CompleteProfile')}
          style={styles.completeBtn}
        >
          <Text style={styles.completeBtnText} numberOfLines={1}>
            Complete profile
          </Text>
          <Icon name="chevronRight" size={20} color="#FFFFFF" />
        </Button>
      </View>
      ) : null}

      {/* Goal */}
      <View style={styles.goal}>
        <View style={styles.goalTop}>
          <View style={styles.flex}>
            <Text
              style={[type.eyebrow, styles.onDarkEyebrow]}
              accessibilityRole="header"
            >
              Your goal
            </Text>
            <Text style={styles.goalName}>{goalName}</Text>
            {goal.hasTarget ? (
              <View style={styles.goalNumbers}>
                <Text style={styles.goalKcal}>{groupDigits(goal.target)}</Text>
                <Text style={styles.goalUnit}>kcal/day</Text>
                {pill ? (
                  <View style={styles.estimate}>
                    <Text style={styles.estimateText}>{pill}</Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <Text style={styles.noTarget}>No calorie target</Text>
            )}
            <Text style={styles.goalProtein} numberOfLines={1}>
              <Span style={styles.goalProteinStrong}>
                {goal.macros.protein} g protein
              </Span>{' '}
              a day
            </Text>
          </View>
          <View style={styles.today}>
            <DayRing eaten={DAY_EATEN} target={goal.target} />
            <Text style={styles.todayText}>{groupDigits(DAY_EATEN)} today</Text>
          </View>
        </View>
        <View style={styles.macros}>
          <MacroChip label="Protein" value={`${goal.macros.protein} g`} />
          <MacroChip label="Carbs" value={`${goal.macros.carbs} g`} />
          <MacroChip label="Fat" value={`${goal.macros.fat} g`} />
        </View>
        <Text style={styles.goalNote}>{goal.hasTarget ? note : 'Clean labels first'}</Text>
        {advisories.map(a => (
          <Text key={a.code} style={styles.goalNote}>
            {a.message}
          </Text>
        ))}
        <View style={styles.goalFoot}>
          <InlineLink
            label="Edit calories"
            icon="pencil"
            color={colors.lime}
            onPress={() => nav.navigate('Calories')}
          />
          <InlineLink
            label="Change goal"
            color={colors.lime}
            chevron
            onPress={() => nav.navigate('Goal')}
          />
        </View>
      </View>

      {/* Diet & allergies */}
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={type.h3} accessibilityRole="header">
            Diet & allergies
          </Text>
          <InlineLink
            label="Edit"
            accessibilityLabel="Edit diet and allergies"
            onPress={() => nav.navigate('Diet')}
          />
        </View>
        <View style={[styles.diet, { backgroundColor: dietColors.bg }]}>
          <View style={styles.dietMarks}>
            {diets.map(d => (
              <DietMark key={d} type={d} style={styles.dietMark} />
            ))}
          </View>
          <Text style={styles.dietText}>
            <Span style={[styles.dietName, { color: dietColors.fg }]}>
              {dietsLabel(diets)}
            </Span>
            {dietNote ? <Span style={styles.dietNote}> · {dietNote}</Span> : null}
          </Text>
        </View>
        <View style={[styles.card, styles.allergies]}>
          <Text style={styles.allergiesText}>
            Allergies:{' '}
            <Span style={styles.allergiesStrong}>
              {allergies.length
                ? allergies.map(allergyLabel).join(', ')
                : 'None'}
            </Span>
          </Text>
        </View>
      </View>

      {/* Settings list */}
      <View accessibilityLabel="Account settings" style={[styles.card, styles.menu]}>
        <MenuRow
          first
          icon="orders"
          label="My orders"
          // Sample text for the design preview only; real order status comes later.
          trailing={me ? undefined : '1 on the way'}
          onPress={() => nav.navigate('Orders')}
        />
        <MenuRow
          icon="pin"
          label="Saved addresses"
          trailing={savedCount ? `${savedCount} saved` : undefined}
          onPress={() => nav.navigate('SavedAddresses')}
        />
        <MenuRow icon="card" label="Payment methods" />
        <MenuRow icon="bell" label="Notifications" />
        <MenuRow icon="help" label="Help & support" />
        <MenuRow icon="info" label="About Calorie Corner" />
      </View>

      {/* Asks first; then revokes this device's session (POST /auth/logout),
          clears the Keychain and returns to Welcome. */}
      <Tap
        accessibilityRole="button"
        accessibilityState={{ disabled: signingOut, busy: signingOut }}
        onPress={signingOut ? undefined : () => setConfirmLogout(true)}
        style={[styles.card, styles.row, styles.logout]}
      >
        <Icon name="logout" size={20} color={colors.ink} />
        <Text style={styles.logoutText}>
          {signingOut ? 'Logging out…' : 'Log out'}
        </Text>
      </Tap>

      <Text style={styles.version}>Version 1.0.0</Text>

      <ConfirmDialog
        visible={confirmLogout}
        icon="logout"
        title="Log out?"
        message="Are you sure you want to log out? You'll need a code sent to your number to sign back in."
        confirmLabel="Log out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          setSigningOut(true);
          signOut();
        }}
      />
    </Screen>
  );
}

/** 44px ring: 5px Lilac track, Violet arc for the share done, the % in the middle. */
function ProgressRing({ percent }: { percent: number }) {
  const c = 2 * Math.PI * 19;
  const arc = (Math.max(0, Math.min(100, percent)) / 100) * c;
  return (
    <Svg
      width={44}
      height={44}
      viewBox="0 0 44 44"
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Profile ${percent}% done`}
    >
      <Circle
        cx={22}
        cy={22}
        r={19}
        fill="none"
        stroke={colors.lilac}
        strokeWidth={5}
      />
      <Circle
        cx={22}
        cy={22}
        r={19}
        fill="none"
        stroke={colors.violet}
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray={[arc, c]}
        transform="rotate(-90 22 22)"
      />
      <SvgText
        x={22}
        y={26}
        textAnchor="middle"
        fontFamily={ff('display', 800).fontFamily}
        fontSize={12}
        fill={colors.ink}
      >
        {`${percent}%`}
      </SvgText>
    </Svg>
  );
}

const RING_R = 24.5;
const RING_C = 2 * Math.PI * RING_R;

/**
 * 56px day ring on the goal card: 7px white-14% track, Lime arc for the
 * share of today's target eaten, the % in the middle. Over 100% the ring
 * is simply full.
 */
function DayRing({ eaten, target }: { eaten: number; target: number }) {
  const share = target > 0 ? eaten / target : 0;
  const arc = Math.min(1, share) * RING_C;
  return (
    <Svg
      width={56}
      height={56}
      viewBox="0 0 56 56"
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${groupDigits(eaten)} of ${groupDigits(
        target,
      )} kcal eaten today`}
    >
      <Circle
        cx={28}
        cy={28}
        r={RING_R}
        fill="none"
        stroke={colors.white14}
        strokeWidth={7}
      />
      {arc > 0 ? (
        <Circle
          cx={28}
          cy={28}
          r={RING_R}
          fill="none"
          stroke={colors.lime}
          strokeWidth={7}
          strokeLinecap="round"
          strokeDasharray={[arc, RING_C]}
          transform="rotate(-90 28 28)"
        />
      ) : null}
      <SvgText
        x={28}
        y={32.5}
        textAnchor="middle"
        fontFamily={ff('display', 800).fontFamily}
        fontSize={13}
        fill="#FFFFFF"
      >
        {`${Math.round(share * 100)}%`}
      </SvgText>
    </Svg>
  );
}

/**
 * Checklist row: 20px Leaf "Done" disc or dashed "To do" ring; optional
 * rows end in a Lilac "Optional" pill.
 */
function Step({
  label,
  value,
  done = false,
  optional = false,
}: {
  label: string;
  value: string;
  done?: boolean;
  optional?: boolean;
}) {
  return (
    <View style={styles.step}>
      {done ? (
        <View
          accessibilityRole="image"
          accessibilityLabel="Done"
          style={styles.doneMark}
        >
          <Icon name="check" size={16} strokeWidth={2.6} color="#FFFFFF" />
        </View>
      ) : (
        <View
          accessibilityRole="image"
          accessibilityLabel={optional ? 'Optional, to do' : 'To do'}
          style={styles.todoMark}
        >
          <DashedOutline width={20} height={20} radius={10} color={colors.ink3} />
        </View>
      )}
      <Text style={styles.stepLabel}>{label}</Text>
      {optional ? (
        <View style={styles.optional}>
          <Text style={styles.optionalText}>{value}</Text>
        </View>
      ) : (
        <Text style={[styles.stepValue, done ? styles.stepValueDone : null]}>
          {value}
        </Text>
      )}
    </View>
  );
}

/** 24px translucent pill on the goal card: "Protein 120 g". */
function MacroChip({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.macro}>
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>{value}</Text>
    </View>
  );
}

/** 56px settings row: 20px icon, label, optional note, 16px chevron. */
function MenuRow({
  icon,
  label,
  trailing,
  first = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  trailing?: string;
  first?: boolean;
  onPress?: () => void;
}) {
  return (
    <Tap
      accessibilityRole="link"
      onPress={onPress}
      style={[styles.row, first ? null : styles.rowBorder]}
    >
      <Icon name={icon} size={20} color={colors.ink} />
      <Text style={styles.rowLabel}>{label}</Text>
      {trailing ? <Text style={styles.rowTrailing}>{trailing}</Text> : null}
      <Icon name="chevronRight" size={16} color={colors.ink3} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  main: { paddingHorizontal: 20 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
  },
  profile: {
    marginTop: 8,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 999,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...ff('display', 800), fontSize: 22, color: colors.ink },
  nameMissing: { color: colors.ink3 },
  noTarget: {
    ...ff('display', 800),
    fontSize: 22,
    lineHeight: 28,
    marginTop: 8,
    color: '#FFFFFF',
  },
  name: { ...ff('display', 700), fontSize: 18, lineHeight: 24 },
  meta: { fontSize: 13, lineHeight: 18, color: colors.ink3 },
  phone: { marginTop: 2 },
  completion: { marginTop: 16, padding: 16 },
  completionHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  completionTitle: { ...ff('display', 700), fontSize: 15, lineHeight: 20 },
  completionBody: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink2,
  },
  steps: { marginTop: 16, gap: 4 },
  step: { height: 26, flexDirection: 'row', alignItems: 'center', gap: 10 },
  doneMark: {
    width: 20,
    height: 20,
    borderRadius: 999,
    backgroundColor: colors.leaf,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todoMark: { width: 20, height: 20 },
  stepLabel: { ...ff('body', 500), fontSize: 14, lineHeight: 20, flexShrink: 1 },
  stepValue: {
    marginLeft: 'auto',
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink3,
  },
  stepValueDone: { color: colors.ink2 },
  optional: {
    marginLeft: 'auto',
    height: 22,
    paddingHorizontal: 8,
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
  completeBtn: { marginTop: 16, gap: 6 },
  completeBtnText: { ...ff('body', 600), fontSize: 16, color: '#FFFFFF' },
  goal: {
    marginTop: 28,
    backgroundColor: colors.ink,
    borderRadius: 20,
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  goalTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  onDarkEyebrow: { color: colors.lime },
  goalName: {
    marginTop: 6,
    ...ff('display', 700),
    fontSize: 16,
    lineHeight: 22,
    color: '#FFFFFF',
  },
  goalNumbers: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  goalKcal: {
    ...ff('display', 800),
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: em(-0.02, 32),
    color: '#FFFFFF',
  },
  goalUnit: { fontSize: 14, lineHeight: 20, color: colors.onDarkMuted },
  estimate: {
    marginLeft: 4,
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.white28,
    justifyContent: 'center',
  },
  estimateText: {
    ...ff('body', 600),
    fontSize: 12,
    lineHeight: 16,
    color: colors.onDarkMuted,
  },
  goalProtein: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: colors.onDarkMuted,
  },
  goalProteinStrong: { ...ff('body', 600), color: '#FFFFFF' },
  today: { alignItems: 'center', gap: 4 },
  todayText: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.onDarkMuted,
    fontVariant: ['tabular-nums'],
  },
  macros: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  macro: {
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: colors.white08,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  macroLabel: { fontSize: 12, lineHeight: 16, color: colors.onDarkMuted },
  macroValue: {
    ...ff('body', 700),
    fontSize: 12,
    lineHeight: 16,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  goalNote: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 16,
    color: colors.onDarkMuted,
  },
  goalFoot: {
    marginTop: 12,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.white12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  section: { marginTop: 28 },
  sectionHead: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  diet: {
    marginTop: 8,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  dietMarks: { flexDirection: 'row', gap: 4 },
  dietMark: { marginTop: 3, backgroundColor: colors.surface },
  dietText: { flex: 1, minWidth: 0, fontSize: 15, lineHeight: 20 },
  dietName: ff('body', 700),
  dietNote: { color: colors.ink2 },
  allergies: { marginTop: 8, paddingVertical: 14, paddingHorizontal: 16 },
  allergiesText: { fontSize: 15, lineHeight: 20, color: colors.ink2 },
  allergiesStrong: { ...ff('body', 600), color: colors.ink },
  menu: { marginTop: 28, overflow: 'hidden' },
  row: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowLabel: { flex: 1, ...ff('body', 500), fontSize: 15 },
  rowTrailing: { ...ff('body', 600), fontSize: 13, color: colors.violetDeep },
  logout: { marginTop: 12 },
  logoutText: { ...ff('body', 600), fontSize: 15, color: colors.ink },
  version: {
    marginTop: 16,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink3,
  },
});
