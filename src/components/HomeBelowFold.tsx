import { BusinessCard } from './BusinessCard';
import React, { Suspense, lazy, useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocalizedNavigate } from "../hooks/useLocalizedNavigate";
import { ChevronRight, ChevronLeft, CalendarCheck, Star, ShieldCheck, Loader2, ArrowRight, Briefcase } from "lucide-react";
import { Image } from "./Image";
import { LocalizedLink } from "./LocalizedLink";

import { lazyWithRetry } from "../utils/lazyImport";
const HomeMap = lazyWithRetry(() => import("./HomeMap"));

export const HomeBelowFold = React.memo(function HomeBelowFold({
  HOME_CATEGORIES,
  loading,
  locaisProximos,
  recomendados,
  novasLojas,
    userCoords,
  mapBusinesses,
  currentLangCode
}: any) {
  const { t } = useTranslation();

  const navigate = useLocalizedNavigate();

  const mapRef = useRef<HTMLDivElement>(null);
  const [loadMap, setLoadMap] = useState(false);

  useEffect(() => {
    if (!mapRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setLoadMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(mapRef.current);
    return () => observer.disconnect();
  }, []);


  const scrollCategories = (direction: 'left' | 'right') => {
    const container = document.getElementById('categories-container');
    if (container) {
      const scrollAmount = direction === 'left' ? -300 : 300;
      container.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <>
      {/* 2. NAVEGAÇÃO POR CATEGORIA VISUAL */}
      <section className="py-10 bg-white relative z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-[#0f172a] font-['Outfit']">
                {t('home.browseCategories', 'Procurar por Categoria')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 font-['Inter'] mt-0.5">
                {t('home.browseCategoriesSubtitle', 'Explore salões e barbearias por tipo de tratamento')}
              </p>
            </div>
            <LocalizedLink 
              to="/explore" 
              className="text-xs sm:text-sm font-bold text-purple-600 hover:text-purple-700 flex items-center gap-1 hover:underline"
            >
              <span>{t('home.viewAll', 'Ver Todos')}</span>
              <ChevronRight className="w-4 h-4" />
            </LocalizedLink>
          </div>
          <div className="relative group">
            <button onClick={() => scrollCategories('left')} aria-label={t('home.catPrevAria', 'Ver categorias anteriores')} className="absolute -left-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-slate-600 hover:text-purple-600 opacity-0 group-hover:opacity-100 transition-all">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div id="categories-container" className="flex overflow-x-auto gap-4 sm:gap-6 pb-4 no-scrollbar snap-x scroll-smooth">
              {HOME_CATEGORIES.map((cat: any, index: number) => (
                <LocalizedLink 
                  key={cat.name} 
                  to={cat.url} 
                  className="relative h-32 w-32 sm:h-40 sm:w-40 rounded-2xl overflow-hidden group/card shrink-0 snap-start shadow-sm hover:shadow-xl transition-all cursor-pointer text-left block"
                >
                  <Image src={cat.image} priority={index < 4} alt={cat.name} fill sizes="(max-width: 640px) 160px, 160px" className="absolute inset-0 w-full h-full object-cover group-hover/card:scale-110 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/30 to-transparent" />
                  <span className="absolute bottom-3 left-3 right-3 text-left text-sm font-bold text-white leading-tight drop-shadow-md font-['Outfit']">
                    {t(`categories.${cat.name}`, { defaultValue: cat.name })}
                  </span>
                </LocalizedLink>
              ))}
            </div>
            <button onClick={() => scrollCategories('right')} aria-label={t('home.catNextAria', 'Ver próximas categorias')} className="absolute -right-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-slate-600 hover:text-purple-600 opacity-0 group-hover:opacity-100 transition-all">
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>

      {/* 3. CONTEÚDO DINÂMICO */}
      <div className="space-y-16 pb-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full overflow-hidden">
        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
          </div>
        ) : (
          <>
            {locaisProximos.length > 0 && (
              <section>
                <div className="mb-6">
                  <h2 className="text-2xl font-display font-extrabold text-[#0f172a] font-['Outfit']">{t('home.nearYou')}</h2>
                  <p className="text-sm text-slate-500 mt-1 font-['Inter']">{t('home.nearYouSubtitle')}</p>
                </div>
                <div className="flex overflow-x-auto gap-6 pb-4 no-scrollbar snap-x">
                  {locaisProximos.map((b: any) => <div key={b.id} className="snap-start min-w-[280px] sm:min-w-[320px] w-[280px] sm:w-[320px] shrink-0"><BusinessCard b={b} t={t} currentLangCode={currentLangCode} /></div>)}
                </div>
              </section>
            )}

            {recomendados.length > 0 && (
              <section>
                <div className="mb-6">
                  <h2 className="text-2xl font-display font-extrabold text-[#0f172a] font-['Outfit']">{t('home.recommendedForYou')}</h2>
                  <p className="text-sm text-slate-500 mt-1 font-['Inter']">{t('home.recommendedForYouSubtitle')}</p>
                </div>
                <div className="flex overflow-x-auto gap-6 pb-4 no-scrollbar snap-x">
                  {recomendados.map((b: any) => <div key={b.id} className="snap-start min-w-[280px] sm:min-w-[320px] w-[280px] sm:w-[320px] shrink-0"><BusinessCard b={b} t={t} currentLangCode={currentLangCode} /></div>)}
                </div>
              </section>
            )}

            {novasLojas.length > 0 && (
              <section>
                <div className="mb-6">
                  <h2 className="text-2xl font-display font-extrabold text-[#0f172a] font-['Outfit']">{t('home.justArrived')}</h2>
                  <p className="text-sm text-slate-500 mt-1 font-['Inter']">{t('home.justArrivedSubtitle')}</p>
                </div>
                <div className="flex overflow-x-auto gap-6 pb-4 no-scrollbar snap-x">
                  {novasLojas.map((b: any) => <div key={b.id} className="snap-start min-w-[280px] sm:min-w-[320px] w-[280px] sm:w-[320px] shrink-0"><BusinessCard b={b} t={t} currentLangCode={currentLangCode} /></div>)}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {/* 4. PROPOSTA DE VALOR REAIS */}
      <section className="py-16 sm:py-24 bg-purple-50/40 border-y border-purple-100 font-['Inter']">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-[#0f172a] mb-4 font-['Outfit']">{t('home.whyBookWithGlamzo')}</h2>
            <p className="text-slate-600 text-base">{t('home.whyBookWithGlamzoSubtitle')}</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-16">
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 bg-white text-purple-600 shadow-sm border border-slate-100 rounded-2xl flex items-center justify-center mb-6">
                <CalendarCheck className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-[#0f172a] mb-3 font-['Outfit']">{t('home.feature1Title')}</h3>
              <p className="text-slate-500 leading-relaxed text-sm">{t('home.feature1Desc')}</p>
            </div>
            
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 bg-white text-rose-500 shadow-sm border border-slate-100 rounded-2xl flex items-center justify-center mb-6">
                <Star className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-[#0f172a] mb-3 font-['Outfit']">{t('home.feature2Title')}</h3>
              <p className="text-slate-500 leading-relaxed text-sm">{t('home.feature2Desc')}</p>
            </div>
            
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 bg-white text-emerald-500 shadow-sm border border-slate-100 rounded-2xl flex items-center justify-center mb-6">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-[#0f172a] mb-3 font-['Outfit']">{t('home.feature3Title')}</h3>
              <p className="text-slate-500 leading-relaxed text-sm">{t('home.feature3Desc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. MAPA INTELIGENTE GEOGRÁFICO */}
      <section ref={mapRef} className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full font-['Inter']">
        <div className="mb-8 text-center sm:text-left flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-display font-extrabold text-[#0f172a] font-['Outfit']">{t('home.exploreOnMap')}</h2>
            <p className="text-slate-500 mt-2">{t('home.exploreOnMapSubtitle')}</p>
          </div>
          <button onClick={() => navigate('/explore?view=map')} className="text-sm font-bold text-purple-600 hover:text-purple-700 bg-purple-50 px-5 py-2.5 rounded-xl transition-colors">
            {t('home.viewFullMap')}
          </button>
        </div>

        <Suspense fallback={<div className="h-[450px] sm:h-[500px] rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm bg-slate-100 flex items-center justify-center"><Loader2 className="w-8 h-8 text-purple-600 animate-spin" /></div>}>
          {loadMap ? <HomeMap userCoords={userCoords} mapBusinesses={mapBusinesses} currentLangCode={currentLangCode} /> : <div className="h-[450px] sm:h-[500px] rounded-3xl bg-slate-100 animate-pulse" />}
        </Suspense>
      </section>

      {/* 5B. CONVITE PARA SALÕES E ESTABELECIMENTOS (B2B PARTNER PULL) */}
      <section className="py-12 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full font-['Inter']">
        <div className="relative overflow-hidden rounded-3xl bg-slate-900 text-white p-8 sm:p-12 shadow-xl border border-slate-800">
          <div className="absolute -top-24 -right-24 w-72 h-72 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-rose-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/30 text-purple-200 text-xs font-bold uppercase tracking-wider mb-4">
                <Briefcase className="w-3.5 h-3.5" />
                {t('home.partnerBannerBadge', 'Para Salões, Barbearias & Clínicas')}
              </span>
              <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight mb-3 font-['Outfit']">
                {t('home.partnerBannerTitle', 'Receba marcações 24/7 e pague 0% de comissões')}
              </h2>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                {t('home.partnerBannerDesc', 'Modernize o seu estabelecimento com agenda digital, lembretes SMS automáticos, pagamentos online e página pública no Google. 1º mês grátis, depois apenas 4,99€/mês.')}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-3 shrink-0">
              <LocalizedLink
                to="/partner"
                className="inline-flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm px-6 py-3.5 rounded-xl transition-all shadow-lg shadow-purple-950/30 whitespace-nowrap"
              >
                {t('home.partnerBannerCtaPrimary', 'Conhecer Página de Parceiro')}
                <ArrowRight className="w-4 h-4" />
              </LocalizedLink>
              <LocalizedLink
                to="/partner/signup"
                className="inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm px-6 py-3.5 rounded-xl transition-all whitespace-nowrap"
              >
                {t('home.partnerBannerCtaSecondary', 'Registar Loja Grátis')}
              </LocalizedLink>
            </div>
          </div>
        </div>
      </section>

      {/* 6. DIRETÓRIO SEO LOCAL (CIDADES, CATEGORIAS & PARA SALÕES) */}
      <section className="py-12 bg-slate-50 border-t border-slate-200/70 font-['Inter']">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 mb-3 font-['Outfit']">
                {t('home.seoCitiesTitle', 'Salões de Beleza por Cidade')}
              </h2>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([
                  'Lisboa', 'Porto', 'Madrid', 'Paris', 'Berlin', 'Amsterdam', 'Bruxelles', 'Antwerpen', 'Milano', 'London', 'Braga', 'Coimbra', 'Faro', 'Aveiro', 'Setúbal', 'Funchal',
                  ...((mapBusinesses || []).map((b: any) => b.city).filter(Boolean))
                ])).slice(0, 18).map((city: string) => {
                  const citySlug = city.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
                  return (
                    <LocalizedLink
                      key={citySlug}
                      to={`/explore/${citySlug}`}
                      className="text-xs font-medium text-slate-600 hover:text-purple-700 bg-white border border-slate-200 hover:border-purple-200 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      {city}
                    </LocalizedLink>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 mb-3 font-['Outfit']">
                {t('home.seoCategoriesTitle', 'Especialidades em Destaque')}
              </h2>
              <div className="flex flex-wrap gap-2">
                {[
                  { slug: 'cabeleireiro', label: t('categories.Cabeleireiro', 'Cabeleireiro') },
                  { slug: 'barbearia', label: t('categories.Barbearia', 'Barbearia') },
                  { slug: 'nails', label: t('categories.Nails & Beauty', 'Manicure & Unhas') },
                  { slug: 'estetica', label: t('categories.Estética', 'Clínicas de Estética') },
                  { slug: 'massagem', label: t('explore.massagens', 'Massagens') },
                  { slug: 'wellness', label: t('categories.Wellness & Spa', 'Wellness & Spa') },
                ].map(cat => (
                  <LocalizedLink
                    key={cat.slug}
                    to={`/categoria/${cat.slug}`}
                    className="text-xs font-medium text-slate-600 hover:text-purple-700 bg-white border border-slate-200 hover:border-purple-200 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    {cat.label}
                  </LocalizedLink>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 mb-3 font-['Outfit']">
                {t('home.seoForSalonsTitle', 'Tem um Salão ou Barbearia?')}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed mb-3">
                {t('home.seoForSalonsDesc', 'Receba marcações online 24/7, reduza faltas com lembretes SMS e apareça nas pesquisas do Google sem pagar comissões por cliente.')}
              </p>
              <div className="flex flex-wrap gap-2">
                <LocalizedLink to="/partner" className="text-xs font-bold text-white bg-slate-900 hover:bg-purple-700 px-3.5 py-2 rounded-lg transition-colors">
                  {t('home.proBtnLabel', 'Glamzo PRO (1º Mês Grátis)')}
                </LocalizedLink>
                <LocalizedLink to="/partner/signup" className="text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-3.5 py-2 rounded-lg transition-colors">
                  {t('home.registerSalonBtn', 'Registar Salão')}
                </LocalizedLink>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
});

export default HomeBelowFold;
