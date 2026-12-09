import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import HttpBackend from 'i18next-http-backend';

import { SUPPORTED_LANGS, isCrawlerUserAgent, normalizeLangCode } from './utils/languages';

const isBotUserAgent = isCrawlerUserAgent();

function markI18nDomReady(lng?: string) {
  if (typeof document === 'undefined') return;
  const normalized = normalizeLangCode(lng || i18n.language);
  const bundle = i18n.getResourceBundle(normalized, 'translation');
  if (bundle && Object.keys(bundle).length > 0) {
    document.documentElement.dataset.i18nReady = normalized;
  }
}

i18n.on('initialized', () => markI18nDomReady());
i18n.on('languageChanged', (lng) => markI18nDomReady(lng));
i18n.on('loaded', () => markI18nDomReady());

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
  }).then(() => markI18nDomReady());

export default i18n;
