import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';

interface SeoHeadProps {
  title: string;
  description: string;
  image?: string;
  url?: string;
  schema?: any;
  noindex?: boolean;
}

export default function SeoHead({ title, description, image, url, schema, noindex = false }: SeoHeadProps) {
  const globalDesc = description.length > 158 ? description.substring(0, 155) + '...' : description;
  const ogDesc = description.length > 158 ? description.substring(0, 155) + '...' : description;
  const location = useLocation();
  const currentPath = location.pathname;
  const supportedLangs = ['pt', 'en', 'es', 'fr'];
  const pathParts = currentPath.split('/');
  let basePath = currentPath;
  
  if (pathParts[1] && supportedLangs.includes(pathParts[1])) {
    basePath = '/' + pathParts.slice(2).join('/');
  }
  
  if (basePath === '//' || basePath === '') basePath = '/';
  if (!basePath.startsWith('/')) basePath = '/' + basePath;

  const domain = 'https://www.glamzo.pt';
  const normalizedPath = currentPath.length > 1 ? currentPath.replace(/\/+$/, '') : currentPath;
  const ogUrl = url || `${domain}${normalizedPath}`;
  const ogImage = image || `${domain}/favicon-v2.svg`;

  const currentLang = (pathParts[1] && supportedLangs.includes(pathParts[1])) ? pathParts[1] : 'pt';
  const htmlLang = currentLang === 'pt' ? 'pt-PT' : currentLang === 'en' ? 'en-US' : currentLang === 'es' ? 'es-ES' : 'fr-FR';
  const ogLocale = currentLang === 'pt' ? 'pt_PT' : currentLang === 'en' ? 'en_US' : currentLang === 'es' ? 'es_ES' : 'fr_FR';

  return (
    <Helmet>
      <html lang={htmlLang} />
      <title>{title}</title>
      <link rel="canonical" href={ogUrl} />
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

      {!noindex && supportedLangs.map((lang) => {
        const langPrefix = lang === 'pt' ? '' : `/${lang}`;
        const href = `${domain}${langPrefix}${basePath === '/' ? '' : basePath}`;
        
        const links = [];
        
        if (lang === 'pt') {
          links.push(<link key="pt-PT" rel="alternate" hrefLang="pt-PT" href={href} />);
        } else if (lang === 'en') {
          links.push(<link key="en" rel="alternate" hrefLang="en" href={href} />);
          links.push(<link key="en-US" rel="alternate" hrefLang="en-US" href={href} />);
          links.push(<link key="en-GB" rel="alternate" hrefLang="en-GB" href={href} />);
        } else {
          links.push(<link key={lang} rel="alternate" hrefLang={lang} href={href} />);
        }
        
        return links;
      })}
      {!noindex && <link rel="alternate" hrefLang="x-default" href={`${domain}${basePath}`} />}
      
      {schema && (
        <script type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      )}
    </Helmet>
  );
}
