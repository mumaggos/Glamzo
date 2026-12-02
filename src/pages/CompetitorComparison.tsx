import React, { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, X, ArrowRight, ShieldCheck, Zap, DollarSign } from 'lucide-react';
import { LocalizedLink } from '../components/LocalizedLink';
import SeoHead from '../components/SeoHead';

export default function CompetitorComparison({ competitorParam }: { competitorParam?: string } = {}) {
  const { t } = useTranslation();
  const { competitorSlug: routeCompetitorSlug } = useParams<{ competitorSlug: string }>();
  const competitorSlug = competitorParam || routeCompetitorSlug;
  
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [competitorSlug]);

  const competitors: Record<string, any> = {
    'treatwell': { name: 'Treatwell', fees: 'Até 35% por marcação', loyalty: 'Sim', support: 'Limitado (E-mail)' },
    'fresha': { name: 'Fresha', fees: '20% + taxas de pagamento', loyalty: 'Não', support: 'Limitado' },
    'buk': { name: 'Buk', fees: 'Mensalidades por patamar', loyalty: 'Variável', support: 'Normal' },
    'phorest': { name: 'Phorest', fees: 'Mensalidades elevadas + add-ons', loyalty: 'Contratos longos', support: 'Normal' },
    'booksy': { name: 'Booksy', fees: 'Mensalidade alta + Boost por comissão', loyalty: 'Não', support: 'E-mail / Chat' },
    'planity': { name: 'Planity', fees: 'Mensalidade elevada por mês', loyalty: 'Contratos anuais', support: 'Normal' },
    'sheerme': { name: 'SheerMe', fees: 'Comissões por angariação', loyalty: 'Variável', support: 'Normal' },
    'zappy': { name: 'Zappy', fees: 'Planos por volume / extras', loyalty: 'Variável', support: 'Normal' },
  };

  const compId = competitorSlug?.toLowerCase() || '';
  const competitor = competitors[compId] || { 
    name: competitorSlug ? competitorSlug.charAt(0).toUpperCase() + competitorSlug.slice(1) : 'Outros Softwares', 
    fees: 'Taxas Altas/Ocultas', 
    loyalty: 'Variável', 
    support: 'Limitado' 
  };

  const comparisonSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "name": `Melhor Alternativa à ${competitor.name} | Glamzo PRO`,
        "url": `https://www.glamzo.pt/alternativa-${compId || 'treatwell'}`,
        "description": `Compare a Glamzo PRO com ${competitor.name}. Software para salões com 0% de comissões, 1º mês grátis e depois 4,99€/mês.`
      },
      {
        "@type": "SoftwareApplication",
        "name": "Glamzo PRO",
        "operatingSystem": "Web, iOS, Android",
        "applicationCategory": "BusinessApplication",
        "offers": {
          "@type": "Offer",
          "price": "4.99",
          "priceCurrency": "EUR"
        }
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Glamzo", "item": "https://www.glamzo.pt/" },
          { "@type": "ListItem", "position": 2, "name": "Parceiros", "item": "https://www.glamzo.pt/partner" },
          { "@type": "ListItem", "position": 3, "name": `Alternativa à ${competitor.name}`, "item": `https://www.glamzo.pt/alternativa-${compId || 'treatwell'}` }
        ]
      }
    ]
  };

  return (
    <main className="min-h-screen bg-slate-50 pt-24 pb-20">
      {/* SeoHead is used for client-side fallback if needed, but server handles primary SEO */}
      <SeoHead 
        title={`Melhor Alternativa à ${competitor.name} | Glamzo PRO`}
        description={`Cansado das comissões da ${competitor.name}? Mude para a Glamzo PRO, o software de salões sem comissões. Experimente o 1º mês grátis (depois 4,99€/mês).`}
        schema={comparisonSchema}
      />
      
      <div className="max-w-5xl mx-auto px-6">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-rose-50 border border-rose-100 rounded-full text-xs font-black tracking-widest text-rose-600 mb-6 uppercase shadow-sm">
            <span>Diga adeus às comissões abusivas</span>
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-slate-900 mb-6 leading-tight">
            Procura uma alternativa à <span className="text-rose-500">{competitor.name}</span>?
          </h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto font-medium leading-relaxed">
            Deixe de perder parte do seu lucro em comissões por cada cliente que entra no seu salão. A Glamzo PRO oferece-lhe todas as ferramentas necessárias para crescer, sem lhe cobrar multas pelo seu próprio sucesso.
          </p>
        </div>

        {/* Comparison Table */}
        <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden mb-16">
          <div className="grid grid-cols-3 bg-slate-50 border-b border-slate-100">
            <div className="p-6 font-bold text-slate-500 uppercase tracking-wider text-sm flex items-center">Funcionalidade</div>
            <div className="p-6 font-black text-slate-400 text-center text-2xl">{competitor.name}</div>
            <div className="p-6 font-black text-purple-600 text-center text-2xl bg-purple-50/50 relative overflow-hidden">
              <span className="relative z-10">Glamzo PRO</span>
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-rose-500"></div>
            </div>
          </div>
          
          <div className="divide-y divide-slate-100">
            {/* Row 1 */}
            <div className="grid grid-cols-3 hover:bg-slate-50/50 transition-colors">
              <div className="p-6 font-semibold text-slate-700 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                  <DollarSign className="w-5 h-5 text-slate-500" />
                </div>
                Comissões por clientes novos
              </div>
              <div className="p-6 flex items-center justify-center text-rose-500 font-bold text-center bg-rose-50/10">
                {competitor.fees}
              </div>
              <div className="p-6 flex items-center justify-center font-black text-emerald-600 bg-purple-50/20 text-center text-lg">
                0% Comissões
              </div>
            </div>

            {/* Row 2 */}
            <div className="grid grid-cols-3 hover:bg-slate-50/50 transition-colors">
              <div className="p-6 font-semibold text-slate-700 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-slate-500" />
                </div>
                Fidelização Obrigatória
              </div>
              <div className="p-6 flex items-center justify-center text-slate-500 font-medium text-center">
                {competitor.loyalty}
              </div>
              <div className="p-6 flex items-center justify-center font-black text-emerald-600 bg-purple-50/20 text-center gap-2">
                <Check className="w-5 h-5" /> Sem fidelização
              </div>
            </div>

            {/* Row 3 */}
            <div className="grid grid-cols-3 hover:bg-slate-50/50 transition-colors">
              <div className="p-6 font-semibold text-slate-700 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5 text-slate-500" />
                </div>
                Apoio e Suporte Local
              </div>
              <div className="p-6 flex items-center justify-center text-slate-500 font-medium text-center">
                {competitor.support}
              </div>
              <div className="p-6 flex items-center justify-center font-black text-emerald-600 bg-purple-50/20 text-center gap-2">
                <Check className="w-5 h-5" /> Suporte Rápido e Humano
              </div>
            </div>
            
            {/* Row 4 */}
            <div className="grid grid-cols-3 hover:bg-slate-50/50 transition-colors">
              <div className="p-6 font-semibold text-slate-700 flex items-center gap-3">
                Agenda Online Inteligente
              </div>
              <div className="p-6 flex items-center justify-center"><Check className="w-6 h-6 text-slate-300" /></div>
              <div className="p-6 flex items-center justify-center bg-purple-50/20"><Check className="w-6 h-6 text-emerald-500" /></div>
            </div>
            
            {/* Row 5 */}
            <div className="grid grid-cols-3 hover:bg-slate-50/50 transition-colors">
              <div className="p-6 font-semibold text-slate-700 flex items-center gap-3">
                Lembretes WhatsApp/SMS Ilimitados
              </div>
              <div className="p-6 flex items-center justify-center"><X className="w-6 h-6 text-rose-300" /></div>
              <div className="p-6 flex items-center justify-center bg-purple-50/20"><Check className="w-6 h-6 text-emerald-500" /></div>
            </div>
            
             {/* Row 6 */}
            <div className="grid grid-cols-3 hover:bg-slate-50/50 transition-colors">
              <div className="p-6 font-semibold text-slate-700 flex items-center gap-3">
                Gestão de Faturação Integrada
              </div>
              <div className="p-6 flex items-center justify-center"><X className="w-6 h-6 text-rose-300" /></div>
              <div className="p-6 flex items-center justify-center bg-purple-50/20"><Check className="w-6 h-6 text-emerald-500" /></div>
            </div>
          </div>
        </div>

        {/* Migration / Guarantee Banner */}
        <div className="bg-purple-50 rounded-3xl p-8 mb-16 border border-purple-100 flex flex-col md:flex-row items-center gap-8">
          <div className="w-16 h-16 bg-purple-200 rounded-2xl flex items-center justify-center shrink-0">
            <Zap className="w-8 h-8 text-purple-700" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Migração 100% Gratuita e Feita por Nós</h3>
            <p className="text-slate-600">
              Mudar da {competitor.name} para a Glamzo é fácil. A nossa equipa encarrega-se de migrar todos os seus clientes, histórico e serviços num instante, sem qualquer custo. Você não perde um único dado!
            </p>
          </div>
        </div>

        {/* CTA */}
        <div className="bg-gradient-to-br from-purple-900 to-slate-900 rounded-3xl p-12 text-center relative overflow-hidden shadow-2xl mb-12">
          <div className="relative z-10">
            <h2 className="text-3xl sm:text-4xl font-black text-white mb-4">Pronto para assumir o controlo do seu lucro?</h2>
            <p className="text-purple-200 mb-8 max-w-2xl mx-auto text-lg">
              Deixe de pagar comissões pesadas sobre o seu próprio trabalho. Comece hoje com 0% de comissões e mantenha 100% da sua faturação.
            </p>
            <LocalizedLink
              to="/partner/signup"
              className="inline-flex items-center gap-2 bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-400 hover:to-orange-400 text-white font-black py-4 px-10 rounded-2xl text-lg tracking-wide transition-all shadow-xl shadow-rose-900/50 hover:scale-105 border border-white/20"
            >
              Aderir com 1º Mês Grátis (Depois 4,99€/mês)
              <ArrowRight className="w-5 h-5" />
            </LocalizedLink>
            <p className="mt-4 text-sm text-purple-300 font-medium opacity-80">
              1º Mês Grátis (0,00€ hoje). Apenas 4,99€/mês caso não cancele. Sem fidelização.
            </p>
          </div>
        </div>

        {/* Other Comparisons Cross-Links */}
        <div className="border-t border-slate-200 pt-10">
          <h3 className="text-sm font-black uppercase tracking-wider text-slate-700 mb-4">Outras comparações e ferramentas para salões</h3>
          <div className="flex flex-wrap gap-2.5">
            {Object.entries(competitors).map(([slug, comp]) => (
              <LocalizedLink
                key={slug}
                to={`/alternativa-${slug}`}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  compId === slug
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-purple-400 hover:text-purple-700'
                }`}
              >
                Alternativa à {comp.name}
              </LocalizedLink>
            ))}
            <LocalizedLink
              to="/calculadora-comissoes-salao"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition-colors"
            >
              Calculadora de Comissões
            </LocalizedLink>
          </div>
        </div>
      </div>
    </main>
  );
}
