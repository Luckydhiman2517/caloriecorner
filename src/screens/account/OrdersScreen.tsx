import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import {
  Badge,
  BottomNav,
  DietMark,
  Icon,
  Screen,
  ScreenHeader,
  Segmented,
  Span,
  Tap,
  Text,
} from '../../components';
import { navigateTo, useNav, type RouteName } from '../../navigation/types';
import { colors, type Diet } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import { DashedOutline, InlineLink } from './parts';

type Filter = 'all' | 'meals' | 'groceries';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'meals', label: 'Meals' },
  { value: 'groceries', label: 'Groceries' },
];

/**
 * Bar heights are the design's px (96px = the 1,600 target line). Every
 * eaten day is a Violet bar — going over the target is not an error, so
 * there is no "over" colour; today is a dashed Violet Mist bar.
 */
const WEEK: { day: string; height: number; today?: boolean; label?: string }[] = [
  { day: 'Mon', height: 85 },
  { day: 'Tue', height: 91 },
  { day: 'Wed', height: 81 },
  { day: 'Thu', height: 92 },
  { day: 'Fri', height: 107 },
  { day: 'Sat', height: 76 },
  { day: 'Sun', height: 35, today: true, label: '580' },
];

type Order = {
  id: string;
  title: string;
  meta: string;
  status: 'out' | 'delivered';
  /** Which "Order type" tabs list this order. */
  types: Exclude<Filter, 'all'>[];
  /** Wrapped "mark + name" items. */
  items: { diet: Diet; name: string }[];
  kcal: number;
  protein: number;
  price: string;
  detailsLabel: string;
  action: {
    label: string;
    accessibilityLabel?: string;
    route: RouteName;
    variant: 'dark' | 'outline';
  };
};

const ORDERS: Order[] = [
  {
    id: 'today',
    title: '2 meals + 1 grocery',
    meta: 'Today · 7:42 PM · 3 items',
    status: 'out',
    types: ['meals', 'groceries'],
    items: [
      { diet: 'veg', name: 'Paneer tikka millet bowl' },
      { diet: 'egg', name: 'Egg white veggie omelette' },
      { diet: 'veg', name: 'Greek yogurt' },
    ],
    kcal: 680,
    protein: 52,
    price: '₹673',
    detailsLabel: 'Order details, today',
    action: { label: 'Track order', route: 'Tracking', variant: 'dark' },
  },
  {
    id: 'yesterday',
    title: '2 meals',
    meta: 'Yesterday · 8:15 PM · 2 items',
    status: 'delivered',
    types: ['meals'],
    items: [
      { diet: 'veg', name: 'Light dal khichdi' },
      { diet: 'veg', name: 'Moong sprout chaat' },
    ],
    kcal: 490,
    protein: 23,
    price: '₹352',
    detailsLabel: 'Order details, yesterday',
    action: {
      label: 'Reorder',
      accessibilityLabel: 'Reorder yesterday’s meals',
      route: 'Cart',
      variant: 'outline',
    },
  },
  {
    id: 'grocery',
    title: 'Grocery',
    meta: 'Mon · 10:05 AM · 3 items',
    status: 'delivered',
    types: ['groceries'],
    items: [
      { diet: 'veg', name: 'Greek yogurt' },
      { diet: 'veg', name: 'Blueberries' },
      { diet: 'egg', name: 'Eggs' },
    ],
    kcal: 871,
    protein: 59,
    price: '₹599',
    detailsLabel: 'Order details, Grocery',
    action: {
      label: 'Reorder',
      accessibilityLabel: 'Reorder groceries',
      route: 'Cart',
      variant: 'outline',
    },
  },
  {
    id: 'sunday',
    title: '2 meals',
    meta: 'Sun · 1:10 PM · 2 items',
    status: 'delivered',
    types: ['meals'],
    items: [{ diet: 'egg', name: 'Egg white veggie omelette ×2' }],
    kcal: 520,
    protein: 48,
    price: '₹383',
    detailsLabel: 'Order details, Sunday',
    action: {
      label: 'Reorder',
      accessibilityLabel: 'Reorder Sunday’s meals',
      route: 'Cart',
      variant: 'outline',
    },
  },
];

/** 4.5 Orders — design file: Account-Orders.dc.html (tab screen) */
export default function OrdersScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const orders =
    filter === 'all' ? ORDERS : ORDERS.filter(o => o.types.includes(filter));

  return (
    <Screen
      header={<ScreenHeader title="Orders" back={false} />}
      bottomNav={<BottomNav active="orders" iconStrokeWidth={1.8} />}
      contentStyle={styles.main}
    >
      <WeekCard />

      <Segmented
        accessibilityLabel="Order type"
        options={FILTERS}
        value={filter}
        onChange={setFilter}
        style={styles.tabs}
      />

      <View style={styles.list}>
        {orders.map(o => (
          <OrderCard key={o.id} order={o} />
        ))}
      </View>
    </Screen>
  );
}

/* ───────────── This week ───────────── */

function WeekCard() {
  return (
    <View style={styles.card}>
      <View style={styles.weekHead}>
        <Text style={type.eyebrow} accessibilityRole="header">
          This week
        </Text>
        <Text style={styles.weekTarget}>Target 1,600 kcal/day</Text>
      </View>

      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel="Calories per day this week: Mon 1,420, Tue 1,510, Wed 1,350, Thu 1,540, Fri 1,790, Sat 1,270, Sun 580 so far. Target 1,600."
        style={styles.chart}
      >
        <View style={styles.targetLine}>
          <Svg width="100%" height={1.5}>
            <Line
              x1={0}
              y1={0.75}
              x2="100%"
              y2={0.75}
              stroke={colors.ink3}
              strokeWidth={1.5}
              strokeDasharray={[4.5, 3]}
            />
          </Svg>
        </View>
        <Text style={styles.targetLabel}>1,600</Text>
        <View style={styles.bars}>
          {WEEK.map(d => (
            <View key={d.day} style={styles.barCol}>
              {d.label ? <Text style={styles.barLabel}>{d.label}</Text> : null}
              <Bar height={d.height} today={d.today} />
            </View>
          ))}
        </View>
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.days}
      >
        {WEEK.map(d => (
          <View key={d.day} style={styles.barCol}>
            <Text style={[styles.day, d.today ? styles.dayToday : null]}>
              {d.day}
            </Text>
          </View>
        ))}
      </View>

      <Text style={styles.avg}>
        Avg <Span style={styles.avgStrong}>1,480 kcal/day</Span>
      </Text>
      <View style={styles.legend}>
        <LegendItem label="Eaten" swatch={<View style={styles.swatchEaten} />} />
        <LegendItem
          label="Today so far"
          swatch={
            <View style={styles.swatchToday}>
              <DashedOutline
                width={10}
                height={10}
                radius={3}
                color={colors.violetDeep}
              />
            </View>
          }
        />
      </View>
    </View>
  );
}

/** 20px bar, radius 6 6 3 3. Today: Violet Mist with a dashed outline. */
function Bar({ height, today = false }: { height: number; today?: boolean }) {
  if (today) {
    return (
      <View style={[styles.bar, styles.barToday, { height }]}>
        <DashedOutline
          width={20}
          height={height}
          radius={[6, 6, 3, 3]}
          color={colors.violetDeep}
        />
      </View>
    );
  }
  return <View style={[styles.bar, styles.barEaten, { height }]} />;
}

function LegendItem({ label, swatch }: { label: string; swatch: ReactNode }) {
  return (
    <View style={styles.legendItem}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {swatch}
      </View>
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

/* ───────────── Order card ───────────── */

function OrderCard({ order: o }: { order: Order }) {
  const nav = useNav();
  return (
    <View style={[styles.card, styles.order]}>
      <View style={styles.orderHead}>
        <View style={styles.flex}>
          <Text style={styles.orderTitle} accessibilityRole="header">
            {o.title}
          </Text>
          <Text style={styles.orderMeta}>{o.meta}</Text>
        </View>
        {o.status === 'out' ? (
          <Badge tone="lime" label="Out for delivery" />
        ) : (
          <Badge tone="leaf">
            <Icon name="check" size={16} strokeWidth={2.4} color={colors.leaf} />
            <Text style={[styles.badgeText, styles.badgeTextLeaf]}>Delivered</Text>
          </Badge>
        )}
      </View>

      <View style={styles.items}>
        {o.items.map(it => (
          <View key={it.name} style={styles.item}>
            <DietMark type={it.diet} />
            <Text style={styles.itemText}>{it.name}</Text>
          </View>
        ))}
      </View>

      <View style={styles.foot}>
        <View style={styles.flex}>
          <Text style={styles.kcal}>
            {o.kcal}
            <Span style={styles.kcalUnit}>{' '}kcal</Span>
          </Text>
          <Text style={styles.protein} numberOfLines={1}>
            {o.protein} g protein
          </Text>
          <Text style={styles.price}>{o.price}</Text>
        </View>
        <InlineLink label="Details" accessibilityLabel={o.detailsLabel} />
        <PillButton
          label={o.action.label}
          accessibilityLabel={o.action.accessibilityLabel}
          variant={o.action.variant}
          onPress={() => navigateTo(nav, o.action.route)}
        />
      </View>
    </View>
  );
}

/** 44px pill: dark (Ink, white) or outline (1.5px Ink). 14px 700. */
function PillButton({
  label,
  accessibilityLabel,
  variant,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  variant: 'dark' | 'outline';
  onPress?: () => void;
}) {
  const dark = variant === 'dark';
  return (
    <Tap
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      pressedBackground={dark ? colors.violetDeep : undefined}
      style={[styles.pill, dark ? styles.pillDark : styles.pillOutline]}
    >
      <Text style={[styles.pillText, dark ? styles.pillTextDark : null]}>
        {label}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  main: { paddingTop: 12, paddingHorizontal: 20 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    padding: 16,
  },

  /* This week */
  weekHead: {
    height: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekTarget: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink3,
    fontVariant: ['tabular-nums'],
  },
  chart: { marginTop: 16, height: 136 },
  targetLine: {
    position: 'absolute',
    left: 0,
    right: 44,
    bottom: 96,
    height: 1.5,
  },
  targetLabel: {
    position: 'absolute',
    right: 0,
    bottom: 89,
    ...ff('mono', 600),
    fontSize: 12,
    lineHeight: 14,
    color: colors.ink2,
    fontVariant: ['tabular-nums'],
  },
  bars: {
    position: 'absolute',
    left: 0,
    right: 44,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
  },
  /* 28px column; labels are wider, so they centre and overflow like CSS. */
  barCol: { width: 28, alignItems: 'center' },
  barLabel: {
    width: 56,
    marginBottom: 4,
    textAlign: 'center',
    ...ff('body', 700),
    fontSize: 12,
    lineHeight: 16,
    color: colors.violetDeep,
    fontVariant: ['tabular-nums'],
  },
  bar: {
    width: 20,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  barEaten: { backgroundColor: colors.violet },
  barToday: { backgroundColor: colors.violetMist },
  days: {
    marginTop: 8,
    marginRight: 44,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  day: {
    width: 40,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink3,
  },
  dayToday: { ...ff('body', 600), color: colors.ink },
  avg: {
    marginTop: 14,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink2,
    fontVariant: ['tabular-nums'],
  },
  avgStrong: { ...ff('body', 700), color: colors.ink },
  legend: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 6,
    columnGap: 14,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontSize: 12, lineHeight: 16, color: colors.ink3 },
  swatchEaten: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: colors.violet,
  },
  swatchToday: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: colors.violetMist,
  },

  /* Tabs + list */
  tabs: { marginTop: 28 },
  list: { marginTop: 16, gap: 12 },

  /* Order card */
  order: { paddingBottom: 12 },
  orderHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  orderTitle: { ...ff('body', 600), fontSize: 15, lineHeight: 20 },
  orderMeta: { marginTop: 2, fontSize: 12, lineHeight: 16, color: colors.ink3 },
  badgeText: { ...ff('body', 600), fontSize: 12, lineHeight: 16 },
  badgeTextLeaf: { color: colors.leaf },
  items: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 4,
    columnGap: 12,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemText: { fontSize: 13, lineHeight: 18, color: colors.ink2 },
  foot: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  kcal: {
    ...ff('display', 800),
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: em(-0.01, 20),
    color: colors.violetDeep,
  },
  kcalUnit: { ...ff('display', 700), fontSize: 12, letterSpacing: 0 },
  protein: {
    ...ff('body', 700),
    fontSize: 13,
    lineHeight: 18,
    color: colors.proteinBlue,
  },
  price: { ...type.price, fontVariant: ['tabular-nums'] },
  pill: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pillDark: { backgroundColor: colors.ink },
  pillOutline: {
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
  pillText: { ...ff('body', 700), fontSize: 14, color: colors.ink },
  pillTextDark: { color: '#FFFFFF' },
});
