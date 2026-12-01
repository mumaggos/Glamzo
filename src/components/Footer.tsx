import { LocalizedLink } from '../components/LocalizedLink';
import React from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { stripLangPrefix } from '../utils/languages';
import LanguageSwitcher from './LanguageSwitcher';

export default function Footer() {
  const location = useLocation();
  const { t } = useTranslation();

  const cleanPath = stripLangPrefix(location.pathname);
  const isDashboardOrAdmin =
    cleanPath.startsWith('/dashboard') ||
    cleanPath.startsWith('/admin') ||
    cleanPath.startsWith('/staff') ||
    cleanPath.startsWith('/partner/dashboard') ||
    cleanPath.startsWith('/chamadas');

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
            <div>
              <a
                href="https://pt.trustpilot.com/review/glamzo.pt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-xl shadow-sm hover:bg-slate-50 transition group"
              >
                <div className="w-6 h-6 bg-[#00B67A] rounded flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <svg viewBox="0 0 512 512" className="w-4 h-4 text-white" fill="currentColor">
                    <path d="M256 36.8l56.5 174.1h183.1L347.5 318.5l56.5 174.1L256 384.9 108 492.6l56.5-174.1L16.4 210.9h183.1L256 36.8z" />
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
            <h3 className="font-bold text-slate-900 mb-4">{t('footer.nicheSoftwareTitle', 'Software por Atividade')}</h3>
            <ul className="flex flex-col gap-2 text-sm text-slate-600">
              <li><LocalizedLink to="/software-para/barbearias" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">{t('footer.nicheBarbers', 'Software para Barbearias')}</LocalizedLink></li>
              <li><LocalizedLink to="/software-para/cabeleireiros" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">{t('footer.nicheHair', 'Salões de Cabeleireiro')}</LocalizedLink></li>
              <li><LocalizedLink to="/software-para/clinicas-de-estetica" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">{t('footer.nicheAesthetics', 'Clínicas de Estética')}</LocalizedLink></li>
              <li><LocalizedLink to="/software-para/manicures-nails" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">{t('footer.nicheNails', 'Manicures & Nail Bars')}</LocalizedLink></li>
              <li><LocalizedLink to="/software-para/spas" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">{t('footer.nicheSpas', 'Spas & Terapias')}</LocalizedLink></li>
              <li><LocalizedLink to="/software-para/pestanas-sobrancelhas" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">{t('footer.nicheLashes', 'Lash & Brow Designers')}</LocalizedLink></li>
              <li><LocalizedLink to="/software-para/tatuagens-piercing" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">{t('footer.nicheTattoo', 'Tatuagem & Piercing')}</LocalizedLink></li>
              <li><LocalizedLink to="/software-para/podologia" className="hover:text-purple-600 focus:outline-none focus:underline font-medium">{t('footer.nichePodiatry', 'Clínicas de Podologia')}</LocalizedLink></li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 mb-4">{t('footer.company')}</h3>
            <ul className="flex flex-col gap-2 text-sm text-slate-600">
              <li><LocalizedLink to="/sobre-nos" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.about')}</LocalizedLink></li>
              <li><LocalizedLink to="/contactos" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.contacts')}</LocalizedLink></li>
              <li><LocalizedLink to="/recursos/blog" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.blogResources', 'Blog & Recursos')}</LocalizedLink></li>
              <li><LocalizedLink to="/calculadora-comissoes-salao" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.profitCalculator', 'Calculadora de Lucro')}</LocalizedLink></li>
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
              <li><LocalizedLink to="/alternativa-treatwell" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.altTreatwell', 'Alternativa à Treatwell')}</LocalizedLink></li>
              <li><LocalizedLink to="/alternativa-fresha" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.altFresha', 'Alternativa ao Fresha')}</LocalizedLink></li>
              <li><LocalizedLink to="/alternativa-booksy" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.altBooksy', 'Alternativa à Booksy')}</LocalizedLink></li>
              <li><LocalizedLink to="/alternativa-planity" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.altPlanity', 'Alternativa à Planity')}</LocalizedLink></li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 mb-4">{t('footer.forPartners')}</h3>
            <ul className="flex flex-col gap-2 text-sm text-slate-600">
              <li><LocalizedLink to="/partner" className="hover:text-purple-600 font-semibold text-purple-700 focus:outline-none focus:underline">{t('footer.discoverPro')} ({t('footer.freeTrialTag', '1 Mês Grátis')})</LocalizedLink></li>
              <li><LocalizedLink to="/partner/signup" className="hover:text-purple-600 font-bold text-slate-900 focus:outline-none focus:underline">{t('footer.registerSalon')} ({t('footer.monthlyPriceTag', '4,99€/mês')})</LocalizedLink></li>
              <li><LocalizedLink to="/partner/login" className="hover:text-purple-600 focus:outline-none focus:underline">{t('footer.partnerLogin')}</LocalizedLink></li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-[11px] text-slate-500 font-mono">
          <div>Glamzo © {new Date().getFullYear()}. {t('footer.allRightsReserved')}</div>
          <LanguageSwitcher variant="footer" />
        </div>
      </div>
    </footer>
  );
}
