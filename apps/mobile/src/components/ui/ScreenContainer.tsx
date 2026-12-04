/**
 * src/components/ui/ScreenContainer.tsx
 *
 * Base wrapper for all screens.
 * Handles: safe area insets, dynamic theme background (Dark/Light/System), status bar styling.
 * Use this as the outermost element of every screen to ensure
 * consistent edge-to-edge layout across all Android and iOS devices.
 */
import { type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle, useWindowDimensions } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@/theme';

interface ScreenContainerProps {
  children: ReactNode;
  style?: ViewStyle;
  /** Whether to show the void background or surface color */
  variant?: 'void' | 'surface' | 'base';
  edges?: Edge[];
}

export function ScreenContainer({
  children,
  style,
  variant = 'void',
  edges = ['top', 'bottom', 'left', 'right'],
}: ScreenContainerProps) {
  const { width } = useWindowDimensions();
  const { colors, isLight } = useTheme();

  const bgColor =
    variant === 'void' ? colors.bg.void : variant === 'base' ? colors.bg.base : colors.bg.surface;

  // Provide more padding on larger devices (tablets), and standard 16/24 padding on phones.
  const horizontalPadding = width > 768 ? 48 : width > 400 ? 24 : 16;

  return (
    <SafeAreaView edges={edges} style={[styles.safeArea, { backgroundColor: bgColor }]}>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      <View style={[styles.contentContainer, { paddingHorizontal: horizontalPadding }, style]}>
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
  },
});
