import React, { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Users, Search, Star, Clock, X, Phone, Mail, User, CalendarDays, Banknote } from "lucide-react";
import { Business, Booking } from "../../../types";
import { formatCurrency } from '../../../utils/currency';

const DATE_LOCALES: Record<string, string> = {
  pt: 'pt-PT', en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', nl: 'nl-NL', it: 'it-IT'
};

interface PartnerContextType {
  business: Business | null;
  bookings: Booking[];
  loadLayoutData: () => Promise<void>;
}

const ClientRow = React.memo(({ client, onOpenProfile, currency, noEmailLabel, viewProfileLabel, dateLocale }: {
  client: any,
  onOpenProfile: (c: any) => void,
  currency?: string,
  noEmailLabel: string,
  viewProfileLabel: string,
  dateLocale: string
}) => {
  const formattedLastVisit = client.lastVisit && !isNaN(new Date(client.lastVisit).getTime())
    ? new Date(client.lastVisit).toLocaleDateString(dateLocale)
    : client.lastVisit;
  return (
    <tr className="hover:bg-slate-50/50 transition-colors">
      <td className="py-4 px-6 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-purple-50 border border-purple-100 text-purple-600 flex items-center justify-center font-mono font-bold text-[10px]">
          {client.name.substring(0, 2).toUpperCase()}
        </div>
        <div>
          <div className="font-extrabold text-slate-900">
            {client.name}
          </div>
          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
            {client.email || noEmailLabel}
          </div>
        </div>
      </td>
      <td className="py-4 px-6 font-bold text-slate-700 text-center">{client.visits}</td>
      <td className="py-4 px-6 font-bold text-slate-700 text-right">{formatCurrency(client.spent, currency)}</td>
      <td className="py-4 px-6 text-right">
        <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded-md font-mono text-[10px] font-bold">
          {formattedLastVisit}
        </span>
      </td>
      <td className="py-4 px-6 text-right">
         <button onClick={() => onOpenProfile(client)} className="text-[10px] font-bold text-purple-600 hover:text-purple-700 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-lg transition-colors">
           {viewProfileLabel}
         </button>
      </td>
    </tr>
  );
});

const ClientsTab = React.memo(function ClientsTab() {
  const { t, i18n } = useTranslation();
  const dateLocale = DATE_LOCALES[i18n.language?.substring(0, 2) || 'pt'] || 'pt-PT';
  const { bookings, business } = useOutletContext<PartnerContextType>();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClient, setSelectedClient] = useState<any | null>(null);

  const uniqueClientsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        email: string;
        phone: string;
        visits: number;
        spent: number;
        lastVisit: string;
      }
    >();

    bookings.forEach((bk: any) => {
      if (bk.booking_status !== "completed") return;
      const custId = bk.customer_id || "GUEST";
      const spentAmount = Number((bk.original_service_price ?? bk.total_price)) || 0;
      const lastV = bk.booking_date;

      if (!map.has(custId)) {
        const fullName = bk.customer?.full_name || bk.customer_profile?.full_name || bk.customer?.email || bk.customer_profile?.email || t('partnerUi.unnamedClientFallback');
        const email = bk.customer?.email || bk.customer_profile?.email || "";
        const phone = bk.customer?.phone || bk.customer_profile?.phone || t('partnerUi.notProvidedLabel');

        map.set(custId, {
          id: custId,
          name: fullName,
          email: email,
          phone: phone,
          visits: 1,
          spent: spentAmount,
          lastVisit: lastV
        });
      } else {
        const prev = map.get(custId)!;
        map.set(custId, {
          ...prev,
          visits: prev.visits + 1,
          spent: prev.spent + spentAmount,
          lastVisit: prev.lastVisit > lastV ? prev.lastVisit : lastV
        });
      }
    });
    return map;
  }, [bookings, t]);

  const clientsList = useMemo(() => {
    return Array.from(uniqueClientsMap.values())
      .filter((c: any) => {
        if (!searchTerm) return true;
        const term = searchTerm.toLowerCase();
        return (
          c.name.toLowerCase().includes(term) ||
          c.email.toLowerCase().includes(term)
        );
      })
      .sort((a: any, b: any) => b.lastVisit.localeCompare(a.lastVisit));
  }, [uniqueClientsMap, searchTerm]);

  const totalSpent = useMemo(() => {
    let sum = 0;
    uniqueClientsMap.forEach((c) => {
      sum += c.spent;
    });
    return sum;
  }, [uniqueClientsMap]);

  const averageTicket = uniqueClientsMap.size > 0 ? (totalSpent / uniqueClientsMap.size).toFixed(2) : "0.00";

  return (
    <div className="space-y-6 max-w-[1600px] w-full mx-auto animate-fade-in text-slate-700">
      <div className="border-b border-slate-100 pb-5">
        <h3 className="text-xl font-extrabold tracking-tight text-slate-900">
          {t('partnerUi.clientsTitle')}
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          {t('partnerUi.clientsSub')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-50 border border-slate-100 rounded-3xl p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">
              {t('partnerUi.totalClients')}
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1.5 block">
              {uniqueClientsMap.size}
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white text-slate-500 flex items-center justify-center border border-slate-200">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-100 rounded-3xl p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">
              {t('partnerUi.avgTicket')}
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1.5 block">
              {averageTicket}
              <span className="text-sm font-bold text-slate-400 ml-1">{business?.currency || "EUR"}</span>
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white text-slate-500 flex items-center justify-center border border-slate-200">
            <Star className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-100 rounded-3xl p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">
              {t('partnerUi.completedVisits')}
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1.5 block">
              {bookings.filter((b) => b.booking_status === "completed").length}
            </span>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white text-slate-500 flex items-center justify-center border border-slate-200">
            <Clock className="w-4 h-4" />
          </div>
        </div>
      </div>

      <div className="bg-slate-50 border border-slate-100 rounded-3xl overflow-hidden shadow-xl">
        <div className="p-4 sm:p-6 border-b border-slate-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={t('partnerUi.searchClients')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-sm pl-10 pr-4 py-2.5 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500/25"
            />
          </div>
        </div>
        
        <div className="w-full max-w-[100vw] md:max-w-full overflow-x-auto custom-scrollbar pb-2">
          <div className="overflow-x-auto w-full block sm:table">
            <table className="w-full text-left border-collapse">
              <thead className="bg-white border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-widest leading-none">
                <tr>
                  <th className="py-4.5 px-6">{t('partnerUi.clientCol')}</th>
                  <th className="py-4.5 px-4 text-center">{t('partnerUi.visitsCol')}</th>
                  <th className="py-4.5 px-4 text-right">{t('partnerUi.revenueCol')}</th>
                  <th className="py-4.5 px-6 text-right">{t('partnerUi.lastVisitCol')}</th>
                  <th className="py-4.5 px-6"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs bg-white">
                {clientsList.map((client) => (
                  <ClientRow
                    key={client.id}
                    client={client}
                    onOpenProfile={setSelectedClient}
                    currency={business?.currency}
                    noEmailLabel={t('partnerUi.noEmailLabel')}
                    viewProfileLabel={t('partnerUi.viewProfile')}
                    dateLocale={dateLocale}
                  />
                ))}
                {clientsList.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      {t('partnerUi.noClientsFound')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {selectedClient && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setSelectedClient(null)}></div>
          <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-fade-in flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/50 shrink-0">
              <h2 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
                <User className="w-5 h-5 text-purple-600" /> {t('partnerUi.clientProfileTitle')}
              </h2>
              <button onClick={() => setSelectedClient(null)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-purple-50 border-2 border-purple-100 text-purple-600 flex items-center justify-center font-display font-extrabold text-2xl shrink-0">
                  {selectedClient.name.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-900">{selectedClient.name}</h3>
                  <div className="flex items-center gap-1.5 text-sm font-medium text-slate-500 mt-1">
                    <Mail className="w-3.5 h-3.5" /> {selectedClient.email || t('partnerUi.noEmailLabel')}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4 text-slate-500" />
                  </div>
                  <div>
                    <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-0.5">{t('partnerUi.phoneLabel')}</span>
                    <span className="block text-sm font-bold text-slate-700">{selectedClient.phone}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-purple-50 border border-purple-100 p-4 rounded-2xl">
                    <div className="flex items-center gap-2 text-purple-600 mb-2">
                      <CalendarDays className="w-4 h-4" />
                      <span className="text-[10px] font-black uppercase tracking-widest">{t('partnerUi.bookingsWord')}</span>
                    </div>
                    <span className="block text-2xl font-black text-purple-900">{selectedClient.visits}</span>
                  </div>
                  
                  <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-2xl">
                    <div className="flex items-center gap-2 text-emerald-600 mb-2">
                      <Banknote className="w-4 h-4" />
                      <span className="text-[10px] font-black uppercase tracking-widest">{t('partnerUi.totalSpent')}</span>
                    </div>
                    <span className="block text-2xl font-black text-emerald-900">{formatCurrency(selectedClient.spent, business?.currency)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default ClientsTab;
