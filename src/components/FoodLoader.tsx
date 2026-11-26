import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { isBusy, subscribeBusy } from '../api/busy';
import { colors, shadows } from '../theme/colors';
import { ff } from '../theme/fonts';
import { Text } from './Text';

/** Rotating kitchen captions under the bowl. */
const CAPTIONS = [
  'Prepping your plate…',
  'Counting the calories…',
  'Stirring things up…',
  'Almost served…',
];

/** The art is drawn on a 112-wide grid and scaled to `size`. */
const GRID = 112;

/** Default bowl width. */
const SIZE = 64;

/** Food bits bouncing over the rim: Lime, Leaf green, Carbs amber. */
const BITS = [
  { left: 34, size: 14, color: colors.lime },
  { left: 54, size: 11, color: colors.diet.veg.mark },
  { left: 70, size: 12, color: colors.carbs },
];

/** True while the user asked the system to reduce motion. */
function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then(v => live && setReduce(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduce);
    return () => {
      live = false;
      sub?.remove();
    };
  }, []);
  return reduce;
}

/**
 * The app's loader: a Violet bowl with food bits bouncing over the rim and
 * steam rising, plus a kitchen caption. No background of its own, so it sits
 * on whatever screen is behind it. Still (no motion) when the system asks to
 * reduce motion.
 */
export function FoodLoader({
  caption,
  size = SIZE,
  style,
}: {
  /** Fixed caption; otherwise the kitchen captions rotate. */
  caption?: string;
  /** Bowl width in px (default 64). */
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReduceMotion();
  const t = useRef(new Animated.Value(0)).current;
  const [line, setLine] = useState(0);
  const k = size / GRID;
  const art = useMemo(() => {
    const px = (n: number) => n * k;
    return {
      box: { width: px(GRID), height: px(84) },
      bowl: { width: px(GRID), height: px(56) },
      steam: [0, 1, 2].map(i => ({
        left: px(40 + i * 14),
        width: px(5),
        height: px(16),
        borderRadius: px(3),
      })),
      bits: BITS.map(b => ({
        top: px(24),
        left: px(b.left),
        width: px(b.size),
        height: px(b.size),
        borderRadius: px(b.size / 2),
        backgroundColor: b.color,
      })),
      steamRise: [px(6), px(-14)],
      bounce: [0, px(-9), px(-13), px(-9), 0],
    };
  }, [k]);

  useEffect(() => {
    if (reduce) {
      return;
    }
    const loop = Animated.loop(
      Animated.timing(t, {
        toValue: 1,
        duration: 1200,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, t]);

  useEffect(() => {
    if (caption || reduce) {
      return;
    }
    const id = setInterval(() => setLine(i => (i + 1) % CAPTIONS.length), 1400);
    return () => clearInterval(id);
  }, [caption, reduce]);

  /** Each element runs the same loop, a third of a turn apart. */
  const phase = (i: number) => Animated.modulo(Animated.add(t, i / 3), 1);

  return (
    <View style={[styles.wrap, style]}>
      <View
        style={art.box}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {/* Steam */}
        {art.steam.map((s, i) => {
          const p = phase(i);
          return (
            <Animated.View
              key={`steam-${i}`}
              style={[
                styles.steam,
                s,
                reduce
                  ? styles.steamStill
                  : {
                      opacity: p.interpolate({
                        inputRange: [0, 0.3, 0.7, 1],
                        outputRange: [0, 0.9, 0.5, 0],
                      }),
                      transform: [
                        {
                          translateY: p.interpolate({
                            inputRange: [0, 1],
                            outputRange: art.steamRise,
                          }),
                        },
                      ],
                    },
              ]}
            />
          );
        })}

        {/* Food bits over the rim */}
        {art.bits.map((b, i) => (
          <Animated.View
            key={`bit-${i}`}
            style={[
              styles.bit,
              b,
              reduce
                ? null
                : {
                    transform: [
                      {
                        translateY: phase(i).interpolate({
                          inputRange: [0, 0.25, 0.5, 0.75, 1],
                          outputRange: art.bounce,
                        }),
                      },
                    ],
                  },
            ]}
          />
        ))}

        {/* Bowl */}
        <Svg
          width={art.bowl.width}
          height={art.bowl.height}
          viewBox="0 0 112 56"
          style={styles.bowl}
        >
          <Path d="M6 10 Q6 50 56 50 Q106 50 106 10 Z" fill={colors.violet} />
          <Rect x={2} y={6} width={108} height={8} rx={4} fill={colors.violetDeep} />
          <Path
            d="M20 20 Q22 36 38 42"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.35}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Rect x={40} y={49} width={32} height={6} rx={3} fill={colors.violetDeep} />
        </Svg>
      </View>
      <Text style={styles.caption} accessibilityLiveRegion="polite">
        {caption ?? CAPTIONS[line]}
      </Text>
    </View>
  );
}

/** Once shown, the loader stays at least this long (no flicker on fast calls). */
const MIN_VISIBLE_MS = 600;

/** True while a user-triggered API call runs (api/busy), kept up ≥ 600 ms. */
export function useBusyOverlay(): boolean {
  const [visible, setVisible] = useState(isBusy);
  const shownAt = useRef(0);

  useEffect(() => {
    let hide: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeBusy(busy => {
      if (hide) {
        clearTimeout(hide);
        hide = undefined;
      }
      if (busy) {
        if (!shownAt.current) {
          shownAt.current = Date.now();
        }
        setVisible(true);
      } else {
        const left = MIN_VISIBLE_MS - (Date.now() - shownAt.current);
        hide = setTimeout(() => {
          shownAt.current = 0;
          setVisible(false);
        }, Math.max(0, left));
      }
    });
    return () => {
      unsubscribe();
      if (hide) {
        clearTimeout(hide);
      }
    };
  }, []);

  return visible;
}

/** Corner radius of the loader card. */
const CARD_RADIUS = 20;

/**
 * Shows the food loader in the middle of the screen while a user-triggered
 * API call runs: a small card with a white-to-Violet gradient, no scrim over
 * the screen. A clear layer under it still takes every tap, so nothing is
 * sent twice. Mounted once, above the navigator (App.tsx).
 */
export function GlobalLoader() {
  const visible = useBusyOverlay();
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      fade.setValue(0);
      Animated.timing(fade, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, fade]);

  if (!visible) {
    return null;
  }
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.overlay, { opacity: fade }]}
      accessibilityViewIsModal
      onStartShouldSetResponder={() => true}
    >
      <View
        style={styles.card}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Loading"
      >
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="loaderCard" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={colors.surface} />
              <Stop offset="0.5" stopColor={colors.violetMist} />
              <Stop offset="1" stopColor={colors.violet} stopOpacity={0.3} />
            </LinearGradient>
          </Defs>
          <Rect
            width="100%"
            height="100%"
            rx={CARD_RADIUS}
            fill="url(#loaderCard)"
          />
        </Svg>
        <FoodLoader />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  steam: {
    position: 'absolute',
    top: 0,
    backgroundColor: colors.lineStrong,
  },
  steamStill: { opacity: 0.6 },
  bit: { position: 'absolute' },
  bowl: { position: 'absolute', bottom: 0, left: 0 },
  caption: {
    marginTop: 8,
    ...ff('body', 600),
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
    textAlign: 'center',
  },
  overlay: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  // White base under the gradient (its last stop is see-through Violet), so
  // the card reads as white → light purple on any screen.
  card: {
    minWidth: 188,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: CARD_RADIUS,
    backgroundColor: colors.surface,
    alignItems: 'center',
    boxShadow: shadows.e2,
  },
});
