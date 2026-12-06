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
    subtitle: 'Guia Completo do Portal do Aluno — v9.0',
    audience: 'Perfil Aluno',
    description:
      'Cobre 100% do Portal do Aluno: acesso, recuperação de senha, 2FA, aceite de contrato, agendamento/remarcação (regra 24h), check-in GPS, recibos de aula em PDF, notas DETRAN, pagamentos PIX/cupom, LGPD e instalação PWA.',
    pages: 20,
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
    subtitle: 'Guia Operacional, Pedagógico, Financeiro e Fiscal — v9.0',
    audience: 'Perfil Instrutor / Gestor CFC',
    description:
      'Cobre todos os 10 módulos da barra lateral: Painel Geral expansível, Agenda (6 modais), Alunos & Ficha Completa, Check-in GPS, Frota de Veículos, Mapa & Notificações, Cobrança & PIX, Finanças/DRE/IRPF (8 abas), Saúde Financeira, Relatórios e Recibos em PDF.',
    pages: 30,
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
    subtitle: 'Governança SaaS Multi-Tenant, Auditoria e Segurança — v9.0',
    audience: 'Perfil Administrador Master',
    description:
      'Cobre todas as 8 abas do Console Master (Organizações, Planos, Vencimentos, Chaves, Aprovações, Equipe Master, Validador n8n e Backups/Reset), todos os modais operacionais, Dossiê Técnico, Agentes de Segurança, LGPD e todos os relatórios exportáveis.',
    pages: 17,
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
