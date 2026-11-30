import { LocalizedLink } from '../components/LocalizedLink';
import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';

import { useLocation, useNavigate  } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe, ChevronDown, ChevronUp } from 'lucide-react';
import { useLocalizedNavigate } from '../hooks/useLocalizedNavigate';

export default function Footer() {
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const [isLangOpen, setIsLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  const navigate = useLocalizedNavigate();
  const nativeNavigate = useNavigate();
  const changeLanguage = (lng: string) => { 
     i18n.changeLanguage(lng);
     setIsLangOpen(false);
     
     // Build the new URL
     const pathParts = location.pathname.split('/');
     const supportedLangs = ['pt', 'en', 'es', 'fr'];
     let newPath = location.pathname;
     
     if (pathParts[1] && supportedLangs.includes(pathParts[1])) {
        pathParts[1] = lng;
        newPath = pathParts.join('/');
     } else {
        newPath = '/' + lng + (location.pathname === '/' ? '' : location.pathname);
     }
     if (lng === 'pt') {
       newPath = newPath.replace(/^\/pt/, '') || '/';
     }
     nativeNavigate(newPath + location.search + location.hash, { replace: true });
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setIsLangOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const languages = [
    { code: 'pt', label: 'PT (Português)' },
    { code: 'en', label: 'EN (English)' },
    { code: 'es', label: 'ES (Español)' },
    { code: 'fr', label: 'FR (Français)' },
  ];

  const currentLangCode = (i18n.language || 'pt').split('-')[0].toLowerCase();
  const currentLang = languages.find(l => l.code === currentLangCode) || languages[0];

  const isDashboardOrAdmin = location.pathname.startsWith('/dashboard') || location.pathname.startsWith('/admin') || location.pathname.startsWith('/staff') || location.pathname.startsWith('/partner/dashboard') || location.pathname.startsWith('/chamadas');
  
  if (isDashboardOrAdmin) return null;
  return (
    <footer className="border-t border-slate-100 mt-auto bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-8 mb-8 pb-8 border-b border-slate-100">
          <div className="sm:col-span-2 md:col-span-1">
            <h2 className="font-bold text-slate-900 mb-4 whitespace-nowrap">Glamzo</h2>
            <p className="text-sm text-slate-600 mb-4 pr-4">
              {t('footer.description')}
            </p>
            {/* Botão Trustpilot */}
            <div>
              <a 
                href="https://pt.trustpilot.com/review/glamzo.pt" 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-xl shadow-sm hover:bg-slate-50 transition group"
              >
                <div className="w-6 h-6 bg-[#00B67A] rounded flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <svg viewBox="0 0 512 512" className="w-4 h-4 text-white" fill="currentColor">
                    <path d="M256 36.8l56.5 174.1h183.1L347.5 318.5l56.5 174.1L256 384.9 108 492.6l56.5-174.1L16.4 210.9h183.1L256 36.8z"/>
                  </svg>
                </div>
                <div className="flex flex-col text-left">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider leading-none">{t('footer.rateUs')}</span>
                  <span className="text-xs font-black text-slate-900 leading-none mt-1">Trustpilot</span>
                </div>
              </a>
            </div>
          </div>

          {/* Software por Nicho (SEO Link Equity) */}
          <div>
            <h3 className="font-bold text-slate-900 mb-4">Software por Atividade</h3>
            <ul className="flex flex-col gap-2 text-sm text-slate-600">
              <li><Link to="/software-para/barbearias" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">Software para Barbearias</Link></li>
              <li><Link to="/software-para/cabeleireiros" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">Salões de Cabeleireiro</Link></li>
              <li><Link to="/software-para/clinicas-de-estetica" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">Clínicas de Estética</Link></li>
              <li><Link to="/software-para/manicures-nails" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">Manicures & Nail Bars</Link></li>
              <li><Link to="/software-para/spas" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">Spas & Terapias</Link></li>
              <li><Link to="/software-para/pestanas-sobrancelhas" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">Lash & Brow Designers</Link></li>
              <li><Link to="/software-para/tatuagens-piercing" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">Tatuagem & Piercing</Link></li>
              <li><Link to="/software-para/podologia" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">Clínicas de Podologia</Link></li>
            </ul>
          </div>
          
          <div>
            <h3 className="font-bold text-slate-900 mb-4">{t('footer.company')}</h3>
            <ul className="flex flex-col gap-2 text-sm text-slate-600">
              <li><LocalizedLink to="/sobre-nos" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.about')}</LocalizedLink></li>
              <li><LocalizedLink to="/contactos" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.contacts')}</LocalizedLink></li>
              <li><LocalizedLink to="/recursos/blog" className="hover:text-purple-600 focus:outline-none focus:underline">Blog & Recursos</LocalizedLink></li>
              <li><LocalizedLink to="/calculadora-comissoes-salao" className="hover:text-purple-600 focus:outline-none focus:underline">Calculadora de Lucro</LocalizedLink></li>
              <li><LocalizedLink to="/faq-cliente" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.faqCustomer')}</LocalizedLink></li>
              <li><LocalizedLink to="/faq-parceiro" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.faqPartner')}</LocalizedLink></li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 mb-4">{t('footer.legalSupport')}</h3>
            <ul className="flex flex-col gap-2 text-sm text-slate-600">
              <li><LocalizedLink to="/termos-e-condicoes" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.termsAndConditions')}</LocalizedLink></li>
              <li><LocalizedLink to="/politica-de-privacidade" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.privacyPolicy')}</LocalizedLink></li>
              <li><LocalizedLink to="/politica-de-pagamentos" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.paymentTerms')}</LocalizedLink></li>
              <li><LocalizedLink to="/politica-de-cancelamentos" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.cancellations')}</LocalizedLink></li>
              <li><LocalizedLink to="/alternativa-treatwell" className="hover:text-purple-600 focus:outline-none focus:underline">Alternativa à Treatwell</LocalizedLink></li>
              <li><LocalizedLink to="/alternativa-fresha" className="hover:text-purple-600 focus:outline-none focus:underline">Alternativa ao Fresha</LocalizedLink></li>
              <li><LocalizedLink to="/alternativa-booksy" className="hover:text-purple-600 focus:outline-none focus:underline">Alternativa à Booksy</LocalizedLink></li>
              <li><LocalizedLink to="/alternativa-planity" className="hover:text-purple-600 focus:outline-none focus:underline">Alternativa à Planity</LocalizedLink></li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 mb-4">{t('footer.forPartners')}</h3>
            <ul className="flex flex-col gap-2 text-sm text-slate-600">
              <li><LocalizedLink to="/partner" className="hover:text-purple-600 font-semibold text-purple-700 focus:outline-none focus:underline">{t('footer.discoverPro')} (1 Mês Grátis)</LocalizedLink></li>
              <li><LocalizedLink to="/partner/signup" className="hover:text-purple-600 font-bold text-slate-900 focus:outline-none focus:underline">{t('footer.registerSalon')} (4,99€/mês)</LocalizedLink></li>
              <li><LocalizedLink to="/partner/login" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.partnerLogin')}</LocalizedLink></li>
            </ul>
          </div>
        </div>

        
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-[11px] text-slate-500 font-mono">
          <div>Glamzo © {new Date().getFullYear()}. {t('footer.allRightsReserved')}</div>
          
          <div className="relative" ref={langRef}>
            <button 
              onClick={() => setIsLangOpen(!isLangOpen)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{currentLang.label}</span>
              {isLangOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            
            {isLangOpen && (
              <div className="absolute bottom-full right-0 mb-2 w-40 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50">
                {languages.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => changeLanguage(lang.code)}
                    className={`w-full text-left px-4 py-2.5 text-[12px] font-sans transition-colors ${currentLang.code === lang.code ? 'bg-purple-50 text-purple-700 font-bold' : 'text-slate-700 hover:bg-slate-50'}`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
