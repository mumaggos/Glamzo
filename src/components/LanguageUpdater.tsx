import React, { useEffect } from 'react';
import { useLocation, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isSupportedLang, normalizeLangCode } from '../utils/languages';

const BOT_UA_REGEX = /bot|crawl|spider|slurp|bing|google|yandex|duckduck|baidu|applebot|headless|lighthouse/i;

export default function LanguageUpdater() {
  const location = useLocation();
  const navigate = useNavigate();
  const { i18n } = useTranslation();

  useEffect(() => {
    const pathParts = location.pathname.split('/');
    const urlLang = pathParts[1];

    if (urlLang && isSupportedLang(urlLang)) {
      if (normalizeLangCode(i18n.language) !== urlLang || i18n.language !== urlLang) {
        i18n.changeLanguage(urlLang);
      }
      return;
    }

    const isBot = typeof navigator !== 'undefined' && BOT_UA_REGEX.test(navigator.userAgent || '');
    if (isBot) {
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

  return <Outlet />;
}
