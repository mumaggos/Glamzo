import React, { useEffect, useState } from "react";
import { useSearchParams  } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useTranslation } from "react-i18next";
import { useLocalizedNavigate } from '../../hooks/useLocalizedNavigate';
import { trackVisitorEvent } from '../../utils/visitorTracker';

export default function PaymentSuccess() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const businessIdParam = searchParams.get("biz_id");
  const navigate = useLocalizedNavigate();
  const { user } = useAuth();
  
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const verify = async () => {
      if (!user) return;
      try {
        let bizId = businessIdParam;
        if (!bizId) {
          const { data } = await supabase
            .from("businesses")
            .select("id")
            .eq("owner_id", user.id)
            .maybeSingle();
          if (data) bizId = data.id;
        }

        if (!bizId) throw new Error(t('paymentSuccess.notFoundBiz'));

        const res = await fetch("/api/stripe/verify-subscription", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ businessId: bizId, sessionId: sessionId || undefined })
        });

        const data = await res.json();
        
        if (res.ok && data.success) {
          setStatus("success");
          trackVisitorEvent('funnel_step', 'subscription_activated', 'setup_completed');
          try {
            if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
              (window as any).gtag('event', 'start_trial', {
                currency: 'EUR',
                value: 4.99,
                transport_type: 'beacon',
              });
            }
          } catch {}
          setTimeout(() => {
             navigate("/partner/setup?step=5", { replace: true });
          }, 3000);
        } else {
           // Maybe still processing webhook or failed
           setStatus("error");
           setErrorMsg(data.error || t('paymentSuccess.unverifiedErr'));
        }
      } catch (err: any) {
        setStatus("error");
        setErrorMsg(err.message || t('paymentSuccess.commErr'));
      }
    };

    verify();
  }, [user, sessionId, businessIdParam, navigate, t]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center animate-fade-in">
      <div className="bg-white p-10 rounded-3xl shadow-xl max-w-md w-full">
        {status === "loading" && (
          <div className="flex flex-col items-center animate-pulse">
            <Loader2 className="w-16 h-16 text-purple-600 animate-spin mb-6" />
            <h1 className="text-2xl font-black text-slate-900 tracking-tight mb-2">{t('paymentSuccess.verifyingTitle')}</h1>
            <p className="text-sm text-slate-500 font-medium">{t('paymentSuccess.verifyingDesc')}</p>
          </div>
        )}
        
        {status === "success" && (
          <div className="flex flex-col items-center animate-fade-in">
            <CheckCircle className="w-16 h-16 text-emerald-500 mb-6" />
            <h1 className="text-2xl font-black text-slate-900 tracking-tight mb-2">{t('paymentSuccess.successTitle')}</h1>
            <p className="text-sm text-slate-500 font-medium mb-6">{t('paymentSuccess.successDesc')}</p>
            <button onClick={() => navigate("/partner/setup?step=5", { replace: true })} className="px-6 py-3 bg-slate-900 text-white rounded-xl font-bold uppercase tracking-wider text-xs">{t('paymentSuccess.continueBtn')}</button>
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-center animate-fade-in">
            <XCircle className="w-16 h-16 text-rose-500 mb-6" />
            <h1 className="text-2xl font-black text-slate-900 tracking-tight mb-2">{t('paymentSuccess.errorTitle')}</h1>
            <p className="text-sm text-rose-500 font-medium mb-6">{t('paymentSuccess.syncWarnNote', { msg: errorMsg })}</p>
            <p className="text-xs text-slate-500 mb-6">{t('paymentSuccess.errorNote')}</p>
            <button onClick={() => navigate("/partner/setup")} className="px-6 py-3 bg-slate-900 hover:bg-slate-800 transition-colors text-white rounded-xl font-bold uppercase tracking-wider text-xs">{t('paymentSuccess.backBtn')}</button>
          </div>
        )}
      </div>
    </div>
  );
}
