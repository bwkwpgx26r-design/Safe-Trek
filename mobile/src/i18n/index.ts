import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import de from './de/common.json';

// Englisch folgt später. Alle Texte liegen in src/i18n/<sprache>/common.json.
if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: { de: { translation: de } },
    lng: 'de',
    fallbackLng: 'de',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

export default i18n;
