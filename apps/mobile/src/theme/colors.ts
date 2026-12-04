/**
 * theme/colors.ts — Real Leveling Design System
 *
 * Single source of truth for ALL color values in Dark and Light modes.
 * These are the TypeScript-typed counterparts of tailwind.config.js colors.
 *
 * Usage with hook:
 *   const { colors, isLight } = useTheme();
 *   style={{ backgroundColor: colors.bg.surface, color: colors.text.primary }}
 *
 * All values use `as const` to enable literal type inference.
 */

// ── Shared Brand Accents (Constant across Dark & Light) ─────────────────────
const sharedBrandColors = {
  // ── Neon Purple — Primary Brand ──────────────────────────────────────────
  purple: {
    950: '#0D0320',
    900: '#160538',
    800: '#2A0E60',
    700: '#4A1A9E',
    600: '#6B2FCC',
    500: '#8B3CF7',
    400: '#A855F7',
    300: '#C084FC',
    200: '#DDD6FE',
    neon: '#C800FF',
  },

  // ── Neon Blue — Secondary Brand ──────────────────────────────────────────
  blue: {
    900: '#060920',
    800: '#0D1640',
    700: '#1A2E80',
    600: '#2448CC',
    500: '#3B5BF6',
    400: '#5E78F8',
    300: '#93AAF8',
    neon: '#00B4FF',
  },

  // ── Cyan Accent ──────────────────────────────────────────────────────────
  cyan: {
    neon: '#00FFFF',
  },

  // ── Stat Colors — One per player stat ───────────────────────────────────
  stat: {
    str: '#FF4444',
    strNeon: '#FF6B6B',
    int: '#3B5BF6',
    intNeon: '#5E78F8',
    vit: '#00C853',
    vitNeon: '#00FF88',
    wis: '#FFB300',
    wisNeon: '#FFD000',
    cha: '#FF6AC1',
    chaNeon: '#FF9FDB',
  },

  // ── Semantic Colors ──────────────────────────────────────────────────────
  semantic: {
    success: '#10B981',
    successNeon: '#00FF88',
    warning: '#F59E0B',
    warningNeon: '#FFD000',
    danger: '#EF4444',
    dangerNeon: '#FF2244',
    premium: '#F59E0B',
    premiumNeon: '#FFD700',
    legendary: '#FF6B35',
    legendaryNeon: '#FF8C00',
  },

  // ── Gold / Luxury ────────────────────────────────────────────────────────
  gold: {
    700: '#78350F',
    600: '#92400E',
    500: '#D97706',
    400: '#FCD34D',
    300: '#FDE68A',
    neon: '#FFD700',
  },
} as const;

// ── Dark Theme Color Palette ────────────────────────────────────────────────
export const darkThemeColors = {
  ...sharedBrandColors,

  // ── Background / Void ────────────────────────────────────────────────────
  bg: {
    void: '#060713',
    base: '#08080F',
    surface: '#0E0E1C',
    elevated: '#141428',
    overlay: '#1C1C38',
    scrim: 'rgba(3, 3, 10, 0.85)',
    card: '#0E0E1C',
    cardSecondary: '#13111C',
    input: '#141428',
    glass: 'rgba(14, 14, 28, 0.75)',
  },

  // ── Border Tokens ────────────────────────────────────────────────────────
  border: {
    subtle: 'rgba(255, 255, 255, 0.08)',
    medium: 'rgba(139, 60, 247, 0.25)',
    active: '#8B5CF6',
    strong: 'rgba(255, 255, 255, 0.15)',
  },

  // ── Text Tokens ──────────────────────────────────────────────────────────
  text: {
    primary: '#F4F4FF',
    secondary: '#9CA3C8',
    muted: '#64748B',
    disabled: '#475569',
    inverse: '#08080F',
    neonPurple: '#C084FC',
    neonBlue: '#93AAF8',
    gold: '#FCD34D',
  },

  isDark: true,
  isLight: false,
};

// ── Light Theme Color Palette ───────────────────────────────────────────────
export const lightThemeColors = {
  ...sharedBrandColors,

  // ── Background / Void ────────────────────────────────────────────────────
  bg: {
    void: '#F6F7FB',
    base: '#F6F7FB',
    surface: '#FFFFFF',
    elevated: '#FFFFFF',
    overlay: '#EDE9FE',
    scrim: 'rgba(15, 23, 42, 0.5)',
    card: '#FFFFFF',
    cardSecondary: '#F1F5F9',
    input: '#F1F5F9',
    glass: 'rgba(255, 255, 255, 0.95)',
  },

  // ── Border Tokens ────────────────────────────────────────────────────────
  border: {
    subtle: '#E2E6EF',
    medium: '#E2E6EF',
    active: '#7138D4',
    strong: '#CBD5E1',
  },

  // ── Text Tokens ──────────────────────────────────────────────────────────
  text: {
    primary: '#172033',
    secondary: '#536174',
    muted: '#78869A',
    disabled: '#9AA4B2',
    inverse: '#F4F4FF',
    neonPurple: '#7138D4',
    neonBlue: '#3B5BF6',
    gold: '#D97706',
  },

  isDark: false,
  isLight: true,
};

// Default export for backward compatibility
export const colors = darkThemeColors;

export type ThemeColors = typeof darkThemeColors;
export type ColorTokens = typeof colors;
export type BgColorToken = (typeof colors.bg)[keyof typeof colors.bg];
export type PurpleToken = (typeof colors.purple)[keyof typeof colors.purple];
export type StatColorToken = (typeof colors.stat)[keyof typeof colors.stat];
export type TextToken = (typeof colors.text)[keyof typeof colors.text];
