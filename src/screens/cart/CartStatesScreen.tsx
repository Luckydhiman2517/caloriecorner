import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { images } from '../../assets/images';
import {
  Button,
  Icon,
  Screen,
  ScreenHeader,
  Span,
  Tap,
  Text,
  Toast,
} from '../../components';
import { useNav } from '../../navigation/types';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import {
  CartItemRow,
  DeliveryCard,
  EmptyCart,
  HANDLE,
  ItemName,
  KcalRow,
  Link,
  Pill,
  SectionTitle,
  Thumb,
  ui,
  type CartItem,
} from './parts';

const OMELETTE: CartItem = {
  id: 'omelette',
  name: 'Egg white veggie omelette',
  diet: 'egg',
  image: images.eggsThumb,
  photoLabel: 'Egg white veggie omelette',
  usp: 'Low fat',
  kcal: 260,
  protein: '24 g protein',
  price: '₹179',
};

/** 3.4 Cart states — design file: Cart-States.dc.html */
export default function CartStatesScreen() {
  const nav = useNav();
  const [qty, setQty] = useState(1);

  return (
    <Screen
      header={<ScreenHeader />}
      contentStyle={styles.board}
      bottomGap={20}
    >
      <View>
        <Text style={type.eyebrow}>STATES · CART</Text>
        <Text style={[type.h2, styles.mt6]} accessibilityRole="header">
          Errors, undo & empty states
        </Text>
      </View>

      {/* Cart · item removed */}
      <View style={styles.section}>
        <Text style={[ui.eyebrowMuted, styles.label]}>CART · ITEM REMOVED</Text>
        <SectionTitle title="Meals" />
        <View style={ui.card}>
          <CartItemRow
            item={OMELETTE}
            qty={qty}
            onQty={q => setQty(Math.max(1, q))}
            first
          />
        </View>
        <Toast
          message={
            <>
              Removed Paneer tikka millet bowl · −420 kcal ·{' '}
              <Span style={styles.toastProtein}>−28 g protein</Span>
            </>
          }
          action="Undo"
          style={styles.toast}
        />
      </View>

      {/* Cart · sold out */}
      <View style={styles.section}>
        <Text style={[ui.eyebrowMuted, styles.label]}>CART · SOLD OUT</Text>
        <View style={[ui.card, ui.cardPad]}>
          <View style={[styles.soldItem, styles.faded]}>
            <Thumb
              label="Paneer tikka millet bowl, photo coming soon"
              size={72}
              radius={14}
            />
            <View style={ui.flex}>
              <ItemName name="Paneer tikka millet bowl" diet="veg" header />
              <KcalRow
                kcal={420}
                protein="28 g protein"
                price="₹249"
                style={styles.mt8}
              />
            </View>
          </View>
          <View style={styles.soldActions}>
            <Pill label="Sold out today" bg={colors.lilac} fg={colors.ink2} />
            <Tap
              accessibilityLabel="Remove Paneer tikka millet bowl"
              hitSlop={{ left: 8, right: 8 }}
              style={styles.remove}
            >
              <Icon name="trash" size={20} color={colors.ink} />
              <Text style={styles.removeText}>Remove</Text>
            </Tap>
          </View>
          <Tap
            accessibilityLabel="Swap Paneer tikka millet bowl for Light dal khichdi, 310 kcal, 12 g protein"
            style={styles.swap}
          >
            <Text style={styles.swapText} numberOfLines={1}>
              Swap: Light dal khichdi
            </Text>
            <View style={styles.swapFacts}>
              <Text style={[styles.swapText, styles.swapKcal]}>310 kcal</Text>
              <Text style={ui.protein}>12 g protein</Text>
            </View>
          </Tap>
        </View>
      </View>

      {/* Address · out of zone (info banner, Violet Mist) */}
      <View style={styles.section}>
        <Text style={[ui.eyebrowMuted, styles.label]}>
          ADDRESS · OUT OF ZONE
        </Text>
        <DeliveryCard
          title="Delivering to Work"
          address="4th floor, 80 Feet Road, Koramangala"
        >
          <View accessibilityLiveRegion="polite" style={styles.banner}>
            <Icon name="alertCircle" size={20} color={colors.violetDeep} />
            <View style={ui.flex}>
              <Text style={styles.bannerTitle}>
                1 item can’t be delivered to Work
              </Text>
              <View style={styles.bannerActions}>
                <Link
                  label="Change address"
                  textStyle={styles.underline}
                  onPress={() => nav.navigate('Location')}
                />
                <Text
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                  style={styles.bannerDot}
                >
                  ·
                </Text>
                <Tap hitSlop={{ left: 8, right: 8 }} style={styles.bannerBtn}>
                  <Text style={[type.link, styles.underline]}>
                    Remove 1 item
                  </Text>
                </Tap>
              </View>
            </View>
          </View>
        </DeliveryCard>
      </View>

      {/* Payment failed · repeat customer (07.18): food keeps cooking, no red */}
      <View style={styles.section}>
        <Text style={[ui.eyebrowMuted, styles.label]}>
          PAYMENT FAILED · REPEAT CUSTOMER
        </Text>
        <SheetFrame>
          <View style={styles.payHead}>
            <View style={[styles.payIcon, styles.payIconLime]}>
              <Icon
                name="bowlHot"
                size={24}
                color={colors.ink}
                strokeWidth={1.8}
              />
            </View>
            <View
              accessible
              accessibilityRole="timer"
              accessibilityLabel="9 minutes 58 seconds left to pay"
              style={styles.timer}
            >
              <Icon name="timer" size={16} color={colors.lime} />
              <Text style={styles.timerText}>
                <Span style={styles.timerNum}>09:58</Span> left
              </Text>
            </View>
          </View>
          <Text style={[styles.hungry, styles.mt16]} accessibilityRole="header">
            We won’t keep you hungry!
          </Text>
          <Text style={[type.body, styles.mt8]}>
            Your order’s being prepared, just complete the payment in the next
            10 minutes.
          </Text>
          <Button
            label="Pay ₹673 now"
            textStyle={ui.tabular}
            style={styles.mt24}
          />
          <Button
            variant="secondary"
            label="Pay another way"
            style={styles.mt12}
          />
          <Text style={[ui.meta12, styles.mt12, styles.center]}>
            Not paid in 10 min? We’ll cancel the order. Nothing is charged.
          </Text>
        </SheetFrame>
      </View>

      {/* Payment failed · new customer */}
      <View style={styles.section}>
        <Text style={[ui.eyebrowMuted, styles.label]}>
          PAYMENT FAILED · NEW CUSTOMER
        </Text>
        <SheetFrame>
          <View style={[styles.payIcon, styles.payIconLilac]}>
            <Icon name="card" size={24} color={colors.ink2} />
          </View>
          <Text style={[type.h2, styles.mt16]} accessibilityRole="header">
            Payment didn’t go through
          </Text>
          <Text style={[type.body, styles.mt8]}>₹673 wasn’t charged.</Text>
          <Button label="Try again" style={styles.mt24} />
          <Button
            variant="secondary"
            label="Pay another way"
            style={styles.mt12}
          />
        </SheetFrame>
      </View>

      {/* Cart · empty */}
      <View style={styles.section}>
        <Text style={[ui.eyebrowMuted, styles.label]}>CART · EMPTY</Text>
        <EmptyCart />
      </View>
    </Screen>
  );
}

/** Scrim + bottom sheet (r24 top, grab handle) drawn inline on the board. */
function SheetFrame({ children }: { children: ReactNode }) {
  return (
    <View style={styles.scrim}>
      <View accessibilityViewIsModal style={styles.sheet}>
        <View style={styles.handle} />
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { paddingTop: 20, paddingHorizontal: 20 },
  section: { marginTop: 32 },
  label: { marginBottom: 12 },
  mt6: { marginTop: 6 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  mt16: { marginTop: 16 },
  mt24: { marginTop: 24 },
  center: { textAlign: 'center' },

  /* The board draws this toast flat (no elevation). */
  toast: { marginTop: 12, boxShadow: [] },
  toastProtein: { ...ff('body', 600), color: '#FFFFFF' },

  soldItem: { flexDirection: 'row', gap: 12 },
  faded: { opacity: 0.5 },
  soldActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 12,
  },
  remove: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  removeText: {
    ...ff('body', 600),
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  swap: {
    height: 52,
    marginTop: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapText: {
    ...ff('body', 600),
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  swapFacts: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  swapKcal: { ...ff('body', 700), color: colors.violetDeep },

  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.violetMist,
  },
  bannerTitle: {
    ...ff('body', 600),
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  bannerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 2,
  },
  bannerDot: { fontSize: 14, lineHeight: 20, color: colors.ink },
  bannerBtn: { minHeight: 44, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },

  scrim: {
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
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    marginBottom: 20,
    borderRadius: 999,
    backgroundColor: HANDLE,
  },
  payHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  payIcon: {
    width: 48,
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /* Lime as a fill behind Ink (allowed). */
  payIconLime: { backgroundColor: colors.lime },
  payIconLilac: { backgroundColor: colors.lilac },
  /* 07.18 timer: Ink pill, Lime numerals. */
  timer: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timerText: {
    ...ff('body', 600),
    fontSize: 13,
    lineHeight: 16,
    color: '#FFFFFF',
  },
  timerNum: {
    ...ff('mono', 600),
    fontSize: 14,
    color: colors.lime,
    fontVariant: ['tabular-nums'],
  },
  hungry: {
    ...ff('display', 800),
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: em(-0.02, 24),
    color: colors.ink,
  },
});
