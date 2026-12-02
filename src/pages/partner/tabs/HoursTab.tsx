import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "../../../lib/supabase";
import { Clock, CheckCircle2, Copy } from "lucide-react";
import { Business, BusinessHours } from "../../../types";

interface PartnerContextType {
  business: Business | null;
}

export default function HoursTab() {
  const { t } = useTranslation();
  const { business } = useOutletContext<PartnerContextType>();
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [globalSuccess, setGlobalSuccess] = useState<string | null>(null);

  
  const [localHours, setLocalHours] = useState<Record<number, { open_time: string, close_time: string, is_closed: boolean, id?: string }>>({});
  const [isSaving, setIsSaving] = useState(false);

  const loadHours = async () => {
    if (!business) return;
    try {
      const { data, error } = await supabase
        .from("business_hours")
        .select("*")
        .eq("business_id", business.id);

      if (error) throw error;
      
      const loaded: Record<number, any> = {};
      (data || []).forEach(h => {
        loaded[h.weekday] = {
          id: h.id,
          open_time: h.open_time,
          close_time: h.close_time,
          is_closed: h.is_closed
        };
      });
      setLocalHours(loaded);
    } catch (err) {
      console.error("Error loading hours", err);
    }
  };

  useEffect(() => {
    loadHours();
  }, [business]);

  const handleLocalChange = (dayIndex: number, field: string, value: any) => {
    setLocalHours(prev => {
      const current = prev[dayIndex] || { open_time: "09:00", close_time: "19:00", is_closed: false };
      return { ...prev, [dayIndex]: { ...current, [field]: value } };
    });
  };

  const handleCopyHoursToAll = (sourceWeekday: number) => {
    const sourceDay = localHours[sourceWeekday] || { open_time: "09:00", close_time: "19:00", is_closed: false };
    setLocalHours(prev => {
      const next = { ...prev };
      for (let i = 0; i < 7; i++) {
        if (i !== sourceWeekday) {
          next[i] = {
            ...next[i],
            open_time: sourceDay.open_time,
            close_time: sourceDay.close_time,
            is_closed: sourceDay.is_closed
          };
        }
      }
      return next;
    });
    setGlobalSuccess(t('partnerUi.hoursCopied'));
    setTimeout(() => setGlobalSuccess(null), 3000);
  };

  const saveAllHours = async () => {
    if (!business) return;
    setIsSaving(true);
    setGlobalError(null);
    setGlobalSuccess(null);

    try {
      const promises = [0, 1, 2, 3, 4, 5, 6].map(dayIndex => {
        const h = localHours[dayIndex] || { open_time: "09:00", close_time: "19:00", is_closed: false };
        if (h.id) {
          return supabase.from("business_hours").update({
            open_time: h.open_time,
            close_time: h.close_time,
            is_closed: h.is_closed
          }).eq("id", h.id);
        } else {
          return supabase.from("business_hours").insert({
            business_id: business.id,
            weekday: dayIndex,
            open_time: h.open_time,
            close_time: h.close_time,
            is_closed: h.is_closed
          });
        }
      });
      await Promise.all(promises);
      setGlobalSuccess(t('partnerUi.hoursSaved'));
      await loadHours();
    } catch (err) {
      console.error("Error saving hours:", err);
      setGlobalError(t('partnerUi.hoursError'));
    } finally {
      setIsSaving(false);
    }
  };

  const timeList = Array.from({ length: 34 }, (_, i) => {
    const h = Math.floor(6 + i / 2);
    const m = i % 2 === 0 ? "00" : "30";
    return `${String(h).padStart(2, "0")}:${m}`;
  });

  const weekdaysRaw = t('businessDetail.weekdays', { returnObjects: true });
  const weekdays = Array.isArray(weekdaysRaw) && weekdaysRaw.length === 7
    ? weekdaysRaw
    : ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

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
            {t('partnerUi.hoursTitle')}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('partnerUi.hoursSub')}
          </p>
        </div>
      </div>

      <div className="bg-slate-50 border border-slate-100 rounded-3xl p-6 sm:p-8 shadow-xl">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
          {[1, 2, 3, 4, 5, 6, 0].map((dayId) => {
            const day = { id: dayId, label: weekdays[dayId] };
            const currentDay = localHours[day.id];
            const isClosed = currentDay ? currentDay.is_closed : false;
            const openTime = currentDay?.open_time ? currentDay.open_time.substring(0, 5) : "09:00";
            const closeTime = currentDay?.close_time ? currentDay.close_time.substring(0, 5) : "19:00";

            return (
              <div
                key={day.id}
                className="flex flex-col md:flex-row md:items-center justify-between p-4 sm:p-5 gap-4 hover:bg-slate-50 transition"
              >
                <div className="flex items-center gap-4 w-48 shrink-0">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border ${
                      isClosed
                        ? "bg-slate-100 border-slate-200 text-slate-400"
                        : "bg-purple-50 border-purple-100 text-purple-600"
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="font-extrabold text-slate-900 text-sm">
                    {day.label}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={openTime}
                    disabled={isClosed}
                    onChange={(e) =>
                      handleLocalChange(day.id, "open_time", e.target.value)
                    }
                    className="bg-white border border-slate-200 text-slate-700 text-sm rounded-lg p-2.5 focus:border-purple-500 focus:outline-none disabled:opacity-50 appearance-none cursor-pointer"
                  >
                    {timeList.map((t) => (
                      <option key={`open-${t}`} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <span className="text-slate-400 font-bold">-</span>
                  <select
                    value={closeTime}
                    disabled={isClosed}
                    onChange={(e) =>
                      handleLocalChange(day.id, "close_time", e.target.value)
                    }
                    className="bg-white border border-slate-200 text-slate-700 text-sm rounded-lg p-2.5 focus:border-purple-500 focus:outline-none disabled:opacity-50 appearance-none cursor-pointer"
                  >
                    {timeList.map((t) => (
                      <option key={`close-${t}`} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>

                  <label className="flex items-center gap-2 ml-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isClosed}
                      onChange={(e) =>
                        handleLocalChange(day.id, "is_closed", e.target.checked)
                      }
                      className="w-4 h-4 text-rose-600 rounded cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-600 select-none">
                      {t('partnerUi.closed')}
                    </span>
                  </label>
                </div>

                <div className="w-full md:w-auto flex justify-end">
                  <button
                    onClick={() => handleCopyHoursToAll(day.id)}
                    className="text-slate-400 hover:text-purple-600 text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 transition-colors cursor-pointer p-2 hover:bg-purple-50 rounded-lg"
                  >
                    <Copy className="w-3 h-3" /> {t('partnerUi.copyAll')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      
      <div className="flex justify-end pt-4 pb-10">
        <button
          onClick={saveAllHours}
          disabled={isSaving}
          className="bg-slate-900 hover:bg-black text-white px-8 py-3 rounded-xl font-bold text-sm transition flex items-center gap-2"
        >
          {isSaving ? <span className="animate-pulse">{t('partnerUi.saving')}</span> : <CheckCircle2 className="w-5 h-5" />}
          {!isSaving && t('partnerUi.saveChanges')}
        </button>
      </div>
    </div>
  );
}
