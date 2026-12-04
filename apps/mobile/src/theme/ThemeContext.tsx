/**
 * theme/ThemeContext.tsx — Centralized Global Theme Provider & Hooks
 *
 * Single source of truth for app-wide theme management.
 * Supports:
 * - 'dark'   -> Dark mode active everywhere
 * - 'light'  -> Light mode active everywhere
 * - 'system' -> Responds dynamically to device colorScheme changes (Light <-> Dark)
 *
 * Provides:
 * - `useTheme()` / `useAppTheme()` hook for all components
 * - Direct reactive access to `colors`, `isDark`, `isLight`, `colorScheme`, `theme`, and `setTheme`
 * - Automatic synchronization with NativeWind `setColorScheme` and MMKV storage
 */
import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { useColorScheme as useDeviceColorScheme, Appearance } from 'react-native';
import { useColorScheme as useNativeWindColorScheme } from 'nativewind';
import { useSettingsStore } from '@/store/settings.store';
import { darkThemeColors, lightThemeColors, type ThemeColors } from './colors';

export type AppThemeMode = 'system' | 'light' | 'dark';
export type ResolvedColorScheme = 'light' | 'dark';

export interface ThemeContextValue {
  theme: AppThemeMode;
  colorScheme: ResolvedColorScheme;
  isDark: boolean;
  isLight: boolean;
  colors: ThemeColors;
  setTheme: (theme: AppThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  colorScheme: 'dark',
  isDark: true,
  isLight: false,
  colors: darkThemeColors,
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const storeTheme = useSettingsStore((s) => s.theme);
  const setStoreTheme = useSettingsStore((s) => s.setTheme);
  const deviceColorScheme = useDeviceColorScheme();
  const { setColorScheme: setNativeWindColorScheme } = useNativeWindColorScheme();

  const [runtimeDeviceScheme, setRuntimeDeviceScheme] = useState<ResolvedColorScheme>(
    deviceColorScheme === 'light' ? 'light' : 'dark',
  );

  // Listen for device appearance changes in real time
  useEffect(() => {
    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      setRuntimeDeviceScheme(colorScheme === 'light' ? 'light' : 'dark');
    });
    return () => subscription.remove();
  }, []);

  // Compute resolved color scheme
  const resolvedColorScheme: ResolvedColorScheme = useMemo(() => {
    if (storeTheme === 'light') return 'light';
    if (storeTheme === 'dark') return 'dark';
    // When storeTheme === 'system', dynamically use device scheme
    return runtimeDeviceScheme;
  }, [storeTheme, runtimeDeviceScheme]);

  // Keep NativeWind in sync
  useEffect(() => {
    setNativeWindColorScheme(resolvedColorScheme);
  }, [resolvedColorScheme, setNativeWindColorScheme]);

  // Compute active color tokens
  const activeColors: ThemeColors = useMemo(() => {
    return resolvedColorScheme === 'light' ? lightThemeColors : darkThemeColors;
  }, [resolvedColorScheme]);

  const value: ThemeContextValue = useMemo(
    () => ({
      theme: storeTheme,
      colorScheme: resolvedColorScheme,
      isDark: resolvedColorScheme === 'dark',
      isLight: resolvedColorScheme === 'light',
      colors: activeColors,
      setTheme: setStoreTheme,
    }),
    [storeTheme, resolvedColorScheme, activeColors, setStoreTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Main hook to consume the current active theme anywhere in the app.
 */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    // Fallback if rendered outside ThemeProvider
    return {
      theme: 'dark',
      colorScheme: 'dark',
      isDark: true,
      isLight: false,
      colors: darkThemeColors,
      setTheme: () => {},
    };
  }
  return context;
}

export const useAppTheme = useTheme;
