import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Icon, Tap, Text, type IconName } from '../../components';
import { navigateTo, type Nav, type RouteName } from '../../navigation/types';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { em } from '../../theme/type';

/** Go back if there is a screen to return to, else open `route`. */
export function goBackOr(nav: Nav, route: RouteName) {
  if (nav.canGoBack()) {
    nav.goBack();
  } else {
    navigateTo(nav, route);
  }
}

/**
 * Inline text link used across the account screens ("Edit", "Skip",
 * "Details", "Change goal"): 14px 600, min-height 44, padding 0 8 with a
 * −8 margin so the hit area grows without moving the text. Optional 16px
 * chevron 4px after the label, or a 16px icon 6px before it ("✎ Edit
 * calories").
 */
export function InlineLink({
  label,
  onPress,
  color = colors.violetDeep,
  accessibilityLabel,
  chevron = false,
  icon,
  style,
}: {
  label: string;
  onPress?: () => void;
  color?: string;
  accessibilityLabel?: string;
  chevron?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Tap
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={[styles.link, style]}
    >
      {icon ? (
        <View style={styles.linkIcon}>
          <Icon name={icon} size={16} strokeWidth={2} color={color} />
        </View>
      ) : null}
      <Text style={[styles.linkText, { color }]}>{label}</Text>
      {chevron ? (
        <Icon name="chevronRight" size={16} strokeWidth={1.8} color={color} />
      ) : null}
    </Tap>
  );
}

/**
 * A CSS `border: <w>px dashed <color>` drawn as an SVG overlay, because
 * React Native can't reliably draw dashed borders with rounded corners.
 * Dashes follow the browser pattern for thin borders (dash 3×, gap 2× the
 * width), with the gap evened out so the dashes close around the shape.
 * Place it inside a box of the same size; it fills it absolutely.
 */
export function DashedOutline({
  width,
  height,
  radius,
  color,
  strokeWidth = 1.5,
}: {
  width: number;
  height: number;
  /** One radius, or [top-left, top-right, bottom-right, bottom-left]. */
  radius: number | [number, number, number, number];
  color: string;
  strokeWidth?: number;
}) {
  const i = strokeWidth / 2;
  const [tl, tr, br, bl] = (
    typeof radius === 'number' ? [radius, radius, radius, radius] : radius
  ).map(r => Math.max(0, r - i));
  const x0 = i;
  const y0 = i;
  const x1 = width - i;
  const y1 = height - i;
  const d =
    `M${x0 + tl},${y0} H${x1 - tr} A${tr},${tr} 0 0 1 ${x1},${y0 + tr} ` +
    `V${y1 - br} A${br},${br} 0 0 1 ${x1 - br},${y1} ` +
    `H${x0 + bl} A${bl},${bl} 0 0 1 ${x0},${y1 - bl} ` +
    `V${y0 + tl} A${tl},${tl} 0 0 1 ${x0 + tl},${y0} Z`;
  const perimeter =
    2 * (x1 - x0) +
    2 * (y1 - y0) -
    2 * (tl + tr + br + bl) +
    (Math.PI / 2) * (tl + tr + br + bl);
  const dash = 3 * strokeWidth;
  const period = perimeter / Math.max(1, Math.round(perimeter / (5 * strokeWidth)));
  return (
    <Svg
      width={width}
      height={height}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <Path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={[dash, period - dash]}
      />
    </Svg>
  );
}

/**
 * Macro tile on the Violet Mist target cards (Goal, Daily calories): r14,
 * padding 10 12; 8px dot + 12px 600 label over a 20/24 800 value.
 */
export function MacroTile({
  label,
  value,
  dot,
  background = colors.surface,
  labelColor = colors.ink2,
  valueColor = colors.ink,
}: {
  label: string;
  value: string;
  dot: string;
  background?: string;
  labelColor?: string;
  valueColor?: string;
}) {
  return (
    <View style={[styles.tile, { backgroundColor: background }]}>
      <View style={styles.tileHead}>
        <View style={[styles.tileDot, { backgroundColor: dot }]} />
        <Text style={[styles.tileLabel, { color: labelColor }]}>{label}</Text>
      </View>
      <Text style={[styles.tileValue, { color: valueColor }]}>{value}</Text>
    </View>
  );
}

/** Protein (Protein Mist) / Carbs / Fat (white) tiles for a day's grams. */
export function MacroTiles({
  protein,
  carbs,
  fat,
  style,
}: {
  protein: number;
  carbs: number;
  fat: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.tiles, style]}>
      <MacroTile
        label="Protein"
        value={`${protein} g`}
        dot={colors.proteinBlue}
        background={colors.proteinMist}
        labelColor={colors.proteinBlue}
        valueColor={colors.proteinBlue}
      />
      <MacroTile label="Carbs" value={`${carbs} g`} dot={colors.carbs} />
      <MacroTile label="Fat" value={`${fat} g`} dot={colors.ink2} />
    </View>
  );
}

/**
 * 20px day-ring glyph ("Show where each item puts your day"): a 35% track
 * with a two-thirds arc, both 2.6 stroke.
 */
export function DayRingIcon({
  size = 20,
  color = colors.ink,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Circle cx={12} cy={12} r={8} strokeOpacity={0.35} />
      <Path d="M12 4a8 8 0 0 1 6.9 12" />
    </Svg>
  );
}

/**
 * Activity-level glyphs from Account-CompleteProfile (Desk mode, Casual
 * mover, Gym Bro, Beast mode), drawn like the shared line icons (24 grid,
 * round caps). Kept here so the shared icon set stays untouched.
 */
const ACTIVITY_GLYPHS = {
  monitor: (
    <>
      <Rect x={3} y={4} width={18} height={12} rx={2} />
      <Path d="M8 20h8M12 16v4" />
    </>
  ),
  walk: (
    <>
      <Circle cx={13.5} cy={4} r={2} />
      <Path d="M12.5 8L10.5 14" />
      <Path d="M7 11l3.5-3h3l2.5 4" />
      <Path d="M10.5 14L8 21" />
      <Path d="M10.5 14l3.5 3 .5 4" />
    </>
  ),
  barbell: (
    <>
      <Rect x={4.5} y={7} width={3.5} height={10} rx={1} />
      <Rect x={16} y={7} width={3.5} height={10} rx={1} />
      <Path d="M8 12h8M2.5 10v4M21.5 10v4" />
    </>
  ),
  bolt: <Path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
};

export type ActivityGlyph = keyof typeof ACTIVITY_GLYPHS;

export function ActivityIcon({
  name,
  size = 22,
  color = colors.ink,
}: {
  name: ActivityGlyph;
  size?: number;
  color?: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ACTIVITY_GLYPHS[name]}
    </Svg>
  );
}

/** 44px Lilac circle holding an activity glyph (the radio rows' leading tile). */
export function ActivityTile({ name }: { name: ActivityGlyph }) {
  return (
    <View style={styles.activityTile}>
      <ActivityIcon name={name} />
    </View>
  );
}

const styles = StyleSheet.create({
  activityTile: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: {
    minHeight: 44,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  linkText: { ...ff('body', 600), fontSize: 14 },
  linkIcon: { marginRight: 2 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    minWidth: 0,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileDot: { width: 8, height: 8, borderRadius: 999 },
  tileLabel: { ...ff('body', 600), fontSize: 12, lineHeight: 16 },
  tileValue: {
    marginTop: 2,
    ...ff('display', 800),
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: em(-0.01, 20),
  },
});
