import type { UserRole } from '../types';

export type SystemManualId = 'ALUNO' | 'INSTRUTOR' | 'ADMIN';

export interface SystemManualEntry {
  id: SystemManualId;
  title: string;
  subtitle: string;
  audience: string;
  description: string;
  pages: number;
  fileName: string;
  url: string;
  accent: 'emerald' | 'blue' | 'purple';
  highlights: string[];
}

export const SYSTEM_MANUALS: Record<SystemManualId, SystemManualEntry> = {
  ALUNO: {
    id: 'ALUNO',
    title: 'Manual do Aluno',
    subtitle: 'Guia Completo do Portal do Aluno — v9.3',
    audience: 'Perfil Aluno',
    description:
      'Cobre 100% do Portal do Aluno v9.3: Dashboard com Próxima Aula e 4 KPIs, novo padrão de cores na Agenda (Verde/Vermelho Claro/Vermelho), Check-in GPS com Modo Teste (Não Abater Aula), recuperação CPF+E-mail, Alterar Minha Senha, recibos PDF, notas DETRAN, avaliação (1–5★), PIX/cupom e PWA.',
    pages: 29,
    fileName: 'Manual_do_Aluno_GestaoAD.pdf',
    url: '/manuais/Manual_do_Aluno_GestaoAD.pdf',
    accent: 'emerald',
    highlights: [
      'Capturas 300+ DPI sem cortes',
      'Sumário e Índice Remissivo (A–Z) clicáveis',
      'Rodapé em todas as páginas para voltar ao índice',
    ],
  },
  INSTRUTOR: {
    id: 'INSTRUTOR',
    title: 'Manual do Instrutor / CFC',
    subtitle: 'Guia Operacional, Financeiro, Patrimonial & IRPF 2026 — v9.3',
    audience: 'Perfil Instrutor / Gestor CFC',
    description:
      'Cobre todos os módulos da barra lateral: Painel Geral, Agenda (novas cores), Alunos (edição/exclusão de planos contratados), Check-in GPS avulso, Veículos, Mapa, Cobrança PIX (edição/exclusão de títulos), Finanças/DRE/Despesas, Parceiros (10% e 50k pts) e o novo módulo Gestão Pessoal & IRPF 2026 (Lei 15.270/2025, 7 índices RFB, Kit Contador e Declaração de Autônomo PDF).',
    pages: 48,
    fileName: 'Manual_do_Instrutor_GestaoAD.pdf',
    url: '/manuais/Manual_do_Instrutor_GestaoAD.pdf',
    accent: 'blue',
    highlights: [
      'Todos os 10 módulos + 8 abas financeiras',
      'Capturas 300+ DPI + modelos de PDFs gerados',
      'Índice Remissivo (A–Z) clicável e rodapé interativo',
    ],
  },
  ADMIN: {
    id: 'ADMIN',
    title: 'Manual do Administrador Master',
    subtitle: 'Governança SaaS Multi-Tenant, Parceiros e Segurança — v9.3',
    audience: 'Perfil Administrador Master',
    description:
      'Cobre todas as abas do Console Master (Verificador, Instrutores, Parceiros/Comissões/Recibo PDF, Denúncias Jurídicas, Avaliações & Depoimentos, Planos SaaS com Gestão Pessoal & IRPF, Cupons, Equipe Master, Supabase Live, Validador n8n 24 Tabelas com Validar Tabela/Limpar Fila e Backups), Auditar Perfil, Alterar Minha Senha, Dossiê e LGPD.',
    pages: 28,
    fileName: 'Manual_do_Administrador_GestaoAD.pdf',
    url: '/manuais/Manual_do_Administrador_GestaoAD.pdf',
    accent: 'purple',
    highlights: [
      '8 abas do Console Master + Dossiê & Agentes',
      'Capturas 300+ DPI sem sobreposições',
      'Índice Remissivo (A–Z) clicável e rodapé interativo',
    ],
  },
};

/**
 * Retorna apenas os manuais autorizados para o perfil do usuário autenticado:
 * - ALUNO: somente Manual do Aluno
 * - INSTRUTOR / ADMIN_ORG: somente Manual do Instrutor
 * - SUPER_ADMIN: todos os 3 manuais (Administrador, Instrutor e Aluno)
 */
export function getAuthorizedManualsForRole(role?: UserRole | null): SystemManualEntry[] {
  switch (role) {
    case 'SUPER_ADMIN':
      return [SYSTEM_MANUALS.ADMIN, SYSTEM_MANUALS.INSTRUTOR, SYSTEM_MANUALS.ALUNO];
    case 'INSTRUTOR':
    case 'ADMIN_ORG':
      return [SYSTEM_MANUALS.INSTRUTOR];
    case 'ALUNO':
      return [SYSTEM_MANUALS.ALUNO];
    default:
      return [];
  }
}

export function canAccessManual(role: UserRole | undefined | null, manualId: SystemManualId): boolean {
  return getAuthorizedManualsForRole(role).some((m) => m.id === manualId);
}
