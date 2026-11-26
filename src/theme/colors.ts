/**
 * Calorie Corner colour tokens — copied exactly from the brand guidelines
 * v3 (Brand guidelines · 03 Colour). Names match the guideline names.
 *
 * Two hard rules: Lime lives on Ink (or as a fill behind Ink text; on light
 * use Violet), and Chili is for form errors only — never calories, targets
 * or payment.
 */
export const colors = {
  // Core
  paper: '#F7F5FF', // App background
  surface: '#FFFFFF', // Cards, sheets, bottom bars
  lilac: '#EEEAFD', // Tracks, icon tiles, skeletons, ring track
  line: '#E4DFF5', // Hairlines, card borders (decorative only)
  lineStrong: '#8A82A6', // Input borders, radio rings
  ink: '#1C1534', // Text, dark surfaces, selected radio
  ink2: '#4A4463', // Secondary text, prices
  ink3: '#625C7C', // Meta text — the lightest grey allowed

  // Brand
  violet: '#6D4AFF', // Buttons, arcs, active tab, "corner"
  violetDeep: '#5530E0', // kcal on light, links, eyebrows; Violet pressed
  violetMist: '#EFEAFF', // kcal tiles, target cards
  lime: '#C8F25A', // Accent on Ink, or a fill behind Ink text
  limeSoft: '#E9F9B8', // USP chips
  limeInk: '#2F4500', // Text on Lime Soft

  // Data
  proteinBlue: '#2B5797', // Protein data, focus ring
  proteinMist: '#E3ECF8', // Protein tiles
  carbs: '#E0A100', // Carbs dot and bar only — never text

  // Status
  leaf: '#1E7B3C', // Success, saved, veg
  leafMist: '#E3F1E7', // Success banners
  chili: '#B3261E', // Form errors only
  chiliMist: '#FBE6E4', // Error field fill

  // On Ink
  onDarkMuted: '#C5BFDD', // Secondary text on Ink

  // Diet colours (07.2): text colour, tile fill, 14/16px mark colour
  diet: {
    veg: { fg: '#1E7B3C', bg: '#E2F3E6', mark: '#1E7B3C' },
    egg: { fg: '#7A5000', bg: '#FFF1C2', mark: '#B07D00' },
    nonveg: { fg: '#A3361F', bg: '#FCE3DA', mark: '#A3361F' },
    vegan: { fg: '#0E7466', bg: '#D8F3EC', mark: '#0E7466' },
    jain: { fg: '#A51D6A', bg: '#FBE3F0', mark: '#A51D6A' },
  },

  // Map illustration (Delivery location, Confirm address)
  mapGround: '#ECE9F7',
  mapBlock: '#D6E3CF',
  mapBlockLight: '#E3DFF2',

  // Translucent values used in the designs
  white35: 'rgba(255,255,255,0.35)',
  white28: 'rgba(255,255,255,0.28)',
  white14: 'rgba(255,255,255,0.14)',
  white12: 'rgba(255,255,255,0.12)',
  white08: 'rgba(255,255,255,0.08)',
  /** "This order" share of the day ring and bars: Violet 40%. */
  violet40: 'rgba(109,74,255,0.4)',
  /** Divider inside Violet Mist cards. */
  violetLine: 'rgba(85,48,224,0.16)',
  scrim: 'rgba(28,21,52,0.45)',
} as const;

/** Elevation levels (08 · Interaction → Elevation). */
export const shadows = {
  e1: '0 1px 2px rgba(28,21,52,0.12)',
  e2: '0 8px 24px rgba(28,21,52,0.18)',
} as const;

export type ColorName = keyof typeof colors;
export type Diet = keyof typeof colors.diet;
