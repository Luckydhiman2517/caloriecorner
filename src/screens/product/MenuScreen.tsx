import { Fragment, useCallback, useState } from 'react';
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
import { plural, productById, type Product, type ProductId } from '../../state/cart';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import {
  DietChip,
  DishRow,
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

const dishes = (ids: ProductId[]) =>
  ids.map(id => productById(id)).filter((p): p is Product => !!p);

const CATEGORIES: Category[] = [
  { key: 'breakfast', label: 'Breakfast', dishes: dishes(['upma', 'pancakes']) },
  { key: 'bowls', label: 'Bowls', dishes: dishes(['berryBowl', 'hummusBowl', 'paneer']) },
  { key: 'wraps', label: 'Wraps', dishes: dishes(['eggWrap']) },
  { key: 'snacks', label: 'Snacks', dishes: dishes(['chaat']) },
];

/** 2.4 Meals menu — design file: Product-Menu.dc.html */
export default function MenuScreen() {
  const nav = useNav();
  const [active, setActive] = useState<MenuCategory>('bowls');
  const [sort, setSort] = useState<SortKey>('kcal');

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
    ...CATEGORIES.filter(c => c.key === active),
    ...CATEGORIES.filter(c => c.key !== active),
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
        <Badge label="Every dish under 550 kcal" tone="usp" style={styles.promise} />
      </View>

      {/* Categories */}
      <ScrollView
        horizontal
        accessibilityLabel="Meal categories"
        showsHorizontalScrollIndicator={false}
        style={styles.categories}
        contentContainerStyle={styles.categoryRow}
      >
        {CATEGORIES.map(c => {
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
