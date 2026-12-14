import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';
import { hi } from './hi';
import { ta } from './ta';
import { readJson, writeJson } from '../storage';

export const LANGS = [
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'ta', short: 'தமிழ்', label: 'தமிழ் (Tamil)' },
  { code: 'hi', short: 'हिं', label: 'हिन्दी (Hindi)' },
] as const;
export type LangCode = (typeof LANGS)[number]['code'];

const initial = readJson<LangCode>('lang', 'en');

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ta: { translation: ta }, hi: { translation: hi } },
  lng: initial,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnObjects: true,
});

const syncHtml = (lng: string) => {
  if (typeof document !== 'undefined') document.documentElement.lang = lng;
};
syncHtml(initial);
i18n.on('languageChanged', (lng) => {
  writeJson('lang', lng);
  syncHtml(lng);
});

export default i18n;
