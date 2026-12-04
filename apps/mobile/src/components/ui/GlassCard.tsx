/**
 * src/components/ui/GlassCard.tsx
 *
 * Glassmorphism card — the primary surface component.
 * Creates depth through background tinting + border glow.
 *
 * Dynamic Theme support for Dark, Light, and System modes.
 */
import { type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle, type StyleProp } from 'react-native';
import { useTheme, radius, elevation } from '@theme';

interface GlassCardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'default' | 'elevated' | 'active';
  padding?: number;
}

export function GlassCard({ children, style, variant = 'default', padding = 16 }: GlassCardProps) {
  const { colors, isLight } = useTheme();

  const dynamicStyles = {
    default: {
      backgroundColor: colors.bg.surface,
      borderColor: isLight ? colors.border.subtle : 'rgba(139, 60, 247, 0.15)',
    },
    elevated: {
      backgroundColor: colors.bg.elevated,
      borderColor: isLight ? colors.border.medium : 'rgba(139, 60, 247, 0.28)',
    },
    active: {
      backgroundColor: colors.bg.elevated,
      borderColor: colors.purple[500],
    },
  };

  return <View style={[styles.base, dynamicStyles[variant], { padding }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.xl,
    borderWidth: 1,
    ...elevation.md,
  },
});
