import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PhotoPlaceholder, Screen, Span, Text } from '../../components';
import { useNav } from '../../navigation/types';
import {
  DAY_EATEN,
  groupDigits,
  inr,
  productById,
  useCart,
  type ProductId,
} from '../../state/cart';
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

const MEAL_ID: ProductId = 'paneer';
const NAME = 'Paneer tikka millet bowl';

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

const MACROS = [
  { value: '28 g', label: 'protein', valueColor: colors.proteinBlue, dot: colors.proteinBlue },
  { value: '38 g', label: 'carbs', valueColor: colors.ink, dot: colors.ink2 },
  { value: '17 g', label: 'fat', valueColor: colors.ink, dot: colors.violet },
  { value: '7 g', label: 'fibre', valueColor: colors.ink, dot: null },
] as const;

const INGREDIENTS = [
  'Foxtail millet',
  'Paneer',
  'Bell peppers',
  'Mint chutney',
  'Mustard oil',
];

/** 2.5 Meal detail — design file: Product-Meal.dc.html */
export default function MealScreen() {
  const nav = useNav();
  const [portion, setPortion] = useState<Portion>('regular');
  const [addOns, setAddOns] = useState<Record<string, boolean>>({});
  const cart = useCart();
  const qty = cart.qtyOf(MEAL_ID);
  // One more bowl, at the portion the cart holds (Light after "Swap & save").
  const line = cart.lines.find(l => l.product.id === MEAL_ID);
  const product = productById(MEAL_ID);
  const unitKcal = line?.kcal ?? product?.kcal ?? 0;
  const unitPrice = line?.price ?? product?.price ?? 0;
  const unitProtein = line?.protein ?? product?.protein ?? 0;

  // Your day with the bowls in the cart (one bowl before it is added).
  const bowls = Math.max(qty, 1);
  const bowlKcal = unitKcal * bowls;
  const target = cart.dayTarget;
  const withBowl = DAY_EATEN + bowlKcal;
  const over = withBowl > target;

  return (
    <Screen
      bottomGap={0}
      footer={
        <DetailAddBar
          name={NAME}
          qty={qty}
          onQtyChange={q => cart.setQty(MEAL_ID, q)}
          onAdd={() => cart.add(MEAL_ID)}
          kcal={groupDigits(unitKcal)}
          protein={`${unitProtein} g protein`}
          price={inr(unitPrice)}
        />
      }
    >
      {/* Hero: dish photo placeholder with back + favourite over it */}
      <View style={styles.hero}>
        <PhotoPlaceholder iconSize={24} style={styles.heroPhoto} />
        <HeroButton
          icon="chevronLeft"
          accessibilityLabel="Back"
          accessibilityRole="link"
          onPress={() => nav.navigate('Home')}
        />
        <HeroButton
          icon="heart"
          iconSize={20}
          side="right"
          accessibilityLabel="Save to favourites"
          accessibilityRole="togglebutton"
          accessibilityState={{ checked: false }}
        />
      </View>

      <DetailSheet paddingBottom={28}>
        <DetailTitle meta="Bowls · 25 min" title={NAME} />
        <Text style={[type.body, styles.lede]}>
          Smoky paneer, foxtail millet, mint chutney.
        </Text>

        {/* Calories and macros */}
        <View style={styles.kcalCard} accessibilityLabel="Calories and macros">
          <View style={styles.kcalTop}>
            <View style={styles.kcalNumber}>
              <Text style={styles.kcalBig}>420</Text>
              <Text style={styles.kcalUnit}>kcal</Text>
              <Text style={styles.kcalBasis}>per bowl</Text>
            </View>
            <Text style={styles.kcalPrice}>₹249</Text>
          </View>
          <Text style={styles.kcalProtein} numberOfLines={1}>
            28 g protein
          </Text>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel="Energy split: 27% protein, 36% carbs, 37% fat"
            style={styles.split}
          >
            <View style={[styles.splitPart, styles.splitProtein]} />
            <View style={[styles.splitPart, styles.splitCarbs]} />
            <View style={[styles.splitPart, styles.splitFat]} />
          </View>
          <View style={styles.macros}>
            {MACROS.map(m => (
              <View key={m.label} style={styles.macro}>
                <Text style={[styles.macroValue, { color: m.valueColor }]}>
                  {m.value}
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
        </View>

        {/* Your day — track Lilac, eaten Violet, this bowl Violet 40% */}
        <View style={styles.day} accessibilityLabel="Your day">
          <DayRing
            size={56}
            radius={24}
            strokeWidth={7}
            eaten={DAY_EATEN}
            extra={bowlKcal}
            target={target}
            accessibilityLabel={`With ${
              bowls > 1 ? `${bowls} bowls` : 'this bowl'
            }: ${groupDigits(withBowl)} of ${groupDigits(target)} kcal today`}
          />
          <View style={styles.dayBody}>
            <Text style={styles.dayText}>
              {over ? 'Puts you at ' : null}
              <Span style={styles.dayNumber}>{groupDigits(withBowl)}</Span>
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
                  {groupDigits(bowlKcal)}{' '}
                  {bowls > 1 ? `for ${bowls} bowls` : 'this bowl'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Choose portion */}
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

        {/* Add-ons */}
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

        {/* What's inside */}
        <View style={styles.fieldset}>
          <SectionTitle title="What's inside" />
          <View style={styles.ingredients}>
            {INGREDIENTS.map(i => (
              <LilacTag key={i} label={i} />
            ))}
          </View>
          <Text style={styles.allergens}>
            <Span style={styles.allergensLabel}>Allergens:</Span> dairy · calories
            lab-checked
          </Text>
        </View>
      </DetailSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { height: 300 },
  heroPhoto: { height: 300, paddingBottom: 24, gap: 8 },
  lede: { marginTop: 8 },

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
