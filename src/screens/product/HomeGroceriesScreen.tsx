import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { images } from '../../assets/images';
import {
  Badge,
  BottomNav,
  Icon,
  Screen,
  SectionHeader,
  Tap,
  Text,
} from '../../components';
import { useNav } from '../../navigation/types';
import { useShop } from '../../state/catalog';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em } from '../../theme/type';
import {
  HomeHeader,
  MenuNotice,
  ProductPhoto,
  ProductRow,
  SearchBarLink,
  ShelfEmpty,
  ShelfGrid,
  ShopCartBar,
  ShopSegmented,
  SortRow,
  inShelf,
  openListing,
  productCard,
  sortProducts,
  type Photo,
  type Shelf,
  type SortKey,
} from './parts';


/** 2.2 Home · Groceries — design file: Product-HomeGroceries.dc.html */
export default function HomeGroceriesScreen() {
  const nav = useNav();
  // Groceries for the user's diet; pack sizes of one product show once.
  const { groceries } = useShop();
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [sort, setSort] = useState<SortKey>('kcal');
  const items = sortProducts(
    groceries.filter(p => shelf === null || inShelf(p.kcal, shelf)),
    sort,
  );

  return (
    <Screen floating={<ShopCartBar />} bottomNav={<BottomNav active="home" />}>
      <HomeHeader />
      <SearchBarLink />
      <ShopSegmented active="groceries" />
      <RulesRow />

      {/* Shop by need */}
      <View style={styles.section}>
        <SectionHeader
          title="Shop by need"
          action="See all"
          onAction={() => nav.navigate('Listing')}
        />
        <View style={styles.grid}>
          {NEED_ROWS.map(row => (
            <View key={row[0].name} style={styles.gridRow}>
              {row.map(n => (
                <NeedTile key={n.name} {...n} />
              ))}
            </View>
          ))}
        </View>
      </View>

      {/* Calorie shelves + sort */}
      <View style={styles.section}>
        <SectionHeader
          title="Calorie shelves"
          action="See all"
          onAction={() => openListing(nav, { shelf, sort })}
        />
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
        {!groceries.length ? (
          <MenuNotice kind="grocery" />
        ) : items.length ? (
          <View style={styles.list}>
            {items.map(p => (
              <ProductRow key={p.id} {...productCard(p.id)} />
            ))}
          </View>
        ) : shelf ? (
          <ShelfEmpty shelf={shelf} onShelf={setShelf} />
        ) : null}
      </View>
    </Screen>
  );
}

/* ───────────── Rules we swear by (07.8 · one 60px row) ───────────── */

function RulesRow() {
  const nav = useNav();
  return (
    <Tap
      accessibilityRole="link"
      accessibilityLabel="Rules we swear by, 12 rules"
      onPress={() => nav.navigate('ProductStates')}
      style={styles.rules}
    >
      <View style={styles.rulesIcon}>
        <Icon name="shieldCheck" size={20} color={colors.violetDeep} />
      </View>
      <Text style={styles.rulesTitle} numberOfLines={1}>
        Rules we swear by
      </Text>
      <Badge label="12 rules" tone="lilac" style={styles.rulesBadge} />
      <Icon name="chevronRight" size={20} color={colors.ink3} />
    </Tap>
  );
}

/* ───────────── Shop-by-need tile ───────────── */

type Need = { photo: Photo; name: string };

function NeedTile({ photo, name }: Need) {
  const nav = useNav();
  return (
    <Tap
      accessibilityRole="link"
      onPress={() => nav.navigate('Listing')}
      style={styles.tile}
    >
      <ProductPhoto photo={photo} width="100%" height={76} label="[photo]" />
      <View style={styles.tileBody}>
        <Text style={styles.tileName}>{name}</Text>
      </View>
    </Tap>
  );
}

/* ───────────── Data (as drawn) ───────────── */

const NEED_ROWS: Need[][] = [
  [
    { photo: images.eggsCarton, name: 'Dairy & eggs' },
    { photo: images.blueberriesPunnet, name: 'Fruits' },
    { photo: images.muesliBowlHero, name: 'Breakfast cereals' },
  ],
  [
    { photo: 'warm', name: 'Millets & atta' },
    { photo: 'green', name: 'Clean snacks' },
    { photo: 'warm', name: 'Oils & ghee' },
  ],
];

const styles = StyleSheet.create({
  section: { marginTop: 28 },

  /* rules row */
  rules: {
    marginTop: 16,
    marginHorizontal: 20,
    height: 60,
    paddingLeft: 10,
    paddingRight: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rulesIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rulesTitle: { flex: 1, minWidth: 0, ...ff('body', 600), fontSize: 15, lineHeight: 20 },
  rulesBadge: { paddingHorizontal: 8, alignSelf: 'center' },

  /* shop by need */
  grid: { marginTop: 12, paddingHorizontal: 20, gap: 12 },
  gridRow: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    overflow: 'hidden',
  },
  tileBody: {
    flexGrow: 1,
    paddingTop: 10,
    paddingRight: 8,
    paddingBottom: 12,
    paddingLeft: 10,
  },
  tileName: {
    ...ff('body', 600),
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: em(-0.01, 13),
  },

  /* shelves, sort, list */
  shelves: { marginTop: 8 },
  sort: { marginTop: 4 },
  list: { marginTop: 12, paddingHorizontal: 20, gap: 12 },
});
