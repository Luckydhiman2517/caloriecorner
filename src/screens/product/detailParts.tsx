/**
 * Pieces shared by the product detail screens (Meal, Item) and the
 * Product states board. Kept local to these three screens.
 */
import type { ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type AccessibilityRole,
  type AccessibilityState,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import {
  BottomBar,
  DietMark,
  Icon,
  Span,
  Tap,
  Text,
  type IconName,
} from '../../components';
import { colors, type Diet } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';

/* ───────────── Hero ───────────── */

/**
 * 44px white circle drawn over the hero photo (no border), at
 * top 12 + inset, 16 from the side.
 */
export function HeroButton({
  icon,
  iconSize = 22,
  side = 'left',
  onPress,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
}: {
  icon: IconName;
  iconSize?: number;
  side?: 'left' | 'right';
  onPress?: () => void;
  accessibilityLabel: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityState}
      style={[
        styles.heroButton,
        side === 'left' ? styles.heroLeft : styles.heroRight,
        { top: 12 + insets.top },
      ]}
    >
      <Icon name={icon} size={iconSize} color={colors.ink} />
    </Tap>
  );
}

/**
 * Paper sheet that overlaps the hero by 24px: r24 top corners,
 * padding 24 20 <paddingBottom>.
 */
export function DetailSheet({
  children,
  paddingBottom,
}: {
  children: ReactNode;
  paddingBottom: number;
}) {
  return <View style={[styles.sheet, { paddingBottom }]}>{children}</View>;
}

/**
 * Meta line (13/18 500 Ink-3), then the 16px diet mark (10px down) and
 * the H1 name, `gap` apart.
 */
export function DetailTitle({
  meta,
  title,
  diet = 'veg',
  gap = 6,
}: {
  meta: string;
  title: string;
  /** null: the shop hasn't given the diet (no mark). */
  diet?: Diet | null;
  gap?: number;
}) {
  return (
    <>
      <Text style={styles.meta}>{meta}</Text>
      <View style={[styles.titleRow, { gap }]}>
        <DietMark type={diet} size={16} style={styles.titleMark} />
        <Text style={[type.h1, styles.title]} accessibilityRole="header">
          {title}
        </Text>
      </View>
    </>
  );
}

/* ───────────── Section heading ───────────── */

/** H3 section title, optionally with a 13/18 Ink-3 hint on the right. */
export function SectionTitle({
  title,
  hint,
  style,
}: {
  title: string;
  hint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  if (!hint) {
    return (
      <View style={style}>
        <Text style={type.h3} accessibilityRole="header">
          {title}
        </Text>
      </View>
    );
  }
  return (
    <View style={[styles.sectionTitleRow, style]}>
      <Text style={type.h3} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.sectionHint}>{hint}</Text>
    </View>
  );
}

/* ───────────── kcal with a tight unit ───────────── */

/**
 * "420kcal" as the detail screens draw it: the number in Schibsted 800,
 * the unit 12px 700 in the same colour, 2px after it (a thin space).
 */
export function KcalTight({
  value,
  unit = 'kcal',
  color = colors.violetDeep,
  fontSize,
  lineHeight,
  unitTracking = 0,
  style,
}: {
  value: string | number;
  unit?: string;
  color?: string;
  fontSize: number;
  lineHeight: number;
  /** The option rows inherit the number's −0.01em into the unit. */
  unitTracking?: number;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text
      style={[
        styles.kcalTight,
        { fontSize, lineHeight, letterSpacing: em(-0.01, fontSize), color },
        style,
      ]}
      numberOfLines={1}
    >
      {value}
      <Span style={[styles.kcalTightUnit, { letterSpacing: unitTracking }]}>
        {` ${unit}`}
      </Span>
    </Text>
  );
}

/* ───────────── Radio / checkbox indicators ───────────── */

/**
 * 24px indicator. Radio off: 1.5px Line Strong ring; on: Ink disc.
 * Checkbox: r7 (off ring / on fill). 14px white check at `checkStroke`.
 */
export function Indicator({
  kind,
  on,
  checkStroke,
}: {
  kind: 'radio' | 'checkbox';
  on: boolean;
  checkStroke: number;
}) {
  const shape = kind === 'checkbox' ? styles.indicatorBox : null;
  if (!on) {
    return <View style={[styles.indicatorOff, shape]} />;
  }
  return (
    <View style={[styles.indicatorOn, shape]}>
      <Icon name="check" size={14} color="#FFFFFF" strokeWidth={checkStroke} />
    </View>
  );
}

/* ───────────── Option row (portion / add-on) ───────────── */

/**
 * Selectable row (07.17): white, r18, min-height 60, gap 12. Off: 1px
 * Line, padding 14 16. Selected radio: 2px Ink, padding 13 15 (checkbox
 * rows keep the 1px Line border when checked). Then a 92px column with
 * the kcal (20/24 800 — 20px, so no tabular-nums) over the protein
 * (13/18 700 Protein Blue), the 44px tabular price (14/20 600 Ink-2) and
 * the indicator.
 */
export function OptionRow({
  title,
  subtitle,
  selected,
  onPress,
  kind = 'radio',
  kcal,
  protein,
  price,
}: {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress?: () => void;
  kind?: 'radio' | 'checkbox';
  kcal: string;
  protein: string;
  price: string;
}) {
  const ring = selected && kind === 'radio';
  return (
    <Tap
      accessibilityRole={kind}
      accessibilityState={
        kind === 'checkbox' ? { checked: selected } : { selected }
      }
      onPress={onPress}
      pressScale={0.99}
      style={[styles.row, ring ? styles.rowOn : styles.rowOff]}
    >
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      <View style={styles.rowNumbers}>
        <KcalTight
          value={kcal}
          fontSize={20}
          lineHeight={24}
          unitTracking={em(-0.01, 20)}
        />
        <Text style={styles.rowProtein} numberOfLines={1}>
          {protein}
        </Text>
      </View>
      <Text style={styles.rowPrice}>{price}</Text>
      <Indicator kind={kind} on={selected} checkStroke={kind === 'checkbox' ? 2.2 : 2.6} />
    </Tap>
  );
}

/* ───────────── Day ring (07.4) ───────────── */

/**
 * Today's ring: track, then `eaten` and `extra` (this bowl / this order)
 * as arcs of `target`, eaten first from 12 o'clock. Over 100% the ring
 * is simply full (both shares scaled to fit) — no red, no warning.
 * The percentage sits in the middle (Schibsted 800 Ink) unless `pct`
 * is false.
 */
export function DayRing({
  size,
  radius,
  strokeWidth,
  eaten,
  extra = 0,
  target,
  track = colors.lilac,
  eatenColor = colors.violet,
  extraColor = colors.violet,
  extraOpacity = 0.4,
  pct = true,
  pctSize = 14,
  accessibilityLabel,
}: {
  size: number;
  radius: number;
  strokeWidth: number;
  eaten: number;
  extra?: number;
  target: number;
  track?: string;
  eatenColor?: string;
  extraColor?: string;
  extraOpacity?: number;
  pct?: boolean;
  pctSize?: number;
  accessibilityLabel?: string;
}) {
  const c = size / 2;
  const circ = 2 * Math.PI * radius;
  const total = eaten + extra;
  const scale = Math.max(total, target, 1);
  const eatenLen = (Math.max(0, eaten) / scale) * circ;
  const extraLen = (Math.max(0, extra) / scale) * circ;
  const extraStart = -90 + (eatenLen / circ) * 360;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={c}
          cy={c}
          r={radius}
          fill="none"
          stroke={track}
          strokeWidth={strokeWidth}
        />
        {extraLen > 0 ? (
          <Circle
            cx={c}
            cy={c}
            r={radius}
            fill="none"
            stroke={extraColor}
            strokeOpacity={extraOpacity}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={[extraLen, circ]}
            transform={`rotate(${extraStart} ${c} ${c})`}
          />
        ) : null}
        {eatenLen > 0 ? (
          <Circle
            cx={c}
            cy={c}
            r={radius}
            fill="none"
            stroke={eatenColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={[eatenLen, circ]}
            transform={`rotate(-90 ${c} ${c})`}
          />
        ) : null}
      </Svg>
      {pct ? (
        <View style={styles.ringCenter} pointerEvents="none">
          <Text style={[styles.ringPct, { fontSize: pctSize }]}>
            {Math.round((total / Math.max(target, 1)) * 100)}%
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/* ───────────── Bottom bar: qty stepper + add button ───────────── */

/**
 * Bottom-bar qty stepper: 52 high, 1.5px Ink, r14, 48×49 buttons
 * with 20px icons (trash at 1).
 */
export function BarStepper({
  qty,
  name,
  onChange,
}: {
  qty: number;
  name: string;
  onChange: (qty: number) => void;
}) {
  const atOne = qty <= 1;
  return (
    <View accessibilityLabel="Quantity in cart" style={styles.stepper}>
      <Tap
        accessibilityLabel={atOne ? `Remove ${name}` : `Decrease ${name}`}
        onPress={() => onChange(qty - 1)}
        style={styles.stepperBtn}
      >
        <Icon name={atOne ? 'trash' : 'minus'} size={20} color={colors.ink} />
      </Tap>
      <Text style={styles.stepperCount}>{qty}</Text>
      <Tap
        accessibilityLabel={`Increase ${name}`}
        onPress={() => onChange(qty + 1)}
        style={styles.stepperBtn}
      >
        <Icon name="plus" size={20} color={colors.ink} />
      </Tap>
    </View>
  );
}

/**
 * Violet 52px r14 add button (07.9): kcal first, then protein, then price.
 * Full width it is one line — "Add", the kcal (Schibsted 18/24 800 white)
 * 10px after, protein (13/600 white) and price (14/500 Lilac) 8px apart.
 * Beside the stepper (`stacked`) it is two lines, as Product-Meal draws it:
 * "Add another" (15/20 600) + the price (14/500 Lilac, 8px after) over the
 * kcal (Schibsted 15/18 800, unit 12/700 2px after) + protein (13/600, 8px).
 */
export function AddBarButton({
  label = 'Add',
  kcal,
  protein,
  price,
  stacked = false,
  onPress,
  style,
}: {
  label?: string;
  kcal: string;
  protein: string;
  price: string;
  stacked?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={[label, `${kcal} kcal`, protein, price].filter(Boolean).join(', ')}
      pressedBackground={colors.violetDeep}
      style={[styles.addBar, stacked ? styles.addBarStacked : styles.addBarLine, style]}
    >
      {stacked ? (
        <>
          <View style={styles.addStackRow}>
            <Text style={styles.addLine1} numberOfLines={1}>
              {label === 'Add' ? 'Add another' : label}
            </Text>
            <Text style={[styles.addPrice, styles.addStackPrice]} numberOfLines={1}>
              {price}
            </Text>
          </View>
          <View style={styles.addStackRow}>
            <KcalTight value={kcal} color="#FFFFFF" fontSize={15} lineHeight={18} />
            <Text style={[styles.addProtein, styles.addStackProtein]} numberOfLines={1}>
              {protein}
            </Text>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.addLabel} numberOfLines={1}>
            {label}
          </Text>
          <KcalTight
            value={kcal}
            color="#FFFFFF"
            fontSize={18}
            lineHeight={24}
            style={styles.addKcal}
          />
          <Text style={styles.addProtein} numberOfLines={1}>
            {protein}
          </Text>
          <Text style={styles.addPrice} numberOfLines={1}>
            {price}
          </Text>
        </>
      )}
    </Tap>
  );
}

/**
 * The Meal / Item bottom bar: once the product is in the cart, "In cart: N"
 * (12/16 600 Ink-3) over the bar stepper, 8px left of the add button.
 */
export function DetailAddBar({
  name,
  qty,
  onQtyChange,
  onAdd,
  kcal,
  protein,
  price,
  soldOut = false,
}: {
  name: string;
  qty: number;
  onQtyChange: (qty: number) => void;
  onAdd: () => void;
  kcal: string;
  protein: string;
  price: string;
  /** Out of stock: no Add, just "Sold out" (what's in the cart stays). */
  soldOut?: boolean;
}) {
  return (
    <BottomBar>
      <View style={styles.barRow}>
        {qty ? (
          <View style={styles.inCart}>
            <Text style={styles.inCartLabel}>In cart: {qty}</Text>
            <BarStepper qty={qty} name={name} onChange={onQtyChange} />
          </View>
        ) : null}
        {soldOut ? (
          <View style={[styles.soldOut, styles.barButton]} accessible accessibilityRole="text">
            <Text style={styles.soldOutText}>Sold out right now</Text>
          </View>
        ) : (
          <AddBarButton
            kcal={kcal}
            protein={protein}
            price={price}
            stacked={!!qty}
            onPress={onAdd}
            style={styles.barButton}
          />
        )}
      </View>
    </BottomBar>
  );
}

/* ───────────── Small chips ───────────── */

/** 24px Lilac pill with Ink-2 12/16 600 text (ingredients). */
export function LilacTag({ label }: { label: string }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroButton: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLeft: { left: 16 },
  heroRight: { right: 16 },
  sheet: {
    zIndex: 1,
    marginTop: -24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.paper,
    paddingTop: 24,
    paddingHorizontal: 20,
  },
  meta: { ...ff('body', 500), fontSize: 13, lineHeight: 18, color: colors.ink3 },
  titleRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  titleMark: { marginTop: 10 },
  title: { flexShrink: 1 },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionHint: { fontSize: 13, lineHeight: 18, color: colors.ink3 },

  kcalTight: { ...ff('display', 800) },
  kcalTightUnit: { ...ff('display', 700), fontSize: 12 },

  indicatorOff: {
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
  },
  indicatorOn: {
    width: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorBox: { borderRadius: 7 },

  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  rowOff: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowOn: {
    paddingVertical: 13,
    paddingHorizontal: 15,
    borderWidth: 2,
    borderColor: colors.ink,
  },
  rowBody: { flex: 1, minWidth: 0 },
  rowTitle: { ...ff('body', 600), fontSize: 16, lineHeight: 22, color: colors.ink },
  rowSubtitle: { fontSize: 13, lineHeight: 18, color: colors.ink3 },
  rowNumbers: { width: 92, alignItems: 'flex-end' },
  rowProtein: {
    ...ff('body', 700),
    fontSize: 13,
    lineHeight: 18,
    color: colors.proteinBlue,
  },
  rowPrice: {
    ...ff('body', 600),
    width: 44,
    textAlign: 'right',
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink2,
    fontVariant: ['tabular-nums'],
  },

  ringCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPct: { ...ff('display', 800), lineHeight: 18, color: colors.ink },

  stepper: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRadius: 14,
    backgroundColor: colors.surface,
  },
  stepperBtn: {
    width: 48,
    height: 49,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperCount: {
    ...ff('display', 700),
    minWidth: 24,
    textAlign: 'center',
    fontSize: 16,
    lineHeight: 20,
    color: colors.ink,
  },

  addBar: {
    height: 52,
    borderRadius: 14,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBarLine: { flexDirection: 'row', paddingHorizontal: 16 },
  addBarStacked: { paddingHorizontal: 10 },
  addLabel: { ...ff('body', 600), fontSize: 16, color: '#FFFFFF' },
  addKcal: { marginLeft: 10 },
  addProtein: { ...ff('body', 600), marginLeft: 8, fontSize: 13, color: '#FFFFFF' },
  addPrice: { ...ff('body', 500), marginLeft: 8, fontSize: 14, color: colors.lilac },
  addLine1: { ...ff('body', 600), fontSize: 15, lineHeight: 20, color: '#FFFFFF' },
  addStackRow: { flexDirection: 'row', alignItems: 'baseline' },
  addStackPrice: { lineHeight: 20 },
  addStackProtein: { lineHeight: 18 },

  barRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  inCart: { gap: 4 },
  inCartLabel: { ...ff('body', 600), fontSize: 12, lineHeight: 16, color: colors.ink3 },
  barButton: { flex: 1, minWidth: 0 },
  soldOut: {
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soldOutText: { ...ff('body', 600), fontSize: 15, lineHeight: 20, color: colors.ink3 },

  tag: {
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: colors.lilac,
    justifyContent: 'center',
  },
  tagText: { ...ff('body', 600), fontSize: 12, lineHeight: 16, color: colors.ink2 },
});
