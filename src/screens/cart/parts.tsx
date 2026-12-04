/**
 * Pieces shared by the Cart screens (Cart, Checkout, Tracking, Cart states).
 * Every value is copied from the Cart-*.dc.html design files and the v3
 * component specs in Brand-Components.dc.html.
 */
import type { ReactNode } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  AddButton,
  Badge,
  Button,
  DietMark,
  Icon,
  Kcal,
  PhotoPlaceholder,
  Tap,
  Text,
  type IconName,
} from '../../components';
import { useNav } from '../../navigation/types';
import {
  DAY_EATEN,
  groupDigits,
  inr,
  plural,
  useCart,
  type CartLine,
  type DayNumbers,
  type Product,
  type ProductId,
  type Totals,
} from '../../state/cart';
import { lightest, useShop } from '../../state/catalog';
import { colors, type Diet } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';

/* ───────────── Shared styles ───────────── */

export const ui = StyleSheet.create({
  flex: { flex: 1 },
  /** White card · 1px Line · r18 */
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
  },
  cardPad: { padding: 16 },
  /** 1px Line between list rows */
  rowTop: { borderTopWidth: 1, borderTopColor: colors.line },
  selfStart: { alignSelf: 'flex-start' },
  /** 13/18 Ink-3 meta line */
  meta13: { fontSize: 13, lineHeight: 18, color: colors.ink3 },
  /** 12/16 Ink-3 */
  meta12: { fontSize: 12, lineHeight: 16, color: colors.ink3 },
  /** Price · 14/20 600 Ink-2, tabular */
  price: { ...type.price, fontVariant: ['tabular-nums'] },
  /** Protein · 13/18 700 Protein Blue (always right after kcal) */
  protein: {
    ...ff('body', 700),
    fontSize: 13,
    lineHeight: 18,
    color: colors.proteinBlue,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  /** Eyebrow in Ink-3 (state labels, "Order summary") */
  eyebrowMuted: { ...type.eyebrow, color: colors.ink3 },
});

/** Sheet grab handle colour drawn on the Cart boards. */
export const HANDLE = '#CFC9E3';

/* ───────────── Protein text ───────────── */

/** "28 g protein": per item (meals) or per its kcal basis (groceries). */
export const proteinText = (p: Product): string | undefined =>
  p.protein == null ? undefined : `${p.protein} g protein`;

/** A cart line's protein: the Light portion's for swapped meals. */
export const proteinOf = (l: CartLine): string | undefined =>
  l.product.kind === 'meal' ? `${l.protein} g protein` : proteinText(l.product);

/* ───────────── Summaries ───────────── */

/** "2 meals + 1 grocery · 680 kcal · 52 g protein" (Cart header). */
export function cartSummary(t: Totals): string {
  const counts = [
    t.mealUnits ? plural(t.mealUnits, 'meal', 'meals') : '',
    t.groceryUnits ? plural(t.groceryUnits, 'grocery', 'groceries') : '',
  ].filter(Boolean);
  if (!counts.length) {
    return 'Nothing added yet';
  }
  const facts = t.mealUnits
    ? ` · ${groupDigits(t.mealKcal)} kcal · ${t.protein} g protein`
    : '';
  return counts.join(' + ') + facts;
}

/** "2 meals · 680 kcal · 52 g protein" (Tracking · Your items). */
export function mealsSummary(
  t: Pick<Totals, 'mealUnits' | 'groceryUnits' | 'mealKcal' | 'protein'>,
): string {
  if (!t.mealUnits) {
    return plural(t.groceryUnits, 'grocery', 'groceries');
  }
  return `${plural(t.mealUnits, 'meal', 'meals')} · ${groupDigits(
    t.mealKcal,
  )} kcal · ${t.protein} g protein`;
}

/* ───────────── Link (14px 600 Violet Deep, 44px hit) ───────────── */

/**
 * Text link with an optional leading icon and an accessibility label
 * (the shared TextLink has no `accessibilityLabel` / leading slot).
 * Padding 0 8 / margin 0 −8 in the design → 8px side hit slop.
 */
export function Link({
  label,
  onPress,
  accessibilityLabel,
  left,
  color = colors.violetDeep,
  textStyle,
  style,
}: {
  label: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  left?: ReactNode;
  color?: string;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Tap
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={{ left: 8, right: 8 }}
      style={[s.link, style]}
    >
      {left}
      <Text style={[type.link, { color }, textStyle]}>{label}</Text>
    </Tap>
  );
}

/* ───────────── Pill · 24 (badges with a 6px icon gap) ───────────── */

/** 24 high, r999, padding 0 10, 12/16 600, 16px icon or 8px dot, gap 6. */
export function Pill({
  label,
  bg,
  fg,
  icon,
  dot,
  style,
}: {
  label: string;
  bg: string;
  fg: string;
  icon?: IconName;
  dot?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.pill, { backgroundColor: bg }, style]}>
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
      {dot ? <View style={[s.pillDot, { backgroundColor: dot }]} /> : null}
      <Text style={[s.pillText, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** "Not counted today" · Lilac badge, Ink-3 text (07.5). */
export function NotCountedPill({ style }: { style?: StyleProp<ViewStyle> }) {
  return <Badge tone="lilac" label="Not counted today" style={style} />;
}

/** One USP chip · Lime Soft, #2F4500, 12px 700 (07.5). */
export function UspChip({
  label,
  style,
}: {
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  return <Badge tone="usp" label={label} style={style} />;
}

/** Leaf Mist pill with a check ("Paid ₹673 via UPI"). */
export function SuccessPill({
  label,
  style,
}: {
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pill
      label={label}
      bg={colors.leafMist}
      fg={colors.leaf}
      icon="check"
      style={[ui.selfStart, style]}
    />
  );
}

/* ───────────── Section title row ───────────── */

/** H3 title + optional 13/18 Ink-3 meta, baseline-aligned, 12px below. */
export function SectionTitle({
  title,
  meta,
  style,
}: {
  title: string;
  meta?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.sectionTitle, style]}>
      <Text style={[type.h3, s.shrink]} accessibilityRole="header">
        {title}
      </Text>
      {meta ? (
        <Text style={[ui.meta13, s.shrink]} numberOfLines={1}>
          {meta}
        </Text>
      ) : null}
    </View>
  );
}

/* ───────────── Qty stepper · 44 (20px icons) ───────────── */

/**
 * The cart stepper: 44 high pill, 1.5px Ink, 44×44 buttons with
 * 20px icons (the shared Stepper draws 16px icons). Trash at qty 1.
 */
export function QtyStepper({
  qty,
  onChange,
  name,
}: {
  qty: number;
  onChange: (qty: number) => void;
  name: string;
}) {
  const atOne = qty <= 1;
  return (
    <View style={s.stepper}>
      <View style={s.stepperRing} pointerEvents="none" />
      <Tap
        accessibilityLabel={atOne ? `Remove ${name}` : `Decrease ${name}`}
        onPress={() => onChange(qty - 1)}
        style={s.stepperBtn}
      >
        <Icon name={atOne ? 'trash' : 'minus'} size={20} color={colors.ink} />
      </Tap>
      <Text style={s.stepperCount}>{qty}</Text>
      <Tap
        accessibilityLabel={`Increase ${name}`}
        onPress={() => onChange(qty + 1)}
        style={s.stepperBtn}
      >
        <Icon name="plus" size={20} color={colors.ink} />
      </Tap>
    </View>
  );
}

/** "1,520", or a dash when the shop hasn't given the calories. */
export const kcalText = (kcal: number | null) =>
  kcal == null ? '–' : groupDigits(kcal);

/* ───────────── Item name with the diet mark ───────────── */

export function ItemName({
  name,
  diet,
  textStyle,
  markTop = 3,
  header = false,
}: {
  name: string;
  diet: Diet | null;
  textStyle?: StyleProp<TextStyle>;
  markTop?: number;
  header?: boolean;
}) {
  return (
    <View style={s.nameRow}>
      <DietMark type={diet} style={{ marginTop: markTop }} />
      <Text
        style={[s.name15, textStyle]}
        accessibilityRole={header ? 'header' : undefined}
      >
        {name}
      </Text>
    </View>
  );
}

/* ───────────── kcal · protein · price ───────────── */

/** kcal 18/24 over protein 13/18 700 over price 14/20 (07.1 order). */
export function KcalStack({
  kcal,
  unit,
  protein,
  price,
  align = 'left',
  style,
}: {
  /** null: the shop hasn't given the calories. */
  kcal: number | null;
  unit?: string;
  protein?: string;
  price: string;
  align?: 'left' | 'right';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[align === 'right' ? s.alignRight : null, style]}>
      <Kcal value={kcalText(kcal)} unit={unit} size="S" />
      {protein ? (
        <Text style={ui.protein} numberOfLines={1}>
          {protein}
        </Text>
      ) : null}
      <Text style={ui.price} numberOfLines={1}>
        {price}
      </Text>
    </View>
  );
}

/** kcal · protein · price on one baseline (gap 10). */
export function KcalRow({
  kcal,
  unit,
  protein,
  price,
  gap = 10,
  style,
}: {
  /** null: the shop hasn't given the calories. */
  kcal: number | null;
  unit?: string;
  protein?: string;
  price?: string;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.kcalRow, { gap }, style]}>
      <Kcal value={kcalText(kcal)} unit={unit} size="S" />
      {protein ? (
        <Text style={ui.protein} numberOfLines={1}>
          {protein}
        </Text>
      ) : null}
      {price ? (
        <Text style={ui.price} numberOfLines={1}>
          {price}
        </Text>
      ) : null}
    </View>
  );
}

/* ───────────── Thumbnails ───────────── */

/**
 * Photo thumbnail (cover) or the "[photo]" placeholder tile.
 * `label` = the design's alt / aria-label; omit for decorative images.
 */
export function Thumb({
  image,
  label,
  size,
  radius,
  placeholderLabel = '[photo]',
}: {
  image?: ImageSourcePropType;
  label?: string;
  size: number;
  radius: number;
  placeholderLabel?: string | null;
}) {
  const box = { width: size, height: size, borderRadius: radius };
  if (image) {
    return (
      <Image
        source={image}
        accessible={!!label}
        accessibilityLabel={label}
        resizeMode="cover"
        style={box}
      />
    );
  }
  return (
    <View
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      <PhotoPlaceholder
        label={placeholderLabel ?? undefined}
        showLabel={placeholderLabel !== null}
        style={box}
      />
    </View>
  );
}

/* ───────────── Cart item row (Cart, Cart states) ───────────── */

export type CartItem = {
  id: string;
  name: string;
  diet: Diet | null;
  image?: ImageSourcePropType;
  /** alt / aria-label of the photo */
  photoLabel: string;
  /** One USP chip (meals); groceries show "Not counted today" instead. */
  usp?: string;
  notCounted?: boolean;
  /** null: the shop hasn't given the calories. */
  kcal: number | null;
  unit?: string;
  protein?: string;
  price: string;
};

/** A cart line in the shape the item row draws (per-item values). */
export function toCartItem(l: CartLine): CartItem {
  const meal = l.product.kind === 'meal';
  return {
    id: l.product.id,
    name: l.product.name,
    diet: l.product.diet,
    image: l.product.image,
    photoLabel: l.product.photoLabel,
    usp: meal ? l.product.usp : undefined,
    notCounted: !meal,
    kcal: l.kcalKnown ? l.kcal : null,
    unit: l.product.unit,
    protein: proteinOf(l),
    price: inr(l.price),
  };
}

/**
 * 72px thumb · name · USP chip (or "Not counted today") · kcal / protein /
 * price + 44 stepper. Padding 16.
 */
export function CartItemRow({
  item,
  qty,
  onQty,
  first,
}: {
  item: CartItem;
  qty: number;
  onQty: (qty: number) => void;
  first: boolean;
}) {
  return (
    <View style={[s.itemRow, first ? null : ui.rowTop]}>
      <Thumb image={item.image} label={item.photoLabel} size={72} radius={14} />
      <View style={ui.flex}>
        <ItemName name={item.name} diet={item.diet} header />
        {item.notCounted ? (
          <NotCountedPill style={s.mt6} />
        ) : item.usp ? (
          <UspChip label={item.usp} style={s.mt6} />
        ) : null}
        <View style={s.itemBottom}>
          <KcalStack
            kcal={item.kcal}
            unit={item.unit}
            protein={item.protein}
            price={item.price}
          />
          <QtyStepper qty={qty} onChange={onQty} name={item.name} />
        </View>
      </View>
    </View>
  );
}

/* ───────────── Order summary row (Checkout, Tracking) ───────────── */

export type OrderLine = {
  key: string;
  name: string;
  diet: Diet | null;
  meta: string;
  notCounted?: boolean;
  /** null: the shop hasn't given the calories. */
  kcal: number | null;
  unit?: string;
  protein?: string;
  price: string;
};

/** The cart's lines as order rows (Checkout, Tracking): line totals per row. */
export function useOrderLines(): OrderLine[] {
  const cart = useCart();
  return cart.lines.map(l => {
    const meal = l.product.kind === 'meal';
    const protein = meal ? `${l.qty * l.protein} g protein` : proteinOf(l);
    return {
      key: l.product.id,
      name: l.product.name,
      diet: l.product.diet,
      meta: l.isLight ? `Qty ${l.qty} · Light` : `Qty ${l.qty}`,
      notCounted: !meal,
      // Meals count toward today; groceries show kcal per their basis.
      kcal: !l.kcalKnown ? null : meal ? l.qty * l.kcal : l.kcal,
      unit: l.product.unit,
      protein,
      price: inr(l.qty * l.price),
    };
  });
}

/** Name 14/20 600 · "Qty 1" 12/16 (indented 20) · right-aligned stack. */
export function OrderItemRow({
  line,
  style,
}: {
  line: OrderLine;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.orderRow, style]}>
      <View style={ui.flex}>
        <ItemName name={line.name} diet={line.diet} textStyle={s.name14} />
        <Text style={[ui.meta12, s.indent, s.mt2]}>{line.meta}</Text>
        {line.notCounted ? <NotCountedPill style={[s.indent, s.mt6]} /> : null}
      </View>
      <KcalStack
        kcal={line.kcal}
        unit={line.unit}
        protein={line.protein}
        price={line.price}
        align="right"
      />
    </View>
  );
}

/* ───────────── Delivery address card (Cart, Cart states) ───────────── */

/** Pin · "Delivering to …" 14/20 700 · address 13/18 · Change link. */
export function DeliveryCard({
  title,
  address,
  children,
  accessibilityLabel,
}: {
  title: string;
  address: string;
  children?: ReactNode;
  accessibilityLabel?: string;
}) {
  const nav = useNav();
  return (
    <View style={[ui.card, ui.cardPad]} accessibilityLabel={accessibilityLabel}>
      <View style={s.addrRow}>
        <Icon name="pin" size={20} color={colors.violetDeep} />
        <View style={ui.flex}>
          <Text style={s.addrTitle}>{title}</Text>
          <Text style={[ui.meta13, s.mt2]}>{address}</Text>
        </View>
        <Link
          label="Change"
          accessibilityLabel="Change delivery address"
          onPress={() => nav.navigate('Location')}
        />
      </View>
      {children}
    </View>
  );
}

/* ───────────── Day ring (07.4) ───────────── */

/** Ring sizes drawn on the boards: 64 (Cart, Tracking) and 40 (Checkout). */
const RING = {
  64: { r: 28, w: 7 },
  40: { r: 17, w: 6 },
} as const;

/** "This order" share: Violet 40% on light, Lime 45% on Ink (the boards). */
const RING_TONES = {
  light: {
    track: colors.lilac,
    fill: colors.violet,
    orderOpacity: 0.4,
    label: colors.ink,
  },
  dark: {
    track: colors.white14,
    fill: colors.lime,
    orderOpacity: 0.45,
    label: '#FFFFFF',
  },
} as const;

/** "Today: 580 kcal eaten plus 680 kcal in this order, 1,260 of 1,600 kcal, 79%" */
export function dayRingLabel(t: DayNumbers, withPct = true): string {
  return `Today: ${groupDigits(DAY_EATEN)} kcal eaten plus ${groupDigits(
    t.mealKcal,
  )} kcal in this order, ${groupDigits(t.dayTotal)} of ${groupDigits(
    t.dayTarget,
  )} kcal${withPct ? `, ${t.dayTotalPct}%` : ''}`;
}

/**
 * Day ring: track Lilac, eaten Violet, this order Violet 40% (on Ink: White
 * 14% track, Lime and Lime 45%). Over 100% the ring is simply full — no
 * red, no warning.
 */
export function DayRing({
  size = 64,
  tone = 'light',
  showPct = true,
  accessibilityLabel,
  day,
}: {
  size?: keyof typeof RING;
  tone?: keyof typeof RING_TONES;
  showPct?: boolean;
  accessibilityLabel: string;
  /** Another order's numbers (a placed order); default: the cart. */
  day?: DayNumbers;
}) {
  const cart = useCart();
  const { mealKcal, dayTarget, dayTotal, dayTotalPct } = day ?? cart;
  const { r, w } = RING[size];
  const t = RING_TONES[tone];
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  const full = dayTotal >= dayTarget;
  const eatenDash = (Math.min(DAY_EATEN, dayTarget) / dayTarget) * circ;
  const totalDash = (Math.min(dayTotal, dayTarget) / dayTarget) * circ;
  const arc = {
    cx: c,
    cy: c,
    r,
    fill: 'none',
    stroke: t.fill,
    strokeWidth: w,
    strokeLinecap: 'round' as const,
    transform: `rotate(-90 ${c} ${c})`,
  };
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
          r={r}
          fill="none"
          stroke={t.track}
          strokeWidth={w}
        />
        {full ? (
          <Circle
            cx={c}
            cy={c}
            r={r}
            fill="none"
            stroke={t.fill}
            strokeWidth={w}
          />
        ) : (
          <>
            {mealKcal > 0 ? (
              <Circle
                {...arc}
                strokeOpacity={t.orderOpacity}
                strokeDasharray={[totalDash, circ]}
              />
            ) : null}
            {DAY_EATEN > 0 ? (
              <Circle {...arc} strokeDasharray={[eatenDash, circ]} />
            ) : null}
          </>
        )}
      </Svg>
      {showPct ? (
        <View style={s.ringCenter} pointerEvents="none">
          <Text
            style={[
              s.ringPct,
              dayTotalPct >= 100 ? s.ringPct3 : null,
              { color: t.label },
            ]}
          >
            {dayTotalPct}%
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Ring + eyebrow + "1,260 / 1,600 kcal today" + legend. Light: white card
 * (Cart · "This order + your day"); dark: Ink card (Tracking · "Today’s
 * calories").
 */
export function DaySummary({
  title,
  tone = 'light',
  day,
}: {
  title: string;
  tone?: 'light' | 'dark';
  /** Another order's numbers (a placed order); default: the cart. */
  day?: DayNumbers;
}) {
  const fromCart = useCart();
  const cart = day ?? fromCart;
  const dark = tone === 'dark';
  const { fill, orderOpacity } = RING_TONES[tone];
  const sub = dark ? colors.onDarkMuted : colors.ink2;
  return (
    <View style={dark ? s.dayDark : [ui.card, s.dayLight]}>
      <DayRing
        tone={tone}
        day={cart}
        accessibilityLabel={dayRingLabel(cart)}
      />
      <View style={ui.flex}>
        <Text
          style={[type.eyebrow, dark ? s.limeText : null]}
          accessibilityRole="header"
        >
          {title}
        </Text>
        <View style={s.dayNums}>
          <Text
            style={[
              s.dayNum,
              { color: dark ? colors.lime : colors.violetDeep },
            ]}
          >
            {groupDigits(cart.dayTotal)}
          </Text>
          <Text style={[s.dayOf, { color: sub }]} numberOfLines={1}>
            / {groupDigits(cart.dayTarget)} kcal today
          </Text>
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={s.legend}
        >
          <LegendItem
            dot={fill}
            label={`${groupDigits(DAY_EATEN)} eaten`}
            color={sub}
          />
          <LegendItem
            dot={fill}
            dotOpacity={orderOpacity}
            label={`${groupDigits(cart.mealKcal)} this order`}
            color={sub}
          />
        </View>
      </View>
    </View>
  );
}

function LegendItem({
  dot,
  dotOpacity = 1,
  label,
  color,
}: {
  dot: string;
  dotOpacity?: number;
  label: string;
  color: string;
}) {
  return (
    <View style={s.legendItem}>
      <View
        style={[s.legendDot, { backgroundColor: dot, opacity: dotOpacity }]}
      />
      <Text style={[s.legendText, { color }]}>{label}</Text>
    </View>
  );
}

/* ───────────── Empty cart (Cart, Cart states) ───────────── */

/**
 * Bag tile · "Your cart is empty" · kcal left today · three picks with ADD
 * · Browse meals. The picks are the lightest meals for the user's diet.
 * `onAdd` binds the ADD buttons to the cart.
 */
export function EmptyCart({
  onAdd,
  style,
}: {
  onAdd?: (id: ProductId) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const nav = useNav();
  const { dayTarget } = useCart();
  const { meals } = useShop();
  const picks = lightest(meals, 3);
  return (
    <View style={style}>
      <View style={s.empty}>
        <View style={s.emptyIcon}>
          <Icon name="bag" size={24} color={colors.ink2} strokeWidth={1.6} />
        </View>
        <Text style={[type.h2, s.mt16, s.center]} accessibilityRole="header">
          Your cart is empty
        </Text>
        <Text style={[type.body, s.mt4, s.center, s.leftToday]}>
          {groupDigits(Math.max(0, dayTarget - DAY_EATEN))} kcal left today
        </Text>
      </View>
      <View style={[ui.card, s.mt16]}>
        {picks.map((p, i) => {
          return (
            <View key={p.id} style={[s.pick, i === 0 ? null : ui.rowTop]}>
              <Tap
                accessibilityRole="link"
                onPress={() => nav.navigate('Meal', { productId: p.id })}
                pressScale={0.99}
                style={s.pickLink}
              >
                <Thumb
                  image={p.image}
                  size={56}
                  radius={12}
                  placeholderLabel={null}
                />
                <View style={ui.flex}>
                  <ItemName name={p.name} diet={p.diet} />
                  {p.usp ? <UspChip label={p.usp} style={s.mt4} /> : null}
                  <KcalRow
                    kcal={p.kcal}
                    unit={p.unit}
                    protein={proteinText(p)}
                    gap={8}
                    style={s.mt2}
                  />
                  <Text style={ui.price}>{inr(p.price)}</Text>
                </View>
              </Tap>
              <AddButton
                name={p.name}
                onPress={onAdd ? () => onAdd(p.id) : undefined}
              />
            </View>
          );
        })}
      </View>
      <Button
        label="Browse meals"
        style={s.mt16}
        onPress={() => nav.navigate('Home')}
      />
    </View>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  mt2: { marginTop: 2 },
  mt4: { marginTop: 4 },
  mt6: { marginTop: 6 },
  mt16: { marginTop: 16 },
  indent: { marginLeft: 20 },
  alignRight: { alignItems: 'flex-end' },
  limeText: { color: colors.lime },
  link: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillDot: { width: 8, height: 8, borderRadius: 999 },
  pillText: { ...ff('body', 600), fontSize: 12, lineHeight: 16 },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  stepper: { height: 44, flexDirection: 'row', alignItems: 'center' },
  stepperRing: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperCount: {
    ...ff('display', 700),
    minWidth: 24,
    textAlign: 'center',
    fontSize: 16,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
    color: colors.ink,
  },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  name15: {
    ...ff('body', 600),
    flexShrink: 1,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ink,
  },
  name14: { fontSize: 14, lineHeight: 20 },
  kcalRow: { flexDirection: 'row', alignItems: 'baseline' },
  itemRow: { flexDirection: 'row', gap: 12, padding: 16 },
  itemBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
  },
  orderRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addrTitle: { ...ff('body', 700), fontSize: 14, lineHeight: 20 },

  ringCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPct: {
    ...ff('display', 800),
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: em(-0.02, 16),
  },
  ringPct3: { fontSize: 14, letterSpacing: em(-0.02, 14) },
  dayLight: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  dayDark: {
    backgroundColor: colors.ink,
    borderRadius: 18,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  dayNums: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 6,
  },
  dayNum: {
    ...ff('display', 800),
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: em(-0.02, 22),
  },
  dayOf: { ...ff('body', 600), flexShrink: 1, fontSize: 14, lineHeight: 20 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 4,
    columnGap: 14,
    marginTop: 4,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 999 },
  legendText: { fontSize: 12, lineHeight: 16 },

  empty: { alignItems: 'center', paddingTop: 8 },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 999,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftToday: { ...ff('body', 700), color: colors.violetDeep },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  pickLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
