import { useCallback, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { BottomNav, Icon, Screen, ScreenHeader, Text } from '../../components';
import { useNav } from '../../navigation/types';
import { plural, productById, type Product, type ProductId } from '../../state/cart';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import {
  DietChip,
  ProductRow,
  ShelfEmpty,
  ShelfGrid,
  ShopCartBar,
  SortRow,
  inShelf,
  productCard,
  sortProducts,
  takeListingIntent,
  type Shelf,
  type SortKey,
} from './parts';

/**
 * What search and the shelves list, as drawn: the 300–500 shelf holds
 * five picks (the Meals-menu-only bowls and pancakes stay on the menu).
 */
const LISTING_IDS: ProductId[] = [
  'paneer',
  'eggWrap',
  'rajmaBowl',
  'berryBowl',
  'khichdi',
  'omelette',
  'chaat',
  'upma',
  'yogurt',
  'eggs',
  'sprouts',
  'muesli',
  'blueberries',
];

const LISTING = LISTING_IDS.map(id => productById(id)).filter(
  (p): p is Product => !!p,
);

/** 2.3 Listing · Calorie shelves — design file: Product-Listing.dc.html */
export default function ListingScreen() {
  const nav = useNav();
  const [query, setQuery] = useState('');
  const [shelf, setShelf] = useState<Shelf | null>('300-500');
  const [sort, setSort] = useState<SortKey>('protein');

  // Home's shelves (and Groceries' "See all") open Listing on a shelf.
  useFocusEffect(
    useCallback(() => {
      const intent = takeListingIntent();
      if (intent) {
        setShelf(intent.shelf);
        if (intent.sort) {
          setSort(intent.sort);
        }
      }
    }, []),
  );

  const q = query.trim().toLowerCase();
  const results = sortProducts(
    LISTING.filter(
      p =>
        (shelf === null || inShelf(p.kcal, shelf)) &&
        (!q || p.name.toLowerCase().includes(q)),
    ),
    sort,
  );

  return (
    <Screen
      header={
        <ScreenHeader
          title="Calorie shelves"
          subtitle={plural(results.length, 'pick', 'picks')}
          onBack={() => nav.navigate('Home')}
          right={<DietChip />}
          style={styles.header}
        />
      }
      floating={<ShopCartBar />}
      bottomNav={<BottomNav active="search" />}
    >
      {/* Search field */}
      <View style={styles.searchBox}>
        <Icon name="search" size={20} color={colors.ink3} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search meals and groceries"
          placeholderTextColor={colors.ink3}
          accessibilityLabel="Search"
          returnKeyType="search"
          autoCorrect={false}
          style={styles.searchInput}
        />
      </View>

      {/* Calorie shelves + one sort */}
      <ShelfGrid
        columns={3}
        selected={shelf}
        onPress={key => {
          if (key !== 'protein') {
            setShelf(key);
          }
        }}
        style={styles.shelves}
      />
      <SortRow value={sort} onChange={setSort} style={styles.sort} />

      {/* Results */}
      {results.length ? (
        <View style={styles.list}>
          {results.map(p => (
            <ProductRow key={p.id} {...productCard(p.id)} />
          ))}
        </View>
      ) : q ? (
        <Text style={styles.noMatch}>Nothing matches “{query.trim()}” here.</Text>
      ) : shelf ? (
        <ShelfEmpty shelf={shelf} onShelf={setShelf} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: 0 },

  /* search field */
  searchBox: {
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
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 48,
    padding: 0,
    ...ff('body', 400),
    fontSize: 16,
    color: colors.ink,
  },

  /* shelves, sort */
  shelves: { marginTop: 12 },
  sort: { marginTop: 4 },

  /* results */
  list: { marginTop: 12, paddingHorizontal: 20, gap: 12 },
  noMatch: { ...type.small, marginTop: 24, paddingHorizontal: 20, textAlign: 'center' },
});
