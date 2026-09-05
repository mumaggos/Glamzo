import React, { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import SeoHead from '../components/SeoHead';
import { CheckCircle2, Star, Zap, ShieldCheck, ArrowRight, Smartphone, Calendar, TrendingUp } from 'lucide-react';
import Footer from '../components/Footer';

const nicheData: Record<string, { title: string; type: string; plural: string; description: string; benefits: string[]; image: string }> = {
  'barbearias': {
    title: 'Software de Gestão para Barbearias',
    type: 'Barbearia',
    plural: 'Barbearias',
    description: 'Domine a sua agenda, reduza faltas e ofereça uma experiência premium aos seus clientes. O sistema de gestão definitivo para barbearias modernas.',
    benefits: ['Agenda otimizada para cortes rápidos', 'Notificações SMS automáticas para clientes', 'Gestão de comissões de barbeiros', 'Venda de produtos (ceras, óleos)'],
    image: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1200&q=80'
  },
  'cabeleireiros': {
    title: 'Sistema de Agendamento para Cabeleireiros',
    type: 'Cabeleireiro',
    plural: 'Cabeleireiros',
    description: 'Automatize as suas marcações, controle o stock de tintas e fidelize clientes com o melhor software para salões de cabeleireiro.',
    benefits: ['Gestão de tempo por serviço técnico (ex: tempo de pose)', 'Histórico de fórmulas de cor por cliente', 'Lembretes automáticos', 'Controlo de stock de produtos'],
    image: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=80'
  },
  'clinicas-de-estetica': {
    title: 'Software de Gestão para Clínicas de Estética',
    type: 'Clínica de Estética',
    plural: 'Clínicas de Estética',
    description: 'Eleve o padrão da sua clínica. Faça a gestão de gabinetes, equipamentos laser e históricos clínicos de forma segura e eficiente.',
    benefits: ['Gestão de gabinetes e salas', 'Fichas de anamnese e histórico clínico', 'Controlo de pacotes de sessões', 'Termos de consentimento digital'],
    image: 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?auto=format&fit=crop&w=1200&q=80'
  },
  'manicures-nails': {
    title: 'Software para Manicures e Nail Bars',
    type: 'Nail Bar',
    plural: 'Nail Bars',
    description: 'Acabe com a confusão no WhatsApp. Permita que as suas clientes agendem online 24h por dia e faça a gestão do seu Nail Bar com facilidade.',
    benefits: ['Marcações online 24/7', 'Galeria de fotos por cliente (nail art)', 'Pagamentos antecipados (sinal)', 'Lista de espera automática'],
    image: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=1200&q=80'
  },
  'spas': {
    title: 'Software de Gestão e Reservas para Spas',
    type: 'Spa',
    plural: 'Spas',
    description: 'Ofereça tranquilidade desde o momento da reserva. Faça a gestão de terapeutas, salas de massagem e vouchers de oferta num só lugar.',
    benefits: ['Venda de Vouchers e Cartões Presente', 'Agendamento de casais/grupos', 'Gestão de recursos (salas e equipamentos)', 'Relatórios financeiros detalhados'],
    image: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=1200&q=80'
  }
};

export default function NicheSoftware() {
  const { niche } = useParams<{ niche: string }>();
  const data = nicheData[niche || ''] || nicheData['cabeleireiros'];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [niche]);

  const schema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": `Glamzo PRO para ${data.plural}`,
    "applicationCategory": "BusinessApplication",
    "operatingSystem": "Web, iOS, Android",
    "offers": {
      "@type": "Offer",
      "price": "0",
      "priceCurrency": "EUR"
    },
    "description": data.description
  };

  return (
    <div className="min-h-screen bg-white">
      <SeoHead 
        title={`${data.title} | Glamzo PRO`}
        description={data.description}
        schema={schema}
      />
      
      {/* Navbar Minimalista */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2">
              <span className="text-2xl font-black tracking-tighter text-black">GLAMZO</span>
              <span className="bg-black text-white text-[10px] font-bold px-2 py-0.5 rounded-sm tracking-wider uppercase ml-1">PRO</span>
            </Link>
            <div className="flex items-center gap-4">
              <Link to="/partner/signup" className="text-sm font-bold bg-black text-white px-4 py-2 rounded-lg hover:bg-neutral-800 transition-colors">
                Experimentar Grátis
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main className="pt-24 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center min-h-[60vh]">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-neutral-100 text-black text-sm font-bold mb-6 uppercase tracking-wider">
                <Star className="w-4 h-4" />
                <span>Especial para {data.plural}</span>
              </div>
              <h1 className="text-5xl md:text-6xl font-black tracking-tight text-neutral-900 mb-6 leading-[1.1]">
                {data.title.replace(' para ', ' para\n')}
              </h1>
              <p className="text-xl text-neutral-600 mb-8 leading-relaxed">
                {data.description}
              </p>
              
              <div className="space-y-4 mb-10">
                {data.benefits.map((benefit, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                    </div>
                    <span className="text-neutral-700 font-medium">{benefit}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <Link to="/partner/signup" className="inline-flex items-center justify-center h-14 px-8 text-base font-bold text-white bg-black rounded-xl hover:bg-neutral-800 transition-colors">
                  Criar Conta Gratuita
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Link>
              </div>
            </div>
            
            <div className="relative">
              <div className="absolute inset-0 bg-neutral-100 rounded-3xl transform rotate-3 scale-105"></div>
              <img 
                src={data.image}
                alt={`Software para ${data.plural}`}
                className="relative rounded-3xl shadow-2xl object-cover aspect-[4/5] w-full"
              />
            </div>
          </div>
        </div>
      </main>

      {/* SEO Section */}
      <section className="bg-neutral-50 py-20 border-t border-neutral-200">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-black mb-6">Porquê escolher a Glamzo para a sua {data.type}?</h2>
          <p className="text-lg text-neutral-600 mb-8">
            A gestão de {data.plural.toLowerCase()} requer ferramentas específicas. Desde o controlo rigoroso da agenda até aos lembretes automáticos para evitar as faltas, a Glamzo PRO é a solução de gestão e marcações online que impulsiona o seu negócio sem cobrar comissões abusivas.
          </p>
          <Link to="/partner" className="text-black font-bold hover:underline">
            Ver todas as funcionalidades do software &rarr;
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
