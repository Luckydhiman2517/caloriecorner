/**
 * Pieces shared by the product screens (Home, Home·Groceries, Listing,
 * Meals menu). Other product screens may import these — keep the exports
 * stable.
 *
 * Cards and rows follow 07.1 · Product card v3 — only these five facts:
 * photo · diet mark + name · kcal (18/800 Violet Deep, first) with protein
 * (13/700 Protein Blue) · one USP chip · price (14/600 Ink-2) + ADD.
 * No ratings, times, descriptions, extra macros or pack sizes on cards.
 */
import { useRoute } from '@react-navigation/native';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
  type AccessibilityRole,
  type AccessibilityState,
  type DimensionValue,
  type ImageSourcePropType,
  type ImageStyle,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AddButton,
  AddOrStepper,
  Badge,
  Button,
  CartBar,
  DIET_LABEL,
  DietMark,
  Icon,
  Kcal,
  PhotoPlaceholder,
  Segmented,
  Stepper,
  Tap,
  Text,
  type BadgeTone,
  type IconName,
} from '../../components';
import { navigateTo, useNav, type Nav, type RouteName } from '../../navigation/types';
import {
  groupDigits,
  inr,
  plural,
  productById,
  useCart,
  type Product,
  type ProductId,
} from '../../state/cart';
import { useShop } from '../../state/catalog';
import { dietsLabel, dietsShortLabel, useDiet } from '../../state/diet';
import { addressLabel, addressLine, useDefaultAddress } from '../../state/addresses';
import { useAuth } from '../../auth/AuthProvider';
import { colors, shadows, type Diet as DietType } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';

/* ───────────── Photos ───────────── */

/** A product photo: an image source, or a placeholder tile tone. */
export type Photo = ImageSourcePropType | 'warm' | 'green';

/**
 * Photo at a fixed size, `object-fit: cover`. Placeholder tones render the
 * "[dish photo]" tile (or `label`) at the same size and radius.
 */
export function ProductPhoto({
  photo,
  width,
  height,
  radius = 0,
  label = '[dish photo]',
  style,
}: {
  photo: Photo;
  width: DimensionValue;
  height: DimensionValue;
  radius?: number;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const box = { width, height, borderRadius: radius };
  if (photo === 'warm' || photo === 'green') {
    return <PhotoPlaceholder tone={photo} label={label} style={[box, style]} />;
  }
  return (
    <Image
      source={photo}
      resizeMode="cover"
      style={[box, style as StyleProp<ImageStyle>]}
    />
  );
}

/* ───────────── Pill chip (36 visual in a 44 hit) ───────────── */

export type PillTone = 'off' | 'on' | 'kcal' | 'leaf';

const PILL_TONES = {
  /** White, 1px Line Strong, Ink text */
  off: { bg: colors.surface, border: 1, borderColor: colors.lineStrong, fg: colors.ink },
  /** Ink, white text (no border, as drawn) */
  on: { bg: colors.ink, border: 0, borderColor: colors.ink, fg: '#FFFFFF' },
  /** kcal filter on: Lime, Ink text (no border, as drawn) */
  kcal: { bg: colors.lime, border: 0, borderColor: colors.lime, fg: colors.ink },
  /** Leaf Mist, 1.5px Leaf, Leaf text (older applied-filter look) */
  leaf: { bg: colors.leafMist, border: 1.5, borderColor: colors.leaf, fg: colors.leaf },
} as const;

/** Text colour of a pill tone (for icons drawn in `currentColor`). */
export const pillColor = (tone: PillTone) => PILL_TONES[tone].fg;

/**
 * Chip / filter / selector pill: 36px visual inside a 44px hit,
 * r999, gap 6, Inter 14/20 500. Padding defaults to 0 14.
 */
export function PillChip({
  label,
  tone = 'off',
  left,
  right,
  onPress,
  padLeft = 14,
  padRight = 14,
  textStyle,
  accessibilityRole = 'button',
  accessibilityLabel,
  accessibilityState,
  style,
}: {
  label: string;
  tone?: PillTone;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  padLeft?: number;
  padRight?: number;
  textStyle?: StyleProp<TextStyle>;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
  style?: StyleProp<ViewStyle>;
}) {
  const t = PILL_TONES[tone];
  return (
    <Tap
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      onPress={onPress}
      style={[styles.pillHit, style]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: t.bg,
            borderWidth: t.border,
            borderColor: t.borderColor,
            paddingLeft: padLeft,
            paddingRight: padRight,
          },
        ]}
      >
        {left}
        <Text style={[styles.pillText, { color: t.fg }, textStyle]} numberOfLines={1}>
          {label}
        </Text>
        {right}
      </View>
    </Tap>
  );
}

/* ───────────── Diet pill (07.2) ───────────── */

/**
 * Diet pill "Egg ▾" / "Veg + Egg ▾" — reads the user's diets (useDiet), in
 * the colours of the one that covers them all. 36 in a 44 hit,
 * padding 0 10 0 12, 13/18 600, 14px mark and a 16px chevron.
 * `tinted` (Home, Listing): the diet's own colours — tile fill, 1px mark
 * colour border, diet text colour. Otherwise (Meals menu): white with a
 * 1px Line Strong border and Ink text. Opens the Diet screen to change it.
 */
export function DietChip({
  tinted = true,
  onPress,
  style,
}: {
  tinted?: boolean;
  /** Kept for older callers; the v3 pill has no separate "applied" look. */
  active?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const nav = useNav();
  const { diet, diets } = useDiet();
  const label = dietsShortLabel(diets);
  const c = colors.diet[diet];
  const fg = tinted ? c.fg : colors.ink;
  return (
    <Tap
      accessibilityLabel={`Diet: ${dietsLabel(diets)}. Change`}
      onPress={onPress ?? (() => nav.navigate('Diet'))}
      style={[styles.pillHit, style]}
    >
      <View
        style={[
          styles.dietPill,
          tinted
            ? { backgroundColor: c.bg, borderColor: c.mark }
            : styles.dietPillPlain,
        ]}
      >
        <DietMark type={diet} />
        <Text style={[styles.dietText, { color: fg }]} numberOfLines={1}>
          {label}
        </Text>
        <Icon name="chevronDown" size={16} color={fg} />
      </View>
    </Tap>
  );
}

/* ───────────── Home header, search, Meals/Groceries ───────────── */

/**
 * Home header (scrolls with the content, pads the top inset itself):
 * delivery location, diet pill and the "AK" account avatar.
 */
export function HomeHeader() {
  const insets = useSafeAreaInsets();
  const nav = useNav();
  // Changing the address comes back to whichever home tab opened it.
  const returnTo = useRoute().name === 'HomeGroceries' ? 'HomeGroceries' : 'Home';
  // Signed in: the default saved address and the account's initials.
  const { status, me } = useAuth();
  const address = useDefaultAddress();
  const signedIn = status === 'signedIn' && !!me;
  const placeTitle = address ? addressLabel(address) : 'Home';
  const placeLine = address
    ? addressLine(address)
    : signedIn
    ? 'Add a delivery address'
    : 'HSR Layout, Bengaluru';
  const initials = signedIn ? me.account.initials : 'AK';
  return (
    <View style={[styles.homeHeader, { paddingTop: insets.top + 12 }]}>
      <Tap
        accessibilityRole="button"
        accessibilityLabel={`Change delivery location: ${placeTitle} · ${placeLine}`}
        onPress={() => nav.navigate('Location', { returnTo })}
        style={styles.location}
      >
        <Icon name="pin" size={20} color={colors.violetDeep} />
        <View style={styles.locationText}>
          <View style={styles.locationTitleRow}>
            <Text style={styles.locationTitle}>{placeTitle}</Text>
            <Icon name="chevronDown" size={16} color={colors.ink} />
          </View>
          <Text style={type.small} numberOfLines={1}>
            {placeLine}
          </Text>
        </View>
      </Tap>
      <View style={styles.headerRight}>
        <DietChip />
        <Tap
          accessibilityRole="link"
          accessibilityLabel="Account"
          onPress={() => nav.navigate('Account')}
          style={styles.avatarHit}
        >
          <View style={styles.avatar}>
            {initials ? (
              <Text style={styles.avatarText}>{initials}</Text>
            ) : (
              <Icon name="user" size={20} color={colors.ink} />
            )}
          </View>
        </Tap>
      </View>
    </View>
  );
}

/** Search bar link (07.8 · 52px, r14, 1px Line Strong) → Listing. */
export function SearchBarLink({ style }: { style?: StyleProp<ViewStyle> }) {
  const nav = useNav();
  return (
    <Tap
      accessibilityRole="link"
      onPress={() => nav.navigate('Listing')}
      style={[styles.search, style]}
    >
      <Icon name="search" size={20} color={colors.ink3} />
      <Text style={styles.searchText} numberOfLines={1}>
        Search meals and groceries
      </Text>
    </Tap>
  );
}

type Shop = 'meals' | 'groceries';

const SHOP_OPTIONS: { value: Shop; label: string; icon: IconName }[] = [
  { value: 'meals', label: 'Meals', icon: 'forkKnife' },
  { value: 'groceries', label: 'Groceries', icon: 'bag' },
];

/** "Shop" segmented nav: Meals → Home, Groceries → HomeGroceries. */
export function ShopSegmented({
  active,
  style,
}: {
  active: Shop;
  style?: StyleProp<ViewStyle>;
}) {
  const nav = useNav();
  return (
    <Segmented
      accessibilityLabel="Shop"
      options={SHOP_OPTIONS}
      value={active}
      onChange={v => {
        if (v !== active) {
          nav.navigate(v === 'meals' ? 'Home' : 'HomeGroceries');
        }
      }}
      style={[styles.shop, style]}
    />
  );
}

/**
 * The two home tabs' pinned header: location, diet pill and avatar, the
 * search bar and the Meals / Groceries switch. It stays put while the
 * page scrolls under it (Screen `header`), and paints the status bar area.
 */
export function ShopTop({ active }: { active: Shop }) {
  return (
    <View style={styles.shopTop}>
      <HomeHeader />
      <SearchBarLink />
      <ShopSegmented active={active} />
    </View>
  );
}

/**
 * The cart bar with the product screens' copy (07.13):
 * "680 kcal · 52 g protein" / "in meals · 3 items · ₹608".
 */
export function ShopCartBar({ last = false }: { last?: boolean }) {
  const cart = useCart();
  if (!cart.items) {
    return null;
  }
  return (
    <CartBar
      kcal={`${groupDigits(cart.mealKcal)} kcal`}
      label={cart.protein ? `· ${groupDigits(cart.protein)} g protein` : undefined}
      sub={`in meals · ${plural(cart.items, 'item', 'items')} · ${inr(cart.itemTotal)}`}
      cta="View cart"
      last={last}
    />
  );
}

/* ───────────── kcal, protein, price ───────────── */

/**
 * kcal-M number over the price, or side by side on the baseline with a
 * 10px gap (`inline`). Kept for older callers; cards use KcalLine.
 */
export function KcalPrice({
  kcal,
  unit = 'kcal',
  price,
  inline = false,
  style,
}: {
  kcal: number | string;
  unit?: string;
  price: string;
  inline?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[inline ? styles.kpInline : null, style]}>
      <Kcal value={kcal} unit={unit} />
      <Text style={type.price} numberOfLines={1}>
        {price}
      </Text>
    </View>
  );
}

/**
 * The card's numbers line: kcal first (Schibsted 18/24 800 Violet Deep,
 * unit Inter 12/600 Ink-2), then protein 13/18 700 Protein Blue 8px after
 * it on the baseline, then — when given — the price 14/20 600 Ink-2.
 */
export function KcalLine({
  kcal,
  unit = 'kcal',
  protein,
  price,
  style,
}: {
  kcal: number | string;
  unit?: string;
  protein?: string;
  price?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.kcalLine, style]}>
      <Kcal value={kcal} unit={unit} size="S" />
      {protein ? (
        <Text style={[styles.protein, styles.ml8]} numberOfLines={1}>
          {protein}
        </Text>
      ) : null}
      {price ? (
        <Text style={[type.price, styles.ml12]} numberOfLines={1}>
          {price}
        </Text>
      ) : null}
    </View>
  );
}

/** "28 g protein" for a catalog product (groceries: per its kcal basis). */
export const proteinLabel = (p: Pick<Product, 'protein'>) =>
  `${groupDigits(p.protein ?? 0)} g protein`;

/* ───────────── ADD (wide) ───────────── */

/**
 * ADD → compact stepper, with a wider ADD (min-width 88) as drawn on the
 * Meals menu rows. Manages its own quantity.
 */
export function AddOrStepperWide({
  initialQty = 0,
  name = 'item',
  minWidth = 88,
  onChange,
}: {
  initialQty?: number;
  name?: string;
  minWidth?: number;
  onChange?: (qty: number) => void;
}) {
  const [qty, setQty] = useState(initialQty);
  const update = (q: number) => {
    const next = Math.max(0, q);
    setQty(next);
    onChange?.(next);
  };
  if (qty === 0) {
    return <WideAdd name={name} minWidth={minWidth} onPress={() => update(1)} />;
  }
  return <Stepper qty={qty} onChange={update} name={name} />;
}

function WideAdd({
  name,
  minWidth,
  onPress,
}: {
  name: string;
  minWidth: number;
  onPress: () => void;
}) {
  return (
    <Tap accessibilityLabel={`Add ${name}`} onPress={onPress} style={styles.addHit}>
      <View style={[styles.add, { minWidth }]}>
        <Text style={styles.addText}>ADD</Text>
      </View>
    </Tap>
  );
}

/* ───────────── ADD / stepper bound to the cart ───────────── */

/**
 * ADD → stepper showing the cart's quantity of `productId`. Every card,
 * row and detail screen showing the same product stays in step, and the
 * cart bar updates as it changes.
 */
export function CartQty({
  productId,
  name,
  wide = false,
}: {
  productId: ProductId;
  name: string;
  /** The Meals menu's wider ADD (min-width 88). */
  wide?: boolean;
}) {
  const cart = useCart();
  const qty = cart.qtyOf(productId);
  const set = (q: number) => cart.setQty(productId, q);
  if (qty === 0) {
    return wide ? (
      <WideAdd name={name} minWidth={88} onPress={() => set(1)} />
    ) : (
      <AddButton name={name} onPress={() => set(1)} />
    );
  }
  return <Stepper qty={qty} onChange={set} name={name} />;
}

/** The ADD / stepper slot: an override, the cart-bound one, or a local one. */
function QtySlot({
  action,
  productId,
  name,
  wide = false,
  initialQty = 0,
  onQtyChange,
}: {
  action?: ReactNode;
  productId?: ProductId;
  name: string;
  wide?: boolean;
  initialQty?: number;
  onQtyChange?: (qty: number) => void;
}) {
  if (action) {
    return <>{action}</>;
  }
  if (productId) {
    return <CartQty productId={productId} name={name} wide={wide} />;
  }
  return wide ? (
    <AddOrStepperWide initialQty={initialQty} name={name} onChange={onQtyChange} />
  ) : (
    <AddOrStepper initialQty={initialQty} name={name} onChange={onQtyChange} />
  );
}

/* ───────────── Card props from the catalog ───────────── */

export type Diet = DietType;

/**
 * Card / row props for a catalog product: diet, name, kcal (+ basis unit
 * for groceries), protein, USP, price, the screen it opens and its photo.
 * Pass `photo` where a board draws a different photo for the product.
 */
export function productCard(id: ProductId, photo?: Photo) {
  const p = productById(id);
  if (!p) {
    throw new Error(`Unknown product: ${id}`);
  }
  const to: RouteName = p.kind === 'meal' ? 'Meal' : 'Item';
  return {
    productId: p.id,
    diet: p.diet,
    name: p.name,
    // Calories the shop hasn't given show as a dash, never a guess.
    kcal: p.kcal ?? KCAL_UNKNOWN,
    unit: p.unit ?? 'kcal',
    protein: p.protein == null ? undefined : proteinLabel(p),
    usp: p.usp,
    price: inr(p.price),
    photo: photo ?? p.image ?? ('warm' as Photo),
    to,
    action: p.inStock === false ? <SoldOut /> : undefined,
  };
}

/** Shown in place of a kcal number the shop hasn't given. */
export const KCAL_UNKNOWN = '–';

/** In the ADD slot of a product that's sold out right now. */
export function SoldOut() {
  return (
    <View style={styles.addHit}>
      <View style={[styles.add, styles.soldOut]}>
        <Text style={[styles.addText, styles.soldOutText]}>Sold out</Text>
      </View>
    </View>
  );
}

/* ───────────── Meal card (184 wide, horizontal rails) ───────────── */

/**
 * Meal card (Home rail): 184px, r18, 1px Line, 10px side padding. 100px
 * photo with the USP chip at 10/10, a 2-line name box (14/18, the diet
 * mark after the last word), then kcal + protein (line 24) over a 32px
 * price row with ADD / stepper (their 44px hit spills 6px over it).
 */
export function MealCard({
  photo,
  usp,
  badge,
  diet,
  name,
  kcal,
  unit = 'kcal',
  protein,
  price,
  productId,
  initialQty = 0,
  onQtyChange,
  to = 'Meal',
  onPress,
  action,
  style,
}: {
  photo: Photo;
  /** The one USP chip (Badge tone `usp`), on the photo. */
  usp?: string;
  /** Older callers: a badge of any tone in the USP chip's place. */
  badge?: { label: string; tone: BadgeTone };
  diet: Diet | null;
  name: string;
  /** No longer drawn on cards (07.1). */
  meta?: string;
  kcal: number | string;
  unit?: string;
  protein?: string;
  price: string;
  /** Binds ADD / stepper to the cart. Without it the card counts locally. */
  productId?: ProductId;
  initialQty?: number;
  onQtyChange?: (qty: number) => void;
  /** Screen the card opens (Meal). */
  to?: RouteName;
  onPress?: () => void;
  /** Replaces the ADD / stepper slot. */
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const nav = useNav();
  const chip = badge ?? (usp ? { label: usp, tone: 'usp' as const } : null);
  return (
    <View style={[styles.mealCard, style]}>
      <Tap
        accessibilityRole="link"
        onPress={onPress ?? (() => navigateTo(nav, to, productId ? { productId } : undefined))}
      >
        <View style={styles.mealPhoto}>
          <ProductPhoto photo={photo} width="100%" height={MEAL_PHOTO_H} />
          {chip ? (
            <Badge label={chip.label} tone={chip.tone} style={styles.mealBadge} />
          ) : null}
        </View>
        <View style={styles.mealBody}>
          <View style={styles.mealNameBox}>
            <Text
              style={styles.mealName}
              numberOfLines={2}
              accessibilityLabel={diet ? `${name}, ${DIET_LABEL[diet]}` : name}
            >
              {name}
              {diet ? (
                <>
                  {/* No-break space: the mark wraps with the last word. */}
                  {'\u00A0'}
                  <DietMark type={diet} size={12} style={styles.mealMark} />
                </>
              ) : null}
            </Text>
          </View>
        </View>
      </Tap>
      <View style={styles.mealFooter}>
        <KcalLine kcal={kcal} unit={unit} protein={protein} />
        <View style={styles.mealPriceRow}>
          <Text style={[type.price, styles.flexShrink]} numberOfLines={1}>
            {price}
          </Text>
          <View style={styles.mealQty}>
            <QtySlot
              action={action}
              productId={productId}
              name={name}
              initialQty={initialQty}
              onQtyChange={onQtyChange}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

/* ───────────── Product row (96px photo, vertical lists) ───────────── */

/**
 * Product row (Listing, Groceries): padding 12, r18, 1px Line. 96px photo
 * r14, name, then kcal + protein — meals add the price on the same line,
 * groceries put it on the next — then a 44px line holding the USP chip.
 * ADD / stepper sits bottom-right, outside the row link.
 */
export function ProductRow({
  photo,
  photoSize = 96,
  diet,
  name,
  protein,
  kcal,
  unit = 'kcal',
  price,
  priceInline,
  usp,
  productId,
  initialQty = 0,
  onQtyChange,
  to = 'Item',
  onPress,
  badge,
  highlighted = false,
  action,
  style,
}: {
  photo: Photo;
  photoSize?: number;
  diet: Diet | null;
  name: string;
  /** No longer drawn on cards (07.1). */
  meta?: string;
  protein?: string;
  kcal: number | string;
  unit?: string;
  price: string;
  /** Price on the kcal line (meals). Defaults to true for plain "kcal". */
  priceInline?: boolean;
  /** The one USP chip (Badge tone `usp`). */
  usp?: string;
  /** Binds ADD / stepper to the cart. Without it the row counts locally. */
  productId?: ProductId;
  initialQty?: number;
  onQtyChange?: (qty: number) => void;
  /** Screen the row opens (Item for groceries, Meal for meals). */
  to?: RouteName;
  onPress?: () => void;
  /** Rendered above the row content. */
  badge?: ReactNode;
  highlighted?: boolean;
  /** Replaces the ADD / stepper slot. */
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const nav = useNav();
  const inline = priceInline ?? unit === 'kcal';
  return (
    <View style={[styles.productRow, highlighted ? styles.productRowHi : null, style]}>
      {badge}
      <Tap
        accessibilityRole="link"
        onPress={onPress ?? (() => navigateTo(nav, to, productId ? { productId } : undefined))}
        style={styles.productLink}
      >
        <ProductPhoto photo={photo} width={photoSize} height={photoSize} radius={14} />
        <View style={styles.productBody}>
          <View style={styles.nameRow}>
            <DietMark type={diet} style={styles.mark3} />
            <Text style={styles.name15}>{name}</Text>
          </View>
          <KcalLine
            kcal={kcal}
            unit={unit}
            protein={protein}
            price={inline ? price : undefined}
            style={styles.mt4}
          />
          {inline ? null : (
            <Text style={type.price} numberOfLines={1}>
              {price}
            </Text>
          )}
          <View style={[styles.uspLine, inline ? styles.mt4 : null]}>
            {usp ? <Badge label={usp} tone="usp" /> : null}
          </View>
        </View>
      </Tap>
      <View style={styles.productAction}>
        <QtySlot
          action={action}
          productId={productId}
          name={name}
          initialQty={initialQty}
          onQtyChange={onQtyChange}
        />
      </View>
    </View>
  );
}

/* ───────────── Dish row (Meals menu) ───────────── */

/**
 * Meals menu row: padding 16, gap 16. Name 16/22, kcal + protein (mt 8),
 * price (mt 2), USP chip (mt 10); 112px photo on the right with the wide
 * ADD / stepper centred under it (top 106).
 */
export function DishRow({
  photo,
  diet,
  name,
  kcal,
  unit = 'kcal',
  price,
  protein,
  usp,
  productId,
  initialQty = 0,
  onQtyChange,
  to = 'Meal',
  onPress,
  action,
}: {
  photo: Photo;
  diet: Diet | null;
  name: string;
  /** No longer drawn on cards (07.1). */
  description?: string;
  kcal: number | string;
  unit?: string;
  price: string;
  protein?: string;
  /** The one USP chip (Badge tone `usp`). */
  usp?: string;
  /** Binds ADD / stepper to the cart. Without it the row counts locally. */
  productId?: ProductId;
  initialQty?: number;
  onQtyChange?: (qty: number) => void;
  /** Screen the row opens (Meal). */
  to?: RouteName;
  onPress?: () => void;
  /** Replaces the ADD / stepper slot. */
  action?: ReactNode;
}) {
  const nav = useNav();
  return (
    <View>
      <Tap
        accessibilityRole="link"
        onPress={onPress ?? (() => navigateTo(nav, to, productId ? { productId } : undefined))}
        style={styles.dishLink}
      >
        <View style={styles.dishBody}>
          <View style={styles.nameRow}>
            <DietMark type={diet} style={styles.mark4} />
            <Text style={styles.name16}>{name}</Text>
          </View>
          <KcalLine kcal={kcal} unit={unit} protein={protein} style={styles.mt8} />
          <Text style={[type.price, styles.mt2]} numberOfLines={1}>
            {price}
          </Text>
          {usp ? <Badge label={usp} tone="usp" style={styles.mt10} /> : null}
        </View>
        <View style={styles.dishPhotoBox}>
          <ProductPhoto photo={photo} width={112} height={112} radius={14} />
        </View>
      </Tap>
      <View style={styles.dishAction}>
        <QtySlot
          action={action}
          productId={productId}
          name={name}
          wide
          initialQty={initialQty}
          onQtyChange={onQtyChange}
        />
      </View>
    </View>
  );
}

/* ───────────── Calorie shelves (07.7) ───────────── */

/** kcal bands. A product sits on a shelf when min ≤ kcal < max. */
export type Shelf = '0-100' | '100-150' | '150-200' | '200-300' | '300-500' | '500+';

export const SHELVES: { key: Shelf; label: string; min: number; max: number }[] = [
  { key: '0-100', label: '0–100', min: 0, max: 100 },
  { key: '100-150', label: '100–150', min: 100, max: 150 },
  { key: '150-200', label: '150–200', min: 150, max: 200 },
  { key: '200-300', label: '200–300', min: 200, max: 300 },
  { key: '300-500', label: '300–500', min: 300, max: 500 },
  { key: '500+', label: '500+', min: 500, max: Infinity },
];

const shelfIndex = (shelf: Shelf) => SHELVES.findIndex(s => s.key === shelf);

/**
 * True when `kcal` (per item, or per basis for groceries) is on `shelf`.
 * Unknown calories (null) are on no shelf.
 */
export function inShelf(kcal: number | null, shelf: Shelf) {
  const s = SHELVES[shelfIndex(shelf)];
  return kcal != null && kcal >= s.min && kcal < s.max;
}

type ShelfCell = {
  key: Shelf | 'protein';
  label: string;
  a11y: string;
  span: number;
};

const SHELF_CELLS: ShelfCell[] = SHELVES.map(s => ({
  key: s.key,
  label: s.label,
  a11y: `${s.label} kcal`,
  span: 1,
}));

const HIGH_PROTEIN_CELL: ShelfCell = {
  key: 'protein',
  label: 'High protein',
  a11y: 'High protein',
  span: 2,
};

/**
 * Calorie shelves grid: `columns` equal columns, 8px apart, no row gap.
 * Each shelf is a 36px pill (14/20 600) in a 44px hit: white with 1px
 * Line Strong, or — selected — Lime with Ink text and a 16px check.
 * `highProtein` adds a two-column "High protein" cell (Home). With `link`
 * the cells are links (Home → Listing); otherwise pick-one buttons.
 */
export function ShelfGrid({
  columns,
  selected = null,
  onPress,
  highProtein = false,
  link = false,
  style,
}: {
  columns: 3 | 4;
  selected?: Shelf | null;
  onPress: (shelf: Shelf | 'protein') => void;
  highProtein?: boolean;
  link?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { width } = useWindowDimensions();
  const col = (width - 40 - (columns - 1) * 8) / columns;
  const cells = highProtein ? [...SHELF_CELLS, HIGH_PROTEIN_CELL] : SHELF_CELLS;
  const rows: ShelfCell[][] = [];
  let used: number = columns;
  for (const cell of cells) {
    if (used + cell.span > columns) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push(cell);
    used += cell.span;
  }
  return (
    <View accessibilityLabel="Calorie shelves" style={[styles.shelfGrid, style]}>
      {rows.map(row => (
        <View key={row[0].key} style={styles.shelfRow}>
          {row.map(cell => {
            const on = cell.key === selected;
            return (
              <Tap
                key={cell.key}
                accessibilityRole={link ? 'link' : 'button'}
                accessibilityLabel={cell.a11y}
                accessibilityState={link ? undefined : { selected: on }}
                onPress={() => onPress(cell.key)}
                style={[styles.shelfHit, { width: cell.span * col + (cell.span - 1) * 8 }]}
              >
                <View style={[styles.shelfPill, on ? styles.shelfOn : styles.shelfOff]}>
                  {on ? (
                    <Icon name="check" size={16} strokeWidth={2.4} color={colors.ink} />
                  ) : null}
                  <Text style={styles.shelfText} numberOfLines={1}>
                    {cell.label}
                  </Text>
                </View>
              </Tap>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/**
 * Where a list of products would be, while there is none to show: the menu
 * is loading, it couldn't load ("Try again"), or nothing on it suits the
 * user's diet ("Change diet"). Renders nothing once there are products.
 * `kind` limits "nothing for your diet" to meals or groceries.
 */
export function MenuNotice({
  kind,
  style,
}: {
  kind?: Product['kind'];
  style?: StyleProp<ViewStyle>;
}) {
  const nav = useNav();
  const shop = useShop();
  const list = kind === 'meal' ? shop.meals : kind === 'grocery' ? shop.groceries : shop.products;
  if (shop.status === 'loading' && !list.length) {
    return (
      <View style={[styles.empty, style]} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.violet} />
        <Text style={styles.emptyHint}>Loading the menu…</Text>
      </View>
    );
  }
  if (shop.status === 'error' && !list.length) {
    return (
      <View style={[styles.empty, style]}>
        <Text style={[type.h3, styles.emptyTitle]} accessibilityRole="header">
          Couldn't load the menu
        </Text>
        <Text style={styles.emptyHint}>{shop.error}</Text>
        <Button
          variant="secondary"
          label="Try again"
          onPress={shop.reload}
          style={styles.emptyButton}
        />
      </View>
    );
  }
  if (!list.length) {
    const what = kind === 'grocery' ? 'groceries' : kind === 'meal' ? 'meals' : 'items';
    return (
      <View style={[styles.empty, style]}>
        <Text style={[type.h3, styles.emptyTitle]} accessibilityRole="header">
          {`No ${what} for your diet yet`}
        </Text>
        <Text style={styles.emptyHint}>
          {`You're set to ${dietsLabel(shop.diets)}. New dishes and groceries are added often.`}
        </Text>
        <Button
          variant="secondary"
          label="Change diet"
          onPress={() => nav.navigate('Diet')}
          style={styles.emptyButton}
        />
      </View>
    );
  }
  return null;
}

/**
 * Empty shelf (07.12): "Nothing under 100 kcal yet" · "Try the next shelf
 * up." and one fix — a secondary button to the neighbouring shelf.
 */
export function ShelfEmpty({
  shelf,
  onShelf,
  style,
}: {
  shelf: Shelf;
  onShelf: (shelf: Shelf) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const i = shelfIndex(shelf);
  const s = SHELVES[i];
  const up = i < SHELVES.length - 1;
  const next = SHELVES[up ? i + 1 : i - 1];
  const title =
    s.min === 0
      ? `Nothing under ${s.max} kcal yet`
      : s.max === Infinity
        ? `Nothing over ${s.min} kcal yet`
        : `Nothing in ${s.label} kcal yet`;
  return (
    <View style={[styles.empty, style]}>
      <View style={styles.emptyIcon}>
        <Icon name="search" size={24} color={colors.ink} />
      </View>
      <Text style={[type.h3, styles.emptyTitle]} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.emptyHint}>
        {up ? 'Try the next shelf up.' : 'Try the next shelf down.'}
      </Text>
      <Button
        variant="secondary"
        label={`See ${next.label} kcal`}
        onPress={() => onShelf(next.key)}
        style={styles.emptyButton}
      />
    </View>
  );
}

/* ───────────── Sort (07.7 · one per shelf) ───────────── */

export type SortKey = 'kcal' | 'protein' | 'price';

const SORTS: { key: SortKey; label: string; icon: IconName; a11y: string }[] = [
  { key: 'kcal', label: 'Calories', icon: 'arrowUp', a11y: 'Calories, low to high' },
  { key: 'protein', label: 'Protein', icon: 'arrowDown', a11y: 'Protein, high to low' },
  { key: 'price', label: 'Price', icon: 'arrowUp', a11y: 'Price, low to high' },
];

/**
 * Calories low → high, protein high → low, price low → high (stable).
 * Unknown calories or protein go last; sold-out products after the rest.
 */
export function sortProducts<
  T extends { kcal: number | null; price: number; protein?: number; inStock?: boolean },
>(list: T[], key: SortKey): T[] {
  const last = Number.MAX_SAFE_INTEGER;
  const by = {
    kcal: (a: T, b: T) => (a.kcal ?? last) - (b.kcal ?? last),
    protein: (a: T, b: T) => (b.protein ?? -1) - (a.protein ?? -1),
    price: (a: T, b: T) => a.price - b.price,
  }[key];
  const soldOut = (p: T) => (p.inStock === false ? 1 : 0);
  return [...list].sort((a, b) => soldOut(a) - soldOut(b) || by(a, b));
}

/**
 * Sort control: Lilac track 44 tall, padding 0 4, r12, gap 4. Each option
 * is a 44px hit with a 36px r9 segment; the active one is white with e1,
 * Ink, and a 14px arrow for its direction. Inactive options are Ink-2.
 */
export function SortControl({
  value,
  onChange,
  style,
}: {
  value: SortKey;
  onChange: (key: SortKey) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View accessibilityLabel="Sort by" style={[styles.sort, style]}>
      {SORTS.map(s => {
        const on = s.key === value;
        return (
          <Tap
            key={s.key}
            accessibilityLabel={on ? s.a11y : s.label}
            accessibilityState={{ selected: on }}
            pressScale={1}
            onPress={() => onChange(s.key)}
            style={styles.sortHit}
          >
            <View style={[styles.sortSeg, on ? styles.sortSegOn : null]}>
              <Text
                style={[styles.sortText, { color: on ? colors.ink : colors.ink2 }]}
                numberOfLines={1}
              >
                {s.label}
              </Text>
              {on ? (
                <Icon name={s.icon} size={14} strokeWidth={2.2} color={colors.ink} />
              ) : null}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

/** "Sort" label (13/18 600 Ink-3) + the sort control, as under the shelves. */
export function SortRow({
  value,
  onChange,
  style,
}: {
  value: SortKey;
  onChange: (key: SortKey) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.sortRow, style]}>
      <Text style={styles.sortLabel} importantForAccessibility="no">
        Sort
      </Text>
      <SortControl value={value} onChange={onChange} />
    </View>
  );
}

/* ───────────── Opening Listing / Meals menu on a shelf or category ───────────── */

// Listing and Menu take no route params, so the shelf or category a link
// opens them on is handed over here and read once when the screen focuses.

export type ListingIntent = { shelf: Shelf | null; sort?: SortKey };

let listingIntent: ListingIntent | null = null;

/** Opens Listing on a calorie shelf (and optionally a sort). */
export function openListing(nav: Nav, intent: ListingIntent) {
  listingIntent = intent;
  nav.navigate('Listing');
}

/** Listing: the shelf it was just opened on (once), or null. */
export function takeListingIntent(): ListingIntent | null {
  const i = listingIntent;
  listingIntent = null;
  return i;
}

/** A menu section: the product's category as the shop names it. */
export type MenuCategory = string;

let menuIntent: MenuCategory | null = null;

/** Opens the Meals menu on a category. */
export function openMenu(nav: Nav, category: MenuCategory) {
  menuIntent = category;
  nav.navigate('Menu');
}

/** Menu: the category it was just opened on (once), or null. */
export function takeMenuIntent(): MenuCategory | null {
  const c = menuIntent;
  menuIntent = null;
  return c;
}

const MEAL_PHOTO_H = 100;

const styles = StyleSheet.create({
  /* pill */
  pillHit: { height: 44, justifyContent: 'center' },
  pill: {
    height: 36,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillText: { ...ff('body', 500), fontSize: 14, lineHeight: 20 },

  /* diet pill */
  dietPill: {
    height: 36,
    paddingLeft: 12,
    paddingRight: 10,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dietPillPlain: { backgroundColor: colors.surface, borderColor: colors.lineStrong },
  dietText: { ...ff('body', 600), fontSize: 13, lineHeight: 18 },

  /* home header */
  homeHeader: {
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  location: {
    minWidth: 0,
    flexShrink: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationText: { minWidth: 0, flexShrink: 1 },
  locationTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  locationTitle: { ...ff('body', 700), fontSize: 16, lineHeight: 22 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  avatarHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...ff('body', 700), fontSize: 14, color: colors.ink },

  /* search link */
  search: {
    marginTop: 12,
    marginHorizontal: 20,
    height: 52,
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchText: { flexShrink: 1, fontSize: 15, lineHeight: 22, color: colors.ink3 },

  /* shop segmented */
  shop: { marginTop: 12, marginHorizontal: 20 },
  shopTop: { paddingBottom: 12, backgroundColor: colors.paper },

  /* kcal lines */
  kpInline: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  kcalLine: { flexDirection: 'row', alignItems: 'baseline' },
  protein: {
    flexShrink: 1,
    ...ff('body', 700),
    fontSize: 13,
    lineHeight: 18,
    color: colors.proteinBlue,
  },
  ml8: { marginLeft: 8 },
  ml12: { marginLeft: 12 },

  /* wide ADD */
  addHit: { height: 44, justifyContent: 'center' },
  add: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: {
    ...ff('body', 700),
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: em(0.04, 12),
    color: colors.ink,
  },
  soldOut: { borderWidth: 1, borderColor: colors.lineStrong },
  soldOutText: { color: colors.ink3, letterSpacing: 0 },

  /* shared name / text bits */
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  mark3: { marginTop: 3 },
  mark4: { marginTop: 4 },
  name15: { ...ff('body', 600), fontSize: 15, lineHeight: 20, flexShrink: 1 },
  name16: { ...ff('body', 600), fontSize: 16, lineHeight: 22, flexShrink: 1 },
  mt2: { marginTop: 2 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  mt10: { marginTop: 10 },

  /* meal card */
  mealCard: {
    width: 184,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    overflow: 'hidden',
  },
  mealPhoto: { height: MEAL_PHOTO_H },
  mealBadge: { position: 'absolute', left: 10, top: 10 },
  mealBody: { paddingTop: 10, paddingHorizontal: 10 },
  mealNameBox: { height: 36, overflow: 'hidden' },
  mealName: { ...ff('body', 600), fontSize: 14, lineHeight: 18 },
  /** Inline after the name: lifted to sit centred on the lowercase letters. */
  mealMark: { transform: [{ translateY: 1 }] },
  mealFooter: {
    marginTop: 'auto',
    paddingTop: 4,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  mealPriceRow: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  /** ADD / stepper keep their 44px hit; the row is only as tall as the pill. */
  mealQty: { marginVertical: -6 },
  flexShrink: { flexShrink: 1 },

  /* product row */
  productRow: {
    padding: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
  },
  productRowHi: { borderColor: colors.violet },
  productLink: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  productBody: { flex: 1, minWidth: 0 },
  uspLine: { height: 44, flexDirection: 'row', alignItems: 'center' },
  productAction: { position: 'absolute', right: 12, bottom: 12 },

  /* dish row */
  dishLink: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, padding: 16 },
  dishBody: { flex: 1, minWidth: 0 },
  dishPhotoBox: { width: 112, height: 130 },
  dishAction: {
    position: 'absolute',
    top: 106,
    right: 16,
    width: 112,
    flexDirection: 'row',
    justifyContent: 'center',
  },

  /* calorie shelves */
  shelfGrid: { paddingHorizontal: 20 },
  shelfRow: { flexDirection: 'row', gap: 8 },
  shelfHit: { height: 44, justifyContent: 'center' },
  shelfPill: {
    height: 36,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  shelfOff: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  shelfOn: { backgroundColor: colors.lime },
  shelfText: { ...ff('body', 600), fontSize: 14, lineHeight: 20, color: colors.ink },

  /* empty shelf */
  empty: { paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center' },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { marginTop: 14, textAlign: 'center' },
  emptyHint: {
    marginTop: 6,
    maxWidth: 260,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink2,
    textAlign: 'center',
  },
  emptyButton: { marginTop: 16, paddingHorizontal: 20, alignSelf: 'center' },

  /* sort */
  sortRow: {
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sortLabel: { ...ff('body', 600), fontSize: 13, lineHeight: 18, color: colors.ink3 },
  sort: {
    flex: 1,
    minWidth: 0,
    height: 44,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: colors.lilac,
    flexDirection: 'row',
    gap: 4,
  },
  sortHit: { flex: 1, minWidth: 0, height: 44, paddingVertical: 4 },
  sortSeg: {
    height: 36,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  sortSegOn: { backgroundColor: colors.surface, boxShadow: shadows.e1 },
  sortText: { ...ff('body', 600), fontSize: 14, lineHeight: 20 },
});
