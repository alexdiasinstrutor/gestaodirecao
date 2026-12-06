/**
 * Base de Conhecimento Segura do Chatbot do Site Público (Gestão AD)
 *
 * SEGURANÇA PRIMORDIAL:
 * - Este módulo responde dúvidas comerciais e funcionais sobre o Gestão AD
 *   usando informações públicas derivadas das funcionalidades do sistema.
 * - NUNCA exibe, vincula, cita caminhos ou permite download dos manuais em PDF
 *   (/manuais/*.pdf) nem expõe procedimentos internos/administrativos.
 * - Os manuais oficiais ilustrados são exclusivos para assinantes/usuários
 *   autenticados dentro da plataforma.
 */

export type ChatbotActionType =
  | 'OPEN_PLANS'
  | 'OPEN_MAP'
  | 'OPEN_INSTRUCTOR_REGISTER'
  | 'OPEN_LOGIN'
  | 'OPEN_WHATSAPP';

export interface ChatbotAction {
  label: string;
  type: ChatbotActionType;
}

export interface ChatbotResponse {
  intentId: string;
  text: string;
  blockedManualDisclosure: boolean;
  actions?: ChatbotAction[];
  suggestions?: string[];
}

export const CHATBOT_WHATSAPP_NUMBER = '5531993963275';
export const CHATBOT_WHATSAPP_DISPLAY = '+55 31 99396-3275';
export const CHATBOT_WHATSAPP_URL =
  'https://wa.me/5531993963275?text=Ol%C3%A1!%20Estava%20conversando%20com%20o%20assistente%20do%20site%20Gest%C3%A3o%20AD%20e%20gostaria%20de%20tirar%20uma%20d%C3%BAvida.';

export const CHATBOT_QUICK_SUGGESTIONS: string[] = [
  'Aluno paga alguma coisa?',
  'Quais os planos e preços?',
  'O que o sistema oferece para instrutores?',
  'Como achar um instrutor na minha cidade?',
  'Falar no WhatsApp',
];

export const CHATBOT_WELCOME_MESSAGE: ChatbotResponse = {
  intentId: 'welcome',
  blockedManualDisclosure: false,
  text:
    'Olá! Eu sou o Turbo AD, apresentador oficial do Gestão AD! Posso tirar suas dúvidas sobre planos para instrutores autônomos, uso 100% gratuito para alunos, agenda, Check-in GPS, PIX, recibos e busca no mapa. Como posso ajudar você hoje?',
  suggestions: CHATBOT_QUICK_SUGGESTIONS,
};

function normalizeText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detector rigoroso de pedidos de manuais, downloads de apostilas/PDFs de manual,
 * documentação interna ou detalhes restritos a assinantes/administradores.
 */
export function isManualOrRestrictedDisclosureQuery(rawQuery: string): boolean {
  const q = normalizeText(rawQuery);
  if (!q) return false;

  // Pedido legítimo sobre emissão de recibo/comprovante em PDF (não é pedido de manual)
  const isReceiptPdfQuestion =
    /(recibo|comprovante|contrato)/.test(q) &&
    !/(manual|manuais|apostila|guia completo|documentacao|passo a passo)/.test(q);
  if (isReceiptPdfQuestion) {
    return false;
  }

  const restrictedPatterns: RegExp[] = [
    /\bmanua(l|is)\b/,
    /\bapostila(s)?\b/,
    /\/manuais\b/,
    /manual_do_/,
    /baixar.*(pdf|guia|doc|documento|tutorial)/,
    /(enviar|manda|mandar|mostrar|abrir|ver|link|download|acessar).*(pdf|guia ilustrado|documentacao|tutorial completo)/,
    /\bdocumentacao interna\b/,
    /\bpasso a passo completo\b/,
    /\b(super[\s_-]?admin|painel master interno|banco de dados|supabase|codigo fonte|rls|schema sql)\b/,
  ];

  return restrictedPatterns.some((pattern) => pattern.test(q));
}

/**
 * Camada extra de defesa (defense-in-depth): impede qualquer vazamento acidental
 * de caminhos de manual ou termos fora do posicionamento público.
 */
function sanitizePublicReply(text: string): string {
  return text
    .replace(/\/manuais\/[^\s)]+/gi, '[conteúdo exclusivo para assinantes]')
    .replace(/Manual_do_[A-Za-z0-9_.-]+/gi, 'manual oficial')
    .replace(/\bCFCs?\b/gi, 'instrutores autônomos')
    .replace(/\bautoescolas?\b/gi, 'instrutores autônomos');
}

interface KnowledgeTopic {
  id: string;
  keywords: string[];
  phrases?: string[];
  text: string;
  actions?: ChatbotAction[];
  suggestions?: string[];
}

const PUBLIC_KNOWLEDGE_TOPICS: KnowledgeTopic[] = [
  {
    id: 'student_free',
    phrases: [
      'aluno paga',
      'alunos pagam',
      'gratuito para aluno',
      'gratis para aluno',
      'sou aluno',
      'custo para aluno',
      'preco para aluno',
    ],
    keywords: ['aluno', 'grátis', 'gratis', 'gratuito', 'paga', 'pagar', 'mensalidade'],
    text:
      'Para Alunos o Gestão AD é 100% GRATUITO — você não paga absolutamente nada para usar a plataforma! Você pode buscar instrutores credenciados no mapa por cidade/CEP, acompanhar sua carga horária e notas práticas, validar aulas por Check-in GPS e baixar seus recibos assinados sem nenhuma taxa.',
    actions: [
      { label: 'Abrir Mapa — Ache um Instrutor', type: 'OPEN_MAP' },
      { label: 'Falar no WhatsApp', type: 'OPEN_WHATSAPP' },
    ],
    suggestions: [
      'Como achar um instrutor na minha cidade?',
      'Quais os planos e preços?',
      'Como funciona o Check-in GPS?',
    ],
  },
  {
    id: 'plans_pricing',
    phrases: [
      'quais os planos',
      'quanto custa',
      'valor dos planos',
      'valores dos planos',
      'plano basico',
      'plano avancado',
      'plano master',
      'alunos ilimitados',
      'precos',
    ],
    keywords: ['plano', 'planos', 'preco', 'precos', 'valor', 'valores', 'mensalidade', 'assinatura', '19,90', '39,90', '59,90', 'ilimitado', 'ilimitados'],
    text:
      'Os planos são exclusivos para Instrutores Autônomos e TODOS incluem Alunos ILIMITADOS e zero comissão sobre suas aulas:\n\n• Básico — R$ 19,90/mês: alunos ilimitados, agenda prática inteligente, Check-in GPS, gestão de veículos e recibos em PDF.\n• Avançado — R$ 39,90/mês (Mais Popular): tudo do Básico + financeiro completo, controle de despesas, pacotes de aulas, DRE e captação de alunos no mapa.\n• Master — R$ 59,90/mês: tudo do Avançado + relatórios avançados de saúde financeira, apoio fiscal (IRPF/Carnê-Leão) e recursos completos para escalar sua operação.\n\nE lembre-se: seus alunos não pagam nada!',
    actions: [
      { label: 'Ver Planos na Página', type: 'OPEN_PLANS' },
      { label: 'Cadastrar como Instrutor', type: 'OPEN_INSTRUCTOR_REGISTER' },
    ],
    suggestions: [
      'O que o sistema oferece para instrutores?',
      'Aluno paga alguma coisa?',
      'Como funciona o pagamento via PIX?',
    ],
  },
  {
    id: 'find_instructor',
    phrases: [
      'achar um instrutor',
      'encontrar instrutor',
      'buscar instrutor',
      'mapa de instrutores',
      'na minha cidade',
      'por cep',
    ],
    keywords: ['mapa', 'achar', 'encontrar', 'buscar', 'cep', 'cidade', 'regiao', 'raio', 'categoria', 'cnh', 'cambio', 'automatico'],
    text:
      'No mapa "Ache um Instrutor", você escolhe seu Estado, informa seu CEP, seleciona a categoria CNH desejada (A, B, AB, C, D ou E), tipo de veículo e câmbio (manual ou automático) em um raio de 5 a 40 km. Você fala direto com o instrutor pelo WhatsApp — e se ainda não houver instrutor disponível na hora, pode deixar seu pedido na mesma tela para receber contato.',
    actions: [
      { label: 'Abrir Mapa Agora (Grátis)', type: 'OPEN_MAP' },
      { label: 'Falar no WhatsApp', type: 'OPEN_WHATSAPP' },
    ],
    suggestions: [
      'Aluno paga alguma coisa?',
      'Como funciona o Check-in GPS?',
      'Como acessar a plataforma direto?',
    ],
  },
  {
    id: 'find_student',
    phrases: [
      'localize um aluno',
      'encontrar alunos',
      'captar alunos',
      'conseguir alunos',
      'mapa e notificacoes',
    ],
    keywords: ['localize', 'leads', 'captacao', 'notificacoes', 'procurando aulas'],
    text:
      'Na área "Localize um Aluno", instrutores cadastrados acessam o painel Mapa & Notificações para visualizar alunos que estão procurando aulas práticas na sua região e nas categorias que você atende. É só fazer login e entrar em contato diretamente com o interessado.',
    actions: [
      { label: 'Entrar na Plataforma', type: 'OPEN_LOGIN' },
      { label: 'Ver Planos para Instrutores', type: 'OPEN_PLANS' },
    ],
    suggestions: [
      'Quais os planos e preços?',
      'O que o sistema oferece para instrutores?',
    ],
  },
  {
    id: 'instructor_features',
    phrases: [
      'o que o sistema oferece',
      'recursos para instrutores',
      'funcionalidades',
      'o que tem no sistema',
      'como funciona o sistema',
    ],
    keywords: ['recursos', 'funcionalidades', 'sistema', 'plataforma', 'instrutor', 'instrutores', 'ferramentas', 'modulos'],
    text:
      'O Gestão AD reúne tudo o que o Instrutor Autônomo precisa no dia a dia: agenda inteligente (06h às 00h) com trava de cancelamento de 24h, cadastro ilimitado de alunos, avaliação pedagógica com notas práticas, Check-in GPS das aulas, emissão de recibos e comprovantes em PDF assinados, PIX direto na sua conta, pacotes de aulas, controle de despesas e veículos, DRE, relatórios fiscais (IRPF/Carnê-Leão) e captação de alunos pelo mapa.',
    actions: [
      { label: 'Ver Planos (a partir de R$ 19,90)', type: 'OPEN_PLANS' },
      { label: 'Cadastrar como Instrutor', type: 'OPEN_INSTRUCTOR_REGISTER' },
    ],
    suggestions: [
      'Quais os planos e preços?',
      'Como funciona o Check-in GPS?',
      'Como funciona o pagamento via PIX?',
    ],
  },
  {
    id: 'schedule_checkin',
    phrases: [
      'check-in gps',
      'checkin gps',
      'como funciona a agenda',
      'trava de 24h',
      'cancelamento',
    ],
    keywords: ['agenda', 'horario', 'horarios', 'agendamento', 'checkin', 'check-in', 'gps', 'presenca', 'trava', 'cancelar', 'reagendar'],
    text:
      'A agenda cobre horários das 06h às 00h com visualização clara por dia e semana, além de trava de cancelamento de 24h para proteger seu tempo. Durante a aula prática, o Check-in GPS valida a presença do aluno e do instrutor no local da aula, trazendo segurança e histórico confiável para os dois lados.',
    actions: [
      { label: 'Ver Planos para Instrutores', type: 'OPEN_PLANS' },
    ],
    suggestions: [
      'Como funcionam os recibos e o PIX?',
      'Quais os planos e preços?',
      'Como acessar a plataforma direto?',
    ],
  },
  {
    id: 'finance_pix_receipts',
    phrases: [
      'pagamento via pix',
      'recibos e o pix',
      'recibo em pdf',
      'comprovante em pdf',
      'tem comissao',
      'cobra taxa',
    ],
    keywords: ['pix', 'recibo', 'recibos', 'comprovante', 'financeiro', 'dre', 'despesas', 'pacote', 'pacotes', 'comissao', 'taxa', 'irpf', 'carne', 'imposto'],
    text:
      'O pagamento das aulas vai direto para a conta do instrutor via PIX — o Gestão AD não retém valores nem cobra comissão sobre suas aulas. Você também emite recibos de pagamento e comprovantes de aula prática em PDF com assinatura digital e código de autenticidade, controla pacotes, despesas do veículo, DRE mensal e relatórios de apoio ao IRPF/Carnê-Leão.',
    actions: [
      { label: 'Ver Planos para Instrutores', type: 'OPEN_PLANS' },
      { label: 'Cadastrar como Instrutor', type: 'OPEN_INSTRUCTOR_REGISTER' },
    ],
    suggestions: [
      'Quais os planos e preços?',
      'Como funciona a avaliação do aluno?',
    ],
  },
  {
    id: 'pedagogy_detran',
    phrases: [
      'avaliacao do aluno',
      'notas praticas',
      'carga horaria',
      'progresso do aluno',
    ],
    keywords: ['nota', 'notas', 'avaliacao', 'pedagogica', 'detran', 'progresso', 'baliza', 'evolucao', 'historico', 'veiculo', 'veiculos'],
    text:
      'O módulo pedagógico acompanha a carga horária cumprida e o desempenho prático do aluno em cada habilidade (como controle de embreagem, baliza, conversões e circulação). O aluno acompanha sua evolução de forma transparente e o instrutor mantém todo o histórico organizado por veículo e categoria.',
    actions: [
      { label: 'Cadastrar como Instrutor', type: 'OPEN_INSTRUCTOR_REGISTER' },
    ],
    suggestions: [
      'Quais os planos e preços?',
      'Como funciona o Check-in GPS?',
    ],
  },
  {
    id: 'direct_access_pwa',
    phrases: [
      'acessar a plataforma direto',
      'acesso direto',
      'ja sou cadastrado',
      'funciona no celular',
      'tem aplicativo',
      'instalar app',
    ],
    keywords: ['login', 'entrar', 'acesso', 'direto', 'celular', 'app', 'aplicativo', 'pwa', 'offline', 'android', 'iphone', 'lgpd'],
    text:
      'Quem já é instrutor ou aluno cadastrado entra diretamente na plataforma sem precisar passar pelo site de apresentação! O Gestão AD funciona no navegador do computador e do celular, pode ser instalado na tela inicial como aplicativo (PWA), conta com suporte offline-first e segue as boas práticas da LGPD.',
    actions: [
      { label: 'Acessar Plataforma (/login)', type: 'OPEN_LOGIN' },
      { label: 'Falar no WhatsApp', type: 'OPEN_WHATSAPP' },
    ],
    suggestions: [
      'Quais os planos e preços?',
      'Aluno paga alguma coisa?',
    ],
  },
  {
    id: 'whatsapp_support',
    phrases: [
      'falar no whatsapp',
      'falar com atendente',
      'atendimento humano',
      'suporte whatsapp',
      'numero do whatsapp',
      'telefone de contato',
    ],
    keywords: ['whatsapp', 'zap', 'atendente', 'humano', 'suporte', 'contato', 'telefone', 'ajuda'],
    text: `Você pode falar diretamente com o atendimento oficial do Gestão AD pelo WhatsApp ${CHATBOT_WHATSAPP_DISPLAY}. É só clicar no botão abaixo para abrir a conversa agora mesmo!`,
    actions: [{ label: `Chamar no WhatsApp (${CHATBOT_WHATSAPP_DISPLAY})`, type: 'OPEN_WHATSAPP' }],
    suggestions: [
      'Quais os planos e preços?',
      'Aluno paga alguma coisa?',
    ],
  },
  {
    id: 'greeting',
    phrases: ['bom dia', 'boa tarde', 'boa noite', 'tudo bem', 'ola', 'oi'],
    keywords: ['ola', 'oi', 'eai', 'salve', 'hello'],
    text:
      'Olá! Tudo ótimo por aqui na pista do Gestão AD! Eu sou o Turbo AD. Você é Instrutor Autônomo querendo conhecer os planos e recursos, ou Aluno procurando um instrutor grátis na sua cidade?',
    suggestions: CHATBOT_QUICK_SUGGESTIONS,
  },
];

/**
 * Gera uma resposta segura para a pergunta do visitante no site público.
 */
export function getSiteChatbotReply(rawQuery: string): ChatbotResponse {
  const query = normalizeText(rawQuery);

  if (!query) {
    return CHATBOT_WELCOME_MESSAGE;
  }

  // 1. BARREIRA PRIMORDIAL DE SEGURANÇA: Bloqueio total de divulgação/envio de manuais
  if (isManualOrRestrictedDisclosureQuery(query)) {
    return {
      intentId: 'restricted_manual_guard',
      blockedManualDisclosure: true,
      text: sanitizePublicReply(
        'Por segurança, os manuais oficiais ilustrados do Gestão AD são exclusivos para assinantes e usuários autenticados dentro da plataforma — não exibimos nem enviamos os arquivos dos manuais pelo site público.\n\nMas posso tirar todas as suas dúvidas por aqui sobre planos (a partir de R$ 19,90 com alunos ilimitados), recursos do sistema e uso 100% gratuito para alunos! Se preferir, nosso atendimento humano no WhatsApp também está disponível.'
      ),
      actions: [
        { label: 'Ver Planos para Instrutores', type: 'OPEN_PLANS' },
        { label: 'Entrar na Plataforma', type: 'OPEN_LOGIN' },
        { label: 'Falar no WhatsApp', type: 'OPEN_WHATSAPP' },
      ],
      suggestions: [
        'Quais os planos e preços?',
        'O que o sistema oferece para instrutores?',
        'Aluno paga alguma coisa?',
      ],
    };
  }

  // 2. Scoring semântico determinístico sobre os tópicos públicos aprovados
  let bestTopic: KnowledgeTopic | null = null;
  let bestScore = 0;

  for (const topic of PUBLIC_KNOWLEDGE_TOPICS) {
    let score = 0;

    if (topic.phrases) {
      for (const phrase of topic.phrases) {
        if (query.includes(normalizeText(phrase))) {
          score += 6;
        }
      }
    }

    for (const kw of topic.keywords) {
      const normalizedKw = normalizeText(kw);
      if (normalizedKw.length >= 3 && query.includes(normalizedKw)) {
        score += 2;
      } else if (normalizedKw.length < 3 && new RegExp(`\\b${normalizedKw}\\b`).test(query)) {
        score += 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore >= 2) {
    return {
      intentId: bestTopic.id,
      blockedManualDisclosure: false,
      text: sanitizePublicReply(bestTopic.text),
      actions: bestTopic.actions,
      suggestions: bestTopic.suggestions,
    };
  }

  // 3. Fallback amigável
  return {
    intentId: 'fallback',
    blockedManualDisclosure: false,
    text: sanitizePublicReply(
      `Boa pergunta! Posso ajudar você com informações sobre planos para instrutores (Básico R$ 19,90, Avançado R$ 39,90 e Master R$ 59,90 — todos com alunos ilimitados), acesso 100% gratuito para alunos, agenda com Check-in GPS, PIX, recibos e busca no mapa.\n\nSe quiser um atendimento personalizado, fale direto com a nossa equipe no WhatsApp ${CHATBOT_WHATSAPP_DISPLAY}!`
    ),
    actions: [
      { label: 'Ver Planos', type: 'OPEN_PLANS' },
      { label: 'Abrir Mapa (Grátis)', type: 'OPEN_MAP' },
      { label: 'Falar no WhatsApp', type: 'OPEN_WHATSAPP' },
    ],
    suggestions: CHATBOT_QUICK_SUGGESTIONS,
  };
}
