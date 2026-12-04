/**
 * theme/index.ts — Real Leveling Design System
 *
 * Single barrel export for the entire theme.
 * Import everything from '@theme' or '@/theme'.
 *
 * Usage:
 *   import { useTheme, colors, spacing, typeScale, radius } from '@theme';
 */

export { colors, darkThemeColors, lightThemeColors } from './colors';
export type {
  ColorTokens,
  ThemeColors,
  BgColorToken,
  PurpleToken,
  StatColorToken,
  TextToken,
} from './colors';

export { ThemeProvider, useTheme, useAppTheme } from './ThemeContext';
export type { ThemeContextValue, AppThemeMode, ResolvedColorScheme } from './ThemeContext';

export { fontFamily, typeScale } from './typography';
export type { TypeScaleKey, FontFamilyKey } from './typography';

export { spacing } from './spacing';
export type { SpacingToken } from './spacing';

export { elevation, glow, textGlow } from './shadows';
export type { GlowColor, GlowTier } from './shadows';

export { radius } from './radius';
export type { RadiusToken, RadiusKey } from './radius';

export {
  motionDuration,
  motionEasing,
  springConfigs,
  getStaggerDelay,
  STAGGER_DELAY_MS,
  MAX_STAGGER_MS,
} from './motion';
export type { MotionDurationKey, SpringConfigKey } from './motion';

export { gradients } from './gradients';
export type { GradientConfig, GradientKey } from './gradients';
