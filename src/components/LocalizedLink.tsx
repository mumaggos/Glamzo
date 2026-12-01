import React from 'react';
import { Link, LinkProps } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isSupportedLang, normalizeLangCode } from '../utils/languages';

export const LocalizedLink: React.FC<LinkProps> = ({ to, children, ...props }) => {
  const { i18n } = useTranslation();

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

  const newTo = typeof to === 'string' ? path : { ...to, pathname: path };

  return (
    <Link to={newTo} {...props}>
      {children}
    </Link>
  );
};
