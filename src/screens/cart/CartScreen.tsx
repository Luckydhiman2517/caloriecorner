import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AddButton,
  BottomBar,
  Button,
  Divider,
  Icon,
  Screen,
  ScreenHeader,
  Span,
  Tap,
  Text,
} from '../../components';
import { useNav } from '../../navigation/types';
import {
  addressLabel,
  addressLine,
  useDefaultAddress,
} from '../../state/addresses';
import { lightest, useShop } from '../../state/catalog';
import {
  DELIVERY_FEE,
  groupDigits,
  inr,
  plural,
  useCart,
  type CartLine,
} from '../../state/cart';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em, type } from '../../theme/type';
import { CouponSheet } from './CouponSheet';
import {
  CartItemRow,
  DaySummary,
  DeliveryCard,
  EmptyCart,
  ItemName,
  KcalStack,
  SectionTitle,
  Thumb,
  UspChip,
  cartSummary,
  proteinText,
  toCartItem,
  ui,
} from './parts';

/** 3.1 Cart — design file: Cart-Cart.dc.html */
export default function CartScreen() {
  const nav = useNav();
  const cart = useCart();
  const [couponsOpen, setCouponsOpen] = useState(false);
  // The address the order will go to (Checkout uses the same one).
  const address = useDefaultAddress();

  const couponOn = !!cart.coupon && cart.couponShortfall === 0;
  const saving = cart.discount + (DELIVERY_FEE - cart.delivery);
  const swapLine = cart.meals.find(l => l.product.light);
  // "Add more": the lightest meal and the lightest grocery not in the cart.
  const shop = useShop();
  const notInCart = (p: { id: string }) => cart.qtyOf(p.id) === 0;
  const addOns = [
    ...lightest(shop.meals.filter(notInCart), 1),
    ...lightest(shop.groceries.filter(notInCart), 1),
  ];

  if (!cart.items) {
    return (
      <Screen
        header={
          <ScreenHeader
            title="Your cart"
            subtitle="Nothing added yet"
            onBack={() => nav.navigate('Home')}
          />
        }
        contentStyle={styles.main}
      >
        <EmptyCart onAdd={cart.add} />
      </Screen>
    );
  }

  return (
    <Screen
      header={
        <ScreenHeader
          title="Your cart"
          subtitle={cartSummary(cart)}
          onBack={() => nav.navigate('Home')}
        />
      }
      contentStyle={styles.main}
      bottomGap={20}
      footer={
        <BottomBar style={styles.payBar}>
          <View
            accessible
            accessibilityLabel={`${groupDigits(cart.mealKcal)} kcal, ${
              cart.protein
            } g protein, ${inr(cart.toPay)} to pay for ${plural(
              cart.items,
              'item',
              'items',
            )}`}
          >
            <View style={styles.payKcal}>
              <Text style={styles.payKcalNum} numberOfLines={1}>
                {groupDigits(cart.mealKcal)}
              </Text>
              <Text style={styles.payKcalUnit} numberOfLines={1}>
                kcal
              </Text>
              {cart.mealUnits ? (
                <Text style={[ui.protein, styles.payProtein]} numberOfLines={1}>
                  {cart.protein} g protein
                </Text>
              ) : null}
            </View>
            <Text style={[ui.price, styles.mt2]}>
              {inr(cart.toPay)} · {plural(cart.items, 'item', 'items')}
            </Text>
          </View>
          <Button style={ui.flex} onPress={() => nav.navigate('Checkout')}>
            <Text style={styles.payCta}>Proceed to pay</Text>
            <Icon name="chevronRight" size={20} color="#FFFFFF" />
          </Button>
        </BottomBar>
      }
    >
      {/* Delivery details */}
      <DeliveryCard
        accessibilityLabel="Delivery details"
        title={
          address
            ? address.label === 'other'
              ? 'Delivering to'
              : `Delivering to ${addressLabel(address)}`
            : 'Delivery address'
        }
        address={
          address
            ? [address.flat, addressLine(address)].filter(Boolean).join(', ')
            : address === undefined
            ? 'Finding your address…'
            : 'Add where we should deliver'
        }
      >
        <Divider style={styles.divider} />
        <View style={styles.etaRow}>
          <Icon name="clock" size={20} color={colors.ink2} />
          <Text style={[styles.eta, ui.tabular]}>25–30 min</Text>
          <Text style={[ui.meta13, styles.shrink]}>· one delivery</Text>
        </View>
      </DeliveryCard>

      {/* This order + your day (07.4 day ring) */}
      <DaySummary title="This order + your day" />

      {/* Meals + groceries */}
      <View>
        {cart.meals.length ? (
          <>
            <SectionTitle title="Meals" />
            <View style={ui.card}>
              {cart.meals.map((l, i) => (
                <CartItemRow
                  key={l.product.id}
                  item={toCartItem(l)}
                  qty={l.qty}
                  onQty={q => cart.setQty(l.product.id, q)}
                  first={i === 0}
                />
              ))}
            </View>
          </>
        ) : null}

        {cart.groceries.length ? (
          <>
            <Text
              style={[
                type.h3,
                styles.groceriesTitle,
                cart.meals.length ? null : styles.groceriesFirst,
              ]}
              accessibilityRole="header"
            >
              Groceries
            </Text>
            <View style={ui.card}>
              {cart.groceries.map((l, i) => (
                <CartItemRow
                  key={l.product.id}
                  item={toCartItem(l)}
                  qty={l.qty}
                  onQty={q => cart.setQty(l.product.id, q)}
                  first={i === 0}
                />
              ))}
            </View>
          </>
        ) : null}
      </View>

      {/* Swap & save */}
      {swapLine?.product.light ? (
        <SwapCard
          line={swapLine}
          onSwap={on => cart.setLight(swapLine.product.id, on)}
        />
      ) : null}

      {/* Add more */}
      {addOns.length ? (
        <View>
          <SectionTitle title="Add more" />
          <View style={styles.grid}>
            {addOns.map(a => {
              return (
                <View key={a.id} style={[ui.card, styles.addOn]}>
                  <View style={styles.addOnTop}>
                    <Thumb
                      image={a.image}
                      label={a.name}
                      size={44}
                      radius={12}
                      placeholderLabel={null}
                    />
                    <AddButton name={a.name} onPress={() => cart.add(a.id)} />
                  </View>
                  <View style={styles.addOnName}>
                    <ItemName
                      name={a.name}
                      diet={a.diet}
                      markTop={2}
                      textStyle={styles.addOnNameText}
                      header
                    />
                  </View>
                  {a.usp ? <UspChip label={a.usp} style={styles.mt6} /> : null}
                  <KcalStack
                    kcal={a.kcal}
                    unit={a.unit}
                    protein={proteinText(a)}
                    price={inr(a.price)}
                    style={styles.addOnPrice}
                  />
                </View>
              );
            })}
            {addOns.length === 1 ? <View style={ui.flex} /> : null}
          </View>
        </View>
      ) : null}

      {/* Coupon + bill */}
      <View style={styles.billSection}>
        <Tap
          onPress={() => setCouponsOpen(true)}
          accessibilityLabel={
            cart.coupon ? `Coupon ${cart.coupon.code}, change` : 'Apply coupon'
          }
          style={[ui.card, styles.coupon]}
        >
          <Icon
            name="tag"
            size={20}
            color={couponOn ? colors.leaf : colors.violetDeep}
          />
          {cart.coupon ? (
            <View style={ui.flex}>
              <Text style={styles.couponText}>{cart.coupon.code} applied</Text>
              <Text style={couponOn ? styles.couponSave : styles.couponShort}>
                {couponOn
                  ? `You save ${inr(saving)}`
                  : `Add ${inr(cart.couponShortfall)} more to use this code`}
              </Text>
            </View>
          ) : (
            <Text style={[styles.couponText, ui.flex]}>Apply coupon</Text>
          )}
          {cart.coupon ? (
            <Tap
              onPress={cart.removeCoupon}
              accessibilityLabel={`Remove coupon ${cart.coupon.code}`}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
            >
              <Text style={styles.remove}>Remove</Text>
            </Tap>
          ) : (
            <Icon name="chevronRight" size={20} color={colors.ink3} />
          )}
        </Tap>
        <View style={[ui.card, ui.cardPad]}>
          <Text style={[type.h3, styles.billTitle]} accessibilityRole="header">
            Bill details
          </Text>
          <View style={styles.bill}>
            <BillRow label="Item total" value={inr(cart.itemTotal)} />
            {cart.discount ? (
              <BillRow
                label={`Coupon · ${cart.coupon?.code}`}
                value={`−${inr(cart.discount)}`}
                good
              />
            ) : null}
            <BillRow
              label="Delivery"
              value={cart.delivery ? inr(cart.delivery) : 'Free'}
              good={!cart.delivery}
            />
            <BillRow label="Platform fee" value={inr(cart.platform)} />
            <BillRow label="GST & charges" value={inr(cart.gst)} />
            <View style={styles.totalRow}>
              <Text style={styles.totalKey}>To pay</Text>
              <Text style={styles.totalValue}>{inr(cart.toPay)}</Text>
            </View>
          </View>
        </View>
      </View>

      <CouponSheet
        visible={couponsOpen}
        onClose={() => setCouponsOpen(false)}
      />
    </Screen>
  );
}

/** 07.11 Bill row: 14/20, Ink-2 label, Ink value, tabular. */
function BillRow({
  label,
  value,
  good = false,
}: {
  label: string;
  value: string;
  good?: boolean;
}) {
  return (
    <View style={styles.billRow}>
      <Text style={[styles.billText, styles.billKey]}>{label}</Text>
      <Text style={[styles.billText, good ? styles.billGood : null]}>
        {value}
      </Text>
    </View>
  );
}

/**
 * "Swap & save" (Violet Mist): offers the Light portion of a meal in the
 * cart — "Light paneer bowl · −90 kcal · −4 g protein · −₹20". Once swapped
 * it turns Leaf Mist ("Swapped") with an Undo.
 */
function SwapCard({
  line,
  onSwap,
}: {
  line: CartLine;
  onSwap: (light: boolean) => void;
}) {
  const p = line.product;
  if (!p.light) {
    return null;
  }
  const kcal = ((p.kcal ?? p.light.kcal) - p.light.kcal) * line.qty;
  const protein = ((p.protein ?? 0) - p.light.protein) * line.qty;
  const price = (p.price - p.light.price) * line.qty;
  const swapped = line.isLight;
  return (
    <View style={[styles.swap, swapped ? styles.swapDone : null]}>
      <View style={ui.flex}>
        <Text
          style={[type.eyebrow, swapped ? styles.swapDoneLabel : null]}
          accessibilityRole="header"
        >
          {swapped ? 'Swapped' : 'Swap & save'}
        </Text>
        <Text style={styles.swapTitle}>
          {`Light ${p.shortName ?? p.name}\n−${kcal} kcal · `}
          <Span style={styles.swapProtein}>{`−${protein} g protein`}</Span>
          {` · −${inr(price)}`}
        </Text>
      </View>
      <Tap
        onPress={() => onSwap(!swapped)}
        accessibilityLabel={
          swapped
            ? `Undo swap, back to Regular ${p.name}`
            : `Swap to Light portion of ${p.name}`
        }
        style={styles.swapBtn}
      >
        <Text style={styles.swapBtnText}>{swapped ? 'Undo' : 'Swap'}</Text>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  main: { paddingTop: 8, paddingHorizontal: 20, gap: 28 },
  mt2: { marginTop: 2 },
  mt6: { marginTop: 6 },
  shrink: { flexShrink: 1 },

  divider: { marginVertical: 12 },
  etaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eta: { ...ff('body', 600), fontSize: 13, lineHeight: 18 },

  groceriesTitle: { marginTop: 24, marginBottom: 12 },
  groceriesFirst: { marginTop: 0 },

  swap: {
    backgroundColor: colors.violetMist,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  swapDone: { backgroundColor: colors.leafMist },
  swapDoneLabel: { color: colors.leaf },
  swapTitle: {
    ...ff('body', 600),
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  swapProtein: { ...ff('body', 700), color: colors.proteinBlue },
  swapBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapBtnText: { ...ff('body', 700), fontSize: 14, color: colors.ink },

  grid: { flexDirection: 'row', gap: 12 },
  addOn: { flex: 1, padding: 12 },
  addOnTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  addOnName: { marginTop: 10 },
  addOnNameText: { fontSize: 13, lineHeight: 18 },
  addOnPrice: { marginTop: 'auto', paddingTop: 8 },

  billSection: { gap: 12 },
  coupon: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  couponText: { ...ff('body', 600), fontSize: 15, color: colors.ink },
  couponSave: {
    ...ff('body', 600),
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.leaf,
  },
  couponShort: {
    ...ff('body', 600),
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.violetDeep,
  },
  remove: { ...ff('body', 700), fontSize: 14, color: colors.violetDeep },
  billTitle: { marginBottom: 14 },
  bill: { gap: 10 },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  billText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  billKey: { color: colors.ink2 },
  billGood: { ...ff('body', 600), color: colors.leaf },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 4,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  totalKey: {
    ...ff('body', 700),
    fontSize: 16,
    lineHeight: 24,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  totalValue: {
    ...ff('display', 700),
    fontSize: 16,
    lineHeight: 24,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },

  payBar: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  payKcal: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  payKcalNum: {
    ...ff('display', 800),
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: em(-0.01, 20),
    color: colors.violetDeep,
  },
  payKcalUnit: {
    ...ff('body', 700),
    fontSize: 12,
    lineHeight: 16,
    color: colors.violetDeep,
  },
  payProtein: { marginLeft: 4 },
  payCta: { ...ff('body', 600), fontSize: 16, color: '#FFFFFF' },
});
