import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { errorMessage } from '../../api/errors';
import { cancelOrder, getOrder, type Order } from '../../api/orders';
import {
  BottomBar,
  Button,
  Icon,
  IconCircleButton,
  Screen,
  ScreenHeader,
  Span,
  Tap,
  Text,
  type IconName,
} from '../../components';
import { useNav, useParams } from '../../navigation/types';
import { dayNumbers, inr, plural, useCart } from '../../state/cart';
import { useGoal } from '../../state/goal';
import { productById } from '../../state/products';
import { FormError } from '../onboarding/FormError';
import { colors, shadows } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import {
  DaySummary,
  OrderItemRow,
  Pill,
  SectionTitle,
  SuccessPill,
  mealsSummary,
  ui,
  useOrderLines,
  type OrderLine,
} from './parts';

type StepState = 'done' | 'current' | 'next';

type Step = {
  title: string;
  time: string;
  icon: IconName;
  state: StepState;
};

const STEPS: Step[] = [
  { title: 'Order confirmed', time: '7:42 PM', icon: 'check', state: 'done' },
  { title: 'Being prepared', time: 'Now', icon: 'flame', state: 'current' },
  {
    title: 'Out for delivery',
    time: '~7:56 PM',
    icon: 'scooter',
    state: 'next',
  },
  { title: 'Delivered', time: '~8:04 PM', icon: 'home', state: 'next' },
];

/** Free-cancellation window left when the board was drawn (0:48). */
const CANCEL_SECONDS = 48;

/**
 * 3.3 Order tracking — design file: Cart-Tracking.dc.html
 *
 * Opened with an order id (after Place order), it shows that order from the
 * server. Without one it shows the design board.
 */
export default function TrackingScreen() {
  const params = useParams<'Tracking'>();
  return params?.orderId ? (
    <PlacedOrderTracking orderId={params.orderId} initial={params.order} />
  ) : (
    <DesignTracking />
  );
}

/** "7:42 PM" in the phone's time zone. */
function clock(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
}

const mmss = (secs: number) =>
  `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

/** An order item as a row of "Your items" (same look as the cart's rows). */
function itemLine(it: Order['items'][number], i: number): OrderLine {
  const meal = it.kind === 'meal';
  return {
    key: `${it.productId}-${i}`,
    name: it.name,
    diet: it.diet,
    meta: `Qty ${it.quantity}`,
    notCounted: !meal,
    // Meals count toward today; groceries show kcal per their basis.
    kcal: it.kcal == null ? null : meal ? it.quantity * it.kcal : it.kcal,
    unit: productById(it.productId)?.unit,
    protein:
      it.protein == null
        ? undefined
        : `${meal ? it.quantity * it.protein : it.protein} g protein`,
    price: inr(it.lineTotal),
  };
}

/** A placed order: number, amount due on delivery, free cancellation, items. */
function PlacedOrderTracking({
  orderId,
  initial,
}: {
  orderId: string;
  initial?: Order;
}) {
  const nav = useNav();
  const goal = useGoal();
  const [order, setOrderState] = useState<Order | undefined>(initial);
  // When free cancellation ends on this phone's clock: the server's seconds
  // left, counted from when its answer arrived (phone clocks can be off).
  const [cancelEndsAt, setCancelEndsAt] = useState(() =>
    initial ? Date.now() + initial.cancelSecondsLeft * 1000 : 0,
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const setOrder = useCallback((o: Order) => {
    const t = Date.now();
    setOrderState(o);
    setCancelEndsAt(t + o.cancelSecondsLeft * 1000);
    setNow(t);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      getOrder(orderId, { silent: true }).then(
        r => {
          if (live) {
            setOrder(r.order);
            setLoadError(null);
          }
        },
        e => {
          if (live) {
            setLoadError(errorMessage(e));
          }
        },
      );
      return () => {
        live = false;
      };
    }, [orderId, setOrder]),
  );

  const secsLeft = Math.max(0, Math.ceil((cancelEndsAt - now) / 1000));
  const canCancel =
    !!order && order.status === 'placed' && order.canCancel && secsLeft > 0;

  useEffect(() => {
    if (!canCancel) {
      return;
    }
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [canCancel]);

  const backHome = (
    <BottomBar background={colors.paper} border={false}>
      <Button
        variant="secondary"
        label="Back to home"
        onPress={() => nav.reset({ index: 0, routes: [{ name: 'Home' }] })}
      />
    </BottomBar>
  );

  if (!order) {
    return (
      <Screen
        header={<ScreenHeader back={false} title="Your order" />}
        contentStyle={styles.main}
        footer={backHome}
      >
        {loadError ? (
          <FormError message={loadError} />
        ) : (
          <Text style={type.body}>Loading your order…</Text>
        )}
      </Screen>
    );
  }

  const cancel = () => {
    if (cancelling) {
      return;
    }
    setCancelling(true);
    setCancelError(null);
    cancelOrder(order.id)
      .then(
        r => setOrder(r.order),
        e => {
          setCancelError(errorMessage(e));
          // The window may have closed on the server's clock: show its state.
          getOrder(order.id, { silent: true }).then(
            r => setOrder(r.order),
            () => {},
          );
        },
      )
      .finally(() => setCancelling(false));
  };

  const cancelled = order.status === 'cancelled';
  const units = order.items.reduce((t, i) => t + i.quantity, 0);
  const meals = order.items.filter(i => i.kind === 'meal');
  const sum = (f: (i: Order['items'][number]) => number) =>
    meals.reduce((t, i) => t + f(i), 0);
  const mealUnits = sum(i => i.quantity);
  const mealKcal = sum(i => (i.kcal ?? 0) * i.quantity);
  const protein = sum(i => (i.protein ?? 0) * i.quantity);
  const windowSecs = Math.round(
    (Date.parse(order.cancellableUntil) - Date.parse(order.placedAt)) / 1000,
  );
  const to = order.deliverTo;
  const where = [to.flat, to.addressLine ?? to.placeName]
    .filter(Boolean)
    .join(', ');

  // The shop's own progress (packed, out for delivery) isn't read back yet:
  // after the cancellation window the order is with the kitchen.
  const steps: Step[] = [
    {
      title: 'Order placed',
      time: clock(order.placedAt),
      icon: 'check',
      state: 'done',
    },
    {
      title: 'Being prepared',
      time: canCancel ? `In ${mmss(secsLeft)}` : 'Now',
      icon: 'flame',
      state: canCancel ? 'next' : 'current',
    },
    { title: 'Out for delivery', time: '', icon: 'scooter', state: 'next' },
    { title: 'Delivered', time: '', icon: 'home', state: 'next' },
  ];

  return (
    <Screen
      header={
        <ScreenHeader
          back={false}
          right={
            <IconCircleButton
              icon="helpAlt"
              accessibilityLabel="Get help with this order"
            />
          }
        >
          <Text style={type.h3}>Order #{order.orderNumber}</Text>
          <Text style={[type.small, ui.tabular]}>
            Placed {clock(order.placedAt)} · {plural(units, 'item', 'items')}
          </Text>
        </ScreenHeader>
      }
      contentStyle={styles.main}
      bottomGap={20}
      footer={backHome}
    >
      <View style={styles.eta}>
        <Text style={type.h1} accessibilityRole="header">
          {cancelled
            ? 'Order cancelled'
            : canCancel
            ? 'Order placed'
            : 'Being prepared'}
        </Text>
        <Text style={[type.body, styles.mt4]}>
          {cancelled
            ? 'Nothing to pay. You can order again any time.'
            : where
            ? `Delivering to ${where}`
            : 'Delivering to your saved address'}
        </Text>
        {cancelled ? null : (
          <Pill
            label={`Pay ${inr(order.totals.toPay)} on delivery`}
            bg={colors.leafMist}
            fg={colors.leaf}
            icon="cash"
            style={styles.mt12}
          />
        )}
        {canCancel ? (
          <>
            <Tap
              style={styles.cancel}
              onPress={cancel}
              disabled={cancelling}
              accessibilityLabel={`Cancel order, ${secsLeft} seconds left`}
            >
              <Text style={styles.cancelText} accessibilityLiveRegion="polite">
                {cancelling ? (
                  'Cancelling…'
                ) : (
                  <>
                    Cancel order ·{' '}
                    <Span style={ui.tabular}>{mmss(secsLeft)}</Span>
                  </>
                )}
              </Text>
            </Tap>
            <Text style={[ui.meta12, styles.mt6]}>
              Free cancellation for {windowSecs} sec
            </Text>
          </>
        ) : null}
        {cancelError ? (
          <FormError message={cancelError} style={styles.mt12} />
        ) : null}
      </View>

      {cancelled ? null : <StatusCard steps={steps} />}

      {cancelled ? null : (
        <DaySummary
          title="Today’s calories"
          tone="dark"
          day={dayNumbers(mealKcal, goal.target)}
        />
      )}

      <View>
        <SectionTitle
          title="Your items"
          meta={mealsSummary({
            mealUnits,
            groceryUnits: units - mealUnits,
            mealKcal,
            protein,
          })}
        />
        <View style={ui.card}>
          {order.items.map((it, i) => {
            const l = itemLine(it, i);
            return (
              <OrderItemRow
                key={l.key}
                line={l}
                style={[styles.itemRow, i === 0 ? null : ui.rowTop]}
              />
            );
          })}
        </View>
      </View>
    </Screen>
  );
}

/** Order status: done (Leaf) · current (Violet) · next (Lilac) on a rail. */
function StatusCard({ steps }: { steps: Step[] }) {
  return (
    <View style={[ui.card, ui.cardPad]} accessibilityLabel="Order status">
      {steps.map((st, i) => {
        const last = i === steps.length - 1;
        const look = STEP_LOOK[st.state];
        return (
          <View key={st.title} style={styles.step}>
            <View style={styles.rail}>
              <View style={[styles.dot, { backgroundColor: look.dotBg }]}>
                <Icon
                  name={st.icon}
                  size={20}
                  color={look.dotFg}
                  strokeWidth={st.state === 'done' ? 2 : 1.8}
                />
              </View>
              {last ? null : (
                <View
                  style={[styles.railLine, { backgroundColor: look.line }]}
                />
              )}
            </View>
            <View style={[styles.stepBody, last ? null : styles.pb14]}>
              <Text style={[styles.stepTitle, styles.shrink, look.title]}>
                {st.title}
              </Text>
              <Text style={[styles.stepTime, look.time]}>{st.time}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** The design board (no order id): sample order, map and rider. */
function DesignTracking() {
  const nav = useNav();
  const cart = useCart();
  const orderLines = useOrderLines();
  const [secs, setSecs] = useState(CANCEL_SECONDS);

  useEffect(() => {
    const t =
      secs > 0 ? setTimeout(() => setSecs(v => v - 1), 1000) : undefined;
    return () => {
      if (t) {
        clearTimeout(t);
      }
    };
  }, [secs]);

  const countdown = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(
    2,
    '0',
  )}`;

  return (
    <Screen
      header={
        <ScreenHeader
          back={false}
          right={
            <IconCircleButton
              icon="helpAlt"
              accessibilityLabel="Get help with this order"
            />
          }
        >
          <Text style={type.h3}>Order #CC2481</Text>
          <Text style={[type.small, ui.tabular]}>
            Placed 7:42 PM · {plural(cart.items, 'item', 'items')}
          </Text>
        </ScreenHeader>
      }
      contentStyle={styles.main}
      bottomGap={20}
      footer={
        <BottomBar background={colors.paper} border={false}>
          <Button
            variant="secondary"
            label="Back to home"
            onPress={() => nav.reset({ index: 0, routes: [{ name: 'Home' }] })}
          />
        </BottomBar>
      }
    >
      {/* ETA */}
      <View style={styles.eta}>
        <Text style={type.h1} accessibilityRole="header">
          Arriving in 22 min
        </Text>
        <Text style={[type.body, styles.mt4]}>Being prepared · by 8:04 PM</Text>
        <SuccessPill
          label={`Paid ${inr(cart.toPay)} via UPI`}
          style={styles.mt12}
        />
        <Tap style={styles.cancel}>
          <Text style={styles.cancelText} accessibilityLiveRegion="polite">
            Cancel order ·{' '}
            <Span style={ui.tabular}>{countdown}</Span>
          </Text>
        </Tap>
        <Text style={[ui.meta12, styles.mt6]}>
          Free cancellation for 60 sec
        </Text>
      </View>

      {/* Map */}
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel="Map: rider is picking up your order, route to Home in HSR Layout"
        style={styles.map}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 348 198"
          preserveAspectRatio="xMidYMid slice"
        >
          <Rect
            x={170}
            y={128}
            width={64}
            height={30}
            rx={6}
            fill={colors.leafMist}
          />
          <Path
            d="M0 40H348M0 110H348M0 170H348"
            stroke="#FFFFFF"
            strokeWidth={12}
            fill="none"
          />
          <Path
            d="M60 0V198M150 0V198M250 0V198M320 0V198"
            stroke="#FFFFFF"
            strokeWidth={12}
            fill="none"
          />
          <Path
            d="M0 75H348M105 0V198M200 0V110M290 110V198"
            stroke="#FFFFFF"
            strokeWidth={5}
            fill="none"
          />
          <Path
            d="M60 40V110H250V160H296"
            stroke={colors.ink}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Circle
            cx={60}
            cy={40}
            r={7}
            fill="#FFFFFF"
            stroke={colors.ink}
            strokeWidth={3}
          />
          <Circle cx={60} cy={78} r={16} fill={colors.violet} opacity={0.2} />
          <Circle
            cx={60}
            cy={78}
            r={9}
            fill={colors.violet}
            stroke="#FFFFFF"
            strokeWidth={3}
          />
          <G transform="translate(284 132)">
            <Path
              d="M12 28s-10-8.5-10-16a10 10 0 0 1 20 0c0 7.5-10 16-10 16z"
              fill={colors.ink}
            />
            <Circle cx={12} cy={12} r={4} fill="#FFFFFF" />
          </G>
        </Svg>
        <Pill
          label="Rider picking up your order · 3 min"
          bg={colors.surface}
          fg={colors.ink}
          dot={colors.violet}
          style={styles.mapPill}
        />
      </View>

      {/* Status + rider */}
      <View style={styles.statusGroup}>
        <StatusCard steps={STEPS} />

        <View style={[ui.card, styles.rider]}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>RS</Text>
          </View>
          <Text style={[styles.riderName, ui.flex]}>Ravi S. is your rider</Text>
          <Tap accessibilityLabel="Call rider" style={styles.call}>
            <Icon name="call" size={20} color={colors.leaf} />
          </Tap>
        </View>
      </View>

      {/* Today's calories (07.4 day ring, on Ink) */}
      <DaySummary title="Today’s calories" tone="dark" />

      {/* Your items */}
      <View>
        <SectionTitle title="Your items" meta={mealsSummary(cart)} />
        <View style={ui.card}>
          {orderLines.map((l, i) => (
            <OrderItemRow
              key={l.key}
              line={l}
              style={[styles.itemRow, i === 0 ? null : ui.rowTop]}
            />
          ))}
        </View>
      </View>
    </Screen>
  );
}

const STEP_LOOK = {
  done: {
    dotBg: colors.leaf,
    dotFg: '#FFFFFF',
    line: colors.leaf,
    ...StyleSheet.create({
      title: { color: colors.ink },
      time: { color: colors.ink2, fontVariant: ['tabular-nums'] },
    }),
  },
  current: {
    dotBg: colors.violet,
    dotFg: '#FFFFFF',
    line: colors.line,
    ...StyleSheet.create({
      title: { ...ff('body', 700), color: colors.ink },
      time: { ...ff('body', 700), color: colors.violetDeep },
    }),
  },
  next: {
    dotBg: colors.lilac,
    dotFg: colors.ink3,
    line: colors.line,
    ...StyleSheet.create({
      title: { color: colors.ink2 },
      time: { color: colors.ink3, fontVariant: ['tabular-nums'] },
    }),
  },
};

const styles = StyleSheet.create({
  main: { paddingTop: 12, paddingHorizontal: 20, gap: 28 },
  mt4: { marginTop: 4 },
  mt6: { marginTop: 6 },
  mt12: { marginTop: 12 },
  pb14: { paddingBottom: 14 },
  shrink: { flexShrink: 1 },

  eta: { alignItems: 'flex-start' },
  cancel: {
    height: 44,
    marginTop: 16,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cancelText: {
    ...ff('body', 600),
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },

  map: {
    height: 200,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: colors.lilac,
    borderWidth: 1,
    borderColor: colors.line,
  },
  mapPill: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    boxShadow: shadows.e1,
  },

  statusGroup: { gap: 12 },
  step: { flexDirection: 'row', gap: 12 },
  rail: { width: 32, alignItems: 'center' },
  dot: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railLine: { width: 2, flex: 1, minHeight: 10, marginVertical: 4 },
  stepBody: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
  },
  stepTitle: { ...ff('body', 600), fontSize: 15, lineHeight: 20 },
  stepTime: { fontSize: 13, lineHeight: 20 },

  rider: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...ff('body', 700), fontSize: 14, color: colors.ink },
  riderName: { ...ff('body', 600), fontSize: 15, lineHeight: 20 },
  call: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: colors.leafMist,
    alignItems: 'center',
    justifyContent: 'center',
  },

  itemRow: { paddingVertical: 12, paddingHorizontal: 16 },
});
