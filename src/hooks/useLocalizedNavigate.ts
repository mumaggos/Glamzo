import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCallback } from 'react';
import { isSupportedLang, normalizeLangCode } from '../utils/languages';

export function useLocalizedNavigate() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();

  return useCallback((to: string | number | { pathname: string; [key: string]: any }, options?: any) => {
    if (typeof to === 'number') return navigate(to);

    const currentLang = normalizeLangCode(i18n.language);
    const isDefaultLang = currentLang === 'pt';

    let path = typeof to === 'string' ? to : to.pathname || '';
    const pathParts = path.split('/');

    if (pathParts[1] && isSupportedLang(pathParts[1])) {
      if (isDefaultLang) {
        pathParts.splice(1, 1);
        path = pathParts.join('/') || '/';
      } else {
        pathParts[1] = currentLang;
        path = pathParts.join('/');
      }
    } else {
      if (!isDefaultLang && path.startsWith('/')) {
        path = `/${currentLang}${path === '/' ? '' : path}`;
      }
    }

    if (typeof to === 'string') {
      navigate(path, options);
    } else {
      navigate({ ...to, pathname: path }, options);
    }
  }, [navigate, i18n.language]);
}
