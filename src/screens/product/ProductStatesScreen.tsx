import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { images } from '../../assets/images';
import {
  Button,
  CartBar,
  DietMark,
  Icon,
  Screen,
  ScreenHeader,
  Span,
  Tap,
  Text,
} from '../../components';
import { useNav } from '../../navigation/types';
import { allergyLabel, DIETS, useDiet } from '../../state/diet';
import { colors, type Diet } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import { DishRow, MealCard, PillChip, ProductRow } from './parts';
import { DayRing } from './detailParts';

const MEAL = 'Paneer tikka millet bowl';

/** Sheet grab handle. */
const GRABBER = '#CFC9E3';

const RULES = [
  'No maida',
  'No refined sugar',
  'Cold-pressed oils only',
  'Calories lab-checked',
  'No palm oil',
  'No artificial colours',
  'Whole grains first',
  'Portions weighed',
];

/** 2.7 Product states board — design file: Product-States.dc.html */
export default function ProductStatesScreen() {
  const nav = useNav();

  return (
    <Screen header={<ScreenHeader />} contentStyle={styles.board} bottomGap={20}>
      <Text style={type.eyebrow}>States · Product</Text>
      <Text style={[type.h2, styles.h1]} accessibilityRole="header">
        Diet, add & availability states
      </Text>

      {/* Diet · choose — the diet sheet over the scrim */}
      <View style={styles.section}>
        <StateLabel>Diet · choose</StateLabel>
        <View style={styles.scrim}>
          <DietSheet />
        </View>
      </View>

      {/* Rules we swear by · sheet */}
      <View style={styles.section}>
        <StateLabel>Rules we swear by · sheet</StateLabel>
        <View style={styles.scrim}>
          <View style={[styles.sheet, styles.rulesSheet]}>
            <SheetHead title="Rules we swear by" />
            <Text style={styles.sheetSub}>Every product passes all 12.</Text>
            <View style={styles.rules}>
              {RULES.map((r, i) => (
                <View key={r} style={[styles.rule, i > 0 ? styles.ruleBorder : null]}>
                  <View style={styles.ruleIcon}>
                    <Icon name="check" size={16} strokeWidth={2.2} color={colors.violet} />
                  </View>
                  <Text style={styles.ruleText}>{r}</Text>
                </View>
              ))}
            </View>
            <Tap
              accessibilityState={{ expanded: false }}
              pressScale={1}
              style={styles.more}
            >
              <Text style={styles.moreText}>+4 more</Text>
              <Icon name="chevronDown" size={16} color={colors.violetDeep} />
            </Tap>
          </View>
        </View>
      </View>

      {/* Add · added */}
      <View style={styles.section}>
        <StateLabel>Add · added</StateLabel>
        <View style={styles.pair}>
          <MealCard
            photo="warm"
            diet="veg"
            name={MEAL}
            usp="Gluten-free"
            kcal={420}
            protein="28 g protein"
            price="₹249"
            initialQty={0}
          />
          <Note label="Before" text="Tap ADD to add without opening." />
        </View>
        <View style={[styles.pair, styles.pairGap]}>
          <MealCard
            photo="warm"
            diet="veg"
            name={MEAL}
            usp="Gluten-free"
            kcal={420}
            protein="28 g protein"
            price="₹249"
            initialQty={1}
          />
          <Note label="After" text="Stepper at 1. A toast confirms." />
        </View>
        <View style={styles.bleed}>
          <View accessibilityLiveRegion="polite" style={styles.toast}>
            <Text style={styles.toastText}>
              Added · 420 kcal · <Span style={styles.toastStrong}>28 g protein</Span>
              {'\n'}
              <Span style={styles.toastMuted}>340 kcal left today</Span>
            </Text>
            <ToastLink onPress={() => nav.navigate('Cart')} offset={12} />
          </View>
          <CartBar label="· 52 g protein" />
        </View>
      </View>

      {/* Added · over target — the ring is simply full, no red */}
      <View style={styles.section}>
        <StateLabel>Added · over target</StateLabel>
        <View style={styles.bleed}>
          <View accessibilityLiveRegion="polite" style={[styles.toast, styles.overToast]}>
            <DayRing
              size={36}
              radius={15}
              strokeWidth={5}
              eaten={1360}
              extra={340}
              target={1600}
              track={colors.white14}
              eatenColor={colors.lime}
              extraColor={colors.lime}
              extraOpacity={0.45}
              pct={false}
              accessibilityLabel="1,700 of 1,600 kcal today"
            />
            <Text style={styles.toastText}>Added · puts you at 1,700 / 1,600 today</Text>
            <ToastLink onPress={() => nav.navigate('Cart')} offset={10} />
          </View>
        </View>
      </View>

      {/* Item · sold out */}
      <View style={styles.section}>
        <StateLabel>Item · sold out</StateLabel>
        <ProductRow
          photo="warm"
          diet="veg"
          name="Light dal khichdi"
          photoSize={84}
          usp="High fibre"
          protein="12 g protein"
          kcal={310}
          price="₹169"
          to="Meal"
          // Sold out: the photo dims to 50% (a white 50% veil on the white card).
          badge={<View pointerEvents="none" style={styles.soldOutDim} />}
          action={
            <View style={styles.soldOut}>
              <Text style={styles.soldOutText}>Sold out</Text>
            </View>
          }
          style={styles.mt12}
        />
      </View>

      {/* Meals · not delivering */}
      <View style={styles.section}>
        <StateLabel>Meals · not delivering</StateLabel>
        <View accessibilityLiveRegion="polite" style={styles.closed}>
          <Icon name="clock" size={20} color={colors.ink2} />
          <Text style={styles.closedText}>Meals are back at 7:00 AM</Text>
        </View>
        <View style={styles.dishCard}>
          <DishRow
            photo={images.berryMuesliBowl}
            diet="veg"
            name="Berry muesli yogurt bowl"
            usp="No added sugar"
            kcal={340}
            price="₹199"
            protein="14 g protein"
            action={
              <Tap
                accessibilityLabel="Schedule Berry muesli yogurt bowl"
                style={styles.scheduleHit}
              >
                <View style={styles.schedulePill}>
                  <Text style={styles.scheduleText}>Schedule</Text>
                </View>
              </Tap>
            }
          />
        </View>
      </View>

      {/* Search · no results */}
      <View style={styles.section}>
        <StateLabel>Search · no results</StateLabel>
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name="search" size={24} color={colors.ink2} />
          </View>
          <Text style={[type.h3, styles.emptyTitle]} accessibilityRole="header">
            No matches under 500 kcal
          </Text>
          <Text style={styles.emptySub}>Try fewer filters</Text>
          <Button
            variant="secondary"
            label="Remove kcal filter"
            left={<Icon name="x" size={20} color={colors.ink} />}
            style={styles.removeFilter}
          />
          <Text style={styles.orTry}>Or try</Text>
          <View style={styles.suggestions}>
            <PillChip
              label="Paneer bowls"
              accessibilityRole="link"
              onPress={() => nav.navigate('Listing')}
            />
            <PillChip
              label="Millet meals"
              accessibilityRole="link"
              onPress={() => nav.navigate('Listing')}
            />
          </View>
        </View>
      </View>
    </Screen>
  );
}

/** State name · JetBrains Mono 11/14 600, 0.08em, caps, Ink-3. */
function StateLabel({ children }: { children: ReactNode }) {
  return <Text style={styles.stateLabel}>{children}</Text>;
}

/** "Before" / "After" note beside a card. */
function Note({ label, text }: { label: string; text: string }) {
  return (
    <View style={styles.note}>
      <StateLabel>{label}</StateLabel>
      <Text style={styles.noteText}>{text}</Text>
    </View>
  );
}

/** Grabber, then the H3 title and a 44px close button (−10 right). */
function SheetHead({ title }: { title: string }) {
  return (
    <>
      <View style={styles.grabber} />
      <View style={styles.sheetHead}>
        <Text style={type.h3} accessibilityRole="header">
          {title}
        </Text>
        <Tap accessibilityLabel="Close" style={styles.close}>
          <Icon name="x" size={20} color={colors.ink} />
        </Tap>
      </View>
    </>
  );
}

/** Lime "View cart" on an Ink toast, 44px hit pulled into the padding. */
function ToastLink({ onPress, offset }: { onPress: () => void; offset: number }) {
  return (
    <Tap
      accessibilityRole="link"
      onPress={onPress}
      style={[styles.toastAction, { marginVertical: -offset }]}
    >
      <Text style={styles.toastActionText}>View cart</Text>
    </Tap>
  );
}

/**
 * Diet sheet (07.3): the five diet tiles in their own colours (Jain spans
 * both columns), the allergies line with Edit, then Apply. Starts on the
 * saved diet; Apply saves the pick.
 */
function DietSheet() {
  const nav = useNav();
  const { diets, allergies, setDiets } = useDiet();
  const [pick, setPick] = useState<Diet[]>(diets);
  const allergyText = allergies.length
    ? allergies.map(allergyLabel).join(', ')
    : 'None';
  return (
    <View style={styles.sheet}>
      <SheetHead title="Your diet" />
      <View accessibilityLabel="Diet, pick all that apply" style={styles.tiles}>
        {DIETS.map(d => (
          <DietTile
            key={d.value}
            diet={d.value}
            label={d.label}
            note={d.note}
            selected={pick.includes(d.value)}
            onPress={() =>
              setPick(list =>
                list.includes(d.value)
                  ? list.filter(x => x !== d.value)
                  : [...list, d.value],
              )
            }
          />
        ))}
      </View>
      <View style={styles.allergies}>
        <Text style={styles.allergiesLabel}>Allergies</Text>
        <Text style={styles.allergiesValue} numberOfLines={1}>
          · {allergyText}
        </Text>
        <Tap
          accessibilityRole="link"
          accessibilityLabel="Edit allergies"
          onPress={() => nav.navigate('Diet')}
          style={styles.edit}
        >
          <Text style={type.link}>Edit</Text>
        </Tap>
      </View>
      <Button
        label="Apply"
        disabled={!pick.length}
        onPress={() => setDiets(pick)}
        style={styles.apply}
      />
    </View>
  );
}

/**
 * Diet tile: min-height 76, r18, the diet's tint, 16px mark + 16/22 700
 * label in the diet colour, 12/16 Ink-2 note. Selected: 2px border in
 * the diet colour (padding −1) and a 22px check disc at 9/9.
 */
function DietTile({
  diet,
  label,
  note,
  selected,
  onPress,
}: {
  diet: Diet;
  label: string;
  note: string;
  selected: boolean;
  onPress: () => void;
}) {
  const c = colors.diet[diet];
  return (
    <Tap
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}, ${note}`}
      onPress={onPress}
      pressScale={0.99}
      style={[
        styles.tile,
        diet === 'jain' ? styles.tileWide : null,
        { backgroundColor: c.bg },
        selected ? [styles.tileOn, { borderColor: c.fg }] : styles.tileOff,
      ]}
    >
      <View style={styles.tileHead}>
        <DietMark type={diet} size={16} />
        <Text style={[styles.tileLabel, { color: c.fg }]}>{label}</Text>
      </View>
      <Text style={styles.tileNote}>{note}</Text>
      {selected ? (
        <View style={[styles.tileCheck, { backgroundColor: c.fg }]}>
          <Icon name="check" size={12} strokeWidth={3} color="#FFFFFF" />
        </View>
      ) : null}
    </Tap>
  );
}

const styles = StyleSheet.create({
  board: { paddingTop: 20, paddingHorizontal: 20 },
  h1: { marginTop: 4 },
  section: { marginTop: 32 },
  stateLabel: { ...type.eyebrow, color: colors.ink3 },
  mt12: { marginTop: 12 },

  // Sheets over the scrim
  scrim: {
    marginTop: 12,
    marginHorizontal: -20,
    paddingTop: 40,
    backgroundColor: colors.scrim,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  rulesSheet: { paddingBottom: 12 },
  grabber: {
    width: 36,
    height: 4,
    alignSelf: 'center',
    borderRadius: 999,
    backgroundColor: GRABBER,
  },
  sheetHead: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  close: {
    width: 44,
    height: 44,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSub: { fontSize: 13, lineHeight: 18, color: colors.ink3 },

  // Diet tiles
  tiles: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexGrow: 1,
    flexBasis: '40%',
    minHeight: 76,
    borderRadius: 18,
    justifyContent: 'center',
  },
  tileWide: { flexBasis: '100%' },
  tileOff: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tileOn: { paddingVertical: 11, paddingHorizontal: 13, borderWidth: 2 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tileLabel: { ...ff('body', 700), fontSize: 16, lineHeight: 22 },
  tileNote: { marginTop: 2, fontSize: 12, lineHeight: 16, color: colors.ink2 },
  tileCheck: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 22,
    height: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allergies: {
    marginTop: 12,
    minHeight: 52,
    paddingVertical: 4,
    paddingRight: 4,
    paddingLeft: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  allergiesLabel: { ...ff('body', 600), fontSize: 14, lineHeight: 20, color: colors.ink },
  allergiesValue: { flex: 1, minWidth: 0, fontSize: 14, lineHeight: 20, color: colors.ink2 },
  edit: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  apply: { marginTop: 16 },

  // Rules sheet
  rules: { marginTop: 12 },
  rule: {
    minHeight: 44,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ruleBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  ruleIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleText: { ...ff('body', 500), flex: 1, fontSize: 15, lineHeight: 20, color: colors.ink },
  more: {
    marginTop: 4,
    height: 44,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  moreText: { ...ff('body', 600), fontSize: 14, lineHeight: 20, color: colors.violetDeep },

  // Add · added
  pair: { marginTop: 12, flexDirection: 'row', gap: 14 },
  pairGap: { marginTop: 16 },
  note: { flex: 1, minWidth: 0, paddingTop: 4 },
  noteText: { marginTop: 6, fontSize: 13, lineHeight: 18, color: colors.ink2 },

  bleed: { marginTop: 16, marginHorizontal: -20 },
  toast: {
    marginHorizontal: 16,
    marginBottom: 12,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  overToast: {
    marginBottom: 0,
    minHeight: 56,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 16,
  },
  toastText: {
    ...ff('body', 500),
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 20,
    color: '#FFFFFF',
  },
  toastStrong: ff('body', 600),
  toastMuted: { color: colors.onDarkMuted },
  toastAction: {
    minHeight: 44,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    justifyContent: 'center',
  },
  toastActionText: { ...ff('body', 600), fontSize: 14, lineHeight: 20, color: colors.lime },

  // Item · sold out
  soldOutDim: {
    position: 'absolute',
    zIndex: 1,
    top: 12,
    left: 12,
    width: 84,
    height: 84,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  soldOut: { height: 44, marginBottom: -4, justifyContent: 'center' },
  soldOutText: { ...ff('body', 600), fontSize: 13, lineHeight: 18, color: colors.ink3 },

  // Meals · not delivering
  closed: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.lilac,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  closedText: {
    ...ff('body', 600),
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  dishCard: {
    marginTop: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    overflow: 'hidden',
  },
  scheduleHit: { height: 44, paddingVertical: 4, justifyContent: 'center' },
  schedulePill: {
    height: 36,
    minWidth: 88,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduleText: {
    ...ff('body', 700),
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 0,
    color: colors.ink,
  },

  // Search · no results
  empty: { marginTop: 12, paddingTop: 24, paddingBottom: 8, alignItems: 'center' },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { marginTop: 16, textAlign: 'center' },
  emptySub: { marginTop: 4, fontSize: 14, lineHeight: 20, color: colors.ink2, textAlign: 'center' },
  removeFilter: { marginTop: 16, paddingHorizontal: 20 },
  orTry: { marginTop: 16, fontSize: 13, lineHeight: 18, color: colors.ink3, textAlign: 'center' },
  suggestions: { marginTop: 4, flexDirection: 'row', justifyContent: 'center', gap: 8 },
});
