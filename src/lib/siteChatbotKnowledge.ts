/**
 * Base de Conhecimento Segura do Chatbot do Site Público (Gestão AD)
 *
 * SEGURANÇA PRIMORDIAL:
 * - Este módulo responde dúvidas comerciais e funcionais sobre o Gestão AD
 *   de forma objetiva, enxuta e conversacional (sem despejar várias
 *   informações de uma vez).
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
  | 'OPEN_WHATSAPP'
  | 'OPEN_REPORT'
  | 'OPEN_POLICY'
  | 'START_BOT_REPORT';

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
  'Fazer uma denúncia',
];

export const CHATBOT_WELCOME_MESSAGE: ChatbotResponse = {
  intentId: 'welcome',
  blockedManualDisclosure: false,
  text: 'Oi! Pode mandar sua pergunta por aqui — respondo rapidinho e direto ao ponto.',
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
    keywords: ['aluno', 'grátis', 'gratis', 'gratuito', 'paga', 'pagar'],
    text:
      'Para Alunos é 100% GRATUITO — você não paga nada pela plataforma! Pode buscar instrutores no mapa, acompanhar aulas, notas e recibos sem custo.',
    actions: [{ label: 'Abrir Mapa Grátis', type: 'OPEN_MAP' }],
    suggestions: ['Como achar um instrutor?', 'Quais os planos para instrutores?'],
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
      'Para Instrutores Autônomos, todos os planos têm Alunos ILIMITADOS e zero comissão:\n• Básico: R$ 19,90/mês\n• Avançado: R$ 39,90/mês\n• Master: R$ 59,90/mês\nE para Alunos é 100% gratuito.',
    actions: [{ label: 'Ver Planos', type: 'OPEN_PLANS' }],
    suggestions: ['O que inclui para instrutores?', 'Como funciona o PIX?'],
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
      'No mapa "Ache um Instrutor", você escolhe seu Estado, informa o CEP e filtra pelas categorias CNH A e B (Moto e Carro) e câmbio (manual/automático) em um raio de 5 a 40 km, falando direto no WhatsApp.',
    actions: [{ label: 'Abrir Mapa', type: 'OPEN_MAP' }],
    suggestions: ['Aluno paga alguma coisa?', 'Como funciona o Check-in GPS?'],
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
      'Em "Localize um Aluno", o instrutor logado acessa o painel Mapa & Notificações para ver alunos procurando aulas na sua cidade e categorias.',
    actions: [{ label: 'Entrar na Plataforma', type: 'OPEN_LOGIN' }],
    suggestions: ['Quais os planos e preços?'],
  },
  {
    id: 'instructor_features',
    phrases: [
      'o que o sistema oferece',
      'o que inclui para instrutores',
      'recursos para instrutores',
      'funcionalidades',
      'o que tem no sistema',
      'como funciona o sistema',
    ],
    keywords: ['recursos', 'funcionalidades', 'sistema', 'plataforma', 'instrutor', 'instrutores', 'ferramentas', 'modulos'],
    text:
      'Para o Instrutor Autônomo: agenda 06h–00h com trava 24h, alunos ilimitados, Check-in GPS (com Modo Teste), PIX direto, recibos em PDF assinados, edição de planos e cobranças, controle financeiro/DRE, módulo Gestão Pessoal & IRPF (nos planos Avançado e Master) e captação de alunos no mapa.',
    actions: [{ label: 'Cadastrar como Instrutor', type: 'OPEN_INSTRUCTOR_REGISTER' }],
    suggestions: ['Quais os planos e preços?', 'Como funciona a Gestão Pessoal?'],
  },
  {
    id: 'public_accounting_nfse_addon',
    phrases: [
      'modulo contabil',
      'módulo contábil',
      'emissao de nota fiscal',
      'emissão de nota fiscal',
      'nfse nacional',
      'nfs-e nacional',
      'guia gps',
      'pagar inss',
    ],
    keywords: ['contabil', 'nfse', 'nfs-e', 'nota fiscal', 'emissor nacional', 'danfse', 'gps', 'inss'],
    text:
      'O Gestão AD conta com o Módulo Contábil & NFS-e como serviço adicional contratado à parte (em simulação local enquanto não há homologação oficial na SEFIN) e também oferece controle assistido de Guias GPS com links para os canais oficiais da Receita e Meu INSS, sem processar pagamentos nem substituir contador.',
    actions: [{ label: 'Falar no WhatsApp', type: 'OPEN_WHATSAPP' }],
    suggestions: ['Quais os planos e preços?', 'O recibo substitui nota fiscal?'],
  },
  {
    id: 'public_personal_wealth_module',
    phrases: [
      'gestao pessoal',
      'vida pessoal',
      'patrimonio',
      'kit contador',
      'declaracao de autonomo',
      'lei 15270',
      'irpf 2026',
    ],
    keywords: ['pessoal', 'patrimonio', 'aplicacoes', 'acoes', 'irpf', '15270', 'contador', 'declaracao', 'autonomo', 'liquido'],
    text:
      'Nos planos Avançado (R$ 39,90/mês) e Master (R$ 59,90/mês), o instrutor autônomo conta com o módulo em destaque Gestão Pessoal & IRPF: ele separa o líquido das aulas do orçamento doméstico, organiza aplicações, prepara o Kit Contador (com regras por ano-calendário da Receita Federal) e gera Declaração de Trabalho Autônomo em PDF. Não substitui contador.',
    actions: [{ label: 'Ver Planos', type: 'OPEN_PLANS' }],
    suggestions: ['Quais os planos e preços?', 'O recibo substitui nota fiscal?'],
  },
  {
    id: 'public_legislador_tax_detran',
    phrases: [
      'preciso declarar',
      'nota fiscal',
      'posso abrir mei',
      'nanoempreendedor',
      'detran minas',
      'autorizacao detran',
    ],
    keywords: ['mei', 'cnae', 'iss', 'prefeitura', 'nota', 'nanoempreendedor', 'detran', 'contran', 'declarar', '35584', '2312'],
    text:
      '• Recibos do sistema comprovam pagamentos, mas não substituem nota fiscal municipal.\n• Autorização no DETRAN para instrutor autônomo (Lei 12.302/2010 e Resolução CONTRAN 1.020/2025; em MG pelo Portal MG) abrange exclusivamente as categorias A e B e é etapa distinta do regime fiscal.\n• Imposto zero não significa dispensa automática de DIRPF (em 2025/ex. 2026 a IN RFB 2.312/2026 exige renda tributável acima de R$ 35.584,00, além de outros critérios). Para MEI ou nanoempreendedor (LC 214/2025), confirme sua atividade com um contador.',
    suggestions: ['Quais os planos e preços?', 'Falar no WhatsApp'],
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
      'A agenda vai das 06h às 00h com trava de cancelamento de 24h. Na hora da aula prática, o Check-in GPS valida a presença do aluno e do instrutor com segurança.',
    suggestions: ['Como funciona o PIX?', 'Quais os planos e preços?'],
  },
  {
    id: 'finance_pix_receipts',
    phrases: [
      'pagamento via pix',
      'como funciona o pix',
      'recibos e o pix',
      'recibo em pdf',
      'comprovante em pdf',
      'tem comissao',
      'cobra taxa',
    ],
    keywords: ['pix', 'recibo', 'recibos', 'comprovante', 'financeiro', 'dre', 'despesas', 'pacote', 'pacotes', 'comissao', 'taxa', 'irpf', 'carne', 'imposto'],
    text:
      'O PIX cai direto na conta do instrutor, sem retenção nem comissão. Você também emite recibos e comprovantes de aula em PDF assinados e acompanha pacotes, despesas e DRE.',
    actions: [{ label: 'Ver Planos', type: 'OPEN_PLANS' }],
    suggestions: ['Quais os planos e preços?'],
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
      'O painel pedagógico registra a carga horária cumprida e notas práticas por habilidade (baliza, embreagem, conversões), com histórico visível para o aluno.',
    suggestions: ['Como funciona o Check-in GPS?', 'Quais os planos e preços?'],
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
      'Quem já tem cadastro acessa direto pelo login sem passar pelo site! Funciona no celular e computador, pode ser instalado como app (PWA) e segue a LGPD.',
    actions: [{ label: 'Acessar Plataforma', type: 'OPEN_LOGIN' }],
    suggestions: ['Quais os planos e preços?'],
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
    text: `Nosso atendimento humano no WhatsApp é ${CHATBOT_WHATSAPP_DISPLAY}. Clique abaixo para chamar agora!`,
    actions: [{ label: 'Abrir WhatsApp', type: 'OPEN_WHATSAPP' }],
  },
  {
    id: 'report_denuncia',
    phrases: [
      'fazer uma denuncia',
      'registrar denuncia',
      'quero denunciar',
      'denunciar instrutor',
      'denunciar aluno',
      'problema com instrutor',
      'problema com aluno',
      'departamento juridico',
    ],
    keywords: ['denuncia', 'denunciar', 'reclamacao', 'reclamar', 'golpe', 'fraude', 'assedio', 'juridico', 'ocorrencia'],
    text:
      'A Gestão AD é uma ferramenta de gestão isenta de responsabilidade pela relação Aluno × Instrutor, mas toda denúncia é encaminhada ao nosso Departamento Jurídico para avaliação.\n\nPosso coletar os dados agora mesmo aqui pelo chat ou abrir o formulário da Guia de Denúncia.',
    actions: [
      { label: 'Iniciar denúncia aqui', type: 'START_BOT_REPORT' },
      { label: 'Abrir Guia de Denúncia', type: 'OPEN_REPORT' },
    ],
  },
  {
    id: 'policy_responsibility',
    phrases: [
      'politica de responsabilidades',
      'termos do site',
      'isencao de responsabilidade',
      'quem se responsabiliza',
      'responsabilidade das aulas',
    ],
    keywords: ['responsabilidade', 'responsabilidades', 'termo', 'termos', 'politica', 'privacidade', 'lgpd', 'isencao', 'acordo'],
    text:
      'A Gestão AD é apenas uma ferramenta de gestão para instrutores autônomos e não se responsabiliza pelas aulas, pagamentos ou acordos firmados entre Aluno × Instrutor. Denúncias são avaliadas pelo Departamento Jurídico.',
    actions: [{ label: 'Ler Política & LGPD', type: 'OPEN_POLICY' }],
    suggestions: ['Fazer uma denúncia'],
  },
  {
    id: 'greeting',
    phrases: ['bom dia', 'boa tarde', 'boa noite', 'tudo bem', 'ola', 'oi'],
    keywords: ['ola', 'oi', 'eai', 'salve', 'hello'],
    text: 'Olá! Como posso ajudar você hoje?',
    suggestions: CHATBOT_QUICK_SUGGESTIONS,
  },
];

/**
 * Gera uma resposta segura e enxuta para a pergunta do visitante no site público.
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
        'Os manuais oficiais ilustrados são exclusivos para assinantes e usuários autenticados dentro da plataforma — não exibimos nem enviamos os arquivos pelo site.\n\nMas posso tirar qualquer dúvida sobre recursos e planos por aqui!'
      ),
      actions: [{ label: 'Ver Planos', type: 'OPEN_PLANS' }],
      suggestions: ['Quais os planos e preços?', 'Falar no WhatsApp'],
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

  // 3. Fallback curto e amigável
  return {
    intentId: 'fallback',
    blockedManualDisclosure: false,
    text: sanitizePublicReply(
      `Posso responder sobre planos para instrutores, uso gratuito para alunos, mapa, agenda ou PIX. Se preferir, fale direto no WhatsApp ${CHATBOT_WHATSAPP_DISPLAY}!`
    ),
    actions: [{ label: 'Falar no WhatsApp', type: 'OPEN_WHATSAPP' }],
    suggestions: CHATBOT_QUICK_SUGGESTIONS,
  };
}
