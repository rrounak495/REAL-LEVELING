import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkvZustandStorage } from '@/lib/storage';

export type TextSizeType = 'small' | 'medium' | 'large';

export interface SettingsState {
  language: string;
  theme: 'system' | 'light' | 'dark';
  autoSwitch: boolean;
  accentColor: string;
  appIcon: string;
  textSize: TextSizeType;

  setLanguage: (lang: string) => void;
  setTheme: (theme: 'system' | 'light' | 'dark') => void;
  setAutoSwitch: (autoSwitch: boolean) => void;
  setAccentColor: (accentColor: string) => void;
  setAppIcon: (appIcon: string) => void;
  setTextSize: (textSize: TextSizeType) => void;

  logout: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      language: 'en',
      theme: 'dark',
      autoSwitch: false,
      accentColor: '#8B3CF7',
      appIcon: 'default',
      textSize: 'medium',

      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
      setAutoSwitch: (autoSwitch) => set({ autoSwitch }),
      setAccentColor: (accentColor) => set({ accentColor }),
      setAppIcon: (appIcon) => set({ appIcon }),
      setTextSize: (textSize) => set({ textSize }),

      logout: async () => {
        // Will be connected to Auth store / Session store separately
      },
    }),
    {
      name: 'real-leveling-settings',
      storage: createJSONStorage(() => mmkvZustandStorage),
    },
  ),
);
