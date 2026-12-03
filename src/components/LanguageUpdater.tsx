import React, { useEffect, useRef } from 'react';
import { useLocation, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  getRegionalRouteDefaultLang,
  isCrawlerUserAgent,
  isSupportedLang,
  normalizeLangCode,
} from '../utils/languages';

export default function LanguageUpdater() {
  const location = useLocation();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const initialPageTrackedRef = useRef<string | null>(
    typeof window !== 'undefined' ? window.location.pathname + window.location.search : null
  );

  useEffect(() => {
    const pathParts = location.pathname.split('/');
    const urlLang = pathParts[1];

    // Normalize /pt and /pt/* to unprefixed default Portuguese canonical routes
    if (urlLang === 'pt') {
      if (normalizeLangCode(i18n.language) !== 'pt') {
        i18n.changeLanguage('pt');
      }
      const cleanPtPath = ('/' + pathParts.slice(2).join('/')).replace(/\/+$/, '') || '/';
      navigate(`${cleanPtPath}${location.search}${location.hash}`, { replace: true });
      return;
    }

    if (urlLang && isSupportedLang(urlLang)) {
      if (normalizeLangCode(i18n.language) !== urlLang || i18n.language !== urlLang) {
        i18n.changeLanguage(urlLang);
      }
      return;
    }

    // Keep regional & English software pSEO landing pages at their canonical URL and match their target language
    const regionalLang = getRegionalRouteDefaultLang(location.pathname);
    if (regionalLang) {
      if (normalizeLangCode(i18n.language) !== regionalLang) {
        i18n.changeLanguage(regionalLang);
      }
      return;
    }

    if (isCrawlerUserAgent()) {
      if (normalizeLangCode(i18n.language) !== 'pt') {
        i18n.changeLanguage('pt');
      }
      return;
    }

    const currentLang = normalizeLangCode(i18n.language);
    if (currentLang !== 'pt') {
      navigate(`/${currentLang}${location.pathname === '/' ? '' : location.pathname}${location.search}${location.hash}`, { replace: true });
    }
  }, [location.pathname, location.search, location.hash, i18n.language, navigate]);

  // Ensure GA4 records every SPA route transition (after SeoHead updates document.title)
  useEffect(() => {
    const currentUrl = location.pathname + location.search;
    if (initialPageTrackedRef.current === currentUrl) {
      initialPageTrackedRef.current = null;
      return;
    }
    initialPageTrackedRef.current = null;
    const timer = setTimeout(() => {
      if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
        (window as any).gtag('event', 'page_view', {
          page_path: currentUrl,
          page_location: window.location.href,
          page_title: document.title,
        });
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [location.pathname, location.search]);

  return <Outlet />;
}

