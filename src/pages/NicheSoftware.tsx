import React, { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SeoHead from '../components/SeoHead';
import { LocalizedLink } from '../components/LocalizedLink';
import { 
  CheckCircle2, Zap, ShieldCheck, ArrowRight,
  Sparkles, HelpCircle, ChevronRight, Check
} from 'lucide-react';

interface NicheDetail {
  slug: string;
  title: string;
  type: string;
  plural: string;
  badge: string;
  description: string;
  metaDesc: string;
  benefits: string[];
  features: { title: string; desc: string }[];
  image: string;
  iconName: string;
  faq: { q: string; a: string }[];
}

const nicheData: Record<string, NicheDetail> = {
  'barbearias': {
    slug: 'barbearias',
    title: 'Software de Gestão para Barbearias',
    type: 'Barbearia',
    plural: 'Barbearias',
    badge: '💈 Especial para Barbearias Modernas',
    description: 'Domine a sua agenda, acabe com as faltas através de lembretes automáticos e ofereça uma experiência de corte premium. O software definitivo para barbeiros e barbearias.',
    metaDesc: 'Software de gestão para barbearias: agenda digital, lembretes por SMS e controlo de comissões. Experimente 1 Mês Grátis, depois apenas 4,99€/mês sem comissões!',
    benefits: [
      'Agenda ultra-rápida pensada para cortes de cabelo e barba',
      'Lembretes por SMS e WhatsApp automáticos para clientes',
      'Cálculo e divisão automática de comissões por barbeiro',
      'Venda de produtos de balcão (pomadas, óleos de barba e ceras)',
      'Tap to Pay: transforme o seu telemóvel num terminal de pagamento'
    ],
    features: [
      { title: 'Agenda Sem Conflitos', desc: 'Evite sobreposições de horários com agendamento online inteligente 24h/dia.' },
      { title: '0% Comissões', desc: 'Todo o valor dos seus cortes de cabelo e barba é 100% seu. Sem taxas ocultas.' },
      { title: 'Gestão de Barbeiros', desc: 'Defina horários, pausas e percentagens de comissão individuais por profissional.' }
    ],
    image: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1200&q=80',
    iconName: 'Scissors',
    faq: [
      { q: 'Como funciona o mês grátis para barbearias?', a: 'Tem 30 dias de acesso total e ilimitado a todas as ferramentas PRO (0,00€ hoje). Só começa a pagar 4,99€/mês se decidir continuar, podendo cancelar com 1 clique a qualquer momento.' },
      { q: 'Os meus barbeiros podem ver apenas a sua própria agenda?', a: 'Sim. Cada barbeiro tem um acesso exclusivo para consultar os seus agendamentos, clientes e comissões no telemóvel.' },
      { q: 'Consigo cobrar sinal aos clientes para evitar faltas?', a: 'Sim. Pode exigir pagamento antecipado ou sinal por cartão e MB WAY na reserva online.' }
    ]
  },
  'cabeleireiros': {
    slug: 'cabeleireiros',
    title: 'Software de Agendamento para Salões de Cabeleireiro',
    type: 'Salão de Cabeleireiro',
    plural: 'Cabeleireiros',
    badge: '✂️ Especial para Cabeleireiros e Hairstylists',
    description: 'Automatize as suas marcações, controle o stock de produtos e fidelize as suas clientes com o software líder para salões de cabeleireiro.',
    metaDesc: 'Software para salões de cabeleireiro: agenda online, fórmulas de cor, controlo de stock e faturação. 1 Mês Grátis, depois 4,99€/mês sem comissões!',
    benefits: [
      'Gestão de tempos técnicos (ex: tempo de pose entre lavagem e brushing)',
      'Ficha de cliente com histórico detalhado de fórmulas de coloração',
      'Notificações SMS para reduzir faltas e no-shows para 0%',
      'Controlo de stock de tintas, champôs e produtos de revenda',
      'Página de reservas online personalizada com o link da sua bio'
    ],
    features: [
      { title: 'Tempos de Pose Otimizados', desc: 'Encaixe outro cliente enquanto aguarda o tempo de pose da coloração.' },
      { title: 'Histórico Técnico', desc: 'Nunca mais esqueça a fórmula de tinta, mechas ou tratamento da sua cliente.' },
      { title: 'Agenda em Qualquer Dispositivo', desc: 'Aceda à sua agenda no telemóvel, tablet ou computador onde quer que esteja.' }
    ],
    image: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=80',
    iconName: 'Scissors',
    faq: [
      { q: 'Posso usar o software se trabalhar sozinho(a)?', a: 'Sim! A Glamzo PRO é perfeita tanto para cabeleireiros independentes como para grandes salões com dezenas de colaboradores.' },
      { q: 'Quanto custa após o mês experimental?', a: 'Apenas 4,99€/mês (ou $4.99 / £4.99 consoante o seu país). Sem taxas de fidelização e com cancelamento livre.' }
    ]
  },
  'clinicas-de-estetica': {
    slug: 'clinicas-de-estetica',
    title: 'Software de Gestão para Clínicas de Estética',
    type: 'Clínica de Estética',
    plural: 'Clínicas de Estética',
    badge: '✨ Especial para Estética Avançada e Gabinetes',
    description: 'Eleve o padrão do seu espaço. Faça a gestão de gabinetes, equipamentos laser e fichas de anamnese com máxima conformidade e segurança.',
    metaDesc: 'Software para clínicas de estética: fichas de anamnese, gestão de gabinetes, pacotes de sessões e reservas 24/7. 1º Mês Grátis, depois 4,99€/mês.',
    benefits: [
      'Gestão inteligente de gabinetes e equipamentos (laser, radiofrequência)',
      'Fichas de anamnese digitais com assinatura no ecrã',
      'Gestão e controlo de pacotes de sessões e tratamentos continuados',
      'Termos de consentimento informado digitais (RGPD compliant)',
      'Cobrança de caução/sinal nas reservas para evitar horários vazios'
    ],
    features: [
      { title: 'Fichas de Anamnese', desc: 'Histórico clínico, fotografias de evolução e contraindicações sempre à mão.' },
      { title: 'Alocação de Salas', desc: 'Evite marcar dois tratamentos no mesmo gabinete ou máquina em simultâneo.' },
      { title: 'Pacotes e Vales', desc: 'Controlo rigoroso das sessões realizadas e restantes por cliente.' }
    ],
    image: 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?auto=format&fit=crop&w=1200&q=80',
    iconName: 'Sparkles',
    faq: [
      { q: 'As fichas de anamnese são seguras?', a: 'Sim, todos os dados são encriptados e cumprem integralmente as diretivas de proteção de dados (RGPD).' }
    ]
  },
  'manicures-nails': {
    slug: 'manicures-nails',
    title: 'Software para Manicures e Nail Designers',
    type: 'Nail Designer',
    plural: 'Nail Designers & Manicures',
    badge: '💅 Especial para Nail Designers e Nail Bars',
    description: 'Acabe com a perda de tempo e confusão nas mensagens do WhatsApp. Permita que as clientes marquem manicure e nail art online 24h/dia.',
    metaDesc: 'Software para manicures e nail designers: agendamento online 24/7, lembretes automáticos e sinais antecipados. 1 Mês Grátis, depois apenas 4,99€/mês.',
    benefits: [
      'Marcações online 24h sem ter de responder a mensagens enquanto atende',
      'Portfólio e galeria de fotos de nail art integrados no perfil',
      'Pagamento antecipado de sinal para garantir o compromisso da cliente',
      'Lembrete automático para manutenção (3 a 4 semanas)',
      'Organização de horários e folgas sem stress'
    ],
    features: [
      { title: 'Adeus WhatsApp Caótico', desc: 'As clientes escolhem o serviço e o horário livre sem necessidade de troca de mensagens.' },
      { title: 'Sinais Antecipados', desc: 'Receba um valor de sinal no ato da marcação para garantir que a cliente não falta.' },
      { title: 'Retenção Automática', desc: 'O sistema avisa a cliente quando está na altura de marcar a manutenção do gel.' }
    ],
    image: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=1200&q=80',
    iconName: 'Sparkles',
    faq: [
      { q: 'Como partilho o link com as minhas clientes?', a: 'Recebe um link direto exclusivo (ex: glamzo.pt/o-seu-espaco) pronto para colocar na biografia do Instagram e no WhatsApp.' }
    ]
  },
  'spas': {
    slug: 'spas',
    title: 'Software de Gestão e Reservas para Spas e Bem-Estar',
    type: 'Spa',
    plural: 'Spas & Centros de Bem-Estar',
    badge: '🌿 Especial para Spas e Terapias',
    description: 'Ofereça tranquilidade desde o momento da marcação. Faça a gestão de terapeutas, salas de massagem e vouchers presente num único local.',
    metaDesc: 'Software de gestão para spas: venda de vouchers, agendamento de casais, gestão de salas e pagamentos online. 1 Mês Grátis, depois 4,99€/mês.',
    benefits: [
      'Venda online de vouchers de oferta e cartões presente personalizáveis',
      'Agendamento de massagens individuais, para casais ou pequenos grupos',
      'Gestão otimizada de salas de massagem, banhos e circuito de águas',
      'Fichas de clientes e preferências de aromaterapia e pressão',
      'Relatórios financeiros e de ocupação em tempo real'
    ],
    features: [
      { title: 'Vouchers e Ofertas', desc: 'Venda vales de oferta 24h/dia e aumente a receita mesmo fora de horas.' },
      { title: 'Massagens a Dois', desc: 'Agende dois terapeutas e uma sala de casal com sincronização instantânea.' },
      { title: 'Sem Fidelização', desc: 'Preço fixo de 4,99€/mês após o 1º mês gratuito, sem comissões sobre os serviços.' }
    ],
    image: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=1200&q=80',
    iconName: 'Heart',
    faq: [
      { q: 'É possível vender cartões de oferta online?', a: 'Sim, os clientes podem comprar vouchers digitais diretamente na plataforma com pagamento seguro.' }
    ]
  },
  'tatuagens-piercing': {
    slug: 'tatuagens-piercing',
    title: 'Software para Estúdios de Tatuagem e Piercing',
    type: 'Estúdio de Tatuagem',
    plural: 'Tatuadores & Piercers',
    badge: '🎨 Especial para Tatuagem e Body Piercing',
    description: 'Proteja o seu tempo de criação. Controle marcações de sessões longas, receba depósitos de segurança e gerencie termos de responsabilidade digitalmente.',
    metaDesc: 'Software de agendamento para estúdios de tatuagem e piercing: termos de consentimento, depósito de sinal e agenda sem comissões. 1 Mês Grátis, depois 4,99€/mês.',
    benefits: [
      'Exigência de sinal/caução obrigatório antes de reservar a sessão',
      'Termos de consentimento e declarações de saúde assinados digitalmente',
      'Envio automático de cuidados pós-tatuagem e pós-piercing por email',
      'Gestão de múltiplos tatuadores residentes e artistas convidados (guests)',
      'Upload de imagens de referência e descrições do projeto'
    ],
    features: [
      { title: 'Fim dos No-Shows', desc: 'Com o pagamento de sinal integrado, os clientes nunca faltam à sessão.' },
      { title: 'Consentimento Digital', desc: 'Acabe com o papel e guarde termos assinados com validade legal na nuvem.' },
      { title: 'Sessões por Bloco', desc: 'Reserve manhãs, tardes inteiras ou sessões de múltiplos dias facilmente.' }
    ],
    image: 'https://images.unsplash.com/photo-1598371839696-5c5bb00bdc28?auto=format&fit=crop&w=1200&q=80',
    iconName: 'Zap',
    faq: [
      { q: 'Os termos de consentimento ficam arquivados?', a: 'Sim, ficam associados à ficha de cada cliente com data, hora e assinatura digital para total segurança jurídica.' }
    ]
  },
  'pestanas-sobrancelhas': {
    slug: 'pestanas-sobrancelhas',
    title: 'Software para Lash Designers e Especialistas em Sobrancelhas',
    type: 'Lash Designer',
    plural: 'Lash Designers & Sobrancelhas',
    badge: '👁️ Especial para Extensão de Pestanas e Microblading',
    description: 'A ferramenta perfeita para lash designers, brow artists e micropigmentadoras. Automatize a manutenção a cada 2 ou 3 semanas e proteja o seu horário.',
    metaDesc: 'Software para lash designers e sobrancelhas: lembretes de manutenção periódica, fotos antes/depois e reservas online. 1 Mês Grátis, depois 4,99€/mês.',
    benefits: [
      'Lembretes automáticos enviados no tempo exato para manutenção de pestanas',
      'Galeria de fotos do olhar antes e depois por cliente',
      'Questionário de alergias e teste de sensibilidade ao adesivo/cola',
      'Sinal de reserva obrigatório para novos clientes',
      '0% de comissões sobre os seus atendimentos'
    ],
    features: [
      { title: 'Manutenção no Ponto', desc: 'As clientes recebem notificação preventiva quando devem marcar a manutenção.' },
      { title: 'Teste de Alergia', desc: 'Registo do teste de mecha ou sensibilidade prévio com histórico.' },
      { title: '1 Mês Grátis', desc: 'Experimente sem compromisso e veja a sua agenda encher sozinha.' }
    ],
    image: 'https://images.unsplash.com/photo-1583001931096-959e9a1a6223?auto=format&fit=crop&w=1200&q=80',
    iconName: 'Sparkles',
    faq: [
      { q: 'O sistema avisa as clientes quando devem marcar a manutenção?', a: 'Sim, pode definir alertas automáticos 15 ou 21 dias após a aplicação inicial.' }
    ]
  },
  'podologia': {
    slug: 'podologia',
    title: 'Software de Gestão para Clínicas de Podologia',
    type: 'Podologista',
    plural: 'Clínicas de Podologia',
    badge: '🦶 Especial para Podologia e Saúde dos Pés',
    description: 'Gestão rigorosa de consultas, fichas podológicas e historial de tratamentos. O software intuitivo para podologistas e gabinetes de podologia.',
    metaDesc: 'Software para podologia: agendamento de consultas, fichas podológicas, histórico e lembretes SMS. 1 Mês Grátis, depois apenas 4,99€/mês sem fidelização.',
    benefits: [
      'Ficha podológica com esquema gráfico dos pés e pontos de pressão',
      'Histórico de tratamentos de calosidades, unhas encravadas e órteses',
      'Lembretes por SMS para consultas de revisão e acompanhamento',
      'Gestão simples de pagamentos e faturação de tratamentos',
      'Acesso seguro e confidencial conforme normas de saúde'
    ],
    features: [
      { title: 'Ficha Clínica Completa', desc: 'Registe antecedentes clínicos, diabetes e patologias podológicas facilmente.' },
      { title: 'Lembretes de Revisão', desc: 'Garanta a continuidade do tratamento sem esforço de contacto manual.' },
      { title: 'Preço Justo', desc: '1 Mês Grátis, depois apenas 4,99€/mês sem qualquer contrato de fidelização.' }
    ],
    image: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80',
    iconName: 'ShieldCheck',
    faq: [
      { q: 'Posso aceder às fichas no tablet?', a: 'Sim, a aplicação funciona perfeitamente em tablets, iPads e smartphones.' }
    ]
  },
  'maquilhagem': {
    slug: 'maquilhagem',
    title: 'Software de Agendamento para Maquilhadoras e Makeup Artists',
    type: 'Maquilhadora',
    plural: 'Maquilhadoras & Makeup Artists',
    badge: '💄 Especial para Maquilhagem Profissional e Noivas',
    description: 'Organize a sua agenda para noivas, formaturas e produções fotográficas. Exija pagamento de sinal antecipado e diga adeus a marcações canceladas em cima da hora.',
    metaDesc: 'Software para maquilhadoras profissionais: agenda para noivas, cobrança de sinais antecipados e portfólio. 1 Mês Grátis, depois 4,99€/mês sem comissões.',
    benefits: [
      'Cobrança de sinal e reserva garantida para datas concorridas (ex: noivas)',
      'Gestão de provas de maquilhagem e dia do casamento em separado',
      'Questionário prévio de tipo de pele e preferências estéticas',
      'Portfólio com fotografias de looks realizados',
      'Sem comissões abusivas: fique com 100% do que cobra'
    ],
    features: [
      { title: 'Pacotes de Noiva', desc: 'Vincule a prova de maquilhagem com a data oficial do evento com facilidade.' },
      { title: 'Sinais Garantidos', desc: 'Reserve datas especiais apenas após a confirmação do pagamento do sinal.' },
      { title: 'Sem Mensagens sem Fim', desc: 'A cliente vê as datas disponíveis e reserva imediatamente sem perda de tempo.' }
    ],
    image: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=1200&q=80',
    iconName: 'Sparkles',
    faq: [
      { q: 'Posso definir serviços com duração diferente?', a: 'Sim, pode definir tempos personalizados para maquilhagem social, noiva, colocação de pestanas, etc.' }
    ]
  },
  'massagens': {
    slug: 'massagens',
    title: 'Software de Gestão para Massoterapeutas e Centros de Massagem',
    type: 'Massoterapeuta',
    plural: 'Massoterapeutas & Massagens',
    badge: '💆 Especial para Terapias Manuais e Massagens',
    description: 'O sistema perfeito para massoterapeutas independentes e centros de massagens. Controle a disponibilidade de gabinetes, evite o cansaço e receba online.',
    metaDesc: 'Software para massagistas e centros de massagem: agendamento online 24/7, venda de vouchers e pagamentos rápidos. 1 Mês Grátis, depois 4,99€/mês.',
    benefits: [
      'Tempo de intervalo automático configurável entre massagens (para recuperação e desinfeção)',
      'Venda online de vouchers de massagens de relaxamento e terapêuticas',
      'Cobrança antecipada integral ou de sinal para evitar faltas',
      'Histórico de queixas e preferências de pressão por cliente',
      'Plataforma 100% adaptada a telemóveis e tablets'
    ],
    features: [
      { title: 'Pausa Entre Sessões', desc: 'O software adiciona automaticamente 15 a 30 minutos de intervalo entre massagens.' },
      { title: 'Venda de Cartões Oferta', desc: 'Permita que amigos e familiares ofereçam massagens com vouchers digitais.' },
      { title: '1 Mês Grátis', desc: 'Comece hoje mesmo sem pagar nada e veja os resultados imediatos.' }
    ],
    image: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=1200&q=80',
    iconName: 'Heart',
    faq: [
      { q: 'É possível bloquear tempos de descanso entre atendimentos?', a: 'Sim, o sistema inclui tempos de limpeza e descanso automáticos entre cada reserva.' }
    ]
  }
};

const TOP_B2B_CITIES = [
  { slug: 'lisboa', name: 'Lisboa' },
  { slug: 'porto', name: 'Porto' },
  { slug: 'braga', name: 'Braga' },
  { slug: 'coimbra', name: 'Coimbra' },
  { slug: 'faro', name: 'Faro' },
  { slug: 'madrid', name: 'Madrid' },
  { slug: 'paris', name: 'Paris' },
  { slug: 'berlin', name: 'Berlin' },
  { slug: 'amsterdam', name: 'Amsterdam' },
  { slug: 'bruxelles', name: 'Bruxelles' },
  { slug: 'antwerpen', name: 'Antwerpen' },
  { slug: 'milano', name: 'Milano' },
  { slug: 'london', name: 'London' },
  { slug: 'setubal', name: 'Setúbal' },
  { slug: 'aveiro', name: 'Aveiro' },
  { slug: 'leiria', name: 'Leiria' },
  { slug: 'funchal', name: 'Funchal' },
  { slug: 'guimaraes', name: 'Guimarães' }
];

function formatCityLabel(citySlug?: string): string | null {
  if (!citySlug) return null;
  const known = TOP_B2B_CITIES.find((c) => c.slug === citySlug.toLowerCase());
  if (known) return known.name;
  return citySlug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export default function NicheSoftware() {
  const { niche, citySlug } = useParams<{ niche?: string; citySlug?: string }>();
  const { t, i18n } = useTranslation();
  const activeLang = (i18n.language || 'pt').split('-')[0].toLowerCase();
  const langPrefix = activeLang === 'pt' ? '' : `/${activeLang}`;

  const activeNicheKey = niche && nicheData[niche] ? niche : 'barbearias';
  const fallbackData = nicheData[activeNicheKey];

  const translatedBenefits = t(`nichePage.niches.${activeNicheKey}.benefits`, { returnObjects: true });
  const translatedFeatures = t(`nichePage.niches.${activeNicheKey}.features`, { returnObjects: true });
  const translatedFaq = t(`nichePage.niches.${activeNicheKey}.faq`, { returnObjects: true });

  const data: NicheDetail = {
    ...fallbackData,
    title: t(`nichePage.niches.${activeNicheKey}.h1`, fallbackData.title),
    type: t(`nichePage.niches.${activeNicheKey}.type`, fallbackData.type),
    plural: t(`nichePage.niches.${activeNicheKey}.plural`, fallbackData.plural),
    badge: t(`nichePage.niches.${activeNicheKey}.badge`, fallbackData.badge),
    description: t(`nichePage.niches.${activeNicheKey}.description`, fallbackData.description),
    metaDesc: t(`nichePage.niches.${activeNicheKey}.metaDesc`, fallbackData.metaDesc),
    benefits: Array.isArray(translatedBenefits) ? (translatedBenefits as string[]) : fallbackData.benefits,
    features: Array.isArray(translatedFeatures) ? (translatedFeatures as { title: string; desc: string }[]) : fallbackData.features,
    faq: Array.isArray(translatedFaq) ? (translatedFaq as { q: string; a: string }[]) : fallbackData.faq,
  };

  const cityLabel = formatCityLabel(citySlug);
  const isGenericSalonCity = !niche && !!citySlug;

  const pageH1 = isGenericSalonCity && cityLabel
    ? t('nichePage.genericCityH1', { city: cityLabel })
    : cityLabel
    ? t('nichePage.titleWithCity', { h1: data.title, city: cityLabel })
    : data.title;

  const pageTitle = isGenericSalonCity && cityLabel
    ? t('nichePage.genericCityTitle', { city: cityLabel })
    : cityLabel
    ? t('nichePage.seoTitleWithCity', { h1: data.title, city: cityLabel })
    : t(`nichePage.niches.${activeNicheKey}.title`, `${data.title} | Glamzo PRO`);

  const pageDesc = isGenericSalonCity && cityLabel
    ? t('nichePage.genericCityDesc', { city: cityLabel })
    : cityLabel
    ? t('nichePage.seoDescWithCity', { desc: data.metaDesc, city: cityLabel })
    : data.metaDesc;

  const canonicalPath = isGenericSalonCity && citySlug
    ? `/software-saloes/${citySlug}`
    : citySlug
    ? `/software-para/${data.slug}/${citySlug}`
    : `/software-para/${data.slug}`;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeNicheKey, citySlug]);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "name": isGenericSalonCity && cityLabel
          ? `Glamzo PRO — ${t('nichePage.citySalonsLabel', { city: cityLabel })}`
          : cityLabel
          ? `Glamzo PRO — ${data.plural} (${cityLabel})`
          : `Glamzo PRO — ${data.plural}`,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Web, iOS, Android",
        "url": `https://www.glamzo.pt${langPrefix}${canonicalPath}`,
        "description": pageDesc,
        "offers": {
          "@type": "Offer",
          "price": "4.99",
          "priceCurrency": "EUR",
          "description": t('nichePage.pricingNote')
        }
      },
      {
        "@type": "FAQPage",
        "mainEntity": data.faq.map(item => ({
          "@type": "Question",
          "name": item.q,
          "acceptedAnswer": {
            "@type": "Answer",
            "text": item.a
          }
        }))
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Glamzo",
            "item": `https://www.glamzo.pt${langPrefix || '/'}`
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": t('nichePage.breadcrumbSoftware'),
            "item": `https://www.glamzo.pt${langPrefix}/partner`
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": isGenericSalonCity && cityLabel ? t('nichePage.citySalonsLabel', { city: cityLabel }) : data.plural,
            "item": `https://www.glamzo.pt${langPrefix}${isGenericSalonCity && citySlug ? canonicalPath : `/software-para/${data.slug}`}`
          },
          ...(!isGenericSalonCity && cityLabel && citySlug
            ? [
                {
                  "@type": "ListItem",
                  "position": 4,
                  "name": cityLabel,
                  "item": `https://www.glamzo.pt${langPrefix}${canonicalPath}`
                }
              ]
            : [])
        ]
      }
    ]
  };

  return (
    <div className="min-h-screen bg-[#fafbfc] font-sans selection:bg-purple-100 selection:text-purple-900">
      <SeoHead 
        title={pageTitle}
        description={pageDesc}
        url={`https://www.glamzo.pt${langPrefix}${canonicalPath}`}
        schema={schema}
      />

      {/* Top Banner de Destaque da Promoção */}
      <div className="bg-gradient-to-r from-purple-700 via-indigo-700 to-rose-600 text-white px-4 py-2.5 text-center text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md">
        <Sparkles className="w-4 h-4 shrink-0 animate-pulse text-amber-300" />
        <span>
          <strong>{t('nichePage.topOfferPrefix', { plural: data.plural })}</strong> {t('nichePage.topOfferSuffix')}
        </span>
        <LocalizedLink 
          to="/partner/signup" 
          className="ml-2 underline text-white hover:text-amber-200 transition-colors whitespace-nowrap inline-flex items-center gap-1 font-black"
        >
          {t('nichePage.activateOffer')} <ArrowRight className="w-3.5 h-3.5" />
        </LocalizedLink>
      </div>

      {/* Navegador Rápido de Nichos (SEO Cross-Linking) */}
      <div className="bg-white border-b border-slate-200/80 overflow-x-auto no-scrollbar py-3">
        <div className="max-w-7xl mx-auto px-4 flex items-center gap-2">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-2">{t('nichePage.specialtiesLabel')}</span>
          {Object.entries(nicheData).map(([key, item]) => {
            const isActive = key === activeNicheKey;
            const localizedType = t(`nichePage.niches.${key}.type`, item.type);
            return (
              <LocalizedLink
                key={key}
                to={`/software-para/${key}`}
                className={`text-xs font-bold px-3.5 py-1.5 rounded-full transition-all shrink-0 whitespace-nowrap ${
                  isActive 
                    ? 'bg-purple-600 text-white shadow-sm' 
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {localizedType}
              </LocalizedLink>
            );
          })}
        </div>
      </div>

      <main className="pt-10 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          {/* HERO SECTION */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center mb-20">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-50 border border-purple-200/70 text-purple-700 text-xs font-extrabold mb-6 uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                <span>{data.badge}</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-slate-900 mb-6 leading-[1.08]">
                {pageH1}
              </h1>

              <p className="text-lg sm:text-xl text-slate-600 mb-8 leading-relaxed font-normal">
                {cityLabel
                  ? `${data.description} ${t('nichePage.cityDescSuffix', { city: cityLabel })}`
                  : data.description}
              </p>

              {/* Promo Callout Card */}
              <div className="mb-8 p-5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-purple-500/10 to-rose-500/10 border border-emerald-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="bg-emerald-600 text-white text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md">
                      {t('nichePage.campaignBadge')}
                    </span>
                    <span className="text-emerald-700 font-black text-sm">{t('nichePage.trial30Days')}</span>
                  </div>
                  <p className="text-slate-700 text-sm mt-1">
                    {t('nichePage.trialCardDescBefore')}
                    <strong className="text-slate-900 font-black">4,99€{t('nichePage.perMonthShort')}</strong>
                    {t('nichePage.trialCardDescAfter')}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-2xl font-black text-slate-900">4,99€<span className="text-xs text-slate-500 font-bold">{t('nichePage.perMonthShort')}</span></div>
                  <div className="text-[10px] text-emerald-600 font-extrabold uppercase">{t('nichePage.firstMonthZero')}</div>
                </div>
              </div>

              {/* Lista de Vantagens */}
              <div className="space-y-3.5 mb-10">
                {data.benefits.map((benefit, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5 text-emerald-700 stroke-[3]" />
                    </div>
                    <span className="text-slate-700 font-medium text-sm sm:text-base leading-snug">{benefit}</span>
                  </div>
                ))}
              </div>

              {/* Botões CTA */}
              <div className="flex flex-col sm:flex-row gap-4">
                <LocalizedLink 
                  to="/partner/signup" 
                  className="inline-flex items-center justify-center h-14 px-8 text-base font-black text-white bg-gradient-to-r from-purple-600 to-rose-600 hover:from-purple-500 hover:to-rose-500 rounded-2xl shadow-xl shadow-purple-900/20 hover:scale-[1.02] transition-all"
                >
                  {t('nichePage.startFirstMonthFree')}
                  <ArrowRight className="w-5 h-5 ml-2" />
                </LocalizedLink>
                <LocalizedLink
                  to="/partner"
                  className="inline-flex items-center justify-center h-14 px-6 text-sm font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-2xl transition-colors"
                >
                  {t('nichePage.learnAllFeatures')}
                </LocalizedLink>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> {t('nichePage.noCommitment')}</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> {t('nichePage.noClientCommissions')}</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> {t('nichePage.supportIncluded')}</span>
              </div>
            </div>

            {/* Imagem Visual em Destaque */}
            <div className="lg:col-span-5 relative">
              <div className="absolute -inset-4 bg-gradient-to-br from-purple-500/20 to-rose-500/20 rounded-3xl blur-2xl transform rotate-2"></div>
              <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-slate-200 bg-white">
                <img 
                  src={data.image}
                  alt={data.title}
                  className="w-full h-[480px] object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex flex-col justify-end p-6 text-white">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-300 mb-2">
                    {t('nichePage.imageBannerTop')}
                  </div>
                  <h3 className="text-lg font-black leading-tight">{t('nichePage.imageBannerTitle', { plural: data.plural.toLowerCase() })}</h3>
                  <p className="text-xs text-slate-300 mt-1">{t('nichePage.imageBannerDesc')}</p>
                </div>
              </div>
            </div>
          </div>

          {/* 3 PILARES ESPECÍFICOS */}
          <div className="my-20">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-3xl font-black text-slate-900 mb-3">{t('nichePage.allYouNeedTitle', { plural: data.plural.toLowerCase() })}</h2>
              <p className="text-slate-600 text-sm">{t('nichePage.allYouNeedSub')}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {data.features.map((feat, idx) => (
                <div key={idx} className="bg-white p-8 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
                  <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-5 font-black text-lg">
                    0{idx + 1}
                  </div>
                  <h3 className="text-xl font-black text-slate-900 mb-2">{feat.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* SEÇÃO DE PREÇO EM DESTAQUE */}
          <div id="precos" className="my-20 bg-slate-900 text-white rounded-3xl p-8 sm:p-14 relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/20 blur-[120px] rounded-full pointer-events-none" />
            <div className="relative z-10 max-w-3xl mx-auto text-center">
              <span className="inline-block text-xs font-black tracking-widest text-purple-400 uppercase mb-3 font-mono">
                {t('nichePage.priceEyebrow')}
              </span>
              <h2 className="text-3xl sm:text-5xl font-black mb-6">
                {t('nichePage.priceHeadline')}
              </h2>
              <p className="text-slate-300 text-base sm:text-lg mb-8 leading-relaxed">
                {t('nichePage.priceDesc')}
              </p>

              <div className="bg-white/5 border border-white/10 p-6 rounded-2xl mb-8 flex flex-col sm:flex-row items-center justify-around gap-6">
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">{t('nichePage.trialMonthLabel')}</div>
                  <div className="text-4xl font-black text-emerald-400 mt-1">0,00€</div>
                  <div className="text-[11px] text-slate-400">{t('nichePage.unlimitedTools')}</div>
                </div>
                <div className="hidden sm:block w-px h-12 bg-white/10"></div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">{t('nichePage.monthlyAfter30')}</div>
                  <div className="text-4xl font-black text-white mt-1">4,99€<span className="text-sm font-normal text-slate-400">{t('nichePage.perMonthShort')}</span></div>
                  <div className="text-[11px] text-slate-400">{t('nichePage.cancelFreeNote')}</div>
                </div>
                <div className="hidden sm:block w-px h-12 bg-white/10"></div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">{t('nichePage.commissionsOnServices')}</div>
                  <div className="text-4xl font-black text-purple-400 mt-1">0%</div>
                  <div className="text-[11px] text-slate-400">{t('nichePage.allProfitYours')}</div>
                </div>
              </div>

              <LocalizedLink 
                to="/partner/signup" 
                className="inline-flex items-center justify-center h-14 px-10 text-base font-black text-slate-900 bg-white hover:bg-slate-100 rounded-2xl shadow-xl hover:scale-[1.02] transition-transform"
              >
                {t('nichePage.activateWithFree')}
                <ArrowRight className="w-5 h-5 ml-2" />
              </LocalizedLink>
            </div>
          </div>

          {/* PERGUNTAS FREQUENTES (FAQ) */}
          <div id="faq" className="my-20 max-w-3xl mx-auto">
            <div className="text-center mb-10">
              <h2 className="text-3xl font-black text-slate-900 mb-2">{t('nichePage.faqTitle')}</h2>
              <p className="text-slate-600 text-sm">{t('nichePage.faqSubtitle', { plural: data.plural.toLowerCase() })}</p>
            </div>

            <div className="space-y-4">
              {data.faq.map((item, index) => (
                <div key={index} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                  <h3 className="font-bold text-slate-900 text-base mb-2 flex items-center gap-2">
                    <HelpCircle className="w-5 h-5 text-purple-600 shrink-0" />
                    {item.q}
                  </h3>
                  <p className="text-slate-600 text-sm leading-relaxed pl-7">{item.a}</p>
                </div>
              ))}
            </div>
          </div>

          {/* EXPLORAR OUTROS NICHOS E CIDADES (SEO INTERNAL LINKS) */}
          <div className="my-16 border-t border-slate-200 pt-12 space-y-10">
            <div>
              <h3 className="text-lg font-black text-slate-900 mb-5">{t('nichePage.softwareByType')}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {Object.entries(nicheData).map(([key, item]) => (
                  <LocalizedLink
                    key={key}
                    to={`/software-para/${key}`}
                    className="p-3 bg-white border border-slate-200 hover:border-purple-300 rounded-xl text-xs font-bold text-slate-700 hover:text-purple-600 transition-colors flex items-center justify-between"
                  >
                    <span>{t(`nichePage.niches.${key}.type`, item.type)}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </LocalizedLink>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-lg font-black text-slate-900 mb-5">
                {isGenericSalonCity
                  ? t('nichePage.softwareSalonsByCity')
                  : t('nichePage.softwareNicheByCity', { plural: data.plural })}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                {TOP_B2B_CITIES.map((c) => (
                  <LocalizedLink
                    key={c.slug}
                    to={isGenericSalonCity ? `/software-saloes/${c.slug}` : `/software-para/${activeNicheKey}/${c.slug}`}
                    className={`p-2.5 rounded-xl text-xs font-bold border transition-colors flex items-center justify-between ${
                      citySlug === c.slug
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-600'
                    }`}
                  >
                    <span>{c.name}</span>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  </LocalizedLink>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-2">{t('nichePage.compareLabel')}</span>
              <LocalizedLink to="/alternativa-treatwell" className="text-xs font-bold text-purple-700 hover:underline">{t('nichePage.altTreatwell')}</LocalizedLink>
              <span className="text-slate-300">·</span>
              <LocalizedLink to="/alternativa-fresha" className="text-xs font-bold text-purple-700 hover:underline">{t('nichePage.altFresha')}</LocalizedLink>
              <span className="text-slate-300">·</span>
              <LocalizedLink to="/alternativa-booksy" className="text-xs font-bold text-purple-700 hover:underline">{t('nichePage.altBooksy')}</LocalizedLink>
              <span className="text-slate-300">·</span>
              <LocalizedLink to="/alternativa-planity" className="text-xs font-bold text-purple-700 hover:underline">{t('nichePage.altPlanity')}</LocalizedLink>
              <span className="text-slate-300">·</span>
              <LocalizedLink to="/calculadora-comissoes-salao" className="text-xs font-bold text-purple-700 hover:underline">{t('nichePage.commCalc')}</LocalizedLink>
              <span className="text-slate-300">·</span>
              <LocalizedLink to="/recursos/blog" className="text-xs font-bold text-purple-700 hover:underline">{t('nichePage.salonBlog')}</LocalizedLink>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
