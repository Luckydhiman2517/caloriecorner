import { Fragment } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  BottomNav,
  Divider,
  Icon,
  Screen,
  SectionHeader,
  Span,
  Tap,
  Text,
  type IconName,
} from '../../components';
import { useNav } from '../../navigation/types';
import { DAY_EATEN, groupDigits, plural, type Product } from '../../state/cart';
import { useAuth } from '../../auth/AuthProvider';
import { goalPicks, useShop } from '../../state/catalog';
import { useGoal } from '../../state/goal';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import {
  HomeHeader,
  MealCard,
  MenuNotice,
  SearchBarLink,
  ShelfGrid,
  ShopCartBar,
  ShopSegmented,
  openListing,
  openMenu,
  productCard,
  type MenuCategory,
} from './parts';

/** Protein eaten so far today (design sample: 41 of 120 g). */
const DAY_PROTEIN = 41;

/** 2.1 Home · Meals — design file: Product-Home.dc.html */
export default function HomeScreen() {
  const nav = useNav();
  const { meals } = useShop();
  const picks = goalPicks(meals, 6);
  const browse = browseRows(meals);
  return (
    <Screen floating={<ShopCartBar />} bottomNav={<BottomNav active="home" />}>
      <HomeHeader />
      <SearchBarLink />
      <ShopSegmented active="meals" />
      <GoalCard />
      <ProfileNudge />

      {/* Picked for your goal */}
      <View style={styles.picked}>
        <SectionHeader
          title="Picked for your goal"
          action="See all"
          onAction={() => nav.navigate('Listing')}
        />
        {picks.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.rail}
            contentContainerStyle={styles.railContent}
          >
            {picks.map(p => (
              <MealCard key={p.id} {...productCard(p.id)} />
            ))}
          </ScrollView>
        ) : (
          <MenuNotice kind="meal" />
        )}
      </View>

      {/* Calorie shelves */}
      <View style={styles.section}>
        <SectionHeader title="Calorie shelves" />
        <ShelfGrid
          columns={4}
          highProtein
          link
          style={styles.shelves}
          onPress={key =>
            openListing(
              nav,
              key === 'protein' ? { shelf: null, sort: 'protein' } : { shelf: key },
            )
          }
        />
      </View>

      {/* Browse meals: the biggest menu sections */}
      {browse.length ? (
        <View style={styles.section}>
          <SectionHeader
            title="Browse meals"
            action="See all"
            onAction={() => nav.navigate('Menu')}
          />
          <View style={styles.browseCard}>
            {browse.map((b, i) => (
              <Fragment key={b.name}>
                {i > 0 ? <Divider inset={16} /> : null}
                <BrowseRow {...b} />
              </Fragment>
            ))}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

/* ───────────── Today's calories (07.10) ───────────── */

const RING = 64;
const RING_R = 27;
const RING_C = 2 * Math.PI * RING_R;

function GoalCard() {
  const nav = useNav();
  const { target, macros } = useGoal();
  const { me } = useAuth();
  // "Lose weight · 0.5 kg/week" → "Lose weight"
  const goalName = me ? me.summary.goal?.split(' · ')[0] ?? 'Set a goal' : 'Lose weight';
  const left = Math.max(0, target - DAY_EATEN);
  const pct = Math.round((DAY_EATEN / target) * 100);
  return (
    <View accessibilityLabel="Today's calories" style={styles.goal}>
      {/* Day ring: over 100% it is simply full */}
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${pct}% of today's ${groupDigits(target)} kcal eaten`}
        style={styles.ring}
      >
        <Svg width={RING} height={RING} viewBox="0 0 64 64">
          <Circle
            cx={32}
            cy={32}
            r={RING_R}
            fill="none"
            stroke={colors.white14}
            strokeWidth={7}
          />
          <Circle
            cx={32}
            cy={32}
            r={RING_R}
            fill="none"
            stroke={colors.lime}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={[(RING_C * Math.min(100, pct)) / 100, RING_C]}
            transform="rotate(-90 32 32)"
          />
        </Svg>
        <View style={styles.ringLabel}>
          <Text style={styles.ringText}>{pct}%</Text>
        </View>
      </View>

      <View style={styles.goalBody}>
        <Text style={styles.goalEyebrow}>{`Your goal · ${goalName}`}</Text>
        <View style={styles.goalRow}>
          <Text style={styles.goalNumber}>{groupDigits(left)}</Text>
          <Text style={styles.goalLeft} numberOfLines={1}>
            kcal left today
          </Text>
        </View>
        <View style={styles.goalFoot}>
          <View style={styles.goalStats}>
            <Text style={styles.goalMeta} numberOfLines={1}>
              {groupDigits(DAY_EATEN)} / {groupDigits(target)} kcal
            </Text>
            <Text style={[styles.goalMeta, styles.goalProtein]} numberOfLines={1}>
              {DAY_PROTEIN} / {macros.protein} g protein
            </Text>
          </View>
          <Tap
            accessibilityRole="link"
            onPress={() => nav.navigate('Goal')}
            style={styles.editGoal}
          >
            <Text style={styles.editGoalText}>Edit goal</Text>
            <Icon name="chevronRight" size={16} color={colors.lime} />
          </Tap>
        </View>
      </View>
    </View>
  );
}

/* ───────────── Profile 40% nudge (07.8) ───────────── */

function ProfileNudge() {
  const nav = useNav();
  const { me } = useAuth();
  const percent = me?.completion.percent ?? 40;
  if (percent >= 100) {
    return null; // nothing left to add
  }
  const c = 2 * Math.PI * 11;
  return (
    <Tap
      accessibilityRole="link"
      onPress={() => nav.navigate('CompleteProfile')}
      style={styles.nudge}
    >
      <Svg width={28} height={28} viewBox="0 0 28 28">
        <Circle cx={14} cy={14} r={11} fill="none" stroke={colors.lilac} strokeWidth={4} />
        <Circle
          cx={14}
          cy={14}
          r={11}
          fill="none"
          stroke={colors.violet}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={[(percent / 100) * c, c]}
          transform="rotate(-90 14 14)"
        />
      </Svg>
      <Text style={styles.nudgeText} numberOfLines={1}>
        <Span style={styles.bold}>{`Profile ${percent}%`}</Span>
        <Span style={styles.ink2}> · get your exact target</Span>
      </Text>
      <Icon name="chevronRight" size={16} color={colors.ink3} />
    </Tap>
  );
}

/* ───────────── Browse meals row ───────────── */

type Browse = { icon: IconName; name: string; sub: string; category: MenuCategory };

function BrowseRow({ icon, name, sub, category }: Browse) {
  const nav = useNav();
  return (
    <Tap
      accessibilityRole="link"
      onPress={() => openMenu(nav, category)}
      style={styles.browseRow}
    >
      <View style={styles.browseIcon}>
        <Icon name={icon} size={22} strokeWidth={1.75} color={colors.ink2} />
      </View>
      <View style={styles.browseBody}>
        <Text style={styles.browseName}>{name}</Text>
        <Text style={styles.browseSub} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <Icon name="chevronRight" size={20} color={colors.ink3} />
    </Tap>
  );
}

/* ───────────── Browse rows from the menu ───────────── */

/** Meals without a category are listed under this name. */
const OTHER_MEALS = 'More meals';

const browseIcon = (name: string): IconName =>
  /breakfast|morning/i.test(name)
    ? 'sun'
    : /snack|fruit|salad|chaat/i.test(name)
      ? 'apple'
      : /bowl|rice|thali|curry|meal/i.test(name)
        ? 'bowl'
        : 'forkKnife';

/** The three biggest menu sections: "8 dishes · from 180 kcal". */
function browseRows(meals: Product[]): Browse[] {
  const groups = new Map<string, Product[]>();
  for (const m of meals) {
    const name = m.category ?? OTHER_MEALS;
    groups.set(name, [...(groups.get(name) ?? []), m]);
  }
  return [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 3)
    .map(([name, list]) => {
      const kcals = list.map(p => p.kcal).filter((k): k is number => k != null);
      const from = kcals.length ? ` · from ${groupDigits(Math.min(...kcals))} kcal` : '';
      return {
        icon: browseIcon(name),
        name,
        sub: `${plural(list.length, 'dish', 'dishes')}${from}`,
        category: name,
      };
    });
}

const styles = StyleSheet.create({
  bold: ff('body', 700),
  ink2: { color: colors.ink2 },

  /* goal card */
  goal: {
    marginTop: 16,
    marginHorizontal: 20,
    backgroundColor: colors.ink,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  ring: { width: RING, height: RING },
  ringLabel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: { ...ff('display', 800), fontSize: 15, lineHeight: 18, color: '#FFFFFF' },
  goalBody: { flex: 1, minWidth: 0 },
  goalEyebrow: { ...type.eyebrow, color: colors.lime },
  goalRow: { marginTop: 2, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  goalNumber: { ...type.numeralL, color: '#FFFFFF' },
  goalLeft: { flexShrink: 1, fontSize: 14, lineHeight: 20, color: colors.onDarkMuted },
  goalFoot: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  goalStats: { flexShrink: 1, minWidth: 0 },
  goalMeta: { fontSize: 12, lineHeight: 16, color: colors.onDarkMuted },
  goalProtein: { ...ff('body', 600), color: '#FFFFFF' },
  editGoal: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
    paddingHorizontal: 8,
    marginVertical: -12,
    marginHorizontal: -8,
  },
  editGoalText: { ...ff('body', 600), fontSize: 13, lineHeight: 20, color: colors.lime },

  /* profile nudge */
  nudge: {
    marginTop: 12,
    marginHorizontal: 20,
    height: 48,
    paddingLeft: 10,
    paddingRight: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nudgeText: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: 18 },

  /* picked rail */
  picked: { marginTop: 24 },
  rail: { marginTop: 12, flexGrow: 0 },
  railContent: { paddingHorizontal: 20, gap: 12 },

  /* shelves, browse */
  section: { marginTop: 28 },
  shelves: { marginTop: 8 },
  browseCard: {
    marginTop: 12,
    marginHorizontal: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    overflow: 'hidden',
  },
  browseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  browseIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  browseBody: { flex: 1, minWidth: 0 },
  browseName: { ...ff('body', 600), fontSize: 15, lineHeight: 20 },
  browseSub: {
    marginTop: 2,
    ...ff('body', 600),
    fontSize: 13,
    lineHeight: 18,
    color: colors.violetDeep,
  },
});
