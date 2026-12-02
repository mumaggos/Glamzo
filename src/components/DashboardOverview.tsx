import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  CheckSquare, Calendar as CalendarIcon, Users, Tag, TrendingUp, 
  Plus, ArrowRight, Star, AlertCircle, ShoppingBag, Euro
} from 'lucide-react';
import { Business, Booking, Service, Staff, Review } from '../types';
import { formatCurrency } from '../utils/currency';

const DATE_LOCALES: Record<string, string> = {
  pt: 'pt-PT', en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', nl: 'nl-NL', it: 'it-IT'
};

interface DashboardOverviewProps {
  business: Business | null;
  bookings: Booking[];
  services: Service[];
  staff: Staff[];
  reviews?: Review[];
  resolvedSubscriptionStatus: string;
  trialDaysRemaining: number;
  setActiveTab: (tab: string) => void;
}

export function DashboardOverview({
  business,
  bookings,
  services,
  staff,
  reviews = [],
  resolvedSubscriptionStatus,
  trialDaysRemaining,
  setActiveTab
}: DashboardOverviewProps) {
  const { t, i18n } = useTranslation();
  const dateLocale = DATE_LOCALES[i18n.language?.substring(0, 2) || 'pt'] || 'pt-PT';
  const shopTz = business?.timezone || 'Europe/Lisbon';

  const [timeFilter] = useState<'today' | 'week' | 'month'>('today');

  const today = new Date();
  today.setHours(0,0,0,0);

  const filteredBookingsList = bookings.filter(b => {
    if (b.booking_status === 'cancelled') return false;
    const now = new Date();
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: shopTz }).format(now);
    if (timeFilter === 'today') {
      return b.booking_date === todayStr;
    } else if (timeFilter === 'week') {
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return new Date(b.booking_date + "T12:00:00Z") >= weekAgo;
    } else if (timeFilter === 'month') {
      const monthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
      return new Date(b.booking_date + "T12:00:00Z") >= monthAgo;
    }
    return true;
  });

  const filteredRevenue = filteredBookingsList.reduce((sum, b) => {
    if (b.booking_status === 'completed') {
      return sum + Number((b.original_service_price ?? b.total_price) || (b.service as any)?.price || 0);
    }
    return sum;
  }, 0);
  const displayBookingsCount = filteredBookingsList.length;

  const timeLabel = timeFilter === 'today' ? t('partnerUi.todayLabel') : timeFilter === 'week' ? t('partnerUi.weekLabel') : t('partnerUi.monthLabel');

  const todayStrTemp = new Intl.DateTimeFormat("en-CA", { timeZone: shopTz }).format(new Date());
  const tasksPending = bookings.filter(b => b.booking_status === "confirmed" && b.booking_date <= todayStrTemp);

  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: shopTz }).format(new Date());
  const upcomingBookings = bookings
    .filter(b => b.booking_date === todayStr && b.booking_status !== 'cancelled' && b.booking_status !== 'completed')
    .sort((a, b) => new Date(a.booking_date + 'T' + a.start_time).getTime() - new Date(b.booking_date + 'T' + b.start_time).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">{t('partnerUi.overviewTitle')}</h2>
          <p className="text-sm text-slate-500 mt-1">{t('partnerUi.overviewSub')}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setActiveTab('agenda')} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all shadow-md shadow-purple-500/20">
            <Plus className="w-4 h-4" /> {t('partnerUi.newBooking')}
          </button>
        </div>
      </div>

      {/* Quick Actions / Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button onClick={() => setActiveTab('clientes')} className="bg-white border border-slate-200 hover:border-purple-300 hover:shadow-md p-4 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all group">
          <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-purple-50 transition-colors">
            <Users className="w-5 h-5 text-slate-600 group-hover:text-purple-600" />
          </div>
          <span className="text-xs font-bold text-slate-700">{t('partnerUi.addClient')}</span>
        </button>
        <button onClick={() => setActiveTab('servicos')} className="bg-white border border-slate-200 hover:border-purple-300 hover:shadow-md p-4 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all group">
          <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-purple-50 transition-colors">
            <ShoppingBag className="w-5 h-5 text-slate-600 group-hover:text-purple-600" />
          </div>
          <span className="text-xs font-bold text-slate-700">{t('partnerUi.newService')}</span>
        </button>
        <button onClick={() => setActiveTab('equipa')} className="bg-white border border-slate-200 hover:border-purple-300 hover:shadow-md p-4 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all group">
          <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-purple-50 transition-colors">
            <Users className="w-5 h-5 text-slate-600 group-hover:text-purple-600" />
          </div>
          <span className="text-xs font-bold text-slate-700">{t('partnerUi.manageTeam')}</span>
        </button>
        <button onClick={() => setActiveTab('campanhas')} className="bg-white border border-slate-200 hover:border-purple-300 hover:shadow-md p-4 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all group">
          <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-purple-50 transition-colors">
            <Tag className="w-5 h-5 text-slate-600 group-hover:text-purple-600" />
          </div>
          <span className="text-xs font-bold text-slate-700">{t('partnerUi.createPromo')}</span>
        </button>
      </div>

      {/* Main KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div onClick={() => setActiveTab('financas')} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden cursor-pointer hover:border-emerald-300 transition-colors">
          <div className="flex justify-between items-start mb-4">
            <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
              <CheckSquare className="w-5 h-5 text-purple-600" />
            </div>
            <span className="bg-purple-100 text-purple-700 text-[10px] font-bold px-2 py-1 rounded-full uppercase">{timeLabel}</span>
          </div>
          <h3 className="text-3xl font-black text-slate-900">{displayBookingsCount}</h3>
          <p className="text-sm font-medium text-slate-500 mt-1">{t('partnerUi.bookingsToday')}</p>
        </div>

        <div onClick={() => setActiveTab('financas')} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden cursor-pointer hover:border-emerald-300 transition-colors">
          <div className="flex justify-between items-start mb-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
              <Euro className="w-5 h-5 text-emerald-600" />
            </div>
            <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-1 rounded-full uppercase">{timeLabel}</span>
          </div>
          <h3 className="text-3xl font-black text-slate-900">{formatCurrency(filteredRevenue, business?.currency)}</h3>
          <p className="text-sm font-medium text-slate-500 mt-1">{t('partnerUi.projectedRev')}</p>
        </div>

        <div onClick={() => setActiveTab('agenda')} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden cursor-pointer hover:border-amber-300 transition-colors group">
          <div className="flex justify-between items-start mb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center group-hover:scale-110 transition-transform">
              <AlertCircle className="w-5 h-5 text-amber-600" />
            </div>
            <span className="bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-1 rounded-full uppercase">{t('partnerUi.tasksLabel')}</span>
          </div>
          <h3 className="text-3xl font-black text-slate-900">{tasksPending.length}</h3>
          <p className="text-sm font-medium text-slate-500 mt-1">{tasksPending.length === 1 ? t('partnerUi.pendingSingle') : t('partnerUi.pendingPlural')}</p>
          <div className="mt-4 pt-4 border-t border-slate-100">
            <span className="text-xs font-bold text-amber-600 flex items-center gap-1 group-hover:text-amber-700">
              {t('partnerUi.completeBookings')} <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </div>

        <div onClick={() => setActiveTab('avaliacoes')} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden cursor-pointer hover:border-purple-300 transition-colors">
          <div className="flex justify-between items-start mb-4">
            <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
              <Star className="w-5 h-5 text-purple-600" />
            </div>
            <span className="bg-purple-100 text-purple-700 text-[10px] font-bold px-2 py-1 rounded-full uppercase">{t('partnerUi.platformLabel')}</span>
          </div>
          {reviews.length > 0 ? (
            <>
              <h3 className="text-3xl font-black text-slate-900 mt-1">{(reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / reviews.length).toFixed(1)}</h3>
              <p className="text-xs font-medium text-slate-500 mt-2">{t('partnerUi.reviewsAvg', { count: reviews.length })}</p>
            </>
          ) : (
            <>
              <h3 className="text-xl font-black text-slate-400 mt-1">{t('partnerUi.noData')}</h3>
              <p className="text-xs font-medium text-slate-500 mt-2">{t('partnerUi.reviewsEmptyNote')}</p>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: System Status */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-slate-400" /> {t('partnerUi.systemStatus')}
              </h3>
            </div>
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              
              <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase mb-1">{t('partnerUi.currentPlan')}</p>
                  <p className="font-black text-slate-900">{(business?.selected_plan === 'app_tablet' || business?.selected_plan === 'pro_terminal' || business?.tablet_requested) ? 'PRO + TERMINAL' : 'PRO'}</p>
                </div>
                <div className={`px-3 py-1 rounded-full text-[10px] font-bold ${resolvedSubscriptionStatus === 'trialing' ? 'bg-emerald-100 text-emerald-700' : 'bg-purple-100 text-purple-700'}`}>
                  {resolvedSubscriptionStatus === 'trialing' ? t('partnerUi.trialFullBadge', { days: trialDaysRemaining }) : t('partnerUi.activeStatus')}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase mb-1">{t('partnerUi.onlinePayments')}</p>
                  <p className="font-black text-slate-900">Stripe Connect</p>
                </div>
                <div className={`px-3 py-1 rounded-full text-[10px] font-bold ${business?.charges_enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                  {business?.charges_enabled ? t('partnerUi.configured') : t('partnerUi.pending')}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase mb-1">{t('partnerUi.visibility')}</p>
                  <p className="font-black text-slate-900">Marketplace</p>
                </div>
                <div className={`px-3 py-1 rounded-full text-[10px] font-bold ${business?.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                  {business?.status === 'active' ? t('partnerUi.online') : t('partnerUi.hidden')}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase mb-1">{t('partnerUi.setupLabel')}</p>
                  <p className="font-black text-slate-900">{t('partnerUi.initialSetup')}</p>
                </div>
                <div className={`px-3 py-1 rounded-full text-[10px] font-bold ${business?.setup_completed ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                  {business?.setup_completed ? t('partnerUi.completed') : t('partnerUi.incomplete')}
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Right Column: Upcoming Bookings */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-slate-400" /> {t('partnerUi.upcomingBookings')}
            </h3>
            <button onClick={() => setActiveTab('agenda')} className="text-xs font-bold text-purple-600 hover:text-purple-700 flex items-center gap-1">
              {t('partnerUi.viewAll')} <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="p-0 flex-1 overflow-y-auto">
            {upcomingBookings.length === 0 ? (
              <div className="p-8 text-center text-slate-500 flex flex-col items-center">
                <CalendarIcon className="w-10 h-10 text-slate-300 mb-3" />
                <p className="text-sm font-medium">{t('partnerUi.noFutureBookings')}</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingBookings.map(bk => {
                  const srv = services.find(s => s.id === bk.service_id);
                  const stf = staff.find(s => s.id === bk.staff_id);
                  const isValidDate = bk.booking_date && bk.start_time;
                  const d = isValidDate ? new Date(bk.booking_date + 'T' + bk.start_time) : new Date();
                  const timeString = isValidDate && !isNaN(d.getTime()) ? d.toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' }) : (bk.start_time || 'N/A');
                  return (
                    <li key={bk.id} className="p-4 hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => setActiveTab('agenda')}>
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-bold text-slate-900 text-sm">{bk.customer_profile?.full_name || t('partnerUi.clientLabel')}</span>
                        <span className="text-xs font-mono font-bold text-purple-600 bg-purple-50 px-2 py-1 rounded-md">
                          {timeString}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1"><ShoppingBag className="w-3 h-3" /> {srv?.name || t('partnerUi.serviceFallback')}</span>
                        <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {stf?.full_name || t('partnerUi.teamLabel')}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
