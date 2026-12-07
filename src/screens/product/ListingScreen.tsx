import { useCallback, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { BottomNav, Icon, Screen, ScreenHeader, Text } from '../../components';
import { useNav } from '../../navigation/types';
import { plural, type Product } from '../../state/cart';
import { useShop } from '../../state/catalog';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import {
  DietChip,
  MenuNotice,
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

/** Search looks in the name, menu section, brand and kitchen. */
const matches = (p: Product, q: string) =>
  [p.name, p.category, p.brand, p.kitchen].some(
    t => !!t && t.toLowerCase().includes(q),
  );

/** 2.3 Listing · Calorie shelves — design file: Product-Listing.dc.html */
export default function ListingScreen() {
  const nav = useNav();
  // Everything on the menu for the user's diet (meals and groceries).
  const { products } = useShop();
  const [query, setQuery] = useState('');
  const [shelf, setShelf] = useState<Shelf | null>(null);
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
    products.filter(
      p => (shelf === null || inShelf(p.kcal, shelf)) && (!q || matches(p, q)),
    ),
    sort,
  );

  return (
    <Screen
      header={
        // The title and the search field stay put while the results scroll.
        <View style={styles.top}>
          <ScreenHeader
            title="Calorie shelves"
            subtitle={plural(results.length, 'pick', 'picks')}
            onBack={() => nav.navigate('Home')}
            right={<DietChip />}
            style={styles.header}
          />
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
        </View>
      }
      floating={<ShopCartBar />}
      bottomNav={<BottomNav active="search" />}
    >
      {/* Calorie shelves + one sort */}
      <ShelfGrid
        columns={3}
        selected={shelf}
        onPress={key => {
          if (key !== 'protein') {
            // Tapping the shelf that's on shows every calorie count again.
            setShelf(on => (on === key ? null : key));
          }
        }}
        style={styles.shelves}
      />
      <SortRow value={sort} onChange={setSort} style={styles.sort} />

      {/* Results */}
      {!products.length ? (
        <MenuNotice />
      ) : results.length ? (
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
  top: { paddingBottom: 12, backgroundColor: colors.paper },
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
  shelves: { marginTop: 4 },
  sort: { marginTop: 4 },

  /* results */
  list: { marginTop: 12, paddingHorizontal: 20, gap: 12 },
  noMatch: { ...type.small, marginTop: 24, paddingHorizontal: 20, textAlign: 'center' },
});
