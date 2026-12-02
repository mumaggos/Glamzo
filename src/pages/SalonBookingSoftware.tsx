import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import SeoHead from '../components/SeoHead';
import { LocalizedLink } from '../components/LocalizedLink';
import {
  CalendarCheck,
  Users,
  CreditCard,
  TrendingUp,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';

export default function SalonBookingSoftware() {
  const { t } = useTranslation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const pageTitle = t('salonSoftware.seoTitle', 'Salon Booking Software & Management Platform | Glamzo');
  const pageDesc = t('salonSoftware.seoDesc', 'Salon booking and management software for beauty businesses. Manage appointments, clients and your business with 0% commission.');

  const softwareSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "url": "https://www.glamzo.pt/salon-booking-software",
        "name": "Glamzo Salon Software"
      },
      {
        "@type": "Organization",
        "name": "Glamzo",
        "url": "https://www.glamzo.pt",
        "logo": "https://www.glamzo.pt/favicon-v2.svg"
      },
      {
        "@type": "SoftwareApplication",
        "name": "Glamzo",
        "operatingSystem": "Web",
        "applicationCategory": "BusinessApplication",
        "description": pageDesc,
        "url": "https://www.glamzo.pt/salon-booking-software",
        "offers": {
          "@type": "Offer",
          "price": "4.99",
          "priceCurrency": "EUR"
        }
      }
    ]
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans selection:bg-purple-100 selection:text-purple-900">
      <SeoHead
        title={pageTitle}
        description={pageDesc}
        schema={softwareSchema}
      />

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-100 text-center">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-50 text-purple-700 font-semibold text-xs mb-8">
            <CheckCircle2 className="w-4 h-4" />
            <span>{t('salonSoftware.badge', 'Built for beauty businesses')}</span>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.1] mb-6">
            {t('salonSoftware.heroTitle', 'Salon Booking Software & Management Platform')}
          </h1>
          <p className="text-lg sm:text-xl text-slate-600 mb-10 max-w-2xl mx-auto leading-relaxed">
            {t('salonSoftware.heroSubtitle', 'Manage appointments, clients, services and your beauty business in one simple platform with 0% commission.')}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <LocalizedLink
              to="/partner/signup"
              className="w-full sm:w-auto bg-slate-900 hover:bg-purple-600 text-white font-bold text-base py-4 px-8 rounded-2xl transition-all shadow-lg flex items-center justify-center"
            >
              {t('salonSoftware.startFree', 'Start Free')}
            </LocalizedLink>
            <LocalizedLink
              to="/partner"
              className="w-full sm:w-auto bg-white border-2 border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 font-bold text-base py-4 px-8 rounded-2xl transition-all flex items-center justify-center gap-2"
            >
              {t('salonSoftware.seePartnerDetails', 'See Partner Details')}
              <ArrowRight className="w-4 h-4" />
            </LocalizedLink>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-sm font-medium text-slate-500">
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> {t('salonSoftware.noSetupFee', 'No setup fee')}</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> {t('salonSoftware.easyToUse', 'Easy to use')}</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> {t('salonSoftware.webBased', 'Web-based system')}</span>
          </div>
        </div>
      </section>

      {/* Comparison / Problem Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-900 text-center">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-6">
            {t('salonSoftware.problemTitle', 'Tired of complicated salon software?')}
          </h2>
          <p className="text-xl text-slate-300 mb-10">
            {t('salonSoftware.problemDesc', 'Looking for a simpler alternative to expensive booking platforms? Glamzo gives you everything you need to run your beauty salon without commissions.')}
          </p>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-24 px-4 sm:px-6 lg:px-8 bg-slate-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">{t('salonSoftware.featuresTitle', 'Simple Salon Management')}</h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">{t('salonSoftware.featuresSubtitle', 'Everything you need to streamline your day-to-day operations.')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-2xl flex items-center justify-center mb-6">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{t('salonSoftware.f1Title', 'Online Booking 24/7')}</h3>
              <p className="text-slate-600 leading-relaxed">
                {t('salonSoftware.f1Desc', 'Accept bookings around the clock through your dedicated salon booking page.')}
              </p>
            </div>

            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mb-6">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{t('salonSoftware.f2Title', 'Manage Your Appointments')}</h3>
              <p className="text-slate-600 leading-relaxed">
                {t('salonSoftware.f2Desc', 'A clear, intuitive salon appointment calendar to organize your daily schedule with ease.')}
              </p>
            </div>

            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-6">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{t('salonSoftware.f3Title', 'Manage Your Clients')}</h3>
              <p className="text-slate-600 leading-relaxed">
                {t('salonSoftware.f3Desc', 'Keep track of client histories, preferences and reminders to build loyalty and cut no-shows.')}
              </p>
            </div>

            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mb-6">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{t('salonSoftware.f4Title', 'Secure Online Payments')}</h3>
              <p className="text-slate-600 leading-relaxed">
                {t('salonSoftware.f4Desc', 'Process payments securely, take upfront deposits and protect your staff schedule.')}
              </p>
            </div>

            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mb-6">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{t('salonSoftware.f5Title', 'Grow Your Beauty Business')}</h3>
              <p className="text-slate-600 leading-relaxed">
                {t('salonSoftware.f5Desc', 'Track performance, manage your team and scale your salon with clear tools.')}
              </p>
            </div>

            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mb-6">
                <CreditCard className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{t('salonSoftware.f6Title', 'Complete Salon Software')}</h3>
              <p className="text-slate-600 leading-relaxed">
                {t('salonSoftware.f6Desc', 'From scheduling to billing, a full salon booking system built specifically for beauty.')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white text-center">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-6">
            {t('salonSoftware.bottomTitle', 'Ready to simplify your salon management?')}
          </h2>
          <p className="text-xl text-slate-600 mb-10">
            {t('salonSoftware.bottomDesc', 'Join beauty professionals using Glamzo PRO to grow their salon without commissions.')}
          </p>
          <LocalizedLink
            to="/partner/signup"
            className="inline-flex items-center gap-2 bg-slate-900 hover:bg-purple-600 text-white font-bold text-lg py-4 px-10 rounded-2xl transition-all shadow-xl"
          >
            {t('salonSoftware.startFreeToday', 'Start 1st Month Free')} <ArrowRight className="w-5 h-5" />
          </LocalizedLink>
        </div>
      </section>
    </div>
  );
}
