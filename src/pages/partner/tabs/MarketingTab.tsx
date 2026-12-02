import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { supabase } from "../../../lib/supabase";
import { Tag, Plus, Check, X, Trash2 } from "lucide-react";

const DATE_LOCALES: Record<string, string> = {
  pt: 'pt-PT', en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', nl: 'nl-NL', it: 'it-IT'
};

export default function MarketingTab() {
  const { t, i18n } = useTranslation();
  const dateLocale = DATE_LOCALES[i18n.language?.substring(0, 2) || 'pt'] || 'pt-PT';
  const { business } = useOutletContext<any>();

  const [coupons, setCoupons] = useState<any[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);
  const [showAddCouponModal, setShowAddCouponModal] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: "",
    discount_percent: "",
    discount_value: "",
    valid_until: "",
    is_active: true
  });

  const loadCoupons = async () => {
    if (!business?.id) return;
    try {
      setLoadingCoupons(true);
      const { data: resCoupons, error } = await supabase
        .from("business_coupons")
        .select("*")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false });

      if (error) {
        throw error;
      }
      if (resCoupons) {
        setCoupons(resCoupons);
      }
    } catch (err: any) {
      console.error("Error loading coupons:", err);
      setCoupons([]);
    } finally {
      setLoadingCoupons(false);
    }
  };

  useEffect(() => {
    loadCoupons();
  }, [business?.id]);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business?.id) return;

    try {
      const newCoupon = {
        business_id: business.id,
        code: couponForm.code.toUpperCase().trim(),
        discount_percent: couponForm.discount_percent ? parseFloat(couponForm.discount_percent) : null,
        discount_value: couponForm.discount_value ? parseFloat(couponForm.discount_value) : null,
        valid_until: couponForm.valid_until || null,
        is_active: couponForm.is_active
      };

      const { data, error } = await supabase
        .from("business_coupons")
        .insert([newCoupon])
        .select()
        .single();

      if (error) throw error;
      
      setCoupons([data, ...coupons]);
      setShowAddCouponModal(false);
      setCouponForm({
        code: "",
        discount_percent: "",
        discount_value: "",
        valid_until: "",
        is_active: true
      });
      loadCoupons(); // Refresh to be safe
    } catch (err) {
      console.error("Error creating coupon:", err);
      toast.error(t('partnerUi.serviceSaveErrMsg'));
    }
  };

  const handleToggleCoupon = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from("business_coupons")
        .update({ is_active: !currentStatus })
        .eq("id", id);
      if (error) throw error;
      loadCoupons();
    } catch (err) {
      console.error("Error toggling coupon:", err);
      toast.error(t('partnerUi.serviceSaveErrMsg'));
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    if (!window.confirm(t('partnerUi.confirmDeleteService'))) return;
    try {
      const { error } = await supabase.from("business_coupons").delete().eq("id", id);
      if (error) throw error;
      loadCoupons();
    } catch (err) {
      console.error("Error deleting coupon:", err);
      toast.error(t('partnerUi.serviceDeleteErrMsg'));
    }
  };

  return (
    <div id="view-campanhas" className="space-y-6 animate-fade-in max-w-2xl">
      <div className="border-b border-slate-100 pb-5">
        <h3 className="text-xl font-extrabold tracking-tight text-slate-900">
          {t('partnerUi.marketingTitle')}
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          {t('partnerUi.marketingSub')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start text-left">
        {/* LEFT CONTAINER: List of active coupons */}
        <div className="bg-slate-50 border border-slate-100/50 rounded-3xl p-5 sm:p-6 space-y-4">
          <h4 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5 leading-none">
            <Tag className="w-4.5 h-4.5 text-rose-500" />
            <span>{t('partnerUi.discountCoupons')}</span>
          </h4>
          <p className="text-[11px] text-slate-500 leading-normal font-sans">
            {t('partnerUi.couponsSub')}
          </p>

          <div className="space-y-3 pt-2">
            {loadingCoupons ? (
              <div className="text-center py-4 text-xs text-slate-400">{t('partnerUi.couponsLoading')}</div>
            ) : (
              <>
                {coupons.map((cp, idx) => {
                  const isExpired = cp.valid_until && new Date(cp.valid_until) < new Date();
                  return (
                    <div
                      key={cp.id || idx}
                      className={`bg-white border p-4 rounded-2xl flex items-center justify-between ${
                        cp.is_active && !isExpired
                          ? "border-slate-200"
                          : "border-slate-100 opacity-60"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm text-slate-900 tracking-wider">
                            {cp.code}
                          </span>
                          {!cp.is_active && (
                            <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-bold uppercase">
                              {t('partnerUi.inactive')}
                            </span>
                          )}
                          {isExpired && (
                            <span className="text-[9px] bg-rose-50 text-rose-500 px-1.5 py-0.5 rounded font-bold uppercase">
                              {t('partnerUi.expiredBadge')}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          {cp.discount_percent
                            ? t('partnerUi.percentDiscountLabel', { val: cp.discount_percent })
                            : t('partnerUi.valueDiscountLabel', { val: cp.discount_value })}
                          {cp.valid_until && (
                            <span className="block text-[10px] text-slate-400 mt-0.5">
                              {t('partnerUi.validUntilPrefix')} {new Date(cp.valid_until).toLocaleDateString(dateLocale)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleToggleCoupon(cp.id, cp.is_active)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400 transition-colors"
                        >
                          {cp.is_active ? <X className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => handleDeleteCoupon(cp.id)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-rose-50 text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {coupons.length === 0 && (
                  <div className="text-center py-6 text-sm text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                    {t('partnerUi.noCoupons')}
                  </div>
                )}
              </>
            )}
          </div>

          <button
            onClick={() => setShowAddCouponModal(true)}
            className="w-full py-3 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            {t('partnerUi.createCoupon')}
          </button>
        </div>

        {/* RIGHT CONTAINER: Automation Triggers */}
        <div className="bg-gradient-to-br from-amber-50 to-orange-50/30 border border-amber-100/50 rounded-3xl p-5 sm:p-6 space-y-4 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <Tag className="w-24 h-24 text-amber-500" />
          </div>
          <h4 className="font-extrabold text-xs text-amber-950 uppercase tracking-wider flex items-center gap-1.5 leading-none relative z-10">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
            <span>{t('partnerUi.whatsappAutoTitle')}</span>
          </h4>
          <p className="text-[11px] text-slate-500 leading-normal font-sans relative z-10">
            {t('partnerUi.whatsappAutoDesc')}
          </p>
          <button
            onClick={() => toast.success(t('partnerUi.whatsappAutoBtn'))}
            className="px-4 py-2 bg-white border border-slate-200 hover:border-amber-950 hover:text-amber-700 hover:bg-slate-50 rounded-xl text-xs font-bold font-mono uppercase tracking-wider transition-all cursor-pointer text-nowrap block text-center relative z-10 w-full"
          >
            {t('partnerUi.whatsappAutoBtn')}
          </button>
        </div>
      </div>

      {/* Add Coupon Modal */}
      {showAddCouponModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-fade-in">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 text-sm uppercase tracking-wider">
                {t('partnerUi.newCouponModalTitle')}
              </h3>
              <button
                onClick={() => setShowAddCouponModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCoupon} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider">
                  {t('partnerUi.couponCodeLabel')}
                </label>
                <input
                  type="text"
                  required
                  placeholder="PROMO2026"
                  value={couponForm.code}
                  onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                  className="w-full bg-slate-50 border border-slate-200 text-sm px-4 py-2.5 rounded-xl text-slate-900 font-mono font-bold placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider">
                    {t('partnerUi.discountPercentLabel')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    placeholder="15"
                    value={couponForm.discount_percent}
                    onChange={(e) => setCouponForm({ ...couponForm, discount_percent: e.target.value, discount_value: "" })}
                    className="w-full bg-slate-50 border border-slate-200 text-sm px-4 py-2.5 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider">
                    {t('partnerUi.discountEurLabel')}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="5.00"
                    value={couponForm.discount_value}
                    onChange={(e) => setCouponForm({ ...couponForm, discount_value: e.target.value, discount_percent: "" })}
                    className="w-full bg-slate-50 border border-slate-200 text-sm px-4 py-2.5 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider">
                  {t('partnerUi.validUntilOptLabel')}
                </label>
                <input
                  type="date"
                  value={couponForm.valid_until}
                  onChange={(e) => setCouponForm({ ...couponForm, valid_until: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 text-sm px-4 py-2.5 rounded-xl text-slate-900 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-lg shadow-purple-900/20 transition-all cursor-pointer"
                >
                  {t('partnerUi.createCouponSubmitBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
