import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { navigateTo, useNav, type RouteName } from '../navigation/types';
import { colors, shadows } from '../theme/colors';
import { ff } from '../theme/fonts';
import { em, type } from '../theme/type';
import { Button, IconCircleButton } from './Button';
import { Icon, type IconName } from './Icon';
import { Tap } from './Tap';
import { Text } from './Text';

/* ───────────── Screen ───────────── */

/**
 * Screen frame: Paper ground, an optional fixed `header`, a scrolling body,
 * then fixed bottom pieces in order: `floating` (cart bar / toast),
 * `footer` (BottomBar CTA) and `bottomNav`. `overlay` sits fixed over the
 * body (e.g. the back button on a full-bleed photo), so it never scrolls
 * away.
 *
 * Safe areas: ScreenHeader pads the top inset itself. With no header, pass
 * `padTop` so the body starts at 12 + inset (or handle it yourself, e.g.
 * a full-bleed photo). The last fixed bottom piece pads the bottom inset —
 * BottomBar/BottomNav do; with neither, the body pads it.
 *
 * With no header, a strip in `statusBarColor` (default: the background)
 * fades in behind the status bar as soon as the body scrolls, so content
 * never runs under the clock.
 *
 * Keyboard: the frame shrinks to sit above the keyboard on both platforms.
 * Android draws edge to edge (the window no longer resizes for the
 * keyboard), so it needs the same padding as iOS. While the keyboard is up
 * the bottom nav (and the cart bar over it) step aside, as native tab bars
 * do, so the field and its button keep the room.
 */
export function Screen({
  header,
  children,
  footer,
  floating,
  bottomNav,
  overlay,
  scroll = true,
  padTop = false,
  background = colors.paper,
  statusBarColor,
  contentStyle,
  bottomGap = 24,
}: {
  header?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  floating?: ReactNode;
  bottomNav?: ReactNode;
  overlay?: ReactNode;
  scroll?: boolean;
  padTop?: boolean;
  background?: string;
  /** Colour of the status bar strip once scrolled (no header only). */
  statusBarColor?: string;
  contentStyle?: StyleProp<ViewStyle>;
  /** Space after the last body element (the design's min-height spacer). */
  bottomGap?: number;
}) {
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  const keyboardUp = useKeyboardUp();
  const hideNav = keyboardUp && !!bottomNav;
  const hasBottom = !!footer || (!!bottomNav && !hideNav);
  const body = [
    padTop ? { paddingTop: insets.top + 12 } : null,
    {
      paddingBottom:
        bottomGap + (hasBottom || floating || keyboardUp ? 0 : insets.bottom),
    },
    contentStyle,
  ];
  const cover = scroll && !header && insets.top > 0;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const offsetY = useRef(0);
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
        listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
          offsetY.current = e.nativeEvent.contentOffset.y;
        },
      }),
    [scrollY],
  );
  useScrollToFocusedField(scroll ? scrollRef : null, offsetY);
  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: background }]}
      behavior="padding"
    >
      {header}
      <View style={styles.flex}>
        {scroll ? (
          <Animated.ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={onScroll}
          >
            {children}
          </Animated.ScrollView>
        ) : (
          <View style={[styles.flex, body]}>{children}</View>
        )}
        {overlay}
        {cover ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.statusCover,
              {
                height: insets.top,
                backgroundColor: statusBarColor ?? background,
                opacity: scrollY.interpolate({
                  inputRange: [0, 8],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
              },
            ]}
          />
        ) : null}
      </View>
      {hideNav ? null : floating}
      {footer}
      {hideNav ? null : bottomNav}
    </KeyboardAvoidingView>
  );
}

/** Space kept between a focused field and the top of the keyboard. */
const FIELD_GAP = 24;

/**
 * Once the keyboard is up (and the frame has shrunk above it), scrolls the
 * body so the field being typed in sits fully in view, its label or error
 * line included. Neither platform does this for a field low on the page:
 * Android draws edge to edge, and iOS never scrolls a React Native field
 * into view on its own.
 */
function useScrollToFocusedField(
  scrollRef: RefObject<ScrollViewInstance | null> | null,
  offsetY: RefObject<number>,
) {
  useEffect(() => {
    if (!scrollRef) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reveal = () => {
      const field = TextInput.State.currentlyFocusedInput();
      const list = scrollRef.current?.getNativeScrollRef?.();
      if (!field || !list) {
        return;
      }
      list.measureInWindow((_lx: number, listY: number, _lw: number, listH: number) => {
        field.measureInWindow((_fx: number, fieldY: number, _fw: number, fieldH: number) => {
          const visibleBottom = listY + listH - FIELD_GAP;
          // Only fields inside this scroll body (not one in a fixed header).
          if (fieldY < listY || fieldY + fieldH <= visibleBottom) {
            return;
          }
          const by = Math.min(
            fieldY + fieldH - visibleBottom,
            fieldY - listY - FIELD_GAP, // never past the top of the body
          );
          if (by > 0) {
            scrollRef.current?.scrollTo({
              y: offsetY.current + by,
              animated: true,
            });
          }
        });
      });
    };
    // After the keyboard frame lands and the frame has re-laid out above it.
    const onShow = () => {
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(reveal, Platform.OS === 'ios' ? 60 : 160);
    };
    const subs = [
      Keyboard.addListener('keyboardDidShow', onShow),
      ...(Platform.OS === 'ios'
        ? [Keyboard.addListener('keyboardDidChangeFrame', onShow)]
        : []),
    ];
    return () => {
      subs.forEach(s => s.remove());
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [scrollRef, offsetY]);
}

/** True while the on-screen keyboard is showing. */
export function useKeyboardUp() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(
      ios ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setUp(true),
    );
    const hide = Keyboard.addListener(
      ios ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setUp(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return up;
}

/* ───────────── Headers (07.17) ───────────── */

/**
 * Sub-screen header (07.15): padding (12 + inset) 20 8. Back 44×44, title
 * H3 with an optional 13px Ink-3 subtitle, optional right slot (44px icon
 * button or a text link). Tab screens (Orders, Account) pass `back={false}`
 * with a `title`: no back button, H1 30/36 title, padding (16 + inset) 20 8,
 * as the boards draw it.
 */
export function ScreenHeader({
  title,
  subtitle,
  back = true,
  onBack,
  backLabel = 'Back',
  right,
  children,
  style,
}: {
  title?: string;
  subtitle?: ReactNode;
  back?: boolean;
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const nav = useNav();
  const tabTitle = !back && !!title && !children;
  return (
    <View
      style={[
        styles.header,
        { paddingTop: insets.top + (tabTitle ? 16 : 12) },
        style,
      ]}
    >
      {back ? (
        <IconCircleButton
          accessibilityLabel={backLabel}
          onPress={onBack ?? (() => nav.canGoBack() && nav.goBack())}
        />
      ) : null}
      <View style={styles.headerBody}>
        {children ?? (
          <>
            {title ? (
              <Text
                style={tabTitle ? type.h1 : type.h3}
                accessibilityRole="header"
                numberOfLines={1}
              >
                {title}
              </Text>
            ) : null}
            {typeof subtitle === 'string' ? (
              <Text style={type.small} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : (
              subtitle
            )}
          </>
        )}
      </View>
      {right}
    </View>
  );
}

/** Section heading row: optional eyebrow, H3 title, optional "See all". */
export function SectionHeader({
  eyebrow,
  title,
  action,
  onAction,
  style,
}: {
  eyebrow?: string;
  title: string;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.section, style]}>
      <View style={styles.flexShrink}>
        {eyebrow ? (
          <Text style={[type.eyebrow, styles.eyebrowGap]}>{eyebrow}</Text>
        ) : null}
        <Text style={type.h3} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {action ? (
        <Tap
          accessibilityRole="link"
          onPress={onAction}
          style={styles.sectionAction}
          hitSlop={{ left: 8, right: 8 }}
        >
          <Text style={type.link}>{action}</Text>
        </Tap>
      ) : null}
    </View>
  );
}

/* ───────────── Fixed bottom pieces ───────────── */

/**
 * White bottom bar with a 1px Line top border:
 * padding 12 20 (16 + inset). Holds the primary CTA.
 */
export function BottomBar({
  children,
  style,
  background = colors.surface,
  border = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  background?: string;
  border?: boolean;
}) {
  const insets = useSafeAreaInsets();
  // Over the keyboard there is no home indicator to keep clear of.
  const keyboardUp = useKeyboardUp();
  return (
    <View
      style={[
        styles.bottomBar,
        {
          paddingBottom: 16 + (keyboardUp ? 0 : insets.bottom),
          backgroundColor: background,
        },
        border ? styles.bottomBarBorder : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Convenience: BottomBar with one primary 52px button. */
export function BottomCTA({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
}) {
  return (
    <BottomBar>
      <Button label={label} onPress={onPress} disabled={disabled} />
    </BottomBar>
  );
}

const TABS: {
  key: 'home' | 'search' | 'orders' | 'account';
  label: string;
  icon: IconName;
  route: RouteName;
}[] = [
  { key: 'home', label: 'Home', icon: 'home', route: 'Home' },
  { key: 'search', label: 'Search', icon: 'search', route: 'Listing' },
  { key: 'orders', label: 'Orders', icon: 'orders', route: 'Orders' },
  { key: 'account', label: 'Account', icon: 'user', route: 'Account' },
];

/**
 * Bottom nav: 54px + inset, white, 1px Line top. Active: Violet icon and
 * label (the brand colour) + 24×3 Violet bar; inactive: Ink-3. 24px icons,
 * 12px labels (700 when active) 2px under them. On iPhones with a home
 * indicator the labels sit 8px into its 34px inset (still well clear of
 * it); Android keeps its full inset so 3-button navigation never overlaps.
 */
export function BottomNav({
  active,
  iconStrokeWidth = 1.6,
}: {
  active: 'home' | 'search' | 'orders' | 'account';
  /** Product screens draw the tab icons at 1.6, Account screens at 1.8. */
  iconStrokeWidth?: number;
}) {
  const insets = useSafeAreaInsets();
  const nav = useNav();
  const bottom =
    Platform.OS === 'ios' && insets.bottom > 0
      ? Math.max(insets.bottom - 8, 8)
      : insets.bottom;
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.nav, { height: NAV_H + bottom, paddingBottom: bottom }]}
    >
      {TABS.map(t => {
        const on = t.key === active;
        const c = on ? colors.violet : colors.ink3;
        return (
          <Tap
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            pressScale={1}
            onPress={() => {
              if (!on) {
                navigateTo(nav, t.route);
              }
            }}
            style={styles.tab}
          >
            {on ? <View style={styles.tabBar} /> : null}
            <Icon name={t.icon} size={24} color={c} strokeWidth={iconStrokeWidth} />
            <Text style={[styles.tabText, on ? styles.tabTextOn : null, { color: c }]}>
              {t.label}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

/**
 * Cart bar (07.13): Ink, r20, padding 10 10 10 18, shadow e2,
 * margin 0 16 12. "680 kcal" Schibsted 18/22 800 Lime, 4px, then the
 * protein 13/600 white (meals only); line two 12/16 On-dark muted
 * ("in meals · 3 items · ₹608"). Lime "View cart" pill.
 */
export function CartBar({
  kcal = '680 kcal',
  label = '52 g protein',
  sub = 'in meals · 3 items · ₹608',
  cta = 'View cart',
  onPress,
  last = false,
  style,
}: {
  kcal?: string;
  label?: string;
  sub?: string;
  cta?: string;
  onPress?: () => void;
  /** True when nothing sits below it (adds the bottom inset). */
  last?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const nav = useNav();
  return (
    <View
      style={[
        styles.cartBar,
        { marginBottom: 12 + (last ? insets.bottom : 0) },
        style,
      ]}
    >
      <View style={styles.cartBody}>
        <View style={styles.cartLine}>
          <Text style={styles.cartKcal} numberOfLines={1}>
            {kcal}
          </Text>
          {label ? (
            <Text style={styles.cartLabel} numberOfLines={1}>
              {label}
            </Text>
          ) : null}
        </View>
        <Text style={styles.cartSub} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <Button
        variant="accent"
        label={cta}
        onPress={onPress ?? (() => nav.navigate('Cart'))}
      />
    </View>
  );
}

/**
 * Toast (07.19): Ink, r14, min-height 48, padding 12 16, 14px 500
 * white; action Lime 14px 600 with a 44px hit (padding 2 8 2 16). e2.
 */
export function Toast({
  message,
  action,
  onAction,
  style,
}: {
  message: ReactNode;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      accessibilityRole="alert"
      style={[styles.toast, action ? styles.toastWithAction : null, style]}
    >
      <Text style={styles.toastText}>{message}</Text>
      {action ? (
        <Tap onPress={onAction} style={styles.toastAction}>
          <Text style={styles.toastActionText}>{action}</Text>
        </Tap>
      ) : null}
    </View>
  );
}

/* ───────────── Small pieces ───────────── */

/** 1px Line divider. */
export function Divider({ inset = 0, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, { marginHorizontal: inset }, style]} />;
}

/** Rounded progress bar. */
export function ProgressBar({
  value,
  height = 8,
  track = colors.white14,
  fill = colors.lime,
  style,
}: {
  value: number; // 0–100
  height?: number;
  track?: string;
  fill?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: value }}
      style={[styles.progress, { height, backgroundColor: track }, style]}
    >
      <View
        style={[styles.progressFill, { width: `${value}%`, height, backgroundColor: fill }]}
      />
    </View>
  );
}

/**
 * Image placeholder used in the designs for photos that aren't supplied:
 * a Lilac tile with a Line Strong fork-knife icon and a mono 11/14 Ink-3
 * "[dish photo]" label. (`tone` is kept for older callers; both are Lilac.)
 */
export function PhotoPlaceholder({
  label = '[dish photo]',
  tone = 'warm',
  icon = 'forkKnife',
  iconSize = 20,
  showLabel = true,
  style,
}: {
  label?: string;
  tone?: 'warm' | 'green';
  icon?: IconName;
  iconSize?: number;
  showLabel?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.placeholder,
        tone ? styles.placeholderBg : null,
        style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={colors.lineStrong} />
      {showLabel ? <Text style={styles.placeholderText}>{label}</Text> : null}
    </View>
  );
}

/** Bottom nav height above the inset: 24 icon + 2 + 16 label, 6 above and below. */
const NAV_H = 54;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  statusCover: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  headerBody: { flex: 1, minWidth: 0 },
  section: {
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionAction: { minHeight: 44, justifyContent: 'center', marginVertical: -10 },
  bottomBar: { paddingTop: 12, paddingHorizontal: 20 },
  bottomBarBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  nav: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabBar: {
    position: 'absolute',
    top: 0,
    width: 24,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.violet,
  },
  tabText: { ...ff('body', 600), fontSize: 12, lineHeight: 16 },
  tabTextOn: ff('body', 700),
  cartBar: {
    marginHorizontal: 16,
    backgroundColor: colors.ink,
    borderRadius: 20,
    paddingVertical: 10,
    paddingRight: 10,
    paddingLeft: 18,
    boxShadow: shadows.e2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cartBody: { flex: 1, minWidth: 0 },
  cartLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  cartKcal: {
    ...ff('display', 800),
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: em(-0.01, 18),
    color: colors.lime,
  },
  cartLabel: {
    flexShrink: 1,
    ...ff('body', 600),
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  cartSub: { fontSize: 12, lineHeight: 16, color: colors.onDarkMuted },
  toast: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    boxShadow: shadows.e2,
  },
  toastWithAction: { paddingVertical: 2, paddingLeft: 16, paddingRight: 8 },
  toastText: { flex: 1, ...ff('body', 500), fontSize: 14, lineHeight: 20, color: '#FFFFFF' },
  toastAction: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  toastActionText: { ...ff('body', 600), fontSize: 14, color: colors.lime },
  divider: { height: 1, backgroundColor: colors.line },
  eyebrowGap: { marginBottom: 2 },
  progress: { borderRadius: 999, overflow: 'hidden' },
  progressFill: { borderRadius: 999 },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  placeholderBg: { backgroundColor: colors.lilac },
  placeholderText: {
    ...ff('mono', 500),
    fontSize: 11,
    lineHeight: 14,
    color: colors.ink3,
  },
});
