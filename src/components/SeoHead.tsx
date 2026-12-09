import React, { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { SUPPORTED_LANGS, getLangFromPath, getLanguageMeta, getRegionalRouteDefaultLang, isMultiLangHreflangRoute, stripLangPrefix } from '../utils/languages';

interface SeoHeadProps {
  title: string;
  description: string;
  image?: string;
  url?: string;
  schema?: any;
  noindex?: boolean;
  isStorefront?: boolean;
  disableHreflang?: boolean;
}

export default function SeoHead({ title, description, image, url, schema, noindex = false, isStorefront = false, disableHreflang = false }: SeoHeadProps) {
  const globalDesc = description.length > 158 ? description.substring(0, 155) + '...' : description;
  const ogDesc = description.length > 158 ? description.substring(0, 155) + '...' : description;
  const location = useLocation();
  const currentPath = location.pathname;
  const basePath = stripLangPrefix(currentPath);

  const domain = 'https://www.glamzo.pt';
  const normalizedPath = currentPath.length > 1 ? currentPath.replace(/\/+$/, '') : currentPath;
  const selfUrl = `${domain}${normalizedPath}`;
  const ogUrl = url || selfUrl;
  const ogImage = image || `${domain}/favicon-v2.svg`;

  const pathLang = getLangFromPath(currentPath);
  const currentLang = (pathLang === 'pt' && getRegionalRouteDefaultLang(currentPath)) || pathLang;
  const { htmlLang, ogLocale } = getLanguageMeta(currentLang);
  const emitHreflang = !noindex && !disableHreflang && (!url || url === selfUrl) && isMultiLangHreflangRoute(basePath, isStorefront);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = htmlLang;
    const canonicals = Array.from(document.head.querySelectorAll('link[rel="canonical"]')) as HTMLLinkElement[];
    if (canonicals.length > 1) {
      canonicals.slice(0, -1).forEach((el) => el.remove());
    }
    const activeCanonical = canonicals[canonicals.length - 1];
    if (activeCanonical && activeCanonical.href !== ogUrl) {
      activeCanonical.href = ogUrl;
    }
    const robotsTags = Array.from(document.head.querySelectorAll('meta[name="robots"]')) as HTMLMetaElement[];
    if (robotsTags.length > 1) robotsTags.slice(0, -1).forEach((el) => el.remove());
    const ogUrls = Array.from(document.head.querySelectorAll('meta[property="og:url"]')) as HTMLMetaElement[];
    if (ogUrls.length > 1) ogUrls.slice(0, -1).forEach((el) => el.remove());
    if (ogUrls[ogUrls.length - 1]) ogUrls[ogUrls.length - 1].content = ogUrl;
    const ogLocales = Array.from(document.head.querySelectorAll('meta[property="og:locale"]')) as HTMLMetaElement[];
    if (ogLocales.length > 1) ogLocales.slice(0, -1).forEach((el) => el.remove());
    if (ogLocales[ogLocales.length - 1]) ogLocales[ogLocales.length - 1].content = ogLocale;
    const descs = Array.from(document.head.querySelectorAll('meta[name="description"]')) as HTMLMetaElement[];
    if (descs.length > 1) descs.slice(0, -1).forEach((el) => el.remove());
    if (descs[descs.length - 1]) descs[descs.length - 1].content = globalDesc;
  }, [htmlLang, ogUrl, ogLocale, globalDesc]);

  return (
    <Helmet>
      <html lang={htmlLang} />
      <title>{title}</title>
      {!noindex && <link rel="canonical" href={ogUrl} />}
      <meta name="description" content={globalDesc} />
      <meta
        name="robots"
        content={noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}
      />

      <meta property="og:title" content={title} />
      <meta property="og:description" content={ogDesc} />
      <meta property="og:url" content={ogUrl} />
      <meta property="og:site_name" content="Glamzo" />
      <meta property="og:image" content={ogImage} />
      <meta property="og:type" content="website" />
      <meta property="og:locale" content={ogLocale} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={ogDesc} />
      <meta name="twitter:image" content={ogImage} />

      {emitHreflang && SUPPORTED_LANGS.map((lang) => {
        const langPrefix = lang === 'pt' ? '' : `/${lang}`;
        const href = `${domain}${langPrefix}${basePath === '/' ? '' : basePath}`;

        const links = [];

        if (lang === 'pt') {
          links.push(<link key="pt-PT" rel="alternate" hrefLang="pt-PT" href={href} />);
        } else if (lang === 'en') {
          links.push(<link key="en" rel="alternate" hrefLang="en" href={href} />);
          links.push(<link key="en-US" rel="alternate" hrefLang="en-US" href={href} />);
          links.push(<link key="en-GB" rel="alternate" hrefLang="en-GB" href={href} />);
        } else if (lang === 'fr') {
          links.push(<link key="fr" rel="alternate" hrefLang="fr" href={href} />);
          links.push(<link key="fr-BE" rel="alternate" hrefLang="fr-BE" href={href} />);
        } else if (lang === 'nl') {
          links.push(<link key="nl" rel="alternate" hrefLang="nl" href={href} />);
          links.push(<link key="nl-BE" rel="alternate" hrefLang="nl-BE" href={href} />);
        } else {
          links.push(<link key={lang} rel="alternate" hrefLang={lang} href={href} />);
        }

        return links;
      })}
      {emitHreflang && <link rel="alternate" hrefLang="x-default" href={`${domain}${basePath}`} />}

      {schema && (
        <script type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      )}
    </Helmet>
  );
}

