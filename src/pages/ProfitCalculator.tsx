import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Calculator, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { LocalizedLink } from '../components/LocalizedLink';
import SeoHead from '../components/SeoHead';

const DATE_LOCALES: Record<string, string> = {
  pt: 'pt-PT',
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  nl: 'nl-NL',
  it: 'it-IT',
};

export default function ProfitCalculator() {
  const { t, i18n } = useTranslation();
  const activeLang = (i18n.language || 'pt').split('-')[0].toLowerCase();
  const langPrefix = activeLang === 'pt' ? '' : `/${activeLang}`;
  const intlLocale = DATE_LOCALES[activeLang] || 'en-US';

  const [appointments, setAppointments] = useState(15);
  const [ticket, setTicket] = useState(25);
  const [commission, setCommission] = useState(20);
  const [daysOpen, setDaysOpen] = useState(22);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const monthlyRevenue = appointments * ticket * daysOpen;
  const monthlyFees = monthlyRevenue * (commission / 100);
  const yearlyFees = monthlyFees * 12;

  const formatEur = (val: number, maxFraction = 2) =>
    new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: maxFraction,
    }).format(val);

  const pageUrl = `https://www.glamzo.pt${langPrefix}/calculadora-comissoes-salao`;

  const calculatorSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "name": t('calculator.seoTitle'),
        "url": pageUrl,
        "applicationCategory": "FinanceApplication",
        "operatingSystem": "Web",
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "EUR"
        }
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Glamzo", "item": `https://www.glamzo.pt${langPrefix || '/'}` },
          { "@type": "ListItem", "position": 2, "name": t('calculator.breadcrumbName'), "item": pageUrl }
        ]
      }
    ]
  };

  return (
    <main className="min-h-screen bg-slate-50 pt-24 pb-20">
      <SeoHead 
        title={t('calculator.seoTitle')}
        description={t('calculator.seoDesc')}
        url={pageUrl}
        schema={calculatorSchema}
      />
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-indigo-50 border border-indigo-100 rounded-full text-xs font-black tracking-widest text-indigo-600 mb-6 uppercase shadow-sm">
            <Calculator className="w-4 h-4" />
            <span>{t('calculator.badge')}</span>
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-slate-900 mb-6 leading-tight">
            {t('calculator.heroHeadingBefore')}
            <span className="text-rose-500">{t('calculator.heroHeadingHighlight')}</span>
            {t('calculator.heroHeadingAfter')}
          </h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto font-medium leading-relaxed">
            {t('calculator.heroParagraph')}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 mb-16">
          {/* Inputs */}
          <div className="bg-white p-8 rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100">
            <h3 className="text-xl font-bold text-slate-900 mb-8">{t('calculator.yourNumbers')}</h3>
            
            <div className="space-y-8">
              <div>
                <label className="flex justify-between text-sm font-bold text-slate-700 mb-3">
                  <span>{t('calculator.apptsPerDay')}</span>
                  <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">{appointments}</span>
                </label>
                <input type="range" min="1" max="100" value={appointments} onChange={(e) => setAppointments(Number(e.target.value))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
              </div>

              <div>
                <label className="flex justify-between text-sm font-bold text-slate-700 mb-3">
                  <span>{t('calculator.avgServicePrice')}</span>
                  <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">{ticket} €</span>
                </label>
                <input type="range" min="5" max="150" value={ticket} onChange={(e) => setTicket(Number(e.target.value))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
              </div>

              <div>
                <label className="flex justify-between text-sm font-bold text-slate-700 mb-3">
                  <span>{t('calculator.daysOpenLabel')}</span>
                  <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">{t('calculator.daysValue', { count: daysOpen })}</span>
                </label>
                <input type="range" min="10" max="31" value={daysOpen} onChange={(e) => setDaysOpen(Number(e.target.value))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
              </div>

              <div>
                <label className="flex justify-between text-sm font-bold text-slate-700 mb-3">
                  <span>{t('calculator.platformCommLabel')}</span>
                  <span className="text-rose-500 bg-rose-50 px-2 py-0.5 rounded-md">{commission}%</span>
                </label>
                <input type="range" min="0" max="40" step="0.5" value={commission} onChange={(e) => setCommission(Number(e.target.value))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-rose-500" />
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-8 rounded-3xl shadow-xl text-white relative overflow-hidden flex flex-col justify-center">
            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-rose-500/20 rounded-full blur-2xl"></div>
            <div className="absolute bottom-0 left-0 -mb-4 -ml-4 w-32 h-32 bg-indigo-500/20 rounded-full blur-2xl"></div>
            
            <h3 className="text-xl font-bold text-white mb-8 relative z-10">{t('calculator.realCostTitle')}</h3>
            
            <div className="space-y-6 relative z-10">
              <div className="bg-white/5 rounded-2xl p-5 border border-white/10">
                <div className="text-sm text-slate-400 font-medium mb-1">{t('calculator.monthlyRevenueLabel')}</div>
                <div className="text-2xl font-bold">{formatEur(monthlyRevenue)}</div>
              </div>
              
              <div className="bg-rose-500/10 rounded-2xl p-5 border border-rose-500/20">
                <div className="text-sm text-rose-300 font-medium mb-1">{t('calculator.monthlyFeesLabel')}</div>
                <div className="text-3xl font-black text-rose-400">{formatEur(monthlyFees)}</div>
              </div>
              
              <div className="bg-rose-500/20 rounded-2xl p-8 border border-rose-500/30 transform hover:scale-[1.02] transition-transform">
                <div className="text-sm text-rose-200 font-bold mb-2 flex items-center gap-2 uppercase tracking-wider">
                  <AlertCircle className="w-5 h-5" /> 
                  {t('calculator.yearlyLossLabel')}
                </div>
                <div className="text-5xl font-black text-rose-400">{formatEur(yearlyFees)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="bg-purple-50 rounded-3xl p-8 sm:p-12 text-center border border-purple-100 shadow-lg relative overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-lg h-32 bg-purple-200/50 rounded-full blur-3xl -z-10"></div>
          
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mb-4">
            {t('calculator.glamzoZeroTitlePrefix')}
            <span className="text-emerald-600">{formatEur(yearlyFees, 0)}</span>
            {t('calculator.glamzoZeroTitleSuffix')}
          </h2>
          <p className="text-slate-600 mb-8 max-w-2xl mx-auto font-medium text-lg leading-relaxed">
            {t('calculator.glamzoZeroDescPrefix')}
            <strong className="text-slate-900">4,99€{t('calculator.perMonth')}</strong>
            {t('calculator.glamzoZeroDescSuffix')}
          </p>
          
          <div className="flex flex-col sm:flex-row justify-center items-center gap-4">
            <LocalizedLink
              to="/partner/signup"
              className="w-full sm:w-auto bg-gradient-to-r from-purple-600 to-rose-500 hover:from-purple-500 hover:to-rose-400 text-white font-black py-4 px-10 rounded-2xl text-lg tracking-wide transition-all shadow-xl shadow-purple-900/30 hover:scale-105 border border-white/20 flex items-center justify-center gap-2"
            >
              {t('calculator.createFreeAccount')}
              <ArrowRight className="w-5 h-5" />
            </LocalizedLink>
          </div>
          <ul className="mt-8 flex flex-col sm:flex-row justify-center gap-4 sm:gap-8 text-sm font-bold text-slate-600">
            <li className="flex items-center justify-center gap-2"><CheckCircle2 className="w-5 h-5 text-emerald-500" /> {t('calculator.noLoyalty')}</li>
            <li className="flex items-center justify-center gap-2"><CheckCircle2 className="w-5 h-5 text-emerald-500" /> {t('calculator.zeroComm')}</li>
            <li className="flex items-center justify-center gap-2"><CheckCircle2 className="w-5 h-5 text-emerald-500" /> {t('calculator.freeMigration')}</li>
          </ul>
        </div>

      </div>
    </main>
  );
}

