import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { supabase } from "../../../lib/supabase";
import { Users, Plus, Pencil, Trash2, X, AlertCircle, Mail, BarChart3, Download } from "lucide-react";
import { Business, Staff } from "../../../types";

import { optimizeImageBeforeUpload } from "../../../utils/imageOptimizer";
import { formatCurrency } from '../../../utils/currency';

const DATE_LOCALES: Record<string, string> = {
  pt: 'pt-PT', en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', nl: 'nl-NL', it: 'it-IT'
};

interface PartnerContextType {
  business: Business | null;
  staff: Staff[];
  bookings: any[];
  loadLayoutData: () => Promise<void>;
}

export default function StaffTab() {
  const { t, i18n } = useTranslation();
  const dateLocale = DATE_LOCALES[i18n.language?.substring(0, 2) || 'pt'] || 'pt-PT';
  const { business, staff, bookings, loadLayoutData } = useOutletContext<PartnerContextType>();
  const [metricsStaff, setMetricsStaff] = useState<Staff | null>(null);
  const [metricsFilter, setMetricsFilter] = useState<"day" | "week" | "month" | "year">("day");
  const [emailSentStatus, setEmailSentStatus] = useState<"idle" | "sending" | "sent">("idle");

  const [showStaffModal, setShowStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [staffForm, setStaffForm] = useState({
    full_name: "",
    role_title: "",
    avatar_url: "",
    is_active: true,
    off_days: [] as number[],
    email: "",
    phone: "",
    temp_password: ""
  });
  const [createdStaffAuth, setCreatedStaffAuth] = useState<{ email: string; temp_password: string; } | null>(null);

  const [globalError, setGlobalError] = useState<string | null>(null);
  const [globalSuccess, setGlobalSuccess] = useState<string | null>(null);

  const [uploadingStaffAvatar, setUploadingStaffAvatar] = useState(false);

  const handleUploadStaffAvatar = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !business) return;

    setUploadingStaffAvatar(true);
    setGlobalError(null);

    try {
      const optimized = await optimizeImageBeforeUpload(file);
      const filePath = `businesses/${business.id}/staff-${Date.now()}.webp`;

      const { error: uploadErr } = await supabase.storage
        .from("avatars")
        .upload(filePath, optimized.blob, {
          cacheControl:
            "public, max-age=31536000, stale-while-revalidate=86400, immutable",
          contentType: "image/webp",
          upsert: true
        });

      if (uploadErr) {
        throw uploadErr;
      }

      const {
        data: { publicUrl }
      } = supabase.storage.from("avatars").getPublicUrl(filePath);

      setStaffForm((prev) => ({ ...prev, avatar_url: publicUrl }));
    } catch (err: any) {
      console.error("Staff avatar upload failed:", err);
      setGlobalError(
        `Erro no upload da foto do funcionário: ${err.message}. Tente novamente.`
      );
    } finally {
      setUploadingStaffAvatar(false);
      if (e.target) {
        e.target.value = "";
      }
    }
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    try {
      const payload: any = {
        full_name: staffForm.full_name,
        role_title: staffForm.role_title || null,
        avatar_url: staffForm.avatar_url || null,
        is_active: staffForm.is_active,
        off_days: staffForm.off_days.join(','),
        email: staffForm.email || null,
        phone: staffForm.phone || null,
        temp_password: staffForm.temp_password || null
      };

      if (editingStaff) {
        let { error } = await supabase
          .from("staff")
          .update(payload)
          .eq("id", editingStaff.id);

        if (error) {
          delete payload.off_days;
          const retry = await supabase
            .from("staff")
            .update(payload)
            .eq("id", editingStaff.id);
          error = retry.error;
        }
        if (error) throw error;
        setGlobalSuccess(t('partnerUi.teamUpdatedMsg'));
      } else {
        payload.business_id = business.id;
        const generatedPassword = payload.temp_password || Math.random().toString(36).slice(-8);
        payload.temp_password = generatedPassword;
        let { error } = await supabase.from("staff").insert(payload);
        if (error) {
          delete payload.off_days;
          const retry = await supabase.from("staff").insert(payload);
          error = retry.error;
        }
        if (error) throw error;
        setGlobalSuccess(t('partnerUi.teamCreatedMsg'));
        if (payload.email) {
          setCreatedStaffAuth({ email: payload.email, temp_password: generatedPassword });
          setEmailSentStatus("idle");
          
          try {
            await fetch("/api/emails/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                type: "staff_credentials",
                to: payload.email,
                data: {
                  shopName: business.name,
                  email: payload.email,
                  password: generatedPassword,
                  loginUrl: `${window.location.origin}/staff/login`
                }
              })
            });
          } catch (e) {
            console.error("Failed to send credentials email automatically", e);
          }
        }
      }

      setShowStaffModal(false);
      setEditingStaff(null);
      await loadLayoutData();
    } catch (err: any) {
      console.error("STAFF_INSERT_ERROR", err);
      setGlobalError(err.message || t('partnerUi.teamSaveErrMsg'));
    }
  };

  const handleDeleteStaff = async (id: string) => {
    if (!window.confirm(t('partnerUi.confirmDeleteStaff'))) return;
    try {
      const { error } = await supabase.from("staff").update({ is_active: false }).eq("id", id);
      if (error) throw error;
      setGlobalSuccess(t('partnerUi.teamDeletedMsg'));
      await loadLayoutData();
    } catch (err: any) {
      setGlobalError(t('partnerUi.teamDeleteErrMsg'));
    }
  };

  const [asyncMetrics, setAsyncMetrics] = useState({ totalBookings: 0, totalRevenue: 0 });
  const [, setLoadingMetrics] = useState(false);

  const handleResendEmail = (staffMember: any) => {
    toast.success(`${t('partnerUi.emailSentBtn')} (${staffMember.email || t('partnerUi.generalPro')})`);
  };

  const handleDownloadMetrics = (staffMember: any, metrics: any) => {
    const csv = `Name,Services,Revenue\n"${staffMember.full_name}",${metrics.totalBookings},${metrics.totalRevenue}`;
    const link = document.createElement("a");
    link.href = encodeURI("data:text/csv;charset=utf-8," + csv);
    link.download = `staff_metrics_${staffMember.id}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  
  useEffect(() => {
    if (!metricsStaff) return;
    
    const fetchMetrics = async () => {
      setLoadingMetrics(true);
      try {
        const today = new Date();
        let startDateStr = "";
        
        if (metricsFilter === "day") {
           startDateStr = today.toISOString().split('T')[0];
        } else if (metricsFilter === "week") {
           const monday = new Date(today);
           monday.setDate(monday.getDate() - (monday.getDay() === 0 ? 6 : monday.getDay() - 1));
           startDateStr = monday.toISOString().split('T')[0];
        } else if (metricsFilter === "month") {
           startDateStr = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
        } else if (metricsFilter === "year") {
           startDateStr = new Date(today.getFullYear(), 0, 1).toISOString().split('T')[0];
        }
        
        const { data, error } = await supabase.rpc('get_staff_performance', {
          p_business_id: business?.id,
          p_start_date: startDateStr,
          p_end_date: today.toISOString().split('T')[0]
        });
        
        if (!error && data) {
           const staffStat = data.find((s: any) => s.staff_id === metricsStaff.id);
           if (staffStat) {
             setAsyncMetrics({ totalBookings: staffStat.total_bookings, totalRevenue: staffStat.total_revenue });
           } else {
             setAsyncMetrics({ totalBookings: 0, totalRevenue: 0 });
           }
        }
      } catch (err) {
      } finally {
        setLoadingMetrics(false);
      }
    };
    
    fetchMetrics();
  }, [metricsStaff, metricsFilter, business?.id]);
  return (
    <div className="space-y-6 max-w-[1600px] w-full mx-auto animate-fade-in text-slate-700">
      {globalSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-xl text-sm font-bold animate-fade-in">
          {globalSuccess}
        </div>
      )}
      {globalError && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm font-bold animate-fade-in">
          {globalError}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h3 className="text-xl font-extrabold tracking-tight text-slate-900">
            {t('partnerUi.teamTitle')}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('partnerUi.teamSub')}
          </p>
        </div>
        <button
            onClick={() => {
              setEditingStaff(null);
              setCreatedStaffAuth(null);
              setEmailSentStatus("idle");
              setStaffForm({
                full_name: "",
                role_title: "",
                avatar_url: "",
                is_active: true,
                off_days: [],
                email: "",
                phone: "",
                temp_password: ""
              });
            setShowStaffModal(true);
          }}
          className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer transition shadow-lg shadow-slate-900/20"
        >
          <Plus className="w-4 h-4" />
          <span>{t('partnerUi.newMemberBtn')}</span>
        </button>
      </div>

      <div className="bg-slate-50 border border-slate-100 rounded-3xl p-6 sm:p-8 shadow-xl">
        {staff.length === 0 ? (
          <div className="text-center py-10 bg-white rounded-2xl border border-slate-200 border-dashed">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 text-sm font-bold">
              {t('partnerUi.teamEmpty')}
            </p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              {t('partnerUi.teamEmptySub')}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {staff.map((st) => (
              <div
                key={st.id}
                className={`bg-white border p-5 rounded-2xl flex flex-col gap-4 relative transition-colors ${
                  st.is_active ? "border-slate-200 hover:border-purple-300" : "border-rose-100 bg-rose-50/30 opacity-75"
                }`}
              >
                {!st.is_active && (
                  <div className="absolute top-3 right-3 text-[9px] font-black uppercase text-rose-500 bg-rose-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {t('partnerUi.inactive')}
                  </div>
                )}
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-purple-50 rounded-full flex items-center justify-center border border-purple-100 text-purple-600 font-black text-xl shrink-0 overflow-hidden shadow-inner">
                    {st.avatar_url ? (
                      <img loading="lazy"
                        src={st.avatar_url}
                        alt={st.full_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      st.full_name.substring(0, 1).toUpperCase()
                    )}
                  </div>
                  <div>
                    <h5 className="font-extrabold text-slate-900 text-sm leading-tight">
                      {st.full_name}
                    </h5>
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mt-1">
                      {st.role_title || t('partnerUi.generalPro')}
                    </p>
                  </div>
                </div>

                <div className="mt-auto border-t border-slate-100 pt-4 flex gap-2">
                  <button
                    onClick={() => setMetricsStaff(st)}
                    className="w-10 flex items-center justify-center bg-purple-50 hover:bg-purple-500 text-purple-500 hover:text-white rounded-xl transition border border-purple-100 cursor-pointer"
                    title={t('partnerUi.viewMetricsTitle')}
                  >
                    <BarChart3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleResendEmail(st)}
                    className="w-10 flex items-center justify-center bg-emerald-50 hover:bg-emerald-500 text-emerald-500 hover:text-white rounded-xl transition border border-emerald-100 cursor-pointer"
                    title={t('partnerUi.sendCredsTitle')}
                  >
                    <Mail className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setEditingStaff(st);
                      setCreatedStaffAuth(null);
                      setEmailSentStatus("idle");
                      setStaffForm({
                        full_name: st.full_name,
                        role_title: st.role_title || "",
                        avatar_url: st.avatar_url || "",
                        is_active: st.is_active,
                        off_days: st.off_days ? st.off_days.split(',').map(Number).filter(n => !isNaN(n)) : [],
                        email: st.email || "",
                        phone: st.phone || "",
                        temp_password: st.temp_password || ""
                      });
                      setShowStaffModal(true);
                    }}
                    className="flex-1 bg-slate-50 hover:bg-slate-100 text-slate-600 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 border border-slate-200 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" /> {t('partnerUi.edit')}
                  </button>
                  <button
                    onClick={() => handleDeleteStaff(st.id)}
                    className="w-10 flex items-center justify-center bg-rose-50 hover:bg-rose-500 text-rose-500 hover:text-white rounded-xl transition border border-rose-100 cursor-pointer"
                    title={t('partnerUi.removeStaffTitle')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>


      {/* Metrics Modal */}
      {metricsStaff && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl flex flex-col text-slate-800 animate-in zoom-in-95">
            <div className="p-6 border-b border-slate-100 flex justify-between items-start">
              <div className="flex gap-4 items-center">
                 {metricsStaff.avatar_url ? (
                    <img loading="lazy" src={metricsStaff.avatar_url} className="w-12 h-12 rounded-full object-cover" />
                 ) : (
                    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-400">
                       {metricsStaff.full_name.substring(0,2).toUpperCase()}
                    </div>
                 )}
                 <div>
                   <h3 className="font-extrabold text-xl text-slate-900">{metricsStaff.full_name}</h3>
                   <p className="text-sm text-slate-500">{t('partnerUi.perfMetricsSub')}</p>
                 </div>
              </div>
              <button
                onClick={() => setMetricsStaff(null)}
                className="w-10 h-10 rounded-full bg-slate-50 hover:bg-slate-100 flex items-center justify-center transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="flex bg-slate-100 p-1 rounded-2xl">
                {[
                  { id: "day" as const, label: t('partnerUi.dayWord') },
                  { id: "week" as const, label: t('partnerUi.weekLabel') },
                  { id: "month" as const, label: t('partnerUi.monthLabel') },
                  { id: "year" as const, label: t('partnerUi.yearWord') }
                ].map(f => (
                   <button
                     key={f.id}
                     onClick={() => setMetricsFilter(f.id)}
                     className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${metricsFilter === f.id ? "bg-white text-purple-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                   >
                     {f.label}
                   </button>
                ))}
              </div>

              {
                (() => {
                 const todayStr = new Date().toISOString().split('T')[0];
                 let startDateStr = "";
                 const todayD = new Date();
                 if (metricsFilter === "day") {
                    startDateStr = todayStr;
                 } else if (metricsFilter === "week") {
                    const monday = new Date(todayD);
                    monday.setDate(monday.getDate() - (monday.getDay() === 0 ? 6 : monday.getDay() - 1));
                    startDateStr = monday.toISOString().split('T')[0];
                 } else if (metricsFilter === "month") {
                    startDateStr = new Date(todayD.getFullYear(), todayD.getMonth(), 1).toISOString().split('T')[0];
                 } else if (metricsFilter === "year") {
                    startDateStr = new Date(todayD.getFullYear(), 0, 1).toISOString().split('T')[0];
                 }
                 
                 const filteredBookings = (bookings || []).filter(b => {
                    const bDateStr = b.booking_date;
                    return String(b.staff_id) === String(metricsStaff.id) && b.booking_status === 'completed' && bDateStr >= startDateStr && bDateStr <= todayStr;
                 });
                 const totalServices = filteredBookings.length;
                 const metrics = asyncMetrics;
                 return (
                   <div className="space-y-6">
                     <div className="grid grid-cols-2 gap-4">
                       <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-2xl text-center">
                          <p className="text-[10px] font-black uppercase text-emerald-600 tracking-wider">{t('partnerUi.completedServicesCard')}</p>
                          <p className="text-3xl font-black text-emerald-700 mt-1">{totalServices}</p>
                       </div>
                       <div className="bg-purple-50 border border-purple-100 p-4 rounded-2xl text-center">
                          <p className="text-[10px] font-black uppercase text-purple-600 tracking-wider">{t('partnerUi.generatedRevenueCard')}</p>
                          <p className="text-3xl font-black text-purple-700 mt-1">{formatCurrency(metrics.totalRevenue, business?.currency)}</p>
                       </div>
                     </div>

                     
                     <div className="w-full mt-4 bg-white border border-slate-100 rounded-2xl overflow-hidden max-h-64 overflow-y-auto custom-scrollbar">
                        <div className="overflow-x-auto w-full block sm:table"><table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 sticky top-0 border-b border-slate-100 text-[9px] uppercase tracking-widest text-slate-500 font-bold">
                            <tr>
                              <th className="py-2 px-3">{t('partnerUi.dateCol')}</th>
                              <th className="py-2 px-3">{t('partnerUi.clientCol')}</th>
                              <th className="py-2 px-3">{t('partnerUi.serviceFallback')}</th>
                              <th className="py-2 px-3 text-right">{t('partnerUi.amountCol')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {filteredBookings.length === 0 ? (
                              <tr><td colSpan={4} className="py-4 text-center text-slate-400">{t('partnerUi.noServicesFound')}</td></tr>
                            ) : (
                              filteredBookings.map((b: any) => (
                                <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                                  <td className="py-2 px-3 font-mono text-slate-500">{new Date(b.booking_date).toLocaleDateString(dateLocale)}</td>
                                  <td className="py-2 px-3 font-bold">{b.customer_profile?.full_name || t('partnerUi.unknownClient')}</td>
                                  <td className="py-2 px-3">{b.service?.name}</td>
                                  <td className="py-2 px-3 text-right font-black text-slate-800">{formatCurrency(Number((b.original_service_price ?? b.total_price)), business?.currency)}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table></div>
                     </div>
                     <button
                       onClick={() => handleDownloadMetrics(metricsStaff, metrics)}
                       className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-slate-800 transition shadow-lg mt-4"
                     >
                       <Download className="w-5 h-5"/> {t('partnerUi.downloadCsvBtn')}
                     </button>
                   </div>
                 );
              })()}
            </div>
          </div>
        </div>
      )}

      {showStaffModal && (
        <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex items-start sm:items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-50 border border-slate-200 rounded-3xl w-full max-w-md p-6 sm:p-8 space-y-6 text-slate-800 my-8">
            <div className="flex justify-between items-center border-b border-slate-200 pb-4">
              <h4 className="font-extrabold text-base text-slate-900">
                {editingStaff
                  ? t('partnerUi.editStaffTitle')
                  : t('partnerUi.newStaffTitle')}
              </h4>
              <button
                onClick={() => setShowStaffModal(false)}
                className="text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStaff} className="space-y-4 text-xs font-semibold">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1.5">
                  {t('partnerUi.staffFullNameLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={staffForm.full_name}
                  onChange={(e) =>
                    setStaffForm((prev) => ({
                      ...prev,
                      full_name: e.target.value
                    }))
                  }
                  placeholder="Alex Silva"
                  className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-slate-900 text-xs outline-none focus:border-rose-600 transition-all font-sans"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1.5">
                  {t('partnerUi.staffRoleLabel')}
                </label>
                <input
                  type="text"
                  value={staffForm.role_title}
                  onChange={(e) =>
                    setStaffForm((prev) => ({
                      ...prev,
                      role_title: e.target.value
                    }))
                  }
                  placeholder="Senior Stylist"
                  className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-slate-900 text-xs outline-none focus:border-rose-600 transition-all font-sans"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1.5">
                  {t('partnerUi.staffPhotoLabel')}
                </label>
                <div className="flex items-center gap-4">
                  {staffForm.avatar_url && (
                    <img loading="lazy"
                      src={staffForm.avatar_url}
                      alt="Preview"
                      className="w-12 h-12 rounded-full object-cover border border-slate-200"
                    />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadStaffAvatar}
                    disabled={uploadingStaffAvatar}
                    className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100"
                  />
                </div>
              </div>

              <div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-2">

                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1.5">
                      {t('partnerUi.staffAccessEmailLabel')}
                    </label>
                    <input
                      type="email"
                      value={staffForm.email}
                      onChange={(e) =>
                        setStaffForm((prev) => ({
                          ...prev,
                          email: e.target.value
                        }))
                      }
                      placeholder="staff@salon.com"
                      className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-slate-900 text-xs outline-none focus:border-rose-600 transition-all font-sans"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1.5">
                      {t('partnerUi.staffAccessPassLabel')}
                    </label>
                    <input
                      type="text"
                      value={staffForm.temp_password}
                      onChange={(e) =>
                        setStaffForm((prev) => ({
                          ...prev,
                          temp_password: e.target.value
                        }))
                      }
                      placeholder={t('partnerUi.staffPassAutoHint')}
                      className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-slate-900 text-xs outline-none focus:border-rose-600 transition-all font-sans"
                    />
                  </div>
                
                </div>
                {!editingStaff && (
                  <div className="bg-purple-50/50 p-3 rounded-xl border border-purple-100 mb-4 text-[10px] text-purple-700 font-medium">
                    {t('partnerUi.staffEmailInfoBox')}
                  </div>
                )}
                <div className="grid grid-cols-1 mb-4">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1.5">
                      {t('partnerUi.phoneLabel')}
                    </label>
                    <input
                      type="tel"
                      value={staffForm.phone}
                      onChange={(e) =>
                        setStaffForm((prev) => ({
                          ...prev,
                          phone: e.target.value
                        }))
                      }
                      placeholder="+351 910 000 000"
                      className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-slate-900 text-xs outline-none focus:border-rose-600 transition-all font-sans"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1.5">
                    {t('partnerUi.offDaysLabel')}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(() => {
                      const raw = t('businessDetail.weekdays', { returnObjects: true });
                      const days = Array.isArray(raw) && raw.length === 7
                        ? raw.map((d: string) => d.slice(0, 3))
                        : ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
                      return days.map((day, idx) => (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => {
                            setStaffForm((prev) => {
                              const current = prev.off_days;
                              const isSelected = current.includes(idx);
                              const next = isSelected 
                                ? current.filter(d => d !== idx)
                                : [...current, idx];
                              return { ...prev, off_days: next };
                            });
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${staffForm.off_days.includes(idx) ? 'bg-rose-100 text-rose-700 border-rose-300 border shadow-sm' : 'bg-slate-50 text-slate-500 border border-slate-200 hover:bg-slate-100'}`}
                        >
                          {day}
                        </button>
                      ));
                    })()}
                  </div>
                </div>

                {createdStaffAuth && (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3 mt-4">
                    <p className="text-xs text-emerald-800 font-bold">{t('partnerUi.generatedCredsTitle')}</p>
                    <div className="text-xs text-slate-600">
                      <strong>{t('partnerUi.staffAccessEmailLabel')}:</strong> {createdStaffAuth.email}<br/>
                      <strong>{t('partnerUi.staffAccessPassLabel')}:</strong> {createdStaffAuth.temp_password}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const url = `${window.location.origin}/staff/login`;
                          navigator.clipboard.writeText(`Link: ${url}\nEmail: ${createdStaffAuth.email}\nPassword: ${createdStaffAuth.temp_password}`);
                          toast.success(t('partnerUi.copyDataBtn'));
                        }}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] px-3 py-2 rounded-lg transition"
                      >
                        {t('partnerUi.copyDataBtn')}
                      </button>
                      <button
                        type="button"
                        disabled={emailSentStatus !== "idle"}
                        onClick={async () => {
                          if (!business) return;
                          setEmailSentStatus("sending");
                          try {
                            const res = await fetch("/api/emails/send", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                type: "staff_credentials",
                                to: createdStaffAuth.email,
                                data: {
                                  shopName: business.name,
                                  email: createdStaffAuth.email,
                                  password: createdStaffAuth.temp_password,
                                  loginUrl: `${window.location.origin}/staff/login`
                                }
                              })
                            });
                            if (!res.ok) throw new Error("Failed");
                            setEmailSentStatus("sent");
                          } catch (err) {
                            toast.error(t('partnerUi.teamSaveErrMsg'));
                            setEmailSentStatus("idle");
                          }
                        }}
                        className={`flex-1 font-bold text-[10px] px-3 py-2 rounded-lg transition ${
                          emailSentStatus === "sent"
                            ? "bg-emerald-700 text-white"
                            : "bg-white border border-emerald-600 text-emerald-700 hover:bg-emerald-50"
                        }`}
                      >
                        {emailSentStatus === "sent" ? t('partnerUi.emailSentBtn') : t('partnerUi.sendByEmailBtn')}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 pt-2">
                <input
                  type="checkbox"
                  id="isActiveToggle"
                  checked={staffForm.is_active}
                  onChange={(e) =>
                    setStaffForm((prev) => ({
                      ...prev,
                      is_active: e.target.checked
                    }))
                  }
                  className="w-4 h-4 text-rose-600 rounded cursor-pointer"
                />
                <label
                  htmlFor="isActiveToggle"
                  className="text-xs text-slate-700 cursor-pointer select-none"
                >
                  {t('partnerUi.staffActiveToggle')}
                </label>
              </div>

              <button
                type="submit"
                className="w-full bg-rose-600 hover:bg-rose-700 py-3 rounded-xl font-bold text-white tracking-wide transition-all uppercase cursor-pointer text-xs"
              >
                {t('partnerUi.confirmStaffSaveBtn')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
