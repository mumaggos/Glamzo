import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, CheckCircle2, ShieldCheck, Zap } from 'lucide-react';

const NICHES = [
  {
    slug: 'barbearias',
    title: 'Barbearias',
    emoji: '💈',
    desc: 'Agenda rápida, comissões de barbeiros, venda de produtos e lembretes por SMS.',
    badge: 'Popular',
    image: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=600&q=75'
  },
  {
    slug: 'cabeleireiros',
    title: 'Salões de Cabeleireiro',
    emoji: '✂️',
    desc: 'Gestão de tempos de pose, fórmulas de cor, faturação e reservas online 24/7.',
    badge: 'Mais Escolhido',
    image: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=600&q=75'
  },
  {
    slug: 'clinicas-de-estetica',
    title: 'Clínicas de Estética',
    emoji: '✨',
    desc: 'Fichas de anamnese, gestão de gabinetes e máquinas laser, pacotes de sessões.',
    badge: 'Profissional',
    image: 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?auto=format&fit=crop&w=600&q=75'
  },
  {
    slug: 'manicures-nails',
    title: 'Manicures & Nail Bars',
    emoji: '💅',
    desc: 'Adeus mensagens no WhatsApp. Marcações 24h, fotos de unhas e sinal antecipado.',
    badge: 'Em Alta',
    image: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=600&q=75'
  },
  {
    slug: 'spas',
    title: 'Spas & Terapias',
    emoji: '🌿',
    desc: 'Venda de vouchers de oferta, agendamento de casais e gestão de terapeutas.',
    badge: 'Relax',
    image: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=600&q=75'
  },
  {
    slug: 'pestanas-sobrancelhas',
    title: 'Lash & Brow Designers',
    emoji: '👁️',
    desc: 'Avisos automáticos de manutenção a cada 3 semanas, ficha de alergias e fotos.',
    badge: 'Especialista',
    image: 'https://images.unsplash.com/photo-1583001931096-959e9a1a6223?auto=format&fit=crop&w=600&q=75'
  },
  {
    slug: 'tatuagens-piercing',
    title: 'Estúdios de Tatuagem',
    emoji: '🎨',
    desc: 'Depósito de sinal obrigatório, termos de consentimento digitais e cuidados pós.',
    badge: 'Segurança',
    image: 'https://images.unsplash.com/photo-1598371839696-5c5bb00bdc28?auto=format&fit=crop&w=600&q=75'
  },
  {
    slug: 'podologia',
    title: 'Clínicas de Podologia',
    emoji: '🦶',
    desc: 'Fichas clínicas podológicas, mapa de pontos de pressão e lembretes de revisão.',
    badge: 'Saúde',
    image: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=600&q=75'
  }
];

export function NicheSoftwareShowcase() {
  return (
    <section className="py-20 bg-slate-50 border-y border-slate-200/80 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header da Seção */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-100 text-purple-800 text-xs font-black tracking-widest uppercase mb-4">
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>Software Especializado por Profissão</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight mb-4">
            A agenda perfeita para barbearias e todo o tipo de salões
          </h2>

          <p className="text-base sm:text-lg text-slate-600 font-normal">
            Elimine as mensagens manuais e as faltas de clientes. Escolha o seu tipo de espaço e descubra funcionalidades desenhadas para a sua rotina.
          </p>

          {/* Destaque da Promoção 1 Mês Grátis + 4.99 */}
          <div className="mt-6 inline-flex flex-col sm:flex-row items-center gap-3 bg-white border border-emerald-500/40 shadow-sm rounded-2xl px-5 py-3">
            <span className="flex items-center gap-1.5 text-emerald-600 font-extrabold text-sm">
              <Zap className="w-4 h-4 fill-emerald-500" /> 1 Mês 100% Grátis
            </span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="text-slate-700 text-xs sm:text-sm font-semibold">
              Depois apenas <strong>4,99€ / mês</strong> com <strong>0% de comissões</strong> sobre os seus serviços.
            </span>
            <Link 
              to="/partner/signup" 
              className="text-xs font-black text-purple-700 hover:text-purple-900 underline ml-1"
            >
              Começar Teste →
            </Link>
          </div>
        </div>

        {/* Grade de Nichos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {NICHES.map((niche) => (
            <Link
              key={niche.slug}
              to={`/software-para/${niche.slug}`}
              className="group bg-white rounded-3xl overflow-hidden border border-slate-200/90 hover:border-purple-300 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col"
            >
              <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                <img 
                  src={niche.image} 
                  alt={`Software para ${niche.title}`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent" />
                
                <span className="absolute top-3 left-3 bg-white/90 backdrop-blur-md text-slate-800 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full shadow-sm">
                  {niche.badge}
                </span>

                <div className="absolute bottom-3 left-3 right-3 text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{niche.emoji}</span>
                    <h3 className="font-black text-base drop-shadow-md">{niche.title}</h3>
                  </div>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <p className="text-xs text-slate-600 leading-relaxed mb-4">
                  {niche.desc}
                </p>

                <div className="flex items-center justify-between text-xs font-bold text-purple-600 group-hover:text-purple-700 pt-3 border-t border-slate-100">
                  <span>Ver software & preços</span>
                  <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Banner de Conversão Inferior */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-8 sm:p-12 text-white flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-black uppercase mb-3">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Sem Riscos Nem Fidelização</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-black mb-2">
              Pronto para transformar a gestão do seu salão?
            </h3>
            <p className="text-slate-300 text-sm max-w-xl">
              Registe-se em 2 minutos. Teste durante 30 dias gratuitamente (0,00€ hoje). Se gostar, continua por apenas 4,99€/mês sem compromisso.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0">
            <Link
              to="/partner/signup"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-purple-500 to-rose-500 hover:from-purple-400 hover:to-rose-400 text-white font-black py-4 px-8 rounded-2xl text-sm transition-transform hover:scale-105 shadow-lg shadow-purple-900/40"
            >
              <span>Começar 1 Mês Grátis</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/partner"
              className="w-full sm:w-auto inline-flex items-center justify-center bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold py-4 px-6 rounded-2xl text-sm transition-colors"
            >
              Saber Mais
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
}

export default NicheSoftwareShowcase;
