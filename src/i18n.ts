import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import HttpBackend from 'i18next-http-backend';

import { SUPPORTED_LANGS } from './utils/languages';

const BOT_UA_REGEX = /bot|crawl|spider|slurp|bing|google|yandex|duckduck|baidu|applebot|headless|lighthouse/i;
const isBotUserAgent = typeof navigator !== 'undefined' && BOT_UA_REGEX.test(navigator.userAgent || '');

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
