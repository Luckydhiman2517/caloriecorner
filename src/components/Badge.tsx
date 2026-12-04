import type { ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, type Diet } from '../theme/colors';
import { ff } from '../theme/fonts';
import { em, type } from '../theme/type';
import { Icon } from './Icon';
import { Span, Text } from './Text';

/* ───────────── Diet marks (07.2) ───────────── */

export const DIET_LABEL: Record<Diet, string> = {
  veg: 'Veg',
  egg: 'Egg',
  nonveg: 'Non-veg',
  vegan: 'Vegan',
  jain: 'Jain',
};

/**
 * FSSAI-style mark: 14px before every name, 16px in diet tiles. A white
 * square with a 1.5px border in the diet's mark colour and a dot (6px at
 * 14, 7px at 16); Non-veg has a triangle. Egg dishes get the Egg mark.
 * Inline before a name: 6px gap, 3px down (pass `style={{ marginTop: 3 }}`).
 */
export function DietMark({
  type: diet,
  style,
  size = 14,
}: {
  /** null / undefined: the diet isn't known, so no mark is drawn. */
  type: Diet | null | undefined;
  style?: StyleProp<ViewStyle>;
  size?: number;
}) {
  if (!diet) {
    return null;
  }
  const c = colors.diet[diet].mark;
  const dot = size >= 16 ? 7 : 6;
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={DIET_LABEL[diet]}
      style={[
        styles.mark,
        { borderColor: c, width: size, height: size },
        style,
      ]}
    >
      {diet === 'nonveg' ? (
        <Svg width={dot + 2} height={dot + 1} viewBox="0 0 9 8">
          <Path d="M4.5 0 L9 8 L0 8 Z" fill={c} />
        </Svg>
      ) : (
        <View
          style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: c }}
        />
      )}
    </View>
  );
}

/* ───────────── kcal number (07.1) ───────────── */

const KCAL_SIZES = {
  /** kcal-M · 18/22 800 −0.01em, unit Inter 12 600 Ink-2 (cards, rows) */
  M: { fontSize: 18, lineHeight: 22, tracking: -0.01, unit: 12 },
  /** 18/24 800 (bars) */
  S: { fontSize: 18, lineHeight: 24, tracking: -0.01, unit: 12 },
  /** Numeral-L · 32/36 */
  L: { fontSize: 32, lineHeight: 36, tracking: -0.02, unit: 14 },
  /** Numeral-XL · 44/44 */
  XL: { fontSize: 44, lineHeight: 44, tracking: -0.02, unit: 16 },
} as const;

/**
 * "420 kcal": the number in Schibsted 800 (Violet Deep on light, Lime on
 * Ink), then one space and the unit in Inter 12 600 — Ink-2 on light; on
 * any other number colour it takes the number's colour.
 * `unit` can carry a basis: "kcal/100 g", "kcal/egg", "kcal/serving".
 */
export function Kcal({
  value,
  unit = 'kcal',
  size = 'M',
  color = colors.violetDeep,
  unitStyle,
  style,
}: {
  value: string | number;
  unit?: string;
  size?: keyof typeof KCAL_SIZES;
  color?: string;
  unitStyle?: StyleProp<TextStyle>;
  style?: StyleProp<TextStyle>;
}) {
  const s = KCAL_SIZES[size];
  return (
    <Text
      style={[
        ff('display', 800),
        {
          fontSize: s.fontSize,
          lineHeight: s.lineHeight,
          letterSpacing: em(s.tracking, s.fontSize),
          color,
        },
        style,
      ]}
    >
      {value}
      {unit ? (
        <Span
          style={[
            styles.unit,
            { fontSize: s.unit },
            color === colors.violetDeep ? styles.unitOnLight : null,
            unitStyle,
          ]}
        >
          {' '}
          {unit}
        </Span>
      ) : null}
    </Text>
  );
}

/* ───────────── Badge · 24 (07.3) ───────────── */

const BADGE_TONES = {
  protein: { bg: colors.proteinMist, fg: colors.proteinBlue },
  kcal: { bg: colors.violetMist, fg: colors.violetDeep },
  leaf: { bg: colors.leafMist, fg: colors.leaf },
  chili: { bg: colors.chiliMist, fg: colors.chili },
  /** USP chip (07.5): Lime Soft, #2F4500, 12px 700 */
  usp: { bg: colors.limeSoft, fg: colors.limeInk },
  /** Badge (07.5): Lilac + Ink-3 · groceries, counts */
  lilac: { bg: colors.lilac, fg: colors.ink3 },
  lime: { bg: colors.lime, fg: colors.ink },
  white: { bg: colors.surface, fg: colors.violetDeep },
  dark: { bg: colors.ink, fg: '#FFFFFF' },
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

/** Badge · 24 high, r999, padding 0 10, 12px 600, optional 16px icon. */
export function Badge({
  label,
  tone = 'protein',
  icon,
  style,
  children,
}: {
  label?: string;
  tone?: BadgeTone;
  icon?: Parameters<typeof Icon>[0]['name'];
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const t = BADGE_TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }, style]}>
      {icon ? <Icon name={icon} size={16} color={t.fg} /> : null}
      {children ?? (
        <Text
          style={[
            styles.badgeText,
            tone === 'usp' ? styles.uspText : null,
            { color: t.fg },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      )}
    </View>
  );
}

/* ───────────── Rating (Violet star, then the number) ───────────── */

export function Rating({
  value,
  meta,
  style,
}: {
  value: string;
  meta?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.rating, style]}>
      <Icon name="star" size={14} color={colors.violet} />
      <Text style={type.small}>
        <Span style={[ff('body', 600), { color: colors.ink }]}>
          {value}
        </Span>
        {meta ? ` · ${meta}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  unit: { ...ff('body', 600), letterSpacing: 0 },
  unitOnLight: { color: colors.ink2 },
  mark: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  badge: {
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  badgeText: { ...ff('body', 600), fontSize: 12, lineHeight: 16 },
  uspText: { ...ff('body', 700) },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
