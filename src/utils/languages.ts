export const SUPPORTED_LANGS = ['pt', 'en', 'es', 'fr', 'de', 'nl', 'it'] as const;
export type SupportedLang = (typeof SUPPORTED_LANGS)[number];

export const NON_DEFAULT_LANGS: Exclude<SupportedLang, 'pt'>[] = ['en', 'es', 'fr', 'de', 'nl', 'it'];

export interface LanguageOption {
  code: SupportedLang;
  label: string;
  shortLabel: string;
  htmlLang: string;
  ogLocale: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'pt', label: 'PT (Português)', shortLabel: 'PT', htmlLang: 'pt-PT', ogLocale: 'pt_PT' },
  { code: 'en', label: 'EN (English)', shortLabel: 'EN', htmlLang: 'en-US', ogLocale: 'en_US' },
  { code: 'es', label: 'ES (Español)', shortLabel: 'ES', htmlLang: 'es-ES', ogLocale: 'es_ES' },
  { code: 'fr', label: 'FR (Français)', shortLabel: 'FR', htmlLang: 'fr-FR', ogLocale: 'fr_FR' },
  { code: 'de', label: 'DE (Deutsch)', shortLabel: 'DE', htmlLang: 'de-DE', ogLocale: 'de_DE' },
  { code: 'nl', label: 'NL (Nederlands)', shortLabel: 'NL', htmlLang: 'nl-NL', ogLocale: 'nl_NL' },
  { code: 'it', label: 'IT (Italiano)', shortLabel: 'IT', htmlLang: 'it-IT', ogLocale: 'it_IT' },
];

export function isSupportedLang(lang: string | undefined | null): lang is SupportedLang {
  return Boolean(lang && (SUPPORTED_LANGS as readonly string[]).includes(lang));
}

export function normalizeLangCode(lang: string | undefined | null): SupportedLang {
  const base = (lang || 'pt').split('-')[0].toLowerCase();
  return isSupportedLang(base) ? base : 'pt';
}

export function stripLangPrefix(pathname: string): string {
  const parts = pathname.split('/');
  if (parts[1] && isSupportedLang(parts[1])) {
    const stripped = '/' + parts.slice(2).join('/');
    return stripped === '//' || stripped === '' ? '/' : stripped;
  }
  return pathname || '/';
}

export function getLangFromPath(pathname: string): SupportedLang {
  const parts = pathname.split('/');
  if (parts[1] && isSupportedLang(parts[1])) {
    return parts[1];
  }
  return 'pt';
}

export function getLanguageMeta(lang: string | undefined | null): LanguageOption {
  const code = normalizeLangCode(lang);
  return LANGUAGE_OPTIONS.find((l) => l.code === code) || LANGUAGE_OPTIONS[0];
}
