import { Fragment, useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Badge,
  Divider,
  IconCircleButton,
  Screen,
  ScreenHeader,
  Text,
} from '../../components';
import { useNav } from '../../navigation/types';
import { plural, type Product } from '../../state/cart';
import { useShop } from '../../state/catalog';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import {
  DietChip,
  DishRow,
  MenuNotice,
  PillChip,
  ShopCartBar,
  SortControl,
  productCard,
  sortProducts,
  takeMenuIntent,
  type MenuCategory,
  type SortKey,
} from './parts';

type Category = { key: MenuCategory; label: string; dishes: Product[] };

/** Meals without a category in the shop. */
const OTHER = 'More meals';

/** Menu sections: the shop's categories A–Z, uncategorised meals last. */
function categoriesOf(meals: Product[]): Category[] {
  const groups = new Map<string, Product[]>();
  for (const m of meals) {
    const key = m.category ?? OTHER;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === OTHER ? 1 : b === OTHER ? -1 : a.localeCompare(b)))
    .map(([key, list]) => ({ key, label: key, dishes: list }));
}

/** The menu's promise badge, drawn only while every dish is under it. */
const PROMISE_KCAL = 550;

/** 2.4 Meals menu — design file: Product-Menu.dc.html */
export default function MenuScreen() {
  const nav = useNav();
  const { meals } = useShop();
  const categories = useMemo(() => categoriesOf(meals), [meals]);
  const [picked, setActive] = useState<MenuCategory | null>(null);
  const [sort, setSort] = useState<SortKey>('kcal');
  const active =
    picked && categories.some(c => c.key === picked) ? picked : categories[0]?.key;
  const underPromise =
    meals.length > 0 && meals.every(m => m.kcal != null && m.kcal < PROMISE_KCAL);

  // Home's "Browse meals" rows open the menu on their category.
  useFocusEffect(
    useCallback(() => {
      const category = takeMenuIntent();
      if (category) {
        setActive(category);
      }
    }, []),
  );

  // The picked category comes first, then the rest in chip order.
  const sections = [
    ...categories.filter(c => c.key === active),
    ...categories.filter(c => c.key !== active),
  ].filter(c => c.dishes.length);

  return (
    <Screen
      header={
        <ScreenHeader
          onBack={() => nav.navigate('Home')}
          right={
            <IconCircleButton
              icon="search"
              size={20}
              accessibilityLabel="Search meals"
              onPress={() => nav.navigate('Listing')}
            />
          }
        />
      }
      floating={<ShopCartBar last />}
    >
      {/* Title + promise */}
      <View style={styles.titleBlock}>
        <Text style={styles.title} accessibilityRole="header">
          Meals
        </Text>
        {underPromise ? (
          <Badge
            label={`Every dish under ${PROMISE_KCAL} kcal`}
            tone="usp"
            style={styles.promise}
          />
        ) : null}
      </View>

      {/* Categories */}
      <ScrollView
        horizontal
        accessibilityLabel="Meal categories"
        showsHorizontalScrollIndicator={false}
        style={styles.categories}
        contentContainerStyle={styles.categoryRow}
      >
        {categories.map(c => {
          const on = c.key === active;
          return (
            <PillChip
              key={c.key}
              label={c.label}
              tone={on ? 'on' : 'off'}
              textStyle={styles.categoryText}
              accessibilityState={{ selected: on }}
              onPress={() => setActive(c.key)}
            />
          );
        })}
      </ScrollView>

      {/* Diet + sort */}
      <View style={styles.controls}>
        <DietChip tinted={false} />
        <SortControl value={sort} onChange={setSort} />
      </View>

      <MenuNotice kind="meal" />
      {sections.map((c, i) => (
        <MenuSection
          key={c.key}
          title={c.label}
          dishes={sortProducts(c.dishes, sort)}
          style={i === 0 ? styles.first : styles.next}
        />
      ))}
    </Screen>
  );
}

/* ───────────── Menu section ───────────── */

function MenuSection({
  title,
  dishes: list,
  style,
}: {
  title: string;
  dishes: Product[];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.section, style]}>
      <View style={styles.sectionHead}>
        <Text style={type.h3} accessibilityRole="header">
          {title}
        </Text>
        <Text style={type.small}>{plural(list.length, 'dish', 'dishes')}</Text>
      </View>
      <View style={styles.card}>
        {list.map((d, i) => (
          <Fragment key={d.id}>
            {i > 0 ? <Divider inset={16} /> : null}
            <DishRow {...productCard(d.id)} />
          </Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  /* title */
  titleBlock: { paddingTop: 8, paddingHorizontal: 20, alignItems: 'flex-start' },
  title: {
    ...ff('display', 800),
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: em(-0.02, 28),
    color: colors.ink,
  },
  promise: { marginTop: 8 },

  /* categories */
  categories: { marginTop: 12, flexGrow: 0 },
  categoryRow: { paddingHorizontal: 20, gap: 8 },
  categoryText: ff('body', 600),

  /* controls */
  controls: {
    marginTop: 4,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  /* menu sections */
  section: { paddingHorizontal: 20 },
  first: { marginTop: 20 },
  next: { marginTop: 28 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  card: {
    marginTop: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    overflow: 'hidden',
  },
});
