import SeoHead from '../components/SeoHead';
import { LocalizedLink } from '../components/LocalizedLink';
import { NicheSoftwareShowcase } from '../components/NicheSoftwareShowcase';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { useLocalizedNavigate } from '../hooks/useLocalizedNavigate';
import { trackVisitorEvent } from '../utils/visitorTracker';
import { 
  Calendar, BarChart3, Megaphone, Smartphone, 
  ShieldCheck, Check, 
  ArrowRight, Star, ChevronDown, CheckCircle2,
  Globe, MessageSquare, Users
} from 'lucide-react';

export default function Partner({ regionSlug }: { regionSlug?: string } = {}) {
  const { t, i18n } = useTranslation();
  const langCode = (i18n.language || 'pt').split('-')[0].toLowerCase();
  const langPrefix = langCode === 'pt' ? '' : `/${langCode}`;
  const { user, profile } = useAuth();
  const navigate = useLocalizedNavigate();
  const [searchParams] = useSearchParams();

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [monthlyClients, setMonthlyClients] = useState<number>(30);
  const [avgTicket, setAvgTicket] = useState<number>(35);
  const [showStickyCta, setShowStickyCta] = useState<boolean>(false);

  useEffect(() => {
    const onScroll = () => {
      setShowStickyCta(window.scrollY > 460);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const { seoRegion: paramRegion } = useParams<{ seoRegion: string }>();
  const seoRegion = regionSlug || paramRegion;
  let dynamicPill = t("partnerPage.heroPill", t("partnerPage.globalBadge", "Plataforma Global · 7 Idiomas · 0% Comissões"));
  let dynamicTitle1 = t("partnerPage.partnerHeroTitle1", "Lote a sua agenda, ");
  let dynamicTitle2 = t("partnerPage.partnerHeroTitle2", "Multiplique o seu lucro.");
  if (seoRegion) {
    if (seoRegion.includes("uk")) { dynamicPill = "The #1 Salon Booking Software in the UK"; dynamicTitle1 = "Fill your calendar, "; dynamicTitle2 = "Multiply your profit."; }
    else if (seoRegion.includes("usa")) { dynamicPill = "The #1 Salon Booking Software in the USA"; dynamicTitle1 = "Fill your schedule, "; dynamicTitle2 = "Grow your salon business."; }
    else if (seoRegion.includes("espana")) { dynamicPill = "El Software N.º 1 para Peluquerías en España"; dynamicTitle1 = "Llena tu agenda, "; dynamicTitle2 = "Multiplica tus beneficios."; }
    else if (seoRegion.includes("italia")) { dynamicPill = "Il Gestionale N.º 1 per Parrucchieri in Italia"; dynamicTitle1 = "Riempi la tua agenda, "; dynamicTitle2 = "Aumenta i tuoi guadagni."; }
    else if (seoRegion.includes("france")) { dynamicPill = "Le Logiciel N.º 1 pour Salons en France"; dynamicTitle1 = "Remplissez votre agenda, "; dynamicTitle2 = "Multipliez vos profits."; }
    else if (seoRegion.includes("deutschland") || seoRegion.includes("germany")) { dynamicPill = "Die Nr. 1 Salon-Software in Deutschland"; dynamicTitle1 = "Voller Terminkalender, "; dynamicTitle2 = "mehr Gewinn."; }
    else if (seoRegion.includes("nederland") || seoRegion.includes("netherlands")) { dynamicPill = "De Nr. 1 Salonsoftware in Nederland"; dynamicTitle1 = "Volle agenda, "; dynamicTitle2 = "meer winst."; }
    else if (seoRegion.includes("belgie") || seoRegion.includes("belgique") || seoRegion.includes("belgium")) { dynamicPill = "De Nr. 1 Salonsoftware in België / Belgique"; dynamicTitle1 = "Volle agenda, "; dynamicTitle2 = "0% commissie."; }
    else if (seoRegion.includes("greece")) { dynamicPill = "The #1 Salon Software in Greece"; dynamicTitle1 = "Organize your salon, "; dynamicTitle2 = "Multiply your profit."; }
    else if (seoRegion.includes("brasil")) { dynamicPill = "O Software N.º 1 para Salões no Brasil"; dynamicTitle1 = "Lote a sua agenda, "; dynamicTitle2 = "Aumente o seu faturamento."; }
    else if (seoRegion.includes("angola")) { dynamicPill = "O Sistema N.º 1 para Salões em Angola"; dynamicTitle1 = "Lote a sua agenda, "; dynamicTitle2 = "Multiplique o seu lucro."; }
  }

  useEffect(() => {
    window.scrollTo(0, 0);
    const ref = searchParams.get('ref');
    if (ref) {
      localStorage.setItem('sales_agent_ref', ref);
      
      // Increment clicks safely via RPC (if not already incremented in this session)
      if (!sessionStorage.getItem(`tracked_ref_${ref}`)) {
        sessionStorage.setItem(`tracked_ref_${ref}`, 'true');
        const trackClick = async () => {
          try {
            await supabase.rpc('increment_agent_clicks', { agent_ref: ref });
          } catch (e) { console.error(e); }
        };
        trackClick();
      }
    }
  }, []);

  useEffect(() => {
    if (user && profile?.role === 'business') {
      navigate('/partner/dashboard', { replace: true });
    } else if (user && profile?.role === 'admin') {
      navigate('/admin', { replace: true });
    }
  }, [user, profile, navigate]);

  const faqs = (t('partnerPage.faqs', { returnObjects: true }) as Array<{q: string, a: string}>) || [
    {
      q: "Como funciona o 1º mês grátis?",
      a: "Pode testar a plataforma Glamzo PRO com acesso total e sem qualquer custo durante 30 dias (0,00€ cobrados hoje). Para ativar a conta, apenas necessita de introduzir os dados do seu cartão. Se decidir que não pretende continuar, basta cancelar com um clique antes do fim do período experimental. Caso decida continuar, a subscrição passa automaticamente para 4,99€/mês."
    },
    {
      q: "Preciso mesmo de comprar o terminal de 99€ para cobrar presencialmente?",
      a: "Não! O plano PRO inclui o 'Tap-to-Pay', transformando o seu smartphone num terminal de pagamento seguro sem custo extra."
    },
    {
      q: "Tenho de assinar contrato de fidelização?",
      a: "Não! A Glamzo funciona num modelo de subscrição mensal transparente. Pode cancelar, fazer upgrade ou downgrade do seu plano a qualquer momento diretamente no seu painel."
    },
    {
      q: "A Glamzo cobra comissões sobre os meus serviços?",
      a: "Não cobramos comissões de marketplace ou de angariação (ao contrário de outras plataformas). Apenas aplicamos uma taxa de processamento transparente de 2% + 0.75€ (ou na moeda local) exclusivamente nas transações pagas por cartão para cobrir custos de rede. Dinheiro físico tem 0 taxas."
    }
  ];


  const pageTitle = seoRegion
    ? seoRegion.includes("uk")
      ? "Best Salon Booking Software in the UK | Glamzo PRO"
      : seoRegion.includes("usa")
      ? "Best Salon Booking Software in the USA | Glamzo PRO"
      : seoRegion.includes("espana")
      ? "Software para Peluquerías y Centros de Estética en España | Glamzo PRO"
      : seoRegion.includes("italia")
      ? "Gestionale per Saloni di Bellezza e Parrucchieri in Italia | Glamzo PRO"
      : seoRegion.includes("france")
      ? "Logiciel de Réservation pour Salon de Coiffure en France | Glamzo PRO"
      : (seoRegion.includes("deutschland") || seoRegion.includes("germany"))
      ? "Friseur- & Salon-Software in Deutschland | Glamzo PRO"
      : (seoRegion.includes("nederland") || seoRegion.includes("netherlands"))
      ? "Salon- & Kapperssoftware in Nederland | Glamzo PRO"
      : (seoRegion.includes("belgie") || seoRegion.includes("belgique") || seoRegion.includes("belgium"))
      ? "Salonsoftware in België & Belgique | Glamzo PRO"
      : seoRegion.includes("greece")
      ? "Best Salon & Spa Booking Software in Greece | Glamzo PRO"
      : seoRegion.includes("brasil")
      ? "Software de Gestão para Salões e Barbearias no Brasil | Glamzo PRO"
      : seoRegion.includes("angola")
      ? "Software para Salões de Beleza em Angola | Glamzo PRO"
      : "Software para Salões de Beleza e Cabeleireiros | Glamzo PRO"
    : t("partnerPage.seoTitle");

  const pageDesc = seoRegion
    ? `${dynamicPill} — ${dynamicTitle1}${dynamicTitle2}`
    : t("partnerPage.seoDescription");

  const regionalCanonicalLang = seoRegion
    ? (seoRegion.includes('deutschland') || seoRegion.includes('germany')) ? 'de'
      : (seoRegion.includes('nederland') || seoRegion.includes('netherlands') || seoRegion.includes('belgie') || seoRegion.includes('belgique') || seoRegion.includes('belgium')) ? 'nl'
      : seoRegion.includes('espana') ? 'es'
      : seoRegion.includes('france') ? 'fr'
      : seoRegion.includes('italia') ? 'it'
      : (seoRegion.includes('uk') || seoRegion.includes('usa') || seoRegion.includes('greece')) ? 'en'
      : 'pt'
    : langCode;
  const canonicalLangPrefix = regionalCanonicalLang === 'pt' ? '' : `/${regionalCanonicalLang}`;
  const canonicalPartnerUrl = seoRegion ? `https://www.glamzo.pt${canonicalLangPrefix}/partner` : undefined;

  const partnerSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "name": "Glamzo PRO",
        "operatingSystem": "Web, iOS, Android",
        "applicationCategory": "BusinessApplication",
        "url": canonicalPartnerUrl || `https://www.glamzo.pt${langPrefix}/partner`,
        "description": pageDesc,
        "offers": {
          "@type": "Offer",
          "price": "4.99",
          "priceCurrency": seoRegion?.includes("uk") ? "GBP" : seoRegion?.includes("usa") ? "USD" : "EUR",
          "description": t('partnerPage.freeTrialBanner')
        }
      },
      ...(Array.isArray(faqs) && faqs.length > 0
        ? [
            {
              "@type": "FAQPage",
              "mainEntity": faqs.map((item) => ({
                "@type": "Question",
                "name": item.q,
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": item.a
                }
              }))
            }
          ]
        : []),
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Glamzo", "item": `https://www.glamzo.pt${canonicalLangPrefix || '/'}` },
          { "@type": "ListItem", "position": 2, "name": t('comparison.breadcrumbPartners'), "item": canonicalPartnerUrl || `https://www.glamzo.pt${langPrefix}/partner` }
        ]
      }
    ]
  };

  return (
    <div id="partner-landing-view" className="min-h-screen bg-[#F8F9FC] flex flex-col justify-between font-sans selection:bg-purple-100 selection:text-purple-900 pb-0 animate-fade-in">
      <SeoHead title={pageTitle} description={pageDesc} url={canonicalPartnerUrl} disableHreflang={Boolean(seoRegion)} schema={partnerSchema} />

      
      {/* 1. Hero Section - Clareza imediata de preço e valor */}
      <section className="relative pt-20 pb-16 sm:pt-24 sm:pb-20 overflow-hidden bg-white">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-purple-600/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-rose-500/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <p className="text-xs sm:text-sm font-semibold text-purple-700 tracking-wide mb-5">
            {dynamicPill}
          </p>
          
          <h1 className="text-4xl sm:text-6xl lg:text-[3.75rem] font-black tracking-tight text-slate-900 leading-[1.06] max-w-4xl mx-auto mb-5 text-balance">
            {dynamicTitle1}{' '}
            <span className="bg-gradient-to-r from-purple-600 via-indigo-600 to-rose-500 bg-clip-text text-transparent">{dynamicTitle2}</span>
          </h1>
          
          <p className="text-base sm:text-lg text-slate-600 font-medium max-w-2xl mx-auto leading-relaxed mb-4">
            {t("partnerPage.heroSubtitle")}
          </p>

          <p className="text-sm font-bold text-slate-900 mb-8 tabular-nums">
            {t("partnerPage.heroOfferStrip", "1º mês 100% grátis (0€ hoje) · depois 4,99€/mês fixos · 0% comissões")}
          </p>
          
          <div className="flex flex-col sm:flex-row gap-3.5 justify-center items-center max-w-xl mx-auto">
            <LocalizedLink
              to="/partner/signup"
              onClick={() => trackVisitorEvent('cta_click', 'hero_start_trial', 'partner_cta_click')}
              className="w-full sm:w-auto bg-gradient-to-r from-purple-600 to-rose-500 hover:from-purple-500 hover:to-rose-400 text-white font-bold py-4 px-8 rounded-xl text-sm tracking-wide transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-900/20 whitespace-nowrap shrink-0"
            >
              <span>{t("partnerPage.planProBtn", "Começar 1º Mês Grátis")}</span>
              <ArrowRight className="w-4 h-4" />
            </LocalizedLink>
            <a
              href="#pricing"
              onClick={() => trackVisitorEvent('cta_click', 'hero_jump_pricing', 'pricing_viewed')}
              className="w-full sm:w-auto bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold px-6 py-4 rounded-xl text-sm transition-colors flex justify-center whitespace-nowrap shrink-0"
            >
              {t("partnerPage.seePricingAnchor", "Ver Preço & Poupança")}
            </a>
            <LocalizedLink
              to="/partner/login"
              onClick={() => trackVisitorEvent('cta_click', 'hero_login')}
              className="text-sm font-semibold text-slate-600 hover:text-purple-700 px-3 py-2 underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              {t("navbar.signIn", "Iniciar Sessão")}
            </LocalizedLink>
          </div>
          <div className="mt-8 flex flex-col items-center justify-center gap-3">
            <div className="flex items-center gap-1.5 tabular-nums">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star key={star} className="w-4 h-4 fill-amber-400 text-amber-400" />
              ))}
              <span className="ml-2 text-sm font-bold text-slate-800">4.9/5 <span className="font-medium text-slate-500">({t("partnerPage.heroRating", "Avaliação Média")})</span></span>
            </div>
            <p className="text-xs text-slate-600 font-medium flex items-center flex-wrap justify-center gap-3">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {t("partnerPage.noCreditCard", "0,00€ Cobrados Hoje")}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {t("partnerPage.zeroCommissions", "0% Comissões")}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {t("partnerPage.cancelAnytime", "Sem compromisso. Cancele quando quiser.")}</span>
            </p>
          </div>
        </div>
      </section>

      {/* 2. Metrics - Prova Social */}
      <section className="py-10 bg-slate-900 border-y border-slate-800 relative z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center divide-x divide-slate-800/50 tabular-nums">
            <div>
              <div className="text-4xl font-black text-white">+40%</div>
              <div className="text-[11px] font-semibold text-slate-400 mt-2">{t("partnerPage.metric1", "Aumento de Marcações")}</div>
            </div>
            <div>
              <div className="text-4xl font-black text-emerald-400">-90%</div>
              <div className="text-[11px] font-semibold text-slate-400 mt-2">{t("partnerPage.metric2", "Redução de No-Shows")}</div>
            </div>
            <div>
              <div className="text-4xl font-black text-white">2.5h</div>
              <div className="text-[11px] font-semibold text-slate-400 mt-2">{t("partnerPage.metric3", "Poupadas por Dia")}</div>
            </div>
            <div>
              <div className="text-4xl font-black text-purple-400">+143%</div>
              <div className="text-[11px] font-semibold text-slate-400 mt-2">{t("partnerPage.metric4", "Retenção de Clientes")}</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2.5 Passos Simples - Eliminar fricção antes do registo */}
      <section className="py-16 bg-white border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 mb-3 text-balance">
              {t("partnerPage.stepsTitle", "Comece a receber marcações em 2 minutos")}
            </h2>
            <p className="text-sm text-slate-600 max-w-xl mx-auto">
              {t("partnerPage.stepsSubtitle", "Sem instalações nem formações complexas. Configure tudo a partir do telemóvel.")}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { title: t("partnerPage.step1Title", "01. Crie a conta em 30 segundos"), desc: t("partnerPage.step1Desc", "Introduza o seu email e defina a palavra-passe. Sem fidelização nem letras pequenas.") },
              { title: t("partnerPage.step2Title", "02. Adicione serviços e horários"), desc: t("partnerPage.step2Desc", "Escolha os serviços do seu espaço, preços, equipa e link exclusivo para Instagram e Google.") },
              { title: t("partnerPage.step3Title", "03. Receba clientes e poupe comissões"), desc: t("partnerPage.step3Desc", "Agenda aberta 24/7 com lembretes automáticos para reduzir faltas em até 90%.") },
            ].map((item, idx) => (
              <div key={idx} className="p-6 rounded-2xl bg-[#F8F9FC] border border-slate-200/80">
                <h3 className="text-base font-bold text-slate-900 mb-2">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Bento Grid - Funcionalidades */}
      <section className="py-24 bg-[#F8F9FC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 mb-4">{t('partnerPage.featuresTitle')}</h2>
            <p className="text-slate-500 text-sm max-w-xl mx-auto">{t('partnerPage.featuresSubtitle')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            
            {/* Bento 1: {t('partnerPage.planProFeat1')} (Ocupa 2 colunas) */}
            <div className="md:col-span-2 bg-white rounded-3xl p-8 border border-slate-200/60 shadow-sm hover:shadow-lg transition-all group overflow-hidden relative">
              <div className="absolute top-0 right-0 p-8 opacity-5 transition-opacity group-hover:opacity-10"><Calendar className="w-32 h-32" /></div>
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-6 relative z-10"><Calendar className="w-6 h-6" /></div>
              <h3 className="text-xl font-black text-slate-900 mb-2 relative z-10">{t('partnerPage.heroPill2', 'Gestão de Agenda Inteligente')}</h3>
              <p className="text-sm text-slate-500 leading-relaxed relative z-10 max-w-md">{t('partnerPage.feat1Desc')}</p>
            </div>

            {/* Bento 2: Pagamentos */}
            <div className="bg-white rounded-3xl p-8 border border-slate-200/60 shadow-sm hover:shadow-lg transition-all group overflow-hidden relative">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-6 relative z-10"><ShieldCheck className="w-6 h-6" /></div>
              <h3 className="text-xl font-black text-slate-900 mb-2 relative z-10">{t('partnerPage.feat2Title')}</h3>
              <p className="text-sm text-slate-500 leading-relaxed relative z-10">{t('partnerPage.feat2Desc')}</p>
            </div>

            {/* Bento 3: Marketing */}
            <div className="bg-white rounded-3xl p-8 border border-slate-200/60 shadow-sm hover:shadow-lg transition-all group overflow-hidden relative">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-6 relative z-10"><Megaphone className="w-6 h-6" /></div>
              <h3 className="text-xl font-black text-slate-900 mb-2 relative z-10">{t('partnerPage.feat3Title')}</h3>
              <p className="text-sm text-slate-500 leading-relaxed relative z-10">{t('partnerPage.feat3Desc')}</p>
            </div>

            {/* Bento 4: Analytics (Ocupa 2 colunas) */}
            <div className="md:col-span-2 bg-slate-900 rounded-3xl p-8 border border-slate-800 shadow-xl hover:shadow-2xl transition-all group overflow-hidden relative text-white">
              <div className="absolute -bottom-10 -right-10 w-48 h-48 bg-purple-500/20 blur-3xl rounded-full" />
              <div className="w-12 h-12 rounded-2xl bg-white/10 text-purple-400 flex items-center justify-center mb-6 relative z-10"><BarChart3 className="w-6 h-6" /></div>
              <h3 className="text-xl font-black mb-2 relative z-10">{t('partnerPage.feat4Title')}</h3>
              <p className="text-sm text-slate-400 leading-relaxed relative z-10 max-w-md">{t('partnerPage.feat4Desc')}</p>
            </div>
            {/* Feat 5 */}
            <div className="p-8 rounded-[2rem] bg-[#F8F9FC] border border-slate-200 hover:border-purple-200 transition-colors relative overflow-hidden group">
              <div className="w-14 h-14 rounded-2xl bg-white shadow-sm text-purple-600 flex items-center justify-center mb-6 relative z-10"><Globe className="w-6 h-6" /></div>
              <h3 className="text-xl font-black mb-2 text-slate-900 relative z-10">{t('partnerPage.feat5Title')}</h3>
              <p className="text-sm text-slate-500 leading-relaxed relative z-10 max-w-sm">{t('partnerPage.feat5Desc')}</p>
            </div>

            {/* Feat 6 */}
            <div className="p-8 rounded-[2rem] bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-purple-600/10 rounded-bl-[100px] transition-all group-hover:bg-purple-600/20" />
              <div className="w-14 h-14 rounded-2xl bg-white/10 text-purple-400 flex items-center justify-center mb-6 relative z-10"><MessageSquare className="w-6 h-6" /></div>
              <h3 className="text-xl font-black mb-2 text-white relative z-10">{t('partnerPage.feat6Title')}</h3>
              <p className="text-sm text-slate-400 leading-relaxed relative z-10 max-w-sm">{t('partnerPage.feat6Desc')}</p>
            </div>

            {/* Feat 7 */}
            <div className="p-8 rounded-[2rem] bg-[#F8F9FC] border border-slate-200 hover:border-purple-200 transition-colors relative overflow-hidden group">
              <div className="w-14 h-14 rounded-2xl bg-white shadow-sm text-purple-600 flex items-center justify-center mb-6 relative z-10"><Smartphone className="w-6 h-6" /></div>
              <h3 className="text-xl font-black mb-2 text-slate-900 relative z-10">{t('partnerPage.feat7Title')}</h3>
              <p className="text-sm text-slate-500 leading-relaxed relative z-10 max-w-sm">{t('partnerPage.feat7Desc')}</p>
            </div>

            {/* Feat 8 */}
            <div className="p-8 rounded-[2rem] bg-[#F8F9FC] border border-slate-200 hover:border-purple-200 transition-colors relative overflow-hidden group">
              <div className="w-14 h-14 rounded-2xl bg-white shadow-sm text-purple-600 flex items-center justify-center mb-6 relative z-10"><Users className="w-6 h-6" /></div>
              <h3 className="text-xl font-black mb-2 text-slate-900 relative z-10">{t('partnerPage.feat8Title')}</h3>
              <p className="text-sm text-slate-500 leading-relaxed relative z-10 max-w-sm">{t('partnerPage.feat8Desc')}</p>
            </div>


          </div>
        </div>
      </section>

      {/* 3.5 Testemunhos (NOVO CRO) */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mb-4">{t("partnerPage.testimonialsTitle", "Parceiros Felizes pelo Mundo")}</h2>
            <p className="text-slate-500 text-sm max-w-2xl mx-auto">{t("partnerPage.testimonialsSubtitle", "Milhares de profissionais de beleza já simplificaram as suas vidas.")}</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {[
              {
                quote: t("partnerPage.testim1Quote", "A Glamzo mudou por completo o meu salão. Acabaram-se os esquecimentos e os clientes adoram poder marcar sozinhos às 2 da manhã!"),
                author: t("partnerPage.testim1Author", "Sofia R."),
                role: t("partnerPage.testim1Role", "Proprietária, Sofia Hair Studio"),
                stars: 5
              },
              {
                quote: t("partnerPage.testim2Quote", "Testei outros softwares, mas as comissões levavam-me grande parte do lucro. A Glamzo tem um preço fixo super justo e o suporte é incrível."),
                author: t("partnerPage.testim2Author", "Miguel T."),
                role: t("partnerPage.testim2Role", "Gerente, The Barber Club"),
                stars: 5
              },
              {
                quote: t("partnerPage.testim3Quote", "O sistema de SMS automático reduziu as minhas faltas para zero. O sistema pagou-se a si próprio no primeiro dia de utilização."),
                author: t("partnerPage.testim3Author", "Ana P."),
                role: t("partnerPage.testim3Role", "Esteticista Independente"),
                stars: 5
              }
            ].map((tItem, idx) => (
              <div key={idx} className="bg-[#F8F9FC] p-8 rounded-3xl border border-slate-100 relative">
                <div className="flex gap-1 mb-4">
                  {[...Array(tItem.stars)].map((_, i) => <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />)}
                </div>
                <p className="text-slate-700 italic font-medium mb-6 leading-relaxed">"{tItem.quote}"</p>
                <div>
                  <p className="text-sm font-black text-slate-900">{tItem.author}</p>
                  <p className="text-xs text-slate-500">{tItem.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3.8 Software Especializado por Nicho (Barbearias, Cabeleireiros, Estética...) */}
      <NicheSoftwareShowcase />

      {/* 4. Planos & Preços + Simulador de Poupança */}
      <section className="py-24 bg-slate-50 border-y border-slate-100 relative" id="pricing">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-purple-500/20 to-transparent" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 mb-4 text-balance">{t('partnerPage.pricingTitle')}</h2>
            <p className="text-slate-600 text-sm sm:text-base max-w-2xl mx-auto">{t('partnerPage.pricingSubtitle')}</p>
          </div>

          {/* Interactive Commission Savings Estimator */}
          <div className="max-w-4xl mx-auto mb-12 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-100 pb-5 mb-6">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900">
                  {t('partnerPage.savingsTitle', 'Quanto poupa o seu salão por ano?')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  {t('partnerPage.savingsSubtitle', 'Compare plataformas que cobram 20% por novo cliente face ao preço fixo da Glamzo PRO.')}
                </p>
              </div>
              <div className="text-left md:text-right shrink-0 tabular-nums">
                <span className="block text-xs font-semibold text-emerald-700">{t('partnerPage.savingsYearLabel', 'Poupança anual estimada no seu bolso')}</span>
                <span className="text-3xl font-black text-emerald-600">
                  +{Math.max(0, Math.round((monthlyClients * avgTicket * 0.2 - 4.99) * 12)).toLocaleString('pt-PT')}€
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-bold text-slate-700 mb-2 tabular-nums">
                    <span>{t('partnerPage.savingsClientsLabel', 'Novos clientes online por mês')}</span>
                    <span className="text-purple-700 font-mono">{monthlyClients}</span>
                  </div>
                  <div className="flex gap-2">
                    {[10, 25, 50, 100].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setMonthlyClients(val);
                          trackVisitorEvent('cta_click', `savings_clients_${val}`, 'pricing_viewed');
                        }}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer border ${
                          monthlyClients === val
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold text-slate-700 mb-2 tabular-nums">
                    <span>{t('partnerPage.savingsAvgTicketLabel', 'Valor médio por serviço')}</span>
                    <span className="text-purple-700 font-mono">{avgTicket}€</span>
                  </div>
                  <div className="flex gap-2">
                    {[20, 35, 55, 80].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setAvgTicket(val);
                          trackVisitorEvent('cta_click', `savings_ticket_${val}`, 'pricing_viewed');
                        }}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer border ${
                          avgTicket === val
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {val}€
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200/80">
                  <span className="block text-xs font-semibold text-rose-700 mb-1">{t('partnerPage.savingsOtherLabel', 'Marketplaces (20% comissão)')}</span>
                  <span className="text-2xl font-black text-rose-700">
                    {(monthlyClients * avgTicket * 0.2).toFixed(0)}€
                    <span className="text-xs font-semibold">{t('partnerPage.savingsPerMonth', '/mês')}</span>
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200">
                  <span className="block text-xs font-semibold text-emerald-800 mb-1">{t('partnerPage.savingsGlamzoLabel', 'Glamzo PRO (Fixo)')}</span>
                  <span className="text-2xl font-black text-emerald-700">
                    4,99€
                    <span className="text-xs font-semibold">{t('partnerPage.savingsPerMonth', '/mês')}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-3xl mx-auto">
            {/* Plano PRO (O Plano Principal) */}
            <div className="bg-slate-900 border border-purple-500 p-8 sm:p-12 rounded-[2.5rem] relative shadow-2xl shadow-purple-900/20 z-10 overflow-hidden group">
              <div className="absolute top-0 right-0 bg-gradient-to-r from-purple-500 to-rose-500 text-white text-[10px] font-black uppercase tracking-widest px-6 py-2 rounded-bl-2xl shadow-lg">{t('partnerPage.mostPopular')}</div>
              <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-purple-600/20 blur-[100px] rounded-full transition-all duration-500" />
              
              <span className="text-xs font-bold tracking-wider text-purple-300 block font-mono mb-2">{t('partnerPage.planProDigital')}</span>
              <h3 className="text-3xl font-black text-white">Glamzo PRO</h3>
              
              <div className="mt-6 mb-3 flex flex-col tabular-nums">
                <div className="flex items-end gap-2">
                  <span className="text-6xl font-black text-white tracking-tighter">4.99€</span>
                  <span className="text-base text-slate-400 font-bold mb-2">{t('partnerPage.perMonth')}</span>
                </div>
              </div>
              <p className="text-xs sm:text-sm font-bold text-emerald-300 mb-2">
                {t('partnerPage.freeTrialBanner', '1º Mês 100% Grátis (0,00€ hoje). Apenas 4,99€/mês a partir do 2º mês.')}
              </p>
              <p className="text-xs text-purple-200 font-medium mb-8">
                {t('partnerPage.lessThanCoffee', 'Apenas 0,16€ por dia — o software de gestão mais rentável para o seu salão')}
              </p>
              
              <p className="text-base text-slate-300 font-medium mb-8">{t('partnerPage.planProDesc')}</p>
              
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10 relative z-10">
                <li className="flex items-start gap-3"><Check className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" /> <span className="text-sm text-white font-medium">{t('partnerPage.planProFeat1')}</span></li>
                <li className="flex items-start gap-3"><Check className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" /> <span className="text-sm text-white font-medium">{t('partnerPage.planProFeat2')}</span></li>
                <li className="flex items-start gap-3"><Check className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" /> <span className="text-sm text-white font-medium">{t('partnerPage.planProFeat3')}</span></li>
                <li className="flex items-start gap-3"><Check className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" /> <span className="text-sm text-white font-medium">{t('partnerPage.planProFeat4')}</span></li>
                <li className="flex items-start gap-3"><Check className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" /> <span className="text-sm text-white font-medium">{t('partnerPage.planProFeat5', 'Notificações SMS & Email incluídas')}</span></li>
                <li className="flex items-start gap-3"><Check className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" /> <span className="text-sm text-white font-medium">{t('partnerPage.planProFeat6', 'Suporte Prioritário')}</span></li>
              </ul>
              
              <LocalizedLink
                to="/partner/signup"
                onClick={() => trackVisitorEvent('cta_click', 'pricing_start_trial', 'partner_cta_click')}
                className="relative z-10 flex items-center justify-center gap-2 w-full text-center bg-gradient-to-r from-purple-600 to-rose-600 hover:from-purple-500 hover:to-rose-500 text-white font-black py-4 rounded-2xl transition-all text-sm shadow-xl shadow-purple-900/50"
              >
                <span>{t('partnerPage.planProBtn')}</span>
                <ArrowRight className="w-4 h-4" />
              </LocalizedLink>
              <p className="mt-5 text-xs text-slate-300 text-center font-medium flex items-center justify-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> {t("partnerPage.riskFree", "Teste Grátis. Sem risco.")} · {t("partnerPage.noCreditCard", "0,00€ Cobrados Hoje")}
              </p>
              <p className="mt-2 text-[11px] text-slate-400 text-center leading-tight">{t('partnerPage.planProDisclaimer')}</p>
            </div>

            {/* Terminal (Opcional - Add-on) */}
            <div className="mt-8 bg-[#F8F9FC] border border-slate-200 p-8 rounded-[2rem] flex flex-col md:flex-row items-center justify-between gap-6 transition-all hover:border-purple-200">
              <div className="flex-1 text-center md:text-left">
                <span className="inline-block text-xs font-bold text-emerald-700 mb-2">
                  {t('partnerPage.planTermBadge')}
                </span>
                <h4 className="text-xl font-black text-slate-900 mb-2">{t('partnerPage.planTermTitle')}</h4>
                <p className="text-sm text-slate-600 font-medium mb-3">{t('partnerPage.planTermDesc')}</p>
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-2 text-xs text-slate-700 font-bold">
                  <span className="flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-500" /> {t('partnerPage.planTermFeat1')}</span>
                  <span className="flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-500" /> {t('partnerPage.planTermFeat2')}</span>
                  <span className="flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-500" /> {t('partnerPage.planTermFeat3', 'Sincronização com Agenda')}</span>
                </div>
              </div>
              
              <div className="text-center md:text-right shrink-0 tabular-nums">
                <div className="flex items-end justify-center md:justify-end gap-1 mb-1">
                  <span className="text-3xl font-black text-slate-900">99€</span>
                  <span className="text-xs text-slate-500 font-bold mb-1">{t('partnerPage.oneTime')}</span>
                </div>
                <span className="block text-[10px] text-slate-500 font-medium mb-3">{t('partnerPage.planTermShipping')}</span>
                <p className="text-xs text-purple-600 font-bold bg-purple-50 px-4 py-2 rounded-xl">{t('partnerPage.canAcquireLater')}</p>
              </div>
            </div>

          </div>
        </div>
      </section>
{/* 5. FAQ Section */}
      <section className="py-24 bg-[#F8F9FC]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-black tracking-tight text-slate-900">{t('partnerPage.faqTitle')}</h2>
          </div>
          
          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <div key={index} className="bg-white border border-slate-200 rounded-2xl overflow-hidden transition-all hover:border-purple-200 shadow-sm">
                <button 
                  onClick={() => {
                    const next = openFaq === index ? null : index;
                    setOpenFaq(next);
                    if (next !== null) trackVisitorEvent('cta_click', `faq_open_${index + 1}`);
                  }}
                  className="w-full px-6 py-5 text-left flex justify-between items-center focus:outline-none cursor-pointer"
                >
                  <span className="font-bold text-slate-800">{faq.q}</span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${openFaq === index ? 'rotate-180' : ''}`} />
                </button>
                <div className={`px-6 overflow-hidden transition-all duration-300 ease-in-out ${openFaq === index ? 'max-h-48 pb-5 opacity-100' : 'max-h-0 opacity-0'}`}>
                  <p className="text-sm text-slate-600 leading-relaxed">{faq.a}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5.5 Diretório B2B Local & Comparações */}
      <section className="py-12 bg-white border-t border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 mb-3">{t('partnerPage.citiesTitle', 'Software para Salões por Cidade')}</h2>
              <div className="flex flex-wrap gap-2">
                {['lisboa', 'porto', 'madrid', 'paris', 'berlin', 'amsterdam', 'bruxelles', 'milano', 'london', 'braga', 'coimbra', 'faro'].map((city) => (
                  <LocalizedLink
                    key={city}
                    to={`/software-saloes/${city}`}
                    className="text-xs font-semibold text-slate-600 hover:text-purple-700 border border-slate-200 hover:border-purple-300 px-3 py-1.5 rounded-lg transition-colors capitalize"
                  >
                    {city}
                  </LocalizedLink>
                ))}
              </div>
            </div>
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 mb-3">{t('partnerPage.compareResourcesTitle')}</h2>
              <div className="flex flex-wrap gap-3 text-xs font-bold text-purple-700">
                <LocalizedLink to="/alternativa-treatwell" className="hover:underline">{t('comparison.altPrefix', { name: 'Treatwell' })}</LocalizedLink>
                <span className="text-slate-300">·</span>
                <LocalizedLink to="/alternativa-fresha" className="hover:underline">{t('comparison.altPrefix', { name: 'Fresha' })}</LocalizedLink>
                <span className="text-slate-300">·</span>
                <LocalizedLink to="/alternativa-booksy" className="hover:underline">{t('comparison.altPrefix', { name: 'Booksy' })}</LocalizedLink>
                <span className="text-slate-300">·</span>
                <LocalizedLink to="/alternativa-planity" className="hover:underline">{t('comparison.altPrefix', { name: 'Planity' })}</LocalizedLink>
                <span className="text-slate-300">·</span>
                <LocalizedLink to="/calculadora-comissoes-salao" className="hover:underline">{t('partnerPage.calcLink')}</LocalizedLink>
                <span className="text-slate-300">·</span>
                <LocalizedLink to="/recursos/blog" className="hover:underline">{t('partnerPage.blogLink')}</LocalizedLink>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. CTA Final Bar */}
      <section className="bg-slate-900 py-16 pb-28 md:pb-16">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-black text-white mb-6">{t('partnerPage.ctaTitle')}</h2>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <LocalizedLink
              to="/partner/signup"
              onClick={() => trackVisitorEvent('cta_click', 'footer_start_trial', 'partner_cta_click')}
              className="bg-white hover:bg-slate-100 text-slate-900 font-black py-4 px-8 rounded-2xl text-sm transition-colors shadow-xl"
            >
              {t('partnerPage.ctaRegister')}
            </LocalizedLink>
            <LocalizedLink
              to="/partner/login"
              onClick={() => trackVisitorEvent('cta_click', 'footer_login')}
              className="bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-bold py-4 px-8 rounded-2xl text-sm transition-colors"
            >
              {t('partnerPage.ctaLogin')}
            </LocalizedLink>
          </div>
        </div>
      </section>

      {/* Mobile Sticky Conversion Bar (within 15% height cap) */}
      {showStickyCta && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">
              {t('partnerPage.stickyBarOffer', '1º Mês Grátis (0€ hoje) · depois 4,99€/mês')}
            </p>
          </div>
          <LocalizedLink
            to="/partner/signup"
            onClick={() => trackVisitorEvent('cta_click', 'mobile_sticky_start_trial', 'partner_cta_click')}
            className="bg-gradient-to-r from-purple-600 to-rose-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <span>{t('partnerPage.stickyBarCta', 'Começar Grátis')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </LocalizedLink>
        </div>
      )}
    </div>
  );
}
