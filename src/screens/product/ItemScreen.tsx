import { useState } from 'react';
import { Image, StyleSheet, View, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AddButton,
  Badge,
  Button,
  DietMark,
  Icon,
  Kcal,
  PhotoPlaceholder,
  Screen,
  Span,
  Stepper,
  Tap,
  Text,
} from '../../components';
import { useNav, useParams } from '../../navigation/types';
import {
  groupDigits,
  inr,
  productById,
  useCart,
  type Product,
} from '../../state/cart';
import { goalPicks, useShop } from '../../state/catalog';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import {
  DetailAddBar,
  DetailSheet,
  DetailTitle,
  HeroButton,
  Indicator,
  KcalTight,
  SectionTitle,
} from './detailParts';
import { MenuNotice, ProductPhoto } from './parts';

/**
 * The design's sample grocery: its pack sizes, nutrition table and copy are
 * the design's own, so only it (and its pack sizes) shows them.
 */
const DESIGN_ITEM = 'muesli';
const NAME = 'No-added-sugar muesli';

/** Each pack size is its own product in the cart (`id`). */
const PACKS = [
  { value: '400g', id: 'muesli', label: '400 g', kcal: '1,520', protein: '40 g protein',
    price: '₹349' },
  { value: '750g', id: 'muesli750', label: '750 g', kcal: '2,850', protein: '75 g protein',
    price: '₹599' },
  { value: '1kg', id: 'muesli1kg', label: '1 kg', kcal: '3,800', protein: '100 g protein',
    price: '₹749' },
] as const;

type Pack = (typeof PACKS)[number]['value'];

/** Nutrition table rows. Styles per cell are copied from the design. */
const NUTRITION: {
  name: string;
  per100: string;
  perServing: string;
  nameStyle: TextStyle;
  per100Style?: TextStyle;
  servingStyle?: TextStyle;
  indent?: boolean;
}[] = [
  {
    name: 'Energy',
    per100: '380 kcal',
    perServing: '152 kcal',
    nameStyle: ff('body', 600),
    servingStyle: { ...ff('body', 700), color: colors.violetDeep },
  },
  {
    name: 'Protein',
    per100: '10 g',
    perServing: '4 g',
    nameStyle: ff('body', 500),
    servingStyle: { ...ff('body', 600), color: colors.proteinBlue },
  },
  { name: 'Carbs', per100: '64 g', perServing: '25.6 g', nameStyle: ff('body', 500) },
  {
    name: 'of which sugars',
    per100: '16 g',
    perServing: '6.4 g',
    nameStyle: { ...ff('body', 400), color: colors.ink2 },
    per100Style: { color: colors.ink2 },
    servingStyle: { color: colors.ink2 },
    indent: true,
  },
  {
    name: 'Added sugar',
    per100: '0 g',
    perServing: '0 g',
    nameStyle: ff('body', 500),
    servingStyle: { ...ff('body', 600), color: colors.leaf },
  },
  { name: 'Fat', per100: '10 g', perServing: '4 g', nameStyle: ff('body', 500) },
  { name: 'Fibre', per100: '10 g', perServing: '4 g', nameStyle: ff('body', 500) },
];

/** "kcal/100 g" → "/100 g" (what a grocery's numbers are for). */
const basisSuffix = (unit?: string) => (unit?.startsWith('kcal/') ? unit.slice(4) : '');

/** "per 100 g" → "Per 100 g". */
const basisTitle = (p: Product) => {
  const b = p.nutritionBasis ?? (p.unit?.startsWith('kcal/') ? `per ${p.unit.slice(5)}` : null);
  return b ? b.charAt(0).toUpperCase() + b.slice(1) : 'Per serving';
};

/** 2.6 Grocery item — design file: Product-Item.dc.html */
export default function ItemScreen() {
  const nav = useNav();
  const params = useParams<'Item'>();
  const { groceries } = useShop();
  // The grocery that was tapped; opened from elsewhere, the first on the menu.
  const product = params?.productId ? productById(params.productId) : groceries[0];
  if (!product) {
    return (
      <Screen
        overlay={
          <HeroButton
            icon="chevronLeft"
            accessibilityLabel="Back"
            accessibilityRole="link"
            onPress={() => nav.navigate('Listing')}
          />
        }
      >
        <View style={styles.hero}>
          <PhotoPlaceholder iconSize={24} style={styles.heroPlaceholder} />
        </View>
        <DetailSheet paddingBottom={24}>
          {params?.productId ? (
            <View style={styles.gone}>
              <Text style={type.h2} accessibilityRole="header">
                This item is no longer on the menu
              </Text>
              <Button
                variant="secondary"
                label="Browse groceries"
                onPress={() => nav.navigate('HomeGroceries')}
                style={styles.goneButton}
              />
            </View>
          ) : (
            <MenuNotice kind="grocery" />
          )}
        </DetailSheet>
      </Screen>
    );
  }
  const design = (product.packOf ?? product.id) === DESIGN_ITEM;
  return design ? (
    <DesignItem key={product.id} startId={product.id} />
  ) : (
    <ItemDetail key={product.id} product={product} />
  );
}

/* ───────────── A shop grocery ───────────── */

function ItemDetail({ product }: { product: Product }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const cart = useCart();
  const qty = cart.qtyOf(product.id);
  const kcalKnown = product.kcal != null;
  const per = basisSuffix(product.unit);
  const meta = [product.brand, product.serving].filter(Boolean).join(' · ');
  const nutrition = [
    { name: 'Energy', value: product.kcal, unit: ' kcal', style: ff('body', 600) },
    { name: 'Protein', value: product.protein, unit: ' g', style: ff('body', 500) },
    { name: 'Carbs', value: product.carbs, unit: ' g', style: ff('body', 500) },
    { name: 'Fat', value: product.fat, unit: ' g', style: ff('body', 500) },
    { name: 'Fibre', value: product.fibre, unit: ' g', style: ff('body', 500) },
  ].filter(r => r.value != null);

  return (
    <Screen
      bottomGap={0}
      overlay={
        <HeroButton
          icon="chevronLeft"
          accessibilityLabel="Back"
          accessibilityRole="link"
          onPress={() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Listing'))}
        />
      }
      footer={
        <DetailAddBar
          name={product.name}
          qty={qty}
          onQtyChange={q => cart.setQty(product.id, q)}
          onAdd={() => cart.add(product.id)}
          kcal={kcalKnown ? groupDigits(product.kcal ?? 0) : '–'}
          protein={product.protein == null ? '' : `${product.protein} g protein`}
          price={inr(product.price)}
          soldOut={product.inStock === false}
        />
      }
    >
      <View style={styles.hero}>
        {product.image ? (
          <Image
            source={product.image}
            accessibilityLabel={product.photoLabel}
            style={styles.heroImage}
            resizeMode="cover"
          />
        ) : (
          <PhotoPlaceholder iconSize={24} style={styles.heroPlaceholder} />
        )}
        <View style={[styles.delivery, { top: 16 + insets.top }]}>
          <Icon name="clock" size={16} color={colors.lime} />
          <Text style={styles.deliveryText} numberOfLines={1}>
            Delivery in 10 min
          </Text>
        </View>
      </View>

      <DetailSheet paddingBottom={24}>
        <DetailTitle meta={meta} title={product.name} diet={product.diet} gap={8} />
        {product.usp ? <Badge tone="usp" label={product.usp} style={styles.usp} /> : null}

        {/* Calories and price */}
        <View style={styles.kcalCard} accessibilityLabel="Calories and price">
          <View style={styles.kcalTop}>
            <View style={styles.kcalLeft}>
              <View style={styles.kcalNumber}>
                <Text style={styles.kcalBig}>
                  {kcalKnown ? groupDigits(product.kcal ?? 0) : '–'}
                </Text>
                <Text style={styles.kcalUnit}>{product.unit ?? 'kcal'}</Text>
              </View>
              {product.protein != null ? (
                <Text style={styles.kcalProtein} numberOfLines={1}>
                  {`${product.protein} g protein${per}`}
                </Text>
              ) : null}
              {kcalKnown ? null : (
                <Text style={styles.kcalPer100}>Calories not given yet</Text>
              )}
            </View>
            <View style={styles.priceBox}>
              <Text style={styles.kcalPrice}>{inr(product.price)}</Text>
              {product.mrp ? (
                <Text style={styles.mrp} accessibilityLabel={`MRP ${inr(product.mrp)}`}>
                  {inr(product.mrp)}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* Nutrition */}
        {nutrition.length ? (
          <View style={styles.section}>
            <SectionTitle title="Nutrition" />
            <View style={styles.table}>
              <View style={styles.tr}>
                <View style={[styles.cellName, styles.th]}>
                  <Text style={styles.thText}>Nutrient</Text>
                </View>
                <View style={[styles.cellServing, styles.th]}>
                  <Text style={[styles.thText, styles.right]}>{basisTitle(product)}</Text>
                </View>
              </View>
              {nutrition.map((r, i) => {
                const last = i === nutrition.length - 1 ? styles.lastCell : null;
                return (
                  <View key={r.name} style={[styles.tr, styles.trBody]}>
                    <View style={[styles.cellName, last]}>
                      <Text style={[styles.td, r.style]}>{r.name}</Text>
                    </View>
                    <View style={[styles.cellServing, last]}>
                      <Text style={[styles.td, styles.right]}>
                        {`${groupDigits(r.value ?? 0)}${r.unit}`}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* About / ingredients */}
        {product.description || product.ingredients?.length || product.allergens?.length ? (
          <View style={styles.section}>
            <SectionTitle title={product.ingredients?.length ? 'Ingredients' : 'About'} />
            {product.ingredients?.length ? (
              <Text style={styles.ingredients}>{`${product.ingredients.join(', ')}.`}</Text>
            ) : product.description ? (
              <Text style={styles.ingredients}>{product.description}</Text>
            ) : null}
            {product.allergens?.length ? (
              <Text style={styles.allergens}>
                <Span style={styles.allergensLabel}>Allergens:</Span>{' '}
                {product.allergens.join(', ').toLowerCase()}
              </Text>
            ) : null}
          </View>
        ) : null}

        <GoesWellWith product={product} />
      </DetailSheet>
    </Screen>
  );
}

/** Two more groceries for the user's diet, most protein for the calories. */
function GoesWellWith({ product }: { product: Product }) {
  const { groceries } = useShop();
  const base = product.packOf ?? product.id;
  const picks = goalPicks(
    groceries.filter(p => p.id !== product.id && (p.packOf ?? p.id) !== base),
    2,
  );
  if (!picks.length) {
    return null;
  }
  return (
    <View style={styles.section}>
      <SectionTitle title="Goes well with" />
      <View style={styles.pairings}>
        {picks.map(p => (
          <PairCard key={p.id} item={p} />
        ))}
        {picks.length === 1 ? <View style={styles.pairSpacer} /> : null}
      </View>
    </View>
  );
}

/* ───────────── The design's sample grocery (muesli, 3 pack sizes) ───────────── */

function DesignItem({ startId }: { startId: string }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const [pack, setPack] = useState<Pack>(
    PACKS.find(p => p.id === startId)?.value ?? '400g',
  );
  const cart = useCart();
  const selected = PACKS.find(p => p.value === pack) ?? PACKS[0];
  const inCart = cart.qtyOf(selected.id);
  const product = productById(selected.id);

  return (
    <Screen
      bottomGap={0}
      overlay={
        <HeroButton
          icon="chevronLeft"
          accessibilityLabel="Back"
          accessibilityRole="link"
          onPress={() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Listing'))}
        />
      }
      footer={
        <DetailAddBar
          name={`${NAME}, ${selected.label}`}
          qty={inCart}
          onQtyChange={q => cart.setQty(selected.id, q)}
          onAdd={() => cart.add(selected.id)}
          kcal="152"
          protein="4 g protein"
          price={selected.price}
        />
      }
    >
      {/* Hero photo with back + delivery pill over it */}
      <View style={styles.hero}>
        <Image
          source={product?.image}
          accessibilityLabel="Bowl of no-added-sugar muesli with yogurt, berries and dates"
          style={styles.heroImage}
          resizeMode="cover"
        />
        <View style={[styles.delivery, { top: 16 + insets.top }]}>
          <Icon name="clock" size={16} color={colors.lime} />
          <Text style={styles.deliveryText} numberOfLines={1}>
            Delivery in 10 min
          </Text>
        </View>
      </View>

      <DetailSheet paddingBottom={24}>
        <DetailTitle meta={`Daily Grain Co. · ${selected.label}`} title={NAME} gap={8} />
        <Badge tone="usp" label="High fibre" style={styles.usp} />

        {/* Calories and price */}
        <View style={styles.kcalCard} accessibilityLabel="Calories and price">
          <View style={styles.kcalTop}>
            <View style={styles.kcalLeft}>
              <View style={styles.kcalNumber}>
                <Text style={styles.kcalBig}>152</Text>
                <Text style={styles.kcalUnit}>kcal/serving</Text>
                <Text style={styles.kcalBasis}>(40 g)</Text>
              </View>
              <Text style={styles.kcalProtein} numberOfLines={1}>
                4 g protein/serving
              </Text>
              <Text style={styles.kcalPer100}>Per 100 g: 380 kcal · 10 g protein</Text>
            </View>
            <Text style={styles.kcalPrice}>{selected.price}</Text>
          </View>
        </View>

        {/* Pack size */}
        <View accessibilityRole="radiogroup" style={styles.section}>
          <SectionTitle title="Pack size" />
          <View style={styles.packs}>
            {PACKS.map(p => {
              const on = pack === p.value;
              return (
                <Tap
                  key={p.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setPack(p.value)}
                  pressScale={0.99}
                  style={[styles.pack, on ? styles.packOn : styles.packOff]}
                >
                  <View style={styles.packHead}>
                    <Text style={styles.packLabel}>{p.label}</Text>
                    <Indicator kind="radio" on={on} checkStroke={2.6} />
                  </View>
                  <KcalTight
                    value={p.kcal}
                    fontSize={18}
                    lineHeight={22}
                    unitTracking={em(-0.01, 18)}
                    style={styles.packKcal}
                  />
                  <Text style={styles.packProtein} numberOfLines={1}>
                    {p.protein}
                  </Text>
                  <Text style={styles.packPrice}>{p.price}</Text>
                </Tap>
              );
            })}
          </View>
        </View>

        {/* Nutrition */}
        <View style={styles.section}>
          <SectionTitle title="Nutrition" />
          <View style={styles.table}>
            <View style={styles.tr}>
              <View style={[styles.cellName, styles.th]}>
                <Text style={styles.thText}>Nutrient</Text>
              </View>
              <View style={[styles.cellPer100, styles.th]}>
                <Text style={[styles.thText, styles.right]}>Per 100 g</Text>
              </View>
              <View style={[styles.cellServing, styles.th]}>
                <Text style={[styles.thText, styles.right]}>Per serving</Text>
              </View>
            </View>
            {NUTRITION.map((r, i) => {
              const last = i === NUTRITION.length - 1 ? styles.lastCell : null;
              return (
                <View key={r.name} style={[styles.tr, styles.trBody]}>
                  <View style={[styles.cellName, r.indent ? styles.indent : null, last]}>
                    <Text style={[styles.td, r.nameStyle]}>{r.name}</Text>
                  </View>
                  <View style={[styles.cellPer100, last]}>
                    <Text style={[styles.td, styles.right, r.per100Style]}>
                      {r.per100}
                    </Text>
                  </View>
                  <View style={[styles.cellServing, last]}>
                    <Text style={[styles.td, styles.right, r.servingStyle]}>
                      {r.perServing}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Ingredients */}
        <View style={styles.section}>
          <SectionTitle title="Ingredients" />
          <Text style={styles.ingredients}>
            Rolled oats, dates, almonds, pumpkin seeds, raisins, cinnamon.
          </Text>
          <Text style={styles.allergens}>
            <Span style={styles.allergensLabel}>Allergens:</Span> tree nuts
          </Text>
        </View>

        {/* Rules row → the full list (Product states board) */}
        <Tap
          accessibilityRole="link"
          onPress={() => nav.navigate('ProductStates')}
          pressScale={0.99}
          style={styles.rules}
        >
          <View style={styles.rulesIcon}>
            <Icon name="shieldCheck" size={20} color={colors.violet} />
          </View>
          <Text style={styles.rulesText}>Rules we swear by</Text>
          <Badge tone="leaf" label="12/12 passed" style={styles.rulesBadge} />
          <Icon name="chevronRight" size={20} color={colors.ink3} />
        </Tap>

        {product ? <GoesWellWith product={product} /> : null}
      </DetailSheet>
    </Screen>
  );
}

/**
 * Grocery card in the "Goes well with" grid: padding 12 12 60, 96px
 * photo, name, kcal per its basis, protein, price, one USP chip; a
 * full-width ADD (bound to the cart) pinned 8 from the bottom.
 */
function PairCard({ item }: { item: Product }) {
  const nav = useNav();
  const cart = useCart();
  const qty = cart.qtyOf(item.id);
  return (
    <View style={styles.pair}>
      <Tap
        accessibilityRole="link"
        onPress={() => nav.push('Item', { productId: item.id })}
        pressScale={0.99}
        style={styles.pairLink}
      >
        <ProductPhoto
          photo={item.image ?? 'green'}
          label="[photo]"
          width="100%"
          height={96}
          radius={12}
        />
        <View style={styles.pairName}>
          <DietMark type={item.diet} style={styles.pairMark} />
          <Text style={styles.pairNameText}>{item.name}</Text>
        </View>
        <Kcal
          value={item.kcal == null ? '–' : groupDigits(item.kcal)}
          unit={item.unit ?? 'kcal'}
          size="S"
          style={styles.pairKcal}
        />
        {item.protein != null ? (
          <Text style={styles.pairProtein} numberOfLines={1}>
            {`${item.protein} g protein`}
          </Text>
        ) : null}
        <Text style={[type.price, styles.pairPrice]}>{inr(item.price)}</Text>
        {item.usp ? <Badge tone="usp" label={item.usp} style={styles.pairUsp} /> : null}
      </Tap>
      <View style={styles.pairAction}>
        {qty ? (
          <Stepper
            qty={qty}
            name={item.name}
            onChange={q => cart.setQty(item.id, q)}
            style={styles.pairStepper}
          />
        ) : (
          <AddButton name={item.name} onPress={() => cart.add(item.id)} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: 300, backgroundColor: colors.lilac },
  heroImage: { width: '100%', height: '100%' },
  heroPlaceholder: { height: 300, paddingBottom: 24, gap: 8 },
  gone: { paddingVertical: 12, gap: 16, alignItems: 'flex-start' },
  goneButton: { paddingHorizontal: 20 },
  priceBox: { alignItems: 'flex-end' },
  mrp: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink3,
    textDecorationLine: 'line-through',
  },
  pairSpacer: { flex: 1 },
  delivery: {
    position: 'absolute',
    right: 16,
    height: 36,
    paddingLeft: 12,
    paddingRight: 14,
    borderRadius: 999,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deliveryText: { ...ff('body', 600), fontSize: 13, lineHeight: 18, color: '#FFFFFF' },

  usp: { marginTop: 12 },

  kcalCard: {
    marginTop: 20,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.violetMist,
  },
  kcalTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  kcalLeft: { flexShrink: 1, minWidth: 0 },
  kcalNumber: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: 4,
  },
  kcalBig: {
    ...ff('display', 800),
    fontSize: 44,
    lineHeight: 44,
    letterSpacing: em(-0.02, 44),
    color: colors.violetDeep,
  },
  kcalUnit: { ...ff('body', 700), fontSize: 16, lineHeight: 20, color: colors.violetDeep },
  kcalBasis: { ...ff('body', 600), fontSize: 14, lineHeight: 20, color: colors.ink2 },
  kcalProtein: {
    ...ff('body', 700),
    marginTop: 6,
    fontSize: 13,
    lineHeight: 18,
    color: colors.proteinBlue,
  },
  kcalPer100: { marginTop: 2, fontSize: 13, lineHeight: 18, color: colors.ink2 },
  kcalPrice: {
    ...ff('body', 600),
    flexShrink: 0,
    paddingTop: 12,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ink2,
  },

  section: { marginTop: 28 },

  packs: { paddingTop: 12, flexDirection: 'row', gap: 8 },
  pack: { flex: 1, minWidth: 0, borderRadius: 18, backgroundColor: colors.surface },
  packOn: { padding: 11, borderWidth: 2, borderColor: colors.ink },
  packOff: { padding: 12, borderWidth: 1, borderColor: colors.line },
  packHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  packLabel: { ...ff('display', 700), fontSize: 16, lineHeight: 24, color: colors.ink },
  packKcal: { marginTop: 6 },
  packProtein: {
    ...ff('body', 700),
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.proteinBlue,
  },
  packPrice: { ...type.price, marginTop: 2 },

  table: {
    marginTop: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    overflow: 'hidden',
  },
  tr: { flexDirection: 'row', alignItems: 'center' },
  trBody: { borderTopWidth: 1, borderTopColor: colors.line },
  // Column widths ≈ the HTML table's auto layout at 348px.
  cellName: { flex: 1, paddingVertical: 6, paddingLeft: 16, paddingRight: 8 },
  cellPer100: { width: 87, paddingVertical: 6, paddingHorizontal: 8 },
  cellServing: { width: 111, paddingVertical: 6, paddingLeft: 8, paddingRight: 16 },
  indent: { paddingLeft: 28 },
  th: { paddingTop: 12, paddingBottom: 6 },
  lastCell: { paddingBottom: 8 },
  thText: { ...type.eyebrow, color: colors.ink3 },
  td: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  right: { textAlign: 'right' },

  ingredients: { marginTop: 8, fontSize: 14, lineHeight: 20, color: colors.ink2 },
  allergens: { marginTop: 6, fontSize: 13, lineHeight: 18, color: colors.ink2 },
  allergensLabel: { ...ff('body', 600), color: colors.ink },

  rules: {
    marginTop: 20,
    minHeight: 60,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rulesIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rulesText: {
    ...ff('body', 600),
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ink,
  },
  rulesBadge: { alignSelf: 'center' },

  pairings: { marginTop: 12, flexDirection: 'row', gap: 12 },
  pair: {
    flex: 1,
    minWidth: 0,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  pairLink: { paddingTop: 12, paddingHorizontal: 12, paddingBottom: 60 },
  pairImage: { width: '100%', height: 96, borderRadius: 12 },
  pairName: {
    marginTop: 10,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  pairMark: { marginTop: 3 },
  pairNameText: {
    ...ff('body', 600),
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  pairKcal: { marginTop: 6 },
  pairProtein: {
    ...ff('body', 700),
    fontSize: 13,
    lineHeight: 18,
    color: colors.proteinBlue,
  },
  pairPrice: { marginTop: 2 },
  pairUsp: { marginTop: 8 },
  pairAction: { position: 'absolute', left: 12, right: 12, bottom: 8 },
  pairStepper: { justifyContent: 'space-between' },
});
