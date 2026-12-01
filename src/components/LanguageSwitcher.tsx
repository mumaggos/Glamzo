import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe, ChevronDown, ChevronUp } from 'lucide-react';
import { LANGUAGE_OPTIONS, isSupportedLang, normalizeLangCode } from '../utils/languages';

interface LanguageSwitcherProps {
  variant?: 'header' | 'footer' | 'drawer';
}

export default function LanguageSwitcher({ variant = 'header' }: LanguageSwitcherProps) {
  const { i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentCode = normalizeLangCode(i18n.language);
  const currentLang = LANGUAGE_OPTIONS.find((l) => l.code === currentCode) || LANGUAGE_OPTIONS[0];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const changeLanguage = (lng: string) => {
    i18n.changeLanguage(lng);
    setIsOpen(false);

    const pathParts = location.pathname.split('/');
    let newPath = location.pathname;

    if (pathParts[1] && isSupportedLang(pathParts[1])) {
      pathParts[1] = lng;
      newPath = pathParts.join('/');
    } else {
      newPath = '/' + lng + (location.pathname === '/' ? '' : location.pathname);
    }

    if (lng === 'pt') {
      newPath = newPath.replace(/^\/pt/, '') || '/';
    }

    navigate(newPath + location.search + location.hash, { replace: true });
  };

  if (variant === 'drawer') {
    return (
      <div className="mb-3">
        <div className="grid grid-cols-4 gap-1.5">
          {LANGUAGE_OPTIONS.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => changeLanguage(lang.code)}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                currentLang.code === lang.code
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {lang.shortLabel}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const isFooter = variant === 'footer';

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Change language"
        className={
          isFooter
            ? 'flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500/20'
            : 'flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:text-slate-950 hover:border-purple-400 shadow-sm text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap'
        }
      >
        <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <span>{isFooter ? currentLang.label : currentLang.shortLabel}</span>
        {isFooter ? (
          isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />
        ) : (
          <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        )}
      </button>

      {isOpen && (
        <div
          className={`absolute ${
            isFooter ? 'bottom-full mb-2' : 'top-full mt-2'
          } right-0 w-44 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-[99999]`}
        >
          {LANGUAGE_OPTIONS.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => changeLanguage(lang.code)}
              className={`w-full text-left px-4 py-2.5 text-[12px] font-sans transition-colors flex items-center justify-between ${
                currentLang.code === lang.code
                  ? 'bg-purple-50 text-purple-700 font-bold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>{lang.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
