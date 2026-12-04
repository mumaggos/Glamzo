import { LocalizedLink } from '../components/LocalizedLink';
import SeoHead from '../components/SeoHead';
import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { useLocalizedNavigate } from '../hooks/useLocalizedNavigate';
import { trackVisitorEvent } from '../utils/visitorTracker';
import { 
  ArrowRight, ArrowLeft, Check, Sparkles, 
  Mail, Loader2, KeyRound, Star, Calendar, ShieldCheck
} from 'lucide-react';

export default function PartnerSignup() {
  const { t } = useTranslation();
  const { signOut, user, profile, refreshProfile } = useAuth();
  const navigate = useLocalizedNavigate();
  const [searchParams] = useSearchParams();
  const refCode = searchParams.get('ref');

  // Onboarding frictionless step tracking
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [enteredCode, setEnteredCode] = useState('');
  const [password, setPassword] = useState('');
  
  // States for UX feedback
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (refCode) {
      // 1. Store in local storage for later when creating the business
      localStorage.setItem('sales_agent_ref', refCode);
      
      // 2. Increment clicks safely via RPC (if not already incremented in this session)
      if (!sessionStorage.getItem(`tracked_ref_${refCode}`)) {
        sessionStorage.setItem(`tracked_ref_${refCode}`, 'true');
        const trackClick = async () => {
          try {
            await supabase.rpc('increment_agent_clicks', { agent_ref: refCode });
          } catch (e) { console.error(e); }
        };
        trackClick();
      }
    }
  }, [refCode]);

  const handleSendOTP = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email) {
      setErrorMsg(t('partnerSignupContent.errInvalidEmail'));
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      // Step 1: Request OTP from backend instead of direct Supabase magic link
      const response = await fetch('/api/auth/send-partner-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email: email.trim().toLowerCase() })
      });

      const resData = await response.json();

      if (!response.ok || resData.error) {
        throw new Error(resData.error || t('partnerSignupContent.errSendCode'));
      }

      setStep(2);
      setSuccessMsg(t('partnerSignupContent.codeSentSuccess'));
    } catch (err: any) {
      console.error('OTP Send Error:', err);
      setErrorMsg(err.message || t('partnerSignupContent.errSendCode'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enteredCode || enteredCode.length < 6) {
      setErrorMsg(t('partnerSignupContent.errInvalidCodeLen'));
      return;
    }
    if (!password || password.length < 6) {
      setErrorMsg(t('partnerSignupContent.errInvalidPassLen'));
      return;
    }
    
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      // Step 2: Verify OTP code with backend
      const response = await fetch('/api/auth/verify-partner-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: enteredCode.trim()
        })
      });

      const resData = await response.json();

      if (!response.ok || resData.error) {
        trackVisitorEvent('funnel_step', 'signup_otp_send_error', 'signup_error');
        throw new Error(resData.error || t('partnerSignupContent.errInvalidCode'));
      }

      const { email: verifiedEmail, password: tempPassword } = resData;

      // Step 3: Log in client side using the verified user's secure credentials
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: verifiedEmail,
        password: tempPassword
      });

      if (signInError || !signInData.user) {
        throw signInError || new Error(t('partnerSignupContent.errLoginAfterVerify'));
      }

      const authUser = signInData.user;
      
      // Update the user's password to the one they defined
      await supabase.auth.updateUser({ password: password });

      // Ensure local role is stored to prevent state mismatches during routing
      localStorage.setItem(`local_role_${authUser.id}`, 'business');

      await refreshProfile();
      setSuccessMsg(t('partnerSignupContent.authSuccessRedirect'));
      trackVisitorEvent('funnel_step', 'signup_verified_success', 'signup_verified');
      
      try {
        if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
          (window as any).gtag('event', 'conversion', {
            send_to: 'AW-18389804700/mVhtCOX48ugcEJzN-MBE',
            value: 1.0,
            currency: 'EUR',
            transport_type: 'beacon',
          });
          (window as any).gtag('event', 'sign_up', {
            method: 'partner_otp',
            transport_type: 'beacon',
          });
        }
      } catch (e) { console.error('GTAG error', e); }
      
      setTimeout(() => {
        navigate('/partner/setup' + (refCode ? '?ref=' + refCode : ''), { replace: true });
      }, 1000);
    } catch (err: any) {
      console.error('OTP Verification Error:', err);
      trackVisitorEvent('funnel_step', 'signup_verify_error', 'signup_error');
      setErrorMsg(err.message || t('partnerSignupContent.errInvalidCode'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="partner-signup-view" className="min-h-[calc(100vh-64px)] flex font-sans selection:bg-purple-200 selection:text-purple-900 bg-slate-50">
      <SeoHead
        title={t('partnerSignupContent.seoTitle')}
        description={t('partnerSignupContent.seoDesc')}
      />
      {/* Left Column: Visual/Promo Split Screen */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#120a21] via-[#1a0e30] to-[#241344] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(168,85,247,0.15),transparent_45%)]" />
        
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-purple-500/10 border border-purple-500/20 rounded-full text-xs font-semibold text-purple-300 uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
            <span>Glamzo Pro</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight mt-6 leading-tight max-w-md font-display uppercase">
            {t('partnerSignupContent.heroTitle1')} <span className="text-purple-400 font-black">{t('partnerSignupContent.heroTitle2')}</span>.
          </h1>
          <p className="text-sm text-slate-300 mt-4 leading-relaxed max-w-sm">
            {t('partnerSignupContent.subtitle')}
          </p>
        </div>

        <div className="relative z-10 space-y-6">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-purple-500/15 flex items-center justify-center text-purple-300 shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-white">{t('partnerSignupContent.bullet1Title')}</h4>
              <p className="text-xs text-slate-300 mt-0.5">{t('partnerSignupContent.bullet1Desc')}</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-purple-500/15 flex items-center justify-center text-purple-300 shrink-0">
              <Star className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-white">{t('partnerSignupContent.bullet2Title')}</h4>
              <p className="text-xs text-slate-300 mt-0.5">{t('partnerSignupContent.bullet2Desc')}</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-purple-500/15 flex items-center justify-center text-purple-300 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-white">{t('partnerSignupContent.bullet3Title')}</h4>
              <p className="text-xs text-slate-300 mt-0.5">{t('partnerSignupContent.bullet3Desc')}</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400 border-t border-slate-800/60 pt-6 flex justify-between items-center">
          <span>&copy; {new Date().getFullYear()} Glamzo Technologies</span>
          <span>{t('partnerSignupContent.supportInfo')}</span>
        </div>
      </div>

      {/* Right Column: Dynamic Form UI */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 bg-white">
        <div className="mx-auto w-full max-w-md space-y-6 animate-fade-in">
          {/* Mobile Offer Clarity Banner (visible on mobile/tablet where left column is hidden) */}
          <div className="lg:hidden rounded-2xl bg-[#160b2b] text-white p-4 border border-purple-500/30">
            <p className="text-xs font-bold text-purple-300">
              {t('partnerSignupContent.mobileOfferBadge', 'Glamzo PRO · 1º Mês Grátis')}
            </p>
            <p className="text-xs text-slate-200 mt-1 leading-relaxed">
              {t('partnerSignupContent.mobileOfferDesc', '0,00€ hoje durante 30 dias. Depois apenas 4,99€/mês sem comissões. Cancele com 1 clique.')}
            </p>
          </div>

          {/* 3-Step Signup Progress Bar */}
          <div className="flex items-center justify-between text-[11px] font-bold border-b border-slate-100 pb-3">
            <span className={step === 1 ? 'text-purple-700' : 'text-emerald-600'}>
              {t('partnerSignupContent.step1Label', '1. Email')}
            </span>
            <span className="text-slate-300">→</span>
            <span className={step === 2 ? 'text-purple-700' : 'text-slate-400'}>
              {t('partnerSignupContent.step2Label', '2. Código & Senha')}
            </span>
            <span className="text-slate-300">→</span>
            <span className="text-slate-400">
              {t('partnerSignupContent.step3Label', '3. Abrir Salão')}
            </span>
          </div>

          <div className="space-y-2">
            <h2 className="text-3xl font-extrabold text-[#110724] tracking-tight font-display uppercase">
              {t('partnerSignupContent.title')}<span className="text-purple-600 font-black">.</span>
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              {t('partnerSignupContent.subtitle')}
            </p>
          </div>

          {errorMsg && (
            <div className="p-4 bg-rose-50 border border-rose-150 text-rose-700 rounded-xl text-xs font-semibold">
              <p>{errorMsg}</p>
            </div>
          )}

          {successMsg && (
            <div className="p-4 bg-emerald-50 border border-emerald-150 text-emerald-700 rounded-xl text-xs font-semibold">
              <p>{successMsg}</p>
            </div>
          )}

          {user ? (
            <div className="space-y-6 text-center py-4 bg-slate-50 p-6 rounded-2xl border border-slate-100">
              <p className="text-sm font-bold text-slate-900">{t('partnerSignupContent.activeSessionTitle')}!</p>
              <p className="text-xs text-slate-600">
                {t('partnerSignupContent.activeSessionDesc1')} <span className="font-semibold text-purple-600">{profile?.full_name || user.email}</span>{t('partnerSignupContent.activeSessionDesc2')}
              </p>
              
              <div className="flex flex-col gap-3">
                <button
                  onClick={() => navigate('/partner/setup' + (refCode ? '?ref=' + refCode : ''))}
                  className="w-full flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-sm text-xs uppercase tracking-wider cursor-pointer"
                >
                  <span>{t('partnerSignupContent.continueSetup')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={async () => {
                    await signOut();
                    window.location.reload();
                  }}
                  className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  {t('partnerSignupContent.useAnotherAccount')}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {step === 1 ? (
                <form onSubmit={handleSendOTP} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                      {t('partnerSignupContent.emailLabel')}
                    </label>
                    <div className="relative rounded-xl shadow-sm">
                      <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Mail className="w-4 h-4" />
                      </span>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="block w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-650 transition-all text-slate-800 placeholder:text-slate-400"
                        placeholder={t('partnerSignupContent.emailPlaceholder')}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    onClick={() => trackVisitorEvent('funnel_step', 'signup_send_otp_clicked', 'signup_otp_requested')}
                    className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t('partnerSignupContent.sendCodeLoading')}</span>
                      </>
                    ) : (
                      <>
                        <span>{t('partnerSignupContent.sendCodeBtn')}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <p className="text-[11px] font-semibold text-emerald-700 text-center">
                    {t('partnerSignupContent.trustGuarantee', 'Configuração em 2 minutos · 0% comissões · Cancele quando quiser')}
                  </p>

                  <div className="text-[11px] text-slate-400 text-center leading-relaxed">
                    {t('partnerSignupContent.termsAgreed1')}{' '}
                    <LocalizedLink to="/termos-e-condicoes" target="_blank" className="font-semibold text-purple-600 hover:underline">
                      {t('partnerSignupContent.termsOfService')}
                    </LocalizedLink>{' '}
                    {t('partnerSignupContent.termsAgreed2')}{' '}
                    <LocalizedLink to="/politica-de-privacidade" target="_blank" className="font-semibold text-purple-600 hover:underline">
                      {t('partnerSignupContent.privacyPolicy')}
                    </LocalizedLink>
                    .
                  </div>
                </form>
              ) : (
                <form onSubmit={handleVerifyOTP} className="space-y-5">
                  <div className="bg-purple-50/60 p-4 rounded-xl border border-purple-100 text-xs text-purple-800 leading-relaxed flex items-start gap-2.5">
                    <Mail className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <div>
                      {t('partnerSignupContent.codeSent1')} <span className="font-bold text-purple-900">{email}</span>{t('partnerSignupContent.codeSent2')} <strong>{t('partnerSignupContent.spamFolder')}</strong>.
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 text-center">
                      {t('partnerSignupContent.codeLabel')}
                    </label>
                    <input
                      type="text"
                      required
                      value={enteredCode}
                      onChange={(e) => setEnteredCode(e.target.value)}
                      className="block w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-center text-xl font-mono tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-650 transition-all text-slate-800"
                      placeholder={t('partnerSignupContent.codePlaceholder')}
                      maxLength={6}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 text-center">
                      {t('partnerSignupContent.passwordLabel')}
                    </label>
                    <div className="relative rounded-xl shadow-sm">
                      <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <KeyRound className="w-4 h-4" />
                      </span>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="block w-full pl-10 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-650 transition-all text-slate-800"
                        placeholder={t('partnerSignupContent.passwordPlaceholder')}
                        minLength={6}
                      />
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <button
                      type="submit"
                      disabled={loading || enteredCode.length < 6 || password.length < 6}
                      className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-md disabled:opacity-50 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t('partnerSignupContent.verifyLoading')}</span>
                        </>
                      ) : (
                        <>
                          <span>{t('partnerSignupContent.verifyBtn')}</span>
                          <Check className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <div className="flex justify-between items-center text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setStep(1);
                          setEnteredCode('');
                        }}
                        className="inline-flex items-center gap-1 font-bold text-slate-500 hover:text-slate-800"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{t('partnerSignupContent.changeEmail')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSendOTP}
                        className="font-bold text-purple-600 hover:text-purple-700 hover:underline"
                      >
                        {t('partnerSignupContent.resendCode')}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}

          <p className="text-center text-xs text-slate-500 border-t border-slate-100 pt-6">
            {t('partnerSignupContent.clientLoginPrompt')}{' '}
            <LocalizedLink to="/login" className="font-bold text-purple-600 hover:text-purple-700">
              {t('partnerSignupContent.clientLoginLink')}
            </LocalizedLink>
          </p>

        </div>
      </div>
    </div>
  );
}
