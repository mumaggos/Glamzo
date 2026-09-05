const fs = require('fs');
const path = require('path');

const blogFile = path.join(__dirname, 'src/data/blogPosts.ts');
let content = fs.readFileSync(blogFile, 'utf8');

const newPosts = `
  ,
  {
    slug: "gestao-de-redes-sociais-para-saloes",
    title: "Gestão de Redes Sociais para Salões: Como Transformar Likes em Marcações",
    excerpt: "Ter milhares de seguidores no Instagram de nada serve se a sua agenda está vazia. Aprenda como converter audiência em clientes reais que pagam.",
    content: "<h2>O Erro Comum no Instagram</h2><p>Muitos salões focam-se em publicar fotos de cortes perfeitamente iluminadas, mas esquecem o passo principal: o CTA (Call To Action). Se o cliente tem de lhe enviar uma mensagem no WhatsApp e esperar horas por resposta, ele vai desistir.</p><h2>A Solução: Um Link na Bio Profissional</h2><p>Use o sistema da Glamzo PRO para criar o seu Website/Link de Agendamento. Coloque-o na sua biografia do Instagram. Assim, qualquer pessoa que goste da sua foto às 2 da manhã pode clicar e reservar o corte instantaneamente, sem intervenção humana.</p><h2>Publique os Bastidores</h2><p>Os clientes conectam-se com pessoas. Mostre a sua equipa a limpar a loja, a fazer formações ou a rir. Isso cria confiança e familiaridade antes mesmo do cliente entrar no seu salão.</p>",
    date: "2025-10-25",
    author: "Equipa Glamzo",
    imageUrl: "https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=800&q=80",
    category: "Marketing & Design"
  },
  {
    slug: "contrato-de-trabalho-cabeleireiro",
    title: "Contratos para Cabeleireiros: Comissão vs Ordenado Fixo",
    excerpt: "Qual o melhor modelo legal e financeiro para contratar profissionais para a sua loja? Entenda as vantagens e riscos de cada um.",
    content: "<h2>A Evolução da Contratação</h2><p>O modelo tradicional de 'aluguer de cadeira' ou comissão a 50% sem ordenado está cada vez mais sob escrutínio da Autoridade Tributária em Portugal. É preciso segurança jurídica.</p><h2>Ordenado Fixo + Variável Baixo</h2><p>Dá estabilidade ao profissional, mas pode desmotivá-lo a vender mais produtos ou atrair novos clientes, pois o salário está garantido.</p><h2>Ordenado Base + Comissão Progressiva</h2><p>O modelo mais equilibrado moderno. Garante o salário mínimo, mas oferece comissões altas para quem ultrapassa uma meta de faturação (ex: 35% de comissão para faturação acima de 1500€/mês). Com a Glamzo PRO, o sistema calcula estes escalões automaticamente no último dia do mês, garantindo transparência para o trabalhador e paz de espírito para o patrão.</p>",
    date: "2025-10-28",
    author: "Equipa Glamzo",
    imageUrl: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=800&q=80",
    category: "Gestão de Salões"
  },
  {
    slug: "software-de-faturacao-saloes-beleza",
    title: "O Guia de Faturação para Salões: Integração e Simplicidade",
    excerpt: "O tempo de usar uma caixa registadora manual e um livro de marcações em papel acabou. Descubra como um sistema tudo-em-um previne multas e erros.",
    content: "<h2>A Confusão do Fecho de Caixa</h2><p>Cruzar os multibancos, os pagamentos em dinheiro e as contas não pagas às 20h quando todos só querem ir para casa é um pesadelo.</p><h2>Integração Total</h2><p>O segredo dos salões modernos é usar uma única ferramenta. Quando o corte de cabelo acaba na agenda, ele transita automaticamente para a frente de loja para pagamento. A integração da Glamzo PRO garante que nenhum serviço prestado fica esquecido de ser cobrado. Um clique e está resolvido.</p>",
    date: "2025-11-02",
    author: "Equipa Glamzo",
    imageUrl: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=800&q=80",
    category: "Gestão Financeira"
  },
  {
    slug: "fidelizacao-clientes-clinica-estetica",
    title: "Como Fidelizar Clientes na sua Clínica de Estética",
    excerpt: "Atrair um novo cliente custa 5x mais do que manter um atual. Veja os programas de fidelidade que mais geram retorno.",
    content: "<h2>O Poder da Recorrência</h2><p>Serviços como depilação a laser, limpeza de pele ou unhas de gel precisam de manutenção regular. O seu objetivo é garantir que essa manutenção acontece na sua loja e não no vizinho.</p><h2>Agendamento Automático de Retorno</h2><p>A melhor altura para marcar o próximo atendimento é enquanto o cliente está a pagar na caixa, ainda sob o efeito positivo do serviço. Use o sistema da Glamzo para sugerir automaticamente a próxima data baseada no ciclo do serviço.</p><h2>Lembretes de Inatividade</h2><p>Se um cliente regular não aparece há 3 meses, o seu software deve avisá-lo. Envie uma SMS através da plataforma com uma promoção exclusiva de 'Sentimos a sua falta'. Recuperar 10 clientes inativos por mês paga o seu software anual.</p>",
    date: "2025-11-05",
    author: "Equipa Glamzo",
    imageUrl: "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=800&q=80",
    category: "Marketing & Design"
  }
];
`;

content = content.replace(/\];$/, newPosts + '];');
fs.writeFileSync(blogFile, content);
console.log("Blog posts appended.");
