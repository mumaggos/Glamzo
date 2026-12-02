import FinanceNav from '../../../components/partner/FinanceNav';
import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Business } from '../../../types';

interface PartnerContextType {
  business: Business | null;
  staff: any[];
}
import { CreditCard, Smartphone, Check, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatCurrency } from '../../../utils/currency';

export default function HardwareManagerTab() {
  const { t } = useTranslation();
  const { business } = useOutletContext<PartnerContextType>();
  const [ordering, setOrdering] = useState(false);

  const handleOrder = async () => {
    if (!business?.id) return;
    
    setOrdering(true);
    try {
      const res = await fetch('/api/stripe/terminal/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: business.id })
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || t('partnerUi.hwOrderErr'));
      }
    } catch (error) {
      console.error(error);
      toast.error(t('partnerUi.hwOrderErr'));
    } finally {
      setOrdering(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-8">
      <FinanceNav />
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t('partnerUi.hwTitle')}</h2>
        <p className="text-slate-600 mt-1">
          {t('partnerUi.hwSub')}
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col">
          <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
            <Smartphone className="w-6 h-6 text-purple-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">{t('partnerUi.hwTapTitle')}</h3>
          <p className="text-slate-600 mb-6 flex-grow">
            {t('partnerUi.hwTapDesc')}
          </p>
          <ul className="space-y-3 mb-8">
            <li className="flex gap-3 text-sm text-slate-600"><Check className="w-5 h-5 text-green-500 shrink-0" /> {t('partnerUi.hwTapFeat1')}</li>
            <li className="flex gap-3 text-sm text-slate-600"><Check className="w-5 h-5 text-green-500 shrink-0" /> {t('partnerUi.hwTapFeat2')}</li>
          </ul>
          <button className="w-full py-2.5 px-4 rounded-lg font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors">
            {t('partnerUi.hwComingSoon')}
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col relative overflow-hidden">
          <div className="absolute top-0 right-0 bg-purple-600 text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
            {t('partnerUi.hwRecBadge')}
          </div>
          <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
            <CreditCard className="w-6 h-6 text-blue-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">{t('partnerUi.hwTermTitle')}</h3>
          <p className="text-slate-600 mb-6 flex-grow">
            {t('partnerUi.hwTermDesc')}
          </p>
          <ul className="space-y-3 mb-8">
            <li className="flex gap-3 text-sm text-slate-600"><Check className="w-5 h-5 text-green-500 shrink-0" /> {t('partnerUi.hwTermFeat1')}</li>
            <li className="flex gap-3 text-sm text-slate-600"><Check className="w-5 h-5 text-green-500 shrink-0" /> {t('partnerUi.hwTermFeat2')}</li>
            <li className="flex gap-3 text-sm text-slate-600"><Check className="w-5 h-5 text-green-500 shrink-0" /> {t('partnerUi.hwTermFeat3', { price: formatCurrency(99, business?.currency) })}</li>
          </ul>
          <button 
            onClick={handleOrder}
            disabled={ordering || !business?.charges_enabled}
            className="w-full py-2.5 px-4 rounded-lg font-medium bg-purple-600 text-white hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:bg-slate-300 disabled:text-slate-500 flex justify-center items-center gap-2"
            title={!business?.charges_enabled ? t('partnerUi.hwRequireTooltip') : t('partnerUi.hwOrderBtn')}
          >
            {ordering && <Loader2 className="w-4 h-4 animate-spin" />}
            {!business?.charges_enabled ? t('partnerUi.hwRequireStripe') : t('partnerUi.hwOrderBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
