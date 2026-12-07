import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Button, PhotoPlaceholder, Screen, Span, Text } from '../../components';
import { useNav, useParams } from '../../navigation/types';
import {
  DAY_EATEN,
  groupDigits,
  inr,
  productById,
  useCart,
  type Product,
} from '../../state/cart';
import { useShop } from '../../state/catalog';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import {
  DayRing,
  DetailAddBar,
  DetailSheet,
  DetailTitle,
  HeroButton,
  LilacTag,
  OptionRow,
  SectionTitle,
} from './detailParts';
import { MenuNotice } from './parts';

/**
 * The design's sample dish. Its portions and add-ons are the design's own
 * (the shop has no such data), so only it shows them.
 */
const DESIGN_MEAL = 'paneer';

const PORTIONS = [
  { value: 'regular', title: 'Regular', kcal: '420', protein: '28 g protein', price: '₹249' },
  { value: 'large', title: 'Large', kcal: '560', protein: '36 g protein', price: '₹309' },
  {
    value: 'light',
    title: 'Light',
    subtitle: 'less millet',
    kcal: '330',
    protein: '24 g protein',
    price: '₹229',
  },
] as const;

type Portion = (typeof PORTIONS)[number]['value'];

const ADD_ONS = [
  {
    value: 'extra-paneer',
    title: 'Extra paneer',
    kcal: '+90',
    protein: '+6 g protein',
    price: '₹60',
  },
  {
    value: 'mint-yogurt-dip',
    title: 'Mint yogurt dip',
    kcal: '+45',
    protein: '+3 g protein',
    price: '₹30',
  },
  {
    value: 'roasted-seeds',
    title: 'Roasted seeds',
    kcal: '+60',
    protein: '+3 g protein',
    price: '₹25',
  },
] as const;

/** g → share of energy: protein and carbs 4 kcal/g, fat 9 kcal/g. */
function energySplit(p: Product) {
  if (p.protein == null || p.carbs == null || p.fat == null) {
    return null;
  }
  const parts = { protein: p.protein * 4, carbs: p.carbs * 4, fat: p.fat * 9 };
  const total = parts.protein + parts.carbs + parts.fat;
  if (!total) {
    return null;
  }
  const pct = (v: number) => Math.round((v / total) * 100);
  return { protein: pct(parts.protein), carbs: pct(parts.carbs), fat: pct(parts.fat) };
}

/** "per bowl" → "bowl"; anything else is a serving. */
const servingNoun = (basis?: string) => {
  const m = basis?.match(/^per\s+(?:1\s+)?([a-z]+)$/i);
  return m && !/^\d/.test(m[1]) && m[1] !== 'g' && m[1] !== 'ml' ? m[1].toLowerCase() : 'serving';
};

/** 2.5 Meal detail — design file: Product-Meal.dc.html */
export default function MealScreen() {
  const nav = useNav();
  const params = useParams<'Meal'>();
  const { meals } = useShop();
  // The meal that was tapped; opened from elsewhere, the first on the menu.
  const product = params?.productId ? productById(params.productId) : meals[0];

  if (!product) {
    return (
      <Screen
        overlay={
          <HeroButton
            icon="chevronLeft"
            accessibilityLabel="Back"
            accessibilityRole="link"
            onPress={() => nav.navigate('Home')}
          />
        }
      >
        <View style={styles.hero}>
          <PhotoPlaceholder iconSize={24} style={styles.heroPhoto} />
        </View>
        <DetailSheet paddingBottom={28}>
          {params?.productId ? (
            <View style={styles.gone}>
              <Text style={type.h2} accessibilityRole="header">
                This item is no longer on the menu
              </Text>
              <Button
                variant="secondary"
                label="Browse meals"
                onPress={() => nav.navigate('Menu')}
                style={styles.goneButton}
              />
            </View>
          ) : (
            <MenuNotice kind="meal" />
          )}
        </DetailSheet>
      </Screen>
    );
  }
  return <MealDetail key={product.id} product={product} />;
}

function MealDetail({ product }: { product: Product }) {
  const nav = useNav();
  const [portion, setPortion] = useState<Portion>('regular');
  const [addOns, setAddOns] = useState<Record<string, boolean>>({});
  const cart = useCart();
  const id = product.id;
  const design = id === DESIGN_MEAL;
  const qty = cart.qtyOf(id);
  // One more, at the portion the cart holds (Light after "Swap & save").
  const line = cart.lines.find(l => l.product.id === id);
  const kcalKnown = product.kcal != null;
  const unitKcal = line?.kcal ?? product.kcal ?? 0;
  const unitPrice = line?.price ?? product.price;
  const unitProtein = line?.protein ?? product.protein;
  const noun = servingNoun(product.nutritionBasis);

  // Your day with these in the cart (one before it is added).
  const count = Math.max(qty, 1);
  const thisKcal = unitKcal * count;
  const target = cart.dayTarget;
  const withThis = DAY_EATEN + thisKcal;
  const over = withThis > target;
  const thisLabel = count > 1 ? `${count} ${noun}s` : `this ${noun}`;

  const split = energySplit(product);
  const macros = [
    { value: product.protein, label: 'protein', valueColor: colors.proteinBlue, dot: colors.proteinBlue },
    { value: product.carbs, label: 'carbs', valueColor: colors.ink, dot: colors.ink2 },
    { value: product.fat, label: 'fat', valueColor: colors.ink, dot: colors.violet },
    { value: product.fibre, label: 'fibre', valueColor: colors.ink, dot: null },
  ].filter(m => m.value != null);
  const meta = [
    product.category,
    product.prepMinutes ? `${product.prepMinutes} min` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen
      bottomGap={0}
      // Back and favourite stay over the photo while the page scrolls.
      overlay={
        <>
          <HeroButton
            icon="chevronLeft"
            accessibilityLabel="Back"
            accessibilityRole="link"
            onPress={() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Home'))}
          />
          <HeroButton
            icon="heart"
            iconSize={20}
            side="right"
            accessibilityLabel="Save to favourites"
            accessibilityRole="togglebutton"
            accessibilityState={{ checked: false }}
          />
        </>
      }
      footer={
        <DetailAddBar
          name={product.name}
          qty={qty}
          onQtyChange={q => cart.setQty(id, q)}
          onAdd={() => cart.add(id)}
          kcal={kcalKnown ? groupDigits(unitKcal) : '–'}
          protein={unitProtein == null ? '' : `${unitProtein} g protein`}
          price={inr(unitPrice)}
          soldOut={product.inStock === false}
        />
      }
    >
      {/* Hero: dish photo with back + favourite over it */}
      <View style={styles.hero}>
        {product.image ? (
          <Image
            source={product.image}
            accessibilityLabel={product.photoLabel}
            resizeMode="cover"
            style={styles.heroImage}
          />
        ) : (
          <PhotoPlaceholder iconSize={24} style={styles.heroPhoto} />
        )}
      </View>

      <DetailSheet paddingBottom={28}>
        <DetailTitle meta={meta} title={product.name} diet={product.diet} />
        {product.description ? (
          <Text style={[type.body, styles.lede]}>{product.description}</Text>
        ) : null}

        {/* Calories and macros */}
        <View style={styles.kcalCard} accessibilityLabel="Calories and macros">
          <View style={styles.kcalTop}>
            <View style={styles.kcalNumber}>
              <Text style={styles.kcalBig}>
                {kcalKnown ? groupDigits(product.kcal ?? 0) : '–'}
              </Text>
              <Text style={styles.kcalUnit}>kcal</Text>
              <Text style={styles.kcalBasis}>
                {kcalKnown ? product.nutritionBasis ?? 'per serving' : 'not given yet'}
              </Text>
            </View>
            <Text style={styles.kcalPrice}>{inr(product.price)}</Text>
          </View>
          {product.protein != null ? (
            <Text style={styles.kcalProtein} numberOfLines={1}>
              {`${product.protein} g protein`}
            </Text>
          ) : null}
          {split ? (
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Energy split: ${split.protein}% protein, ${split.carbs}% carbs, ${split.fat}% fat`}
              style={styles.split}
            >
              <View style={[styles.splitPart, styles.splitProtein, { flex: split.protein }]} />
              <View style={[styles.splitPart, styles.splitCarbs, { flex: split.carbs }]} />
              <View style={[styles.splitPart, styles.splitFat, { flex: split.fat }]} />
            </View>
          ) : null}
          {macros.length ? (
            <View style={styles.macros}>
              {macros.map(m => (
                <View key={m.label} style={styles.macro}>
                  <Text style={[styles.macroValue, { color: m.valueColor }]}>
                    {`${m.value} g`}
                  </Text>
                  <View style={styles.macroLabelRow}>
                    <View
                      style={[
                        styles.macroDot,
                        m.dot ? { backgroundColor: m.dot } : styles.macroDotRing,
                      ]}
                    />
                    <Text style={styles.macroLabel}>{m.label}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {/* Your day — track Lilac, eaten Violet, this dish Violet 40% */}
        {kcalKnown ? (
          <View style={styles.day} accessibilityLabel="Your day">
            <DayRing
              size={56}
              radius={24}
              strokeWidth={7}
              eaten={DAY_EATEN}
              extra={thisKcal}
              target={target}
              accessibilityLabel={`With ${thisLabel}: ${groupDigits(withThis)} of ${groupDigits(
                target,
              )} kcal today`}
            />
            <View style={styles.dayBody}>
              <Text style={styles.dayText}>
                {over ? 'Puts you at ' : null}
                <Span style={styles.dayNumber}>{groupDigits(withThis)}</Span>
                {` / ${groupDigits(target)}${over ? '' : ' kcal'} today`}
              </Text>
              <View style={styles.legend}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, styles.legendEaten]} />
                  <Text style={styles.legendText}>{groupDigits(DAY_EATEN)} eaten</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, styles.legendThis]} />
                  <Text style={styles.legendText}>
                    {`${groupDigits(thisKcal)} ${count > 1 ? `for ${thisLabel}` : thisLabel}`}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        ) : null}

        {/* Choose portion (the design's sample dish only) */}
        {design ? (
          <View accessibilityRole="radiogroup" style={styles.fieldset}>
            <SectionTitle title="Choose portion" hint="Pick 1" />
            <View style={styles.options}>
              {PORTIONS.map(p => (
                <OptionRow
                  key={p.value}
                  title={p.title}
                  subtitle={'subtitle' in p ? p.subtitle : undefined}
                  kcal={p.kcal}
                  protein={p.protein}
                  price={p.price}
                  selected={portion === p.value}
                  onPress={() => setPortion(p.value)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {/* Add-ons (the design's sample dish only) */}
        {design ? (
          <View style={styles.fieldset}>
            <SectionTitle title="Add-ons" hint="Optional" />
            <View style={styles.options}>
              {ADD_ONS.map(a => (
                <OptionRow
                  key={a.value}
                  kind="checkbox"
                  title={a.title}
                  kcal={a.kcal}
                  protein={a.protein}
                  price={a.price}
                  selected={!!addOns[a.value]}
                  onPress={() => setAddOns(s => ({ ...s, [a.value]: !s[a.value] }))}
                />
              ))}
            </View>
          </View>
        ) : null}

        {/* What's inside */}
        {product.ingredients?.length || product.allergens?.length ? (
          <View style={styles.fieldset}>
            <SectionTitle title="What's inside" />
            {product.ingredients?.length ? (
              <View style={styles.ingredients}>
                {product.ingredients.map(i => (
                  <LilacTag key={i} label={i} />
                ))}
              </View>
            ) : null}
            {product.allergens?.length ? (
              <Text style={styles.allergens}>
                <Span style={styles.allergensLabel}>Allergens:</Span>{' '}
                {product.allergens.join(', ').toLowerCase()}
                {design ? ' · calories lab-checked' : ''}
              </Text>
            ) : null}
          </View>
        ) : null}
      </DetailSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { height: 300 },
  heroPhoto: { height: 300, paddingBottom: 24, gap: 8 },
  heroImage: { width: '100%', height: 300 },
  lede: { marginTop: 8 },
  gone: { paddingVertical: 12, gap: 16, alignItems: 'flex-start' },
  goneButton: { paddingHorizontal: 20 },

  kcalCard: {
    marginTop: 24,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.violetMist,
  },
  kcalTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  kcalNumber: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  kcalBig: {
    ...ff('display', 800),
    fontSize: 44,
    lineHeight: 44,
    letterSpacing: em(-0.02, 44),
    color: colors.violetDeep,
  },
  kcalUnit: { ...ff('body', 700), fontSize: 16, lineHeight: 20, color: colors.violetDeep },
  kcalBasis: { ...ff('body', 600), fontSize: 14, lineHeight: 20, color: colors.ink2 },
  kcalPrice: { ...ff('body', 600), fontSize: 15, lineHeight: 20, color: colors.ink2 },
  kcalProtein: {
    ...ff('body', 700),
    marginTop: 6,
    fontSize: 13,
    lineHeight: 18,
    color: colors.proteinBlue,
  },
  split: {
    marginTop: 16,
    height: 10,
    flexDirection: 'row',
    gap: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  splitPart: { height: 10 },
  splitProtein: { flex: 27, backgroundColor: colors.proteinBlue },
  splitCarbs: { flex: 36, backgroundColor: colors.ink2 },
  splitFat: { flex: 37, backgroundColor: colors.violet },
  macros: { marginTop: 14, flexDirection: 'row', gap: 8 },
  macro: { flex: 1 },
  macroValue: { ...ff('display', 700), fontSize: 16, lineHeight: 20 },
  macroLabelRow: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  macroDot: { width: 8, height: 8, borderRadius: 4 },
  macroDotRing: { borderWidth: 1.5, borderColor: colors.ink3 },
  macroLabel: { fontSize: 12, lineHeight: 16, color: colors.ink2 },

  day: {
    marginTop: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  dayBody: { flex: 1, minWidth: 0 },
  dayText: { ...ff('body', 600), fontSize: 16, lineHeight: 22, color: colors.ink },
  dayNumber: { ...ff('display', 800), color: colors.violetDeep },
  legend: {
    marginTop: 4,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 999 },
  legendEaten: { backgroundColor: colors.violet },
  legendThis: { backgroundColor: colors.violet40 },
  legendText: { fontSize: 12, lineHeight: 16, color: colors.ink2 },

  fieldset: { marginTop: 28 },
  options: { paddingTop: 12, gap: 8 },

  ingredients: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  allergens: { marginTop: 12, fontSize: 13, lineHeight: 18, color: colors.ink2 },
  allergensLabel: { ...ff('body', 600), color: colors.ink },
});
