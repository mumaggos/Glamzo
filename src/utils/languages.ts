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

export const BOT_UA_REGEX = /bot|crawl|spider|slurp|bing|google|yandex|duckduck|baidu|applebot|headless|lighthouse|facebookexternalhit|facebot|whatsapp|instagram|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|pinterest|chatgpt-user|oai-searchbot|claude-web|claudebot|perplexity|ahrefs|semrush|screaming|siteimprove|gtmetrix|pingdom|vercel|curl|wget/i;

export function isCrawlerUserAgent(): boolean {
  return typeof navigator !== 'undefined' && BOT_UA_REGEX.test(navigator.userAgent || '');
}

export function getRegionalRouteDefaultLang(pathname: string): SupportedLang | null {
  const lower = (pathname || '').toLowerCase();
  if (lower.includes('partner-local-salon-software-deutschland') || lower.includes('partner-local-salon-software-germany')) return 'de';
  if (lower.includes('partner-local-salon-software-nederland') || lower.includes('partner-local-salon-software-netherlands') || lower.includes('partner-local-salon-software-belgie')) return 'nl';
  if (lower.includes('partner-local-gestionale-salone-italia')) return 'it';
  if (lower.includes('partner-local-logiciel-salon-coiffure-france')) return 'fr';
  if (lower.includes('partner-local-software-peluquerias-espana')) return 'es';
  if (
    lower.includes('partner-local-salon-software-uk') ||
    lower.includes('partner-local-salon-software-usa') ||
    lower.includes('partner-local-salon-software-greece') ||
    lower === '/salon-booking-software'
  ) {
    return 'en';
  }
  if (lower.startsWith('/software-saloes/')) {
    const city = lower.split('/')[2] || '';
    if (['berlin', 'munchen', 'hamburg'].includes(city)) return 'de';
    if (['amsterdam', 'rotterdam', 'antwerpen', 'gent'].includes(city)) return 'nl';
    if (['paris', 'lyon', 'bruxelles'].includes(city)) return 'fr';
    if (['milano', 'roma'].includes(city)) return 'it';
    if (['madrid', 'barcelona'].includes(city)) return 'es';
    if (['london', 'manchester'].includes(city)) return 'en';
  }
  return null;
}

export const MULTI_LANG_CORE_ROUTES = new Set([
  '/',
  '/explore',
  '/partner',
  '/salon-booking-software',
  '/calculadora-comissoes-salao',
  '/sobre-nos',
  '/contactos',
  '/faq-parceiro',
]);

export function isMultiLangHreflangRoute(basePath: string, isStorefront = false): boolean {
  if (isStorefront) return true;
  const clean = basePath === '/' ? '/' : basePath.replace(/\/+$/, '');
  if (MULTI_LANG_CORE_ROUTES.has(clean)) return true;
  if (/^\/software-para\/[^/]+$/.test(clean)) return true;
  if (/^\/alternativa-[^/]+$/.test(clean)) return true;
  if (/^\/categoria\/[^/]+$/.test(clean)) return true;
  return false;
}
