import { supabaseAdapter } from './supabaseAdapter';
import { recordDataChange } from './dataHistory';
import type { Organization, SaaSPlanType, User } from '../types';

export interface SystemModule {
  id: string;
  nome: string;
  categoria: 'ESSENCIAL' | 'FINANCEIRO' | 'COMUNICACAO' | 'ESTRATEGICO' | 'CFC_ENTERPRISE';
  descricao: string;
  badge?: string;
  contratacaoAvulsa?: boolean;
}

export const ALL_SYSTEM_MODULES: SystemModule[] = [
  // Essenciais
  {
    id: 'DASHBOARD',
    nome: 'Painel Geral & Métricas',
    categoria: 'ESSENCIAL',
    descricao: 'Visão executiva diária com resumo de aulas, faturamento do dia e alertas.'
  },
  {
    id: 'STUDENTS',
    nome: 'Alunos & Progresso Pedagógico',
    categoria: 'ESSENCIAL',
    descricao: 'Cadastro de candidatos, matriz de 8 habilidades CONTRAN e diário de bordo.'
  },
  {
    id: 'SCHEDULE',
    nome: 'Agenda & Horários (06h às 00h)',
    categoria: 'ESSENCIAL',
    descricao: 'Grade horária adaptativa com suporte obrigatório à carga horária noturna.'
  },
  {
    id: 'FINANCE_RECEIVABLES',
    nome: 'Contas a Receber & PIX Instantâneo',
    categoria: 'ESSENCIAL',
    descricao: 'Carnês, parcelamentos, geração de QR Code e chave PIX Copia e Cola.'
  },
  {
    id: 'FINANCE_PACKAGES',
    nome: 'Catálogo de Pacotes e Planos',
    categoria: 'ESSENCIAL',
    descricao: 'Criação de planos de 20 aulas, regras de desconto à vista e valores.'
  },

  // Financeiro & Gestão Avançada
  {
    id: 'FINANCE_EXPENSES',
    nome: 'Despesas Operacionais do Veículo',
    categoria: 'FINANCEIRO',
    descricao: 'Controle de combustível diário, manutenção mecânica, seguro e taxas Detran.'
  },
  {
    id: 'FINANCE_INVESTMENTS',
    nome: 'Metas de Investimento e Reservas',
    categoria: 'FINANCEIRO',
    descricao: 'Planejamento de troca de veículo, reserva de emergência, conciliação e aportes.'
  },
  {
    id: 'FINANCE_DRE',
    nome: 'DRE - Demonstrativo do Exercício',
    categoria: 'FINANCEIRO',
    descricao: 'Cálculo exato de receita bruta, taxas de cartão, despesas e margem líquida real.'
  },
  {
    id: 'FINANCE_RECEIPTS',
    nome: 'Recibo Digital Oficial (Via do Aluno)',
    categoria: 'FINANCEIRO',
    descricao: 'Emissão de recibos com autenticação criptográfica e envio via WhatsApp.'
  },

  // Comunicação & Relatórios
  {
    id: 'WHATSAPP',
    nome: 'Central de Cobranças & Lembretes WhatsApp',
    categoria: 'COMUNICACAO',
    descricao: 'Mensagens automáticas de aula prática, vencimento e cobrança com chave PIX.'
  },
  {
    id: 'REPORTS',
    nome: 'Relatórios Automáticos & Ficha A4',
    categoria: 'COMUNICACAO',
    descricao: 'Impressão de fichas cadastrais completas e relatórios de frequência para o DETRAN.'
  },

  // Estratégico & Tributário
  {
    id: 'FINANCIAL_HEALTH',
    nome: 'Saúde Financeira & Simulador DETRAN',
    categoria: 'ESTRATEGICO',
    descricao: 'Score 0-100, regras dos 4 potes, limite de 8 anos da frota e custo real por aula.',
    badge: 'NOVO'
  },
  {
    id: 'FINANCE_IRPF',
    nome: 'IRPF / Carnê-Leão (Livro-Caixa e CSV)',
    categoria: 'ESTRATEGICO',
    descricao: 'Relatório fiscal anual por aluno pagador (com CPF) e exportação para o contador.'
  },
  {
    id: 'LESSON_CHECKIN_GPS',
    nome: 'Check-in de Aula & Telemetria GPS (Mapa de Percurso)',
    categoria: 'ESTRATEGICO',
    descricao: 'Cronômetro de aula com check-in/check-out, rota GPS no Google Maps, verificação de hardware anti-falha e relatório por aluno.',
    badge: 'NOVO'
  },
  {
    id: 'PERSONAL_WEALTH',
    nome: 'Administração Pessoal, Patrimonial & IRPF 2026',
    categoria: 'ESTRATEGICO',
    descricao: 'Gestão de rendas e despesas pessoais a partir do líquido das aulas, aplicações (curto/longo prazo e ações), IRPF 2026 (Lei 15.270/2025) e Declaração de Autônomo em PDF.',
    badge: 'NOVO'
  },
  {
    id: 'ACCOUNTING_NFSE',
    nome: 'Módulo Contábil & Emissão Nacional de NFS-e',
    categoria: 'FINANCEIRO',
    descricao: 'Rota isolada /contabil para NFS-e Padrão Nacional (DPS v1.02), catálogo de 5.571 municípios, simulação local, importação XML, DANFSe e Kit Contador.',
    badge: 'ADICIONAL',
    contratacaoAvulsa: true
  },

  // CFC Enterprise
  {
    id: 'VEHICLES',
    nome: 'Gestão da Frota de Veículos de Instrução',
    categoria: 'CFC_ENTERPRISE',
    descricao: 'Cadastro de carros e motos com controle de hodômetro e revisões periódicas.'
  },
  {
    id: 'MULTI_INSTRUCTORS',
    nome: 'Múltiplos Instrutores & Reatribuição',
    categoria: 'CFC_ENTERPRISE',
    descricao: 'Gestão de equipe de instrutores da autoescola com transferência de carteiras.'
  },
  {
    id: 'AUDIT_LGPD',
    nome: 'Livro de Auditoria Forense LGPD',
    categoria: 'CFC_ENTERPRISE',
    descricao: 'Rastreamento perene de todas as mutações no banco de dados com autor e IP.'
  }
];

export interface SaaSPlanDefinition {
  atualizadoEm?: string;
  id: SaaSPlanType | string;
  nome: string;
  tagline: string;
  precoSugeridoMensalCentavos: number;
  limiteAlunos: number; // 0 = ilimitado
  limiteInstrutores: number; // 0 = ilimitado
  diasValidadePadrao: number;
  corBadge: string;
  modulosPermitidos: string[];
  destaques: string[];
  recomendadoPara: string;
}

const DEFAULT_SAAS_PLANS: Record<string, SaaSPlanDefinition> = {
  DEMO: {
    id: 'DEMO',
    nome: 'Plano Demonstração (Degustação)',
    tagline: 'Experimentação rápida das funções essenciais antes da contratação',
    precoSugeridoMensalCentavos: 0,
    limiteAlunos: 3,
    limiteInstrutores: 1,
    diasValidadePadrao: 7,
    corBadge: 'bg-slate-100 text-slate-800 border-slate-300',
    modulosPermitidos: [
      'DASHBOARD',
      'STUDENTS',
      'SCHEDULE',
      'VEHICLES',
      'LESSON_CHECKIN_GPS'
    ],
    destaques: [
      'Até 3 alunos de teste cadastrados',
      'Agenda de horários demonstrativa (06h às 00h)',
      'Painel geral simplificado',
      'Check-in de aula com cronômetro e rota GPS',
      'Sem emissão de recibos nem relatórios fiscais'
    ],
    recomendadoPara: 'Visitantes e instrutores avaliando o sistema'
  },

  BASICO: {
    id: 'BASICO',
    nome: 'Plano Básico (Operacional)',
    tagline: 'O essencial para o instrutor autônomo organizar sua rotina e cobranças',
    precoSugeridoMensalCentavos: 1990, // R$ 19,90/mês
    limiteAlunos: 0, // Ilimitado
    limiteInstrutores: 1,
    diasValidadePadrao: 30,
    corBadge: 'bg-blue-50 text-blue-800 border-blue-200',
    modulosPermitidos: [
      'DASHBOARD',
      'STUDENTS',
      'SCHEDULE',
      'VEHICLES',
      'FINANCE_RECEIVABLES',
      'FINANCE_PACKAGES',
      'LESSON_CHECKIN_GPS'
    ],
    destaques: [
      'Alunos ILIMITADOS',
      '1 Instrutor credenciado titular',
      'Agenda prática completa (dia e noite)',
      'Check-in de aula com cronômetro, telemetria GPS e percurso',
      'Contas a receber com cobrança PIX Copia e Cola',
      'Catálogo comercial de pacotes e planos'
    ],
    recomendadoPara: 'Instrutor autônomo individual iniciando a digitalização'
  },

  AVANCADO: {
    id: 'AVANCADO',
    nome: 'Plano Avançado (Profissional)',
    tagline: 'Gestão completa com controle de despesas, metas, recibos digitais e WhatsApp',
    precoSugeridoMensalCentavos: 3990, // R$ 39,90/mês
    limiteAlunos: 0, // Ilimitado
    limiteInstrutores: 3,
    diasValidadePadrao: 30,
    corBadge: 'bg-purple-50 text-purple-800 border-purple-200',
    modulosPermitidos: [
      'DASHBOARD',
      'STUDENTS',
      'SCHEDULE',
      'VEHICLES',
      'FINANCE_RECEIVABLES',
      'FINANCE_PACKAGES',
      'FINANCE_EXPENSES',
      'FINANCE_INVESTMENTS',
      'FINANCE_DRE',
      'FINANCE_RECEIPTS',
      'WHATSAPP',
      'REPORTS',
      'LESSON_CHECKIN_GPS',
      'PERSONAL_WEALTH'
    ],
    destaques: [
      'Alunos ILIMITADOS',
      'Tudo do Plano Básico +',
      'Despesas operacionais (gasolina e manutenção do carro)',
      'Metas de investimento, troca de frota e reservas',
      'Recibo digital oficial em via única com código de autenticação',
      'Disparo de lembretes e cobranças pelo WhatsApp',
      'Ficha pedagógica do aluno em PDF A4 e DRE gerencial'
    ],
    recomendadoPara: 'Instrutores autônomos em crescimento que buscam gestão financeira e recibos digitais'
  },

  MASTER: {
    id: 'MASTER',
    nome: 'Plano Master (Profissional Total)',
    tagline: 'Controle irrestrito para instrutores autônomos de alto volume com IRPF e Saúde Financeira',
    precoSugeridoMensalCentavos: 5990, // R$ 59,90/mês
    limiteAlunos: 0, // Ilimitado
    limiteInstrutores: 0, // Ilimitado
    diasValidadePadrao: 30,
    corBadge: 'bg-gradient-to-r from-amber-50 to-orange-50 text-amber-900 border-amber-300 font-black',
    // Todos os módulos homologados ativos por padrão no Plano Master (exceto contratação avulsa)
    modulosPermitidos: ALL_SYSTEM_MODULES.filter((m) => !m.contratacaoAvulsa).map((m) => m.id),
    destaques: [
      'Alunos ILIMITADOS',
      'Tudo do Plano Avançado +',
      'Relatório Fiscal para IRPF / Carnê-Leão com exportação PDF e CSV',
      'Módulo de Saúde Financeira com simulador de custos de aula e regras DETRAN',
      'Gestão completa dos seus veículos e alertas de revisões',
      'Auditoria forense e conformidade LGPD perene',
      'Suporte prioritário e todos os módulos liberados'
    ],
    recomendadoPara: 'Instrutores autônomos de alto volume que querem todos os recursos liberados'
  }
};

export const SAAS_PLANS = DEFAULT_SAAS_PLANS;
export const SAAS_PLANS_UPDATED_EVENT = 'agd:saas-plans-updated';

function notifySaaSPlansUpdated(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(SAAS_PLANS_UPDATED_EVENT));
  }
}

const STORAGE_KEY_PLANS = 'agd_saas_custom_plans_v1';
const CHECKIN_GPS_ROLLOUT_KEY = 'agd_checkin_gps_released_v1';
const CHECKIN_GPS_RELEASE_ISO = '2026-11-19T23:00:00.000Z';
const PERSONAL_WEALTH_ROLLOUT_KEY = 'agd_personal_wealth_released_v1';
const PERSONAL_WEALTH_RELEASE_ISO = '2026-12-14T23:59:59.000Z';
const PRICING_UNLIMITED_ROLLOUT_ISO = '2026-12-06T22:00:00.000Z';

function normalizePlanForCurrentPricing(plan: SaaSPlanDefinition): SaaSPlanDefinition {
  const def = DEFAULT_SAAS_PLANS[plan.id];
  if (!def) return plan;
  if (plan.id !== 'BASICO' && plan.id !== 'AVANCADO' && plan.id !== 'MASTER') return plan;
  if (!plan.atualizadoEm || plan.atualizadoEm < PRICING_UNLIMITED_ROLLOUT_ISO) {
    return {
      ...plan,
      precoSugeridoMensalCentavos: def.precoSugeridoMensalCentavos,
      limiteAlunos: 0,
      destaques: def.destaques,
    };
  }
  return plan;
}

function ensureCheckinModuleInPlan(plan: SaaSPlanDefinition): SaaSPlanDefinition {
  if (!plan || !Array.isArray(plan.modulosPermitidos) || plan.modulosPermitidos.includes('LESSON_CHECKIN_GPS')) {
    return plan;
  }
  return {
    ...plan,
    modulosPermitidos: [...plan.modulosPermitidos, 'LESSON_CHECKIN_GPS']
  };
}

function ensurePersonalWealthInPlan(plan: SaaSPlanDefinition): SaaSPlanDefinition {
  if (!plan || (plan.id !== 'AVANCADO' && plan.id !== 'MASTER')) return plan;
  if (!Array.isArray(plan.modulosPermitidos) || plan.modulosPermitidos.includes('PERSONAL_WEALTH')) {
    return plan;
  }
  return {
    ...plan,
    modulosPermitidos: [...plan.modulosPermitidos, 'PERSONAL_WEALTH']
  };
}

export const PLAN_PROMO_ANCHOR_CENTAVOS: Record<string, number> = {
  BASICO: 3990,   // De R$ 39,90 por R$ 19,90 (50% OFF)
  AVANCADO: 5990, // De R$ 59,90 por R$ 39,90 (33% OFF)
  MASTER: 8990,   // De R$ 89,90 por R$ 59,90 (33% OFF)
};

export function getPlanPromoPricing(plan: SaaSPlanDefinition): {
  originalCentavos: number;
  currentCentavos: number;
  savingsCentavos: number;
  discountPercent: number;
  hasDiscount: boolean;
} {
  const currentCentavos = plan.precoSugeridoMensalCentavos;
  const originalCentavos = PLAN_PROMO_ANCHOR_CENTAVOS[plan.id] || currentCentavos;
  const hasDiscount = originalCentavos > currentCentavos && currentCentavos > 0;
  const savingsCentavos = hasDiscount ? originalCentavos - currentCentavos : 0;
  const discountPercent = hasDiscount
    ? Math.round((savingsCentavos / originalCentavos) * 100)
    : 0;
  return {
    originalCentavos,
    currentCentavos,
    savingsCentavos,
    discountPercent,
    hasDiscount,
  };
}

export function getSaaSPlans(): Record<string, SaaSPlanDefinition> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PLANS);
    if (raw) {
      const parsed = JSON.parse(raw);
      const merged = { ...DEFAULT_SAAS_PLANS, ...parsed };
      for (const planId of ['BASICO', 'AVANCADO', 'MASTER']) {
        if (merged[planId]) {
          merged[planId] = normalizePlanForCurrentPricing(merged[planId]);
        }
      }
      if (!localStorage.getItem(CHECKIN_GPS_ROLLOUT_KEY)) {
        for (const planId of Object.keys(DEFAULT_SAAS_PLANS)) {
          if (merged[planId]) {
            merged[planId] = ensureCheckinModuleInPlan(merged[planId]);
          }
        }
        localStorage.setItem(STORAGE_KEY_PLANS, JSON.stringify(merged));
        localStorage.setItem(CHECKIN_GPS_ROLLOUT_KEY, '1');
      }
      if (!localStorage.getItem(PERSONAL_WEALTH_ROLLOUT_KEY)) {
        for (const planId of ['AVANCADO', 'MASTER']) {
          if (merged[planId]) {
            merged[planId] = ensurePersonalWealthInPlan(merged[planId]);
          }
        }
        localStorage.setItem(STORAGE_KEY_PLANS, JSON.stringify(merged));
        localStorage.setItem(PERSONAL_WEALTH_ROLLOUT_KEY, '1');
      }
      return merged;
    }
    if (!localStorage.getItem(CHECKIN_GPS_ROLLOUT_KEY)) {
      localStorage.setItem(CHECKIN_GPS_ROLLOUT_KEY, '1');
    }
    if (!localStorage.getItem(PERSONAL_WEALTH_ROLLOUT_KEY)) {
      localStorage.setItem(PERSONAL_WEALTH_ROLLOUT_KEY, '1');
    }
  } catch (e) {
    console.warn('Erro ao ler planos customizados', e);
  }
  return structuredClone(DEFAULT_SAAS_PLANS);
}

export async function saveSaaSPlan(planId: string, planDef: SaaSPlanDefinition): Promise<void> {
  const user = JSON.parse(localStorage.getItem('agd_current_user') || 'null') as User | null;
  if (!user || user.papel !== 'SUPER_ADMIN') throw new Error('Apenas o administrador master pode editar planos.');
  const plans = getSaaSPlans();
  const updated = { ...planDef, atualizadoEm: new Date().toISOString() };
  plans[planId] = updated;
  const previous = localStorage.getItem(STORAGE_KEY_PLANS);
  const next = JSON.stringify(plans);
  localStorage.setItem(CHECKIN_GPS_ROLLOUT_KEY, '1');
  localStorage.setItem(PERSONAL_WEALTH_ROLLOUT_KEY, '1');
  localStorage.setItem(STORAGE_KEY_PLANS, next);
  localStorage.setItem('agd_pending_saas_' + planId, updated.atualizadoEm);
  recordDataChange(STORAGE_KEY_PLANS, previous, next);
  notifySaaSPlansUpdated();
  await supabaseAdapter.addAuditLog({ id: 'saasplan_' + planId, organizacaoId: user.organizacaoId,
    usuarioId: user.id, usuarioNome: user.nome, acao: 'ATUALIZAR_PLANO_SAAS', entidade: 'SaaSPlanDefinition', entidadeId: planId,
    detalhes: JSON.stringify(updated), timestamp: updated.atualizadoEm });
  if (localStorage.getItem('agd_pending_saas_' + planId) === updated.atualizadoEm) localStorage.removeItem('agd_pending_saas_' + planId);
  notifySaaSPlansUpdated();
}
export async function syncSaaSPlans(): Promise<void> {
  const user = JSON.parse(localStorage.getItem('agd_current_user') || 'null') as User | null;
  let plans = getSaaSPlans();
  if (user?.papel === 'SUPER_ADMIN') {
    for (const plan of Object.values(plans)) {
      if (localStorage.getItem('agd_pending_saas_' + plan.id)) await saveSaaSPlan(plan.id, plan);
    }
  }
  const remote = await supabaseAdapter.getSaaSPlanAuditLogs();
  // Re-read after the network request so that edits made while fetching win.
  plans = getSaaSPlans();
  for (const log of remote) {
    try {
      const parsedPlan = JSON.parse(log.detalhes || '{}') as SaaSPlanDefinition;
      if (!DEFAULT_SAAS_PLANS[parsedPlan.id] || !Array.isArray(parsedPlan.modulosPermitidos)) continue;
      // Planos salvos no Supabase antes da liberação global recebem LESSON_CHECKIN_GPS automaticamente;
      // alterações explícitas após a liberação são preservadas integralmente.
      const withCheckin =
        (parsedPlan.atualizadoEm || '') < CHECKIN_GPS_RELEASE_ISO
          ? ensureCheckinModuleInPlan(parsedPlan)
          : parsedPlan;
      const withPersonal =
        (withCheckin.atualizadoEm || '') < PERSONAL_WEALTH_RELEASE_ISO
          ? ensurePersonalWealthInPlan(withCheckin)
          : withCheckin;
      const normalizedPlan = normalizePlanForCurrentPricing(withPersonal);
      if (
        !localStorage.getItem('agd_pending_saas_' + normalizedPlan.id) &&
        (!plans[normalizedPlan.id].atualizadoEm || (normalizedPlan.atualizadoEm || '') > plans[normalizedPlan.id].atualizadoEm!)
      ) {
        plans[normalizedPlan.id] = normalizedPlan;
      }
    } catch { /* Invalid legacy records do not replace valid plans. */ }
  }
  localStorage.setItem(STORAGE_KEY_PLANS, JSON.stringify(plans));
  notifySaaSPlansUpdated();
}
export async function resetSaaSPlans(): Promise<void> {
  for (const plan of Object.values(DEFAULT_SAAS_PLANS)) await saveSaaSPlan(plan.id, structuredClone(plan));
}

/**
 * Habilita ou remove um módulo em lote nos planos SaaS informados (uso exclusivo Master após homologação).
 */
export async function configureModuleAcrossPlans(
  moduleId: string,
  enabledPlanIds: string[]
): Promise<{ savedLocally: boolean; syncedRemote: boolean }> {
  const plans = getSaaSPlans();
  const enabledSet = new Set(enabledPlanIds);
  let syncedRemote = true;
  for (const plan of Object.values(plans)) {
    const has = plan.modulosPermitidos.includes(moduleId);
    const shouldHave = enabledSet.has(plan.id);
    if (has === shouldHave) continue;
    const nextModules = shouldHave
      ? [...plan.modulosPermitidos, moduleId]
      : plan.modulosPermitidos.filter((m) => m !== moduleId);
    try {
      await saveSaaSPlan(plan.id, { ...plan, modulosPermitidos: nextModules });
    } catch {
      syncedRemote = false;
    }
  }
  return { savedLocally: true, syncedRemote };
}

/**
 * Verifica se uma organização ou usuário tem permissão para acessar determinado módulo
 */
export function canAccessModule(
  org: Organization | undefined,
  moduleId: string,
  user?: User | null
): boolean {
  // Administrador Master ou e-mail mestre tem acesso universal e irrestrito
  if (user?.papel === 'SUPER_ADMIN' || user?.email === 'cassiordcosta@gmail.com') {
    return true;
  }

  if (!org) return false;

  // Se a organização estiver bloqueada, nenhum módulo interno é permitido
  if (org.status === 'BLOQUEADO') {
    return false;
  }

  // Resolve a definição do plano contratado pela organização
  const plans = getSaaSPlans();
  const normalizedPlan = org.plano === 'PRO' ? 'AVANCADO' : org.plano;
  const planDef = plans[normalizedPlan] || plans.BASICO || DEFAULT_SAAS_PLANS.BASICO;

  // Se tiver módulos customizados definidos pelo Master, respeita rigorosamente essa lista;
  // caso a lista customizada seja anterior ao módulo LESSON_CHECKIN_GPS, herda a liberação do plano ativo.
  if (org.modulosCustomizados && Array.isArray(org.modulosCustomizados) && org.modulosCustomizados.length > 0) {
    if ((moduleId === 'LESSON_CHECKIN_GPS' || moduleId === 'PERSONAL_WEALTH') && !org.modulosCustomizados.includes(moduleId)) {
      return planDef.modulosPermitidos.includes(moduleId);
    }
    return org.modulosCustomizados.includes(moduleId);
  }

  return planDef.modulosPermitidos.includes(moduleId);
}

/**
 * Retorna os detalhes de um plano
 */
export function getPlanDetails(plano: SaaSPlanType | string): SaaSPlanDefinition {
  const plans = getSaaSPlans();
  const normalized = plano === 'PRO' ? 'AVANCADO' : plano;
  return plans[normalized] || plans.BASICO || DEFAULT_SAAS_PLANS.BASICO;
}
