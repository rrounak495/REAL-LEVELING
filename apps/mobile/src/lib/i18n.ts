import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../locales/en.json';
import hi from '../locales/hi.json';
import es from '../locales/es.json';
import ar from '../locales/ar.json';
import fr from '../locales/fr.json';
import { useSettingsStore } from '@/store/settings.store';

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  es: { translation: es },
  ar: { translation: ar },
  fr: { translation: fr },
};

// Initialize with the language from Zustand
const initialLanguage = useSettingsStore.getState().language || 'en';

i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false, // React already safe from xss
  },
});

export default i18n;
