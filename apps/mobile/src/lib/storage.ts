/**
 * lib/storage.ts — Storage Adapters
 *
 * Temporarily reverted from MMKV to AsyncStorage so the app can be run
 * in Expo Go or an existing Dev Client without Native Module crashes.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { SupportedStorage } from '@supabase/supabase-js';
import type { StateStorage } from 'zustand/middleware';

// Direct AsyncStorage export for places that might need raw access
export const storage = AsyncStorage;
export const mmkv = AsyncStorage; // alias so existing imports don't break

/**
 * Key sanitizer for SecureStore:
 * SecureStore keys must only contain alphanumeric characters, '.', '-', and '_'.
 */
const toSecureKey = (key: string): string => `auth_${key.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
const toLegacyKey = (key: string): string => `auth-${key}`;

/**
 * Secure storage adapter for Supabase Auth sessions using expo-secure-store.
 * Conforms to SupportedStorage interface for @supabase/supabase-js.
 *
 * Implements safe, two-phase migration from legacy AsyncStorage:
 * 1. Checks SecureStore first.
 * 2. If missing, checks legacy AsyncStorage.
 * 3. Writes to SecureStore and verifies write before purging from AsyncStorage.
 * 4. Falls back gracefully if SecureStore is unavailable in dev clients.
 */
export const secureSupabaseStorage: SupportedStorage = {
  getItem: async (key: string): Promise<string | null> => {
    const sKey = toSecureKey(key);
    const lKey = toLegacyKey(key);

    try {
      const secureVal = await SecureStore.getItemAsync(sKey);
      if (secureVal !== null) {
        return secureVal;
      }
    } catch (err) {
      console.warn('[SecureStorage] SecureStore read failed, checking fallback:', err);
    }

    // Fallback & safe migration from legacy AsyncStorage
    try {
      const legacyVal = await AsyncStorage.getItem(lKey);
      if (legacyVal !== null) {
        try {
          await SecureStore.setItemAsync(sKey, legacyVal);
          const verified = await SecureStore.getItemAsync(sKey);
          if (verified === legacyVal) {
            // Write succeeded and verified: safely purge insecure legacy copy
            await AsyncStorage.removeItem(lKey);
          }
        } catch (migrationErr) {
          console.warn(
            '[SecureStorage] Migration to SecureStore failed; retaining legacy session:',
            migrationErr,
          );
        }
        return legacyVal;
      }
    } catch (legacyErr) {
      console.warn('[SecureStorage] AsyncStorage fallback read error:', legacyErr);
    }

    return null;
  },

  setItem: async (key: string, value: string): Promise<void> => {
    const sKey = toSecureKey(key);
    const lKey = toLegacyKey(key);

    try {
      await SecureStore.setItemAsync(sKey, value);
      // Clean up legacy storage if previously present
      try {
        await AsyncStorage.removeItem(lKey);
      } catch {}
    } catch (secureErr) {
      console.warn('[SecureStorage] SecureStore write failed:', secureErr);
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        // In local development / Expo Go simulator, allow fallback to unencrypted storage with warning
        await AsyncStorage.setItem(lKey, value);
      } else {
        // In production release builds, DO NOT silently persist unencrypted credentials
        throw new Error(
          `[SecureStorage] Secure credential write failed: ${
            secureErr instanceof Error ? secureErr.message : String(secureErr)
          }`,
        );
      }
    }
  },

  removeItem: async (key: string): Promise<void> => {
    const sKey = toSecureKey(key);
    const lKey = toLegacyKey(key);

    // Wipe from both stores to prevent residual credentials
    try {
      await SecureStore.deleteItemAsync(sKey);
    } catch (err) {
      console.warn('[SecureStorage] SecureStore delete error:', err);
    }
    try {
      await AsyncStorage.removeItem(lKey);
    } catch (err) {
      console.warn('[SecureStorage] AsyncStorage delete error:', err);
    }
  },
};

// Alias to maintain 100% backward-compatibility with existing lib/supabase.ts
export const mmkvSupabaseStorage: SupportedStorage = secureSupabaseStorage;

export const mmkvZustandStorage: StateStorage = {
  getItem: async (key: string): Promise<string | null> => {
    const value = await AsyncStorage.getItem(`state-${key}`);
    return value ?? null;
  },
  setItem: async (key: string, value: string): Promise<void> => {
    await AsyncStorage.setItem(`state-${key}`, value);
  },
  removeItem: async (key: string): Promise<void> => {
    await AsyncStorage.removeItem(`state-${key}`);
  },
};

/**
 * Clears all user-scoped Zustand stores persisted in MMKV.
 * Called automatically during sign-out to prevent cross-user cache leakage.
 *
 * Safely ignores device-wide settings like 'state-real-leveling-settings'
 * which should persist across logins (e.g. theme, language).
 */
export const clearUserZustandStores = async (): Promise<void> => {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const stateKeys = allKeys.filter((key) => key.startsWith('state-'));

    const keysToRemove = stateKeys.filter(
      (key) => key !== 'state-real-leveling-settings', // Preserve device-wide settings
    );

    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
    }
  } catch (error) {
    console.error('Failed to clear user Zustand stores:', error);
  }
};
