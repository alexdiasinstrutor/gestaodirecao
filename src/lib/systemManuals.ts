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
    subtitle: 'Guia Completo do Portal do Aluno — v9.5',
    audience: 'Perfil Aluno',
    description:
      'Cobre 100% do Portal do Aluno v9.5: Dashboard com Próxima Aula, Status Prático até Aprovado no exame no dia X (Matrícula Finalizada), menu responsivo 2×2 no celular, Check-in GPS com Modo Teste, recuperação CPF+E-mail, Alterar Minha Senha, Login Instantâneo, recibos PDF detalhados, notas DETRAN, avaliação (1–5★), PIX/cupom, PWA e Notas Fiscais liberadas (DANFSe em /contabil).',
    pages: 36,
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
    subtitle: 'Guia Operacional, Financeiro, Patrimonial, IRPF & NFS-e — v9.5',
    audience: 'Perfil Instrutor / Gestor CFC',
    description:
      'Cobre todos os módulos da barra lateral v9.5: Painel Geral, Agenda, Alunos (Em Aula, Finalizar Aulas, Aprovado no Exame com Matrícula Finalizada), Recibo de Aula Avulsa isolado, Check-in GPS, Veículos, Mapa (Cat. A e B), Cobrança PIX, Finanças/DRE, Parceiros, Login Instantâneo, Gestão Pessoal & IRPF (2025 IN RFB 2.312/2026 vs. 2026 Lei 15.270/2025) + Minhas Guias GPS (Previdência/INSS R03), Módulo Contábil & NFS-e (/contabil) e Central de 15 Relatórios Gerenciais.',
    pages: 61,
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
    subtitle: 'Governança SaaS Multi-Tenant, Parceiros, Segurança & NFS-e — v9.5',
    audience: 'Perfil Administrador Master',
    description:
      'Cobre todas as abas do Console Master v9.5 (Verificador, Instrutores, Parceiros, Denúncias, Avaliações, Planos SaaS e módulo adicional ACCOUNTING_NFSE, Cupons, Equipe Master, Supabase Live com credenciais mascaradas, Validador n8n e Backups), Auditar Perfil com banner Voltar ao Painel Master, Login Instantâneo, Dossiê, LGPD e Governança /contabil (emissao_nf_sistema, Saúde das 4 tabelas SQL e Catálogo 5.571 IBGE).',
    pages: 38,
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
