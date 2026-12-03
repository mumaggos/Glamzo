import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import HttpBackend from 'i18next-http-backend';

import { SUPPORTED_LANGS, isCrawlerUserAgent } from './utils/languages';

const isBotUserAgent = isCrawlerUserAgent();

i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    backend: {
      loadPath: '/locales/{{lng}}/{{ns}}.json',
    },
    detection: {
      order: isBotUserAgent ? ["path"] : ["path", "localStorage", "cookie", "navigator"],
      lookupFromPathIndex: 0,
      caches: isBotUserAgent ? [] : ['localStorage', 'cookie']
    },
    fallbackLng: 'pt',
    supportedLngs: [...SUPPORTED_LANGS],
    load: 'languageOnly',
    nonExplicitSupportedLngs: true,
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
