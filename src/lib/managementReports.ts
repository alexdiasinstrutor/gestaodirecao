import {
  AccountReceivable,
  AvailableSlot,
  Expense,
  Lesson,
  LessonCheckinRecord,
  PackageOffer,
  PaymentRecord,
  Student,
  Vehicle,
} from '../types';
import { InstructorNfseRecord } from '../accounting/types';
import { formatStudentStageBadge } from './studentStatus';
import { formatCurrencyBRL, formatDateBR } from './validation';

export type ManagementReportId =
  | 'PERFORMANCE'
  | 'BILLING'
  | 'STUDENT_CARD'
  | 'DELINQUENTS'
  | 'EXAMS_APPROVED'
  | 'PAYMENTS_RECEIVED'
  | 'EXPENSES_STATEMENT'
  | 'VEHICLE_COSTS'
  | 'STUDENTS_BY_CITY'
  | 'PENDING_LESSONS_BALANCE'
  | 'SCHEDULE_PRODUCTIVITY'
  | 'GPS_CHECKINS_MILEAGE'
  | 'PACKAGES_AVULSAS_SALES'
  | 'CASHFLOW_FORECAST'
  | 'NFSE_COMPETENCIA';

export type ReportCategory = 'PEDAGOGICO' | 'FINANCEIRO' | 'OPERACIONAL' | 'FISCAL';

export interface ReportCatalogItem {
  id: ManagementReportId;
  category: ReportCategory;
  title: string;
  shortTitle: string;
  description: string;
}

export const REPORT_CATALOG: ReportCatalogItem[] = [
  {
    id: 'PERFORMANCE',
    category: 'PEDAGOGICO',
    title: '1. Desempenho Geral dos Alunos',
    shortTitle: 'Desempenho Alunos',
    description: 'Evolução de aulas, média de habilidades e status da matrícula.',
  },
  {
    id: 'BILLING',
    category: 'FINANCEIRO',
    title: '2. Faturamento & DRE Contábil',
    shortTitle: 'Faturamento & DRE',
    description: 'Receitas líquidas, despesas pagas e resultado operacional.',
  },
  {
    id: 'STUDENT_CARD',
    category: 'PEDAGOGICO',
    title: '3. Boletim Individual do Aluno (Ficha Detran)',
    shortTitle: 'Boletim Detran',
    description: 'Avaliação de habilidades e histórico individual do aluno.',
  },
  {
    id: 'DELINQUENTS',
    category: 'FINANCEIRO',
    title: '4. Inadimplentes & Cobranças em Atraso',
    shortTitle: 'Inadimplentes',
    description: 'Parcelas vencidas ou em aberto com dias de atraso e saldo devedor.',
  },
  {
    id: 'EXAMS_APPROVED',
    category: 'PEDAGOGICO',
    title: '5. Exames Finalizados & Aprovações',
    shortTitle: 'Exames & Aprovações',
    description: 'Alunos que finalizaram aulas ou foram aprovados no exame prático.',
  },
  {
    id: 'PAYMENTS_RECEIVED',
    category: 'FINANCEIRO',
    title: '6. Pagamentos Recebidos (Bruto, Taxa e Líquido)',
    shortTitle: 'Pagamentos Recebidos',
    description: 'Extrato detalhado de entradas por PIX, cartão ou dinheiro.',
  },
  {
    id: 'EXPENSES_STATEMENT',
    category: 'FINANCEIRO',
    title: '7. Extrato de Despesas por Categoria/Status',
    shortTitle: 'Extrato Despesas',
    description: 'Todas as saídas pagas ou pendentes filtradas por período e categoria.',
  },
  {
    id: 'VEHICLE_COSTS',
    category: 'OPERACIONAL',
    title: '8. Gastos por Veículos & Custo por Aula',
    shortTitle: 'Gastos por Veículos',
    description: 'Despesas vinculadas à frota, aulas realizadas e custo médio por aula.',
  },
  {
    id: 'STUDENTS_BY_CITY',
    category: 'OPERACIONAL',
    title: '9. Registro de Alunos por Cidade Atendida',
    shortTitle: 'Alunos por Cidade',
    description: 'Distribuição geográfica de alunos ativos e finalizados por cidade/UF.',
  },
  {
    id: 'PENDING_LESSONS_BALANCE',
    category: 'OPERACIONAL',
    title: '10. Saldo de Aulas a Cumprir (Passivo)',
    shortTitle: 'Saldo de Aulas',
    description: 'Aulas contratadas ainda não ministradas para previsão de agenda.',
  },
  {
    id: 'SCHEDULE_PRODUCTIVITY',
    category: 'OPERACIONAL',
    title: '11. Produtividade da Agenda (Realizadas × Faltas)',
    shortTitle: 'Produtividade Agenda',
    description: 'Taxa de ocupação de horários liberados, realizadas, faltas e cancelamentos.',
  },
  {
    id: 'GPS_CHECKINS_MILEAGE',
    category: 'OPERACIONAL',
    title: '12. Check-ins GPS & Quilometragem por Rota',
    shortTitle: 'Check-ins GPS',
    description: 'Percursos validados por GPS, distância total (km) e duração das aulas.',
  },
  {
    id: 'PACKAGES_AVULSAS_SALES',
    category: 'FINANCEIRO',
    title: '13. Vendas por Pacote vs. Aulas Avulsas & Locação',
    shortTitle: 'Pacotes & Avulsas',
    description: 'Desempenho comercial por pacote, aulas avulsas e locação de exame.',
  },
  {
    id: 'CASHFLOW_FORECAST',
    category: 'FINANCEIRO',
    title: '14. Previsão de Fluxo de Caixa (30 / 60 / 90 dias)',
    shortTitle: 'Fluxo de Caixa Futuro',
    description: 'Projeção de recebíveis em aberto versus despesas pendentes por horizonte.',
  },
  {
    id: 'NFSE_COMPETENCIA',
    category: 'FISCAL',
    title: '15. Resumo de NFS-e por Competência (/contabil)',
    shortTitle: 'Resumo NFS-e',
    description: 'Notas emitidas/importadas em emissao_nf_instrutor no período.',
  },
];

export interface ReportFilterParams {
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
  cityFilter?: string;
  vehicleId?: string;
  statusFilter?: string;
  searchQuery?: string;
  referenceDate?: string; // YYYY-MM-DD (para cálculo determinístico de atraso/horizonte)
}

export interface ReportKpi {
  label: string;
  value: string;
  tone?: 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';
}

export interface ReportDataset {
  id: ManagementReportId;
  title: string;
  subtitle: string;
  kpis: ReportKpi[];
  columns: string[];
  rows: string[][];
  csvContent: string;
}

export interface ManagementReportInput {
  students: Student[];
  lessons: Lesson[];
  slots: AvailableSlot[];
  accounts: AccountReceivable[];
  payments: PaymentRecord[];
  expenses: Expense[];
  vehicles: Vehicle[];
  checkins: LessonCheckinRecord[];
  packages: PackageOffer[];
  nfseNotes?: InstructorNfseRecord[];
}

function inDateRange(isoDate: string | undefined, start?: string, end?: string): boolean {
  if (!isoDate) return !start && !end;
  const d = isoDate.slice(0, 10);
  if (start && d < start) return false;
  if (end && d > end) return false;
  return true;
}

function matchesSearch(fields: Array<string | undefined>, q?: string): boolean {
  const query = (q ?? '').trim().toLowerCase();
  if (!query) return true;
  return fields.some((f) => String(f ?? '').toLowerCase().includes(query));
}

function buildCsv(columns: string[], rows: string[][]): string {
  const esc = (v: string) => {
    const raw = String(v ?? '');
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [columns.map(esc).join(';'), ...rows.map((r) => r.map(esc).join(';'))];
  return `\uFEFF${lines.join('\n')}`;
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${toIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86400000);
}

export function paginateReportRows<T>(
  rows: T[],
  page: number,
  pageSize = 15
): { items: T[]; total: number; page: number; totalPages: number } {
  const safeSize = Math.max(1, pageSize);
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const safePage = Math.max(1, Math.min(totalPages, page));
  const start = (safePage - 1) * safeSize;
  return {
    items: rows.slice(start, start + safeSize),
    total,
    page: safePage,
    totalPages,
  };
}

export function buildManagementReport(
  reportId: Exclude<ManagementReportId, 'PERFORMANCE' | 'BILLING' | 'STUDENT_CARD'>,
  data: ManagementReportInput,
  filters: ReportFilterParams = {}
): ReportDataset {
  const todayIso = filters.referenceDate || new Date().toISOString().slice(0, 10);
  const studentMap = new Map(data.students.map((s) => [s.id, s]));
  const vehicleMap = new Map(data.vehicles.map((v) => [v.id, v]));

  switch (reportId) {
    case 'DELINQUENTS': {
      const openAccounts = data.accounts.filter((a) => {
        if (a.status === 'PAGO' || a.status === 'CANCELADO') return false;
        if (a.saldoDevedorCentavos <= 0) return false;
        const st = studentMap.get(a.alunoId);
        if (!inDateRange(a.dataVencimento, filters.startDate, filters.endDate)) return false;
        return matchesSearch([st?.nome, st?.telefone, a.descricao], filters.searchQuery);
      });
      const overdueCount = openAccounts.filter((a) => a.dataVencimento < todayIso || a.status === 'VENCIDO').length;
      const totalDevedor = openAccounts.reduce((acc, a) => acc + a.saldoDevedorCentavos, 0);
      const columns = ['Aluno', 'Telefone', 'Descrição', 'Vencimento', 'Atraso', 'Total', 'Saldo Devedor', 'Status'];
      const rows = openAccounts
        .slice()
        .sort((a, b) => a.dataVencimento.localeCompare(b.dataVencimento))
        .map((a) => {
          const st = studentMap.get(a.alunoId);
          const diff = daysBetween(a.dataVencimento, todayIso);
          const atraso = diff > 0 ? `${diff} dia(s)` : 'A vencer';
          return [
            st?.nome || 'Aluno',
            st?.telefone || '—',
            a.descricao,
            formatDateBR(a.dataVencimento),
            atraso,
            formatCurrencyBRL(a.valorTotalCentavos),
            formatCurrencyBRL(a.saldoDevedorCentavos),
            diff > 0 ? 'VENCIDO' : a.status,
          ];
        });
      return {
        id: reportId,
        title: 'Relatório de Inadimplentes & Cobranças em Atraso',
        subtitle: 'Parcelas em aberto com vencimento expirado ou saldo devedor pendente.',
        kpis: [
          { label: 'Cobranças em Aberto', value: String(openAccounts.length), tone: 'amber' },
          { label: 'Títulos Vencidos', value: String(overdueCount), tone: 'rose' },
          { label: 'Saldo Total a Receber', value: formatCurrencyBRL(totalDevedor), tone: 'blue' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'EXAMS_APPROVED': {
      const relevant = data.students.filter((s) => {
        const stage = s.statusAluno;
        const isFinishedOrApproved = stage === 'AULAS_FINALIZADAS' || stage === 'APROVADO_EXAME';
        if (!isFinishedOrApproved) return false;
        if (filters.statusFilter && filters.statusFilter !== 'TODOS' && stage !== filters.statusFilter) return false;
        const refDate = s.dataAprovacaoExame || s.dataFinalizacaoAulas;
        if ((filters.startDate || filters.endDate) && !inDateRange(refDate, filters.startDate, filters.endDate)) {
          return false;
        }
        return matchesSearch([s.nome, s.cidade, s.categoriaCnh], filters.searchQuery);
      });
      const approved = relevant.filter((s) => s.statusAluno === 'APROVADO_EXAME');
      const rate = relevant.length > 0 ? Math.round((approved.length / relevant.length) * 100) : 0;
      const columns = ['Aluno', 'CNH', 'Aulas Cumpridas', 'Finalização Aulas', 'Data Aprovação', 'Status Atual', 'Matrícula'];
      const rows = relevant.map((s) => {
        const badge = formatStudentStageBadge(s);
        return [
          s.nome,
          s.categoriaCnh,
          `${s.aulasCumpridas}/${s.totalAulasContratadas}`,
          s.dataFinalizacaoAulas ? formatDateBR(s.dataFinalizacaoAulas) : '—',
          s.dataAprovacaoExame ? formatDateBR(s.dataAprovacaoExame) : '—',
          badge.label,
          badge.enrollmentLabel,
        ];
      });
      return {
        id: reportId,
        title: 'Relatório de Exames Finalizados & Aprovações',
        subtitle: 'Alunos que concluíram as aulas práticas ou foram aprovados no exame DETRAN.',
        kpis: [
          { label: 'Concluídos / Aprovados', value: String(relevant.length), tone: 'blue' },
          { label: 'Aprovados no Exame', value: String(approved.length), tone: 'emerald' },
          { label: 'Taxa Interna (não oficial DETRAN)', value: `${rate}%`, tone: 'slate' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'PAYMENTS_RECEIVED': {
      const filtered = data.payments.filter((p) => {
        if (!inDateRange(p.dataPagamento, filters.startDate, filters.endDate)) return false;
        if (filters.statusFilter && filters.statusFilter !== 'TODOS' && p.metodo !== filters.statusFilter) return false;
        const st = studentMap.get(p.alunoId);
        return matchesSearch([st?.nome, p.metodo, p.comprovanteNumero, p.observacao], filters.searchQuery);
      });
      const bruto = filtered.reduce((acc, p) => acc + p.valorCentavos, 0);
      const taxas = filtered.reduce((acc, p) => acc + (p.taxaCentavos || 0), 0);
      const liquido = bruto - taxas;
      const columns = ['Data', 'Aluno', 'Método', 'Bruto', 'Taxa', 'Líquido', 'Comprovante'];
      const rows = filtered
        .slice()
        .sort((a, b) => b.dataPagamento.localeCompare(a.dataPagamento))
        .map((p) => {
          const st = studentMap.get(p.alunoId);
          const tx = p.taxaCentavos || 0;
          return [
            formatDateBR(p.dataPagamento.slice(0, 10)),
            st?.nome || 'Aluno',
            p.metodo,
            formatCurrencyBRL(p.valorCentavos),
            formatCurrencyBRL(tx),
            formatCurrencyBRL(p.valorCentavos - tx),
            p.comprovanteNumero || '—',
          ];
        });
      return {
        id: reportId,
        title: 'Relatório Detalhado de Pagamentos Recebidos',
        subtitle: 'Entradas financeiras discriminando valor bruto, taxas operacionais e líquido.',
        kpis: [
          { label: 'Recebimentos', value: String(filtered.length), tone: 'blue' },
          { label: 'Total Bruto', value: formatCurrencyBRL(bruto), tone: 'slate' },
          { label: 'Total Líquido', value: formatCurrencyBRL(liquido), tone: 'emerald' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'EXPENSES_STATEMENT': {
      const filtered = data.expenses.filter((e) => {
        if (!inDateRange(e.dataVencimento, filters.startDate, filters.endDate)) return false;
        if (filters.statusFilter && filters.statusFilter !== 'TODOS' && e.status !== filters.statusFilter) return false;
        return matchesSearch([e.descricao, e.categoria], filters.searchQuery);
      });
      const paid = filtered.filter((e) => e.status === 'PAGA').reduce((acc, e) => acc + e.valorCentavos, 0);
      const pending = filtered.filter((e) => e.status === 'PENDENTE').reduce((acc, e) => acc + e.valorCentavos, 0);
      const columns = ['Vencimento', 'Descrição', 'Categoria', 'Veículo', 'Valor', 'Status'];
      const rows = filtered
        .slice()
        .sort((a, b) => b.dataVencimento.localeCompare(a.dataVencimento))
        .map((e) => {
          const v = e.veiculoId ? vehicleMap.get(e.veiculoId) : undefined;
          return [
            formatDateBR(e.dataVencimento),
            e.descricao,
            e.categoria,
            v ? `${v.modelo} (${v.placa})` : 'Geral',
            formatCurrencyBRL(e.valorCentavos),
            e.status,
          ];
        });
      return {
        id: reportId,
        title: 'Extrato de Despesas por Categoria e Status',
        subtitle: 'Detalhamento de saídas operacionais pagas e pendentes.',
        kpis: [
          { label: 'Lançamentos', value: String(filtered.length), tone: 'blue' },
          { label: 'Despesas Pagas', value: formatCurrencyBRL(paid), tone: 'rose' },
          { label: 'Despesas Pendentes', value: formatCurrencyBRL(pending), tone: 'amber' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'VEHICLE_COSTS': {
      const filteredVehicles = data.vehicles.filter(
        (v) =>
          (!filters.vehicleId || filters.vehicleId === 'TODOS' || v.id === filters.vehicleId) &&
          matchesSearch([v.modelo, v.placa, v.tipo], filters.searchQuery)
      );
      let totalFleetCost = 0;
      const columns = ['Veículo', 'Placa', 'Tipo / Câmbio', 'Aulas Realizadas', 'Despesas Vinculadas', 'Custo Médio / Aula'];
      const rows = filteredVehicles.map((v) => {
        const vExpenses = data.expenses.filter(
          (e) => e.veiculoId === v.id && inDateRange(e.dataVencimento, filters.startDate, filters.endDate)
        );
        const costCentavos = vExpenses.reduce((acc, e) => acc + e.valorCentavos, 0);
        totalFleetCost += costCentavos;
        const vLessons = data.lessons.filter(
          (l) =>
            l.veiculoId === v.id &&
            l.status === 'CONCLUIDA' &&
            inDateRange(l.data, filters.startDate, filters.endDate)
        ).length;
        const avgPerLesson = vLessons > 0 ? Math.round(costCentavos / vLessons) : costCentavos;
        return [
          `${v.modelo} (${v.ano})`,
          v.placa,
          `${v.tipo} · ${v.cambio || 'MANUAL'}`,
          String(vLessons),
          formatCurrencyBRL(costCentavos),
          vLessons > 0 ? formatCurrencyBRL(avgPerLesson) : 'Sem aulas no período',
        ];
      });
      return {
        id: reportId,
        title: 'Gastos por Veículos & Custo Médio por Aula',
        subtitle: 'Consolidação de manutenção, combustível e custos operacionais por veículo da frota.',
        kpis: [
          { label: 'Veículos Analisados', value: String(filteredVehicles.length), tone: 'blue' },
          { label: 'Custo Total da Frota', value: formatCurrencyBRL(totalFleetCost), tone: 'rose' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'STUDENTS_BY_CITY': {
      const filteredStudents = data.students.filter((s) => {
        const cityLabel = s.cidade ? `${s.cidade}${s.estado ? ` / ${s.estado}` : ''}` : 'Não informada';
        if (filters.cityFilter && filters.cityFilter !== 'TODAS' && cityLabel !== filters.cityFilter) return false;
        return matchesSearch([s.nome, s.cidade, s.estado, s.categoriaCnh], filters.searchQuery);
      });
      const groups = new Map<string, { total: number; ativos: number; aprovados: number; catA: number; catB: number }>();
      for (const s of filteredStudents) {
        const key = s.cidade ? `${s.cidade}${s.estado ? ` / ${s.estado}` : ''}` : 'Não informada';
        const cur = groups.get(key) || { total: 0, ativos: 0, aprovados: 0, catA: 0, catB: 0 };
        cur.total += 1;
        if (s.statusAluno === 'APROVADO_EXAME') cur.aprovados += 1;
        else cur.ativos += 1;
        if (s.categoriaCnh.includes('A')) cur.catA += 1;
        if (s.categoriaCnh.includes('B')) cur.catB += 1;
        groups.set(key, cur);
      }
      const sorted = Array.from(groups.entries()).sort((a, b) => b[1].total - a[1].total);
      const columns = ['Cidade / UF', 'Total de Alunos', 'Em Andamento', 'Aprovados', 'Cat. A', 'Cat. B'];
      const rows = sorted.map(([city, g]) => [
        city,
        String(g.total),
        String(g.ativos),
        String(g.aprovados),
        String(g.catA),
        String(g.catB),
      ]);
      return {
        id: reportId,
        title: 'Registro de Alunos por Cidade Atendida',
        subtitle: 'Concentração geográfica de alunos ativos, aprovados e categorias atendidas.',
        kpis: [
          { label: 'Cidades Atendidas', value: String(sorted.length), tone: 'blue' },
          { label: 'Total de Alunos', value: String(filteredStudents.length), tone: 'emerald' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'PENDING_LESSONS_BALANCE': {
      const pendingStudents = data.students
        .filter((s) => s.totalAulasContratadas > s.aulasCumpridas && s.statusAluno !== 'APROVADO_EXAME')
        .filter((s) => matchesSearch([s.nome, s.categoriaCnh, s.cidade], filters.searchQuery));
      const totalRemaining = pendingStudents.reduce(
        (acc, s) => acc + Math.max(0, s.totalAulasContratadas - s.aulasCumpridas),
        0
      );
      const columns = ['Aluno', 'CNH', 'Contratadas', 'Cumpridas', 'Saldo a Cumprir', 'Status'];
      const rows = pendingStudents
        .slice()
        .sort((a, b) => (b.totalAulasContratadas - b.aulasCumpridas) - (a.totalAulasContratadas - a.aulasCumpridas))
        .map((s) => [
          s.nome,
          s.categoriaCnh,
          String(s.totalAulasContratadas),
          String(s.aulasCumpridas),
          String(Math.max(0, s.totalAulasContratadas - s.aulasCumpridas)),
          formatStudentStageBadge(s).label,
        ]);
      return {
        id: reportId,
        title: 'Saldo de Aulas a Cumprir (Passivo Operacional)',
        subtitle: 'Quantidade de aulas já contratadas que ainda precisam ser agendadas/ministradas.',
        kpis: [
          { label: 'Alunos com Saldo', value: String(pendingStudents.length), tone: 'blue' },
          { label: 'Aulas Pendentes de Entrega', value: String(totalRemaining), tone: 'amber' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'SCHEDULE_PRODUCTIVITY': {
      const filteredLessons = data.lessons.filter(
        (l) =>
          inDateRange(l.data, filters.startDate, filters.endDate) &&
          matchesSearch([studentMap.get(l.alunoId)?.nome, l.topico, l.status], filters.searchQuery)
      );
      const filteredSlots = data.slots.filter((sl) => inDateRange(sl.data, filters.startDate, filters.endDate) && !sl.bloqueado);
      const realizadas = filteredLessons.filter((l) => l.status === 'CONCLUIDA').length;
      const faltas = filteredLessons.filter((l) => l.status === 'FALTA').length;
      const canceladas = filteredLessons.filter((l) => l.status === 'CANCELADA').length;
      const agendadas = filteredLessons.filter((l) => l.status === 'AGENDADA').length;
      const ocupacao = filteredSlots.length > 0 ? Math.min(100, Math.round((filteredLessons.length / filteredSlots.length) * 100)) : 0;

      const columns = ['Data', 'Horário', 'Aluno', 'Tópico', 'Status'];
      const rows = filteredLessons
        .slice()
        .sort((a, b) => `${b.data} ${b.horaInicio}`.localeCompare(`${a.data} ${a.horaInicio}`))
        .map((l) => [
          formatDateBR(l.data),
          `${l.horaInicio}–${l.horaFim}`,
          studentMap.get(l.alunoId)?.nome || 'Aluno',
          l.topico,
          l.status,
        ]);
      return {
        id: reportId,
        title: 'Produtividade da Agenda (Realizadas × Faltas × Ocupação)',
        subtitle: 'Aproveitamento dos horários liberados e índice de faltas/cancelamentos.',
        kpis: [
          { label: 'Realizadas', value: String(realizadas), tone: 'emerald' },
          { label: 'Agendadas', value: String(agendadas), tone: 'blue' },
          { label: 'Faltas / Canceladas', value: `${faltas} / ${canceladas}`, tone: 'rose' },
          { label: 'Taxa de Ocupação', value: `${ocupacao}%`, tone: 'amber' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'GPS_CHECKINS_MILEAGE': {
      const filtered = data.checkins.filter(
        (c) =>
          inDateRange(c.dataAgendamento, filters.startDate, filters.endDate) &&
          matchesSearch([c.alunoNome, c.topicoAula, c.status], filters.searchQuery)
      );
      const totalKm = filtered.reduce((acc, c) => acc + (c.distanciaKm || 0), 0);
      const totalMin = Math.round(filtered.reduce((acc, c) => acc + (c.tempoTotalSegundos || 0), 0) / 60);
      const columns = ['Data', 'Horário', 'Aluno', 'Veículo', 'Distância (km)', 'Duração (min)', 'Status'];
      const rows = filtered
        .slice()
        .sort((a, b) => b.checkinEm.localeCompare(a.checkinEm))
        .map((c) => {
          const v = c.veiculoId ? vehicleMap.get(c.veiculoId) : undefined;
          return [
            formatDateBR(c.dataAgendamento),
            `${c.horaInicioAgendamento}–${c.horaFimAgendamento}`,
            c.alunoNome,
            v ? `${v.modelo} (${v.placa})` : '—',
            (c.distanciaKm || 0).toFixed(2),
            String(Math.round((c.tempoTotalSegundos || 0) / 60)),
            c.status,
          ];
        });
      return {
        id: reportId,
        title: 'Check-ins GPS & Quilometragem por Rota',
        subtitle: 'Auditoria de rotas reais registradas via GPS com tempo e distância percorrida.',
        kpis: [
          { label: 'Check-ins GPS', value: String(filtered.length), tone: 'blue' },
          { label: 'Distância Total', value: `${totalKm.toFixed(1)} km`, tone: 'emerald' },
          { label: 'Tempo Total', value: `${totalMin} min`, tone: 'slate' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'PACKAGES_AVULSAS_SALES': {
      const pkgById = new Map(data.packages.map((p) => [p.id, p]));
      const grouped = new Map<string, { tipo: string; qtd: number; aulas: number; receitaCentavos: number; locacaoCentavos: number }>();
      for (const s of data.students) {
        const contratos = s.contratosPacotes || [];
        if (contratos.length === 0 && s.pacoteId) {
          const pkg = pkgById.get(s.pacoteId);
          const key = pkg?.nome || 'Pacote Contratado';
          const cur = grouped.get(key) || { tipo: 'PACOTE', qtd: 0, aulas: 0, receitaCentavos: 0, locacaoCentavos: 0 };
          cur.qtd += 1;
          cur.aulas += s.totalAulasContratadas;
          grouped.set(key, cur);
        }
        for (const c of contratos) {
          if (!inDateRange(c.dataContratacao, filters.startDate, filters.endDate)) continue;
          if (!matchesSearch([c.nome, c.tipo, s.nome], filters.searchQuery)) continue;
          const key = c.nome || (c.tipo === 'AULA_AVULSA' ? 'Aulas Avulsas' : 'Pacote');
          const cur = grouped.get(key) || {
            tipo: c.tipo === 'AULA_AVULSA' ? 'AULA AVULSA' : 'PACOTE',
            qtd: 0,
            aulas: 0,
            receitaCentavos: 0,
            locacaoCentavos: 0,
          };
          cur.qtd += 1;
          cur.aulas += c.quantidadeAulas || 0;
          cur.receitaCentavos += c.valorCentavos || 0;
          cur.locacaoCentavos += c.valorLocacaoExameCentavos || 0;
          grouped.set(key, cur);
        }
      }
      const list = Array.from(grouped.entries()).sort((a, b) => b[1].receitaCentavos - a[1].receitaCentavos);
      const totalRev = list.reduce((acc, [, g]) => acc + g.receitaCentavos, 0);
      const totalLoc = list.reduce((acc, [, g]) => acc + g.locacaoCentavos, 0);
      const columns = ['Pacote / Contratação', 'Tipo', 'Vendas', 'Aulas Contratadas', 'Locação Exame', 'Receita Total'];
      const rows = list.map(([name, g]) => [
        name,
        g.tipo,
        String(g.qtd),
        String(g.aulas),
        formatCurrencyBRL(g.locacaoCentavos),
        formatCurrencyBRL(g.receitaCentavos),
      ]);
      return {
        id: reportId,
        title: 'Vendas por Pacote vs. Aulas Avulsas & Locação',
        subtitle: 'Ranking comercial de contratação de pacotes e serviços avulsos.',
        kpis: [
          { label: 'Produtos Vendidos', value: String(list.length), tone: 'blue' },
          { label: 'Receita Contratada', value: formatCurrencyBRL(totalRev), tone: 'emerald' },
          { label: 'Receita Locação Exame', value: formatCurrencyBRL(totalLoc), tone: 'amber' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'CASHFLOW_FORECAST': {
      const horizons = [
        { label: 'Vencido / Imediato', min: -9999, max: 0 },
        { label: 'Próximos 30 dias', min: 1, max: 30 },
        { label: '31 a 60 dias', min: 31, max: 60 },
        { label: '61 a 90 dias', min: 61, max: 90 },
      ];
      const openRecs = data.accounts.filter((a) => a.status !== 'PAGO' && a.status !== 'CANCELADO' && a.saldoDevedorCentavos > 0);
      const openExps = data.expenses.filter((e) => e.status === 'PENDENTE');
      let totalIn = 0;
      let totalOut = 0;
      const columns = ['Horizonte', 'Entradas Previstas (Receber)', 'Saídas Previstas (Despesas)', 'Saldo Projetado'];
      const rows = horizons.map((h) => {
        const recSum = openRecs
          .filter((a) => {
            const d = daysBetween(todayIso, a.dataVencimento);
            return d >= h.min && d <= h.max;
          })
          .reduce((acc, a) => acc + a.saldoDevedorCentavos, 0);
        const expSum = openExps
          .filter((e) => {
            const d = daysBetween(todayIso, e.dataVencimento);
            return d >= h.min && d <= h.max;
          })
          .reduce((acc, e) => acc + e.valorCentavos, 0);
        totalIn += recSum;
        totalOut += expSum;
        return [h.label, formatCurrencyBRL(recSum), formatCurrencyBRL(expSum), formatCurrencyBRL(recSum - expSum)];
      });
      return {
        id: reportId,
        title: 'Previsão de Fluxo de Caixa (30 / 60 / 90 dias)',
        subtitle: 'Projeção de recebíveis em aberto versus despesas pendentes por janela de vencimento.',
        kpis: [
          { label: 'Entradas Previstas', value: formatCurrencyBRL(totalIn), tone: 'emerald' },
          { label: 'Saídas Previstas', value: formatCurrencyBRL(totalOut), tone: 'rose' },
          { label: 'Saldo Projetado', value: formatCurrencyBRL(totalIn - totalOut), tone: totalIn >= totalOut ? 'blue' : 'amber' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }

    case 'NFSE_COMPETENCIA': {
      const notes = (data.nfseNotes || []).filter(
        (n) =>
          inDateRange(n.competencia, filters.startDate, filters.endDate) &&
          matchesSearch([n.tomadorNome, n.numeroNfse, n.status, n.origemEmissao], filters.searchQuery)
      );
      const totalOficialAutorizado = notes
        .filter((n) => n.status === 'AUTORIZADA' && n.origemEmissao === 'PROVEDOR_SEFIN')
        .reduce((acc, n) => acc + Math.round((n.valorServicos || 0) * 100), 0);
      const totalSimuladoMock = notes
        .filter((n) => n.status === 'SIMULADA' || n.origemEmissao === 'MOCK_LOCAL')
        .reduce((acc, n) => acc + Math.round((n.valorServicos || 0) * 100), 0);
      const totalPendente = notes
        .filter((n) => n.status === 'PENDENTE_VALIDACAO')
        .reduce((acc, n) => acc + Math.round((n.valorServicos || 0) * 100), 0);
      const columns = ['Competência', 'Nº NFS-e', 'Origem', 'Ambiente', 'Tomador', 'Valor Serviços', 'Status'];
      const rows = notes.map((n) => [
        formatDateBR(n.competencia),
        n.numeroNfse || String(n.numeroDps),
        n.origemEmissao,
        n.ambiente,
        n.tomadorNome,
        formatCurrencyBRL(Math.round((n.valorServicos || 0) * 100)),
        n.status,
      ]);
      return {
        id: reportId,
        title: 'Resumo de NFS-e por Competência (/contabil)',
        subtitle: 'Segrega estritamente NFS-e oficial autorizada (SEFIN) de notas simuladas (MOCK_LOCAL) ou pendentes de validação.',
        kpis: [
          { label: 'Total Oficial Autorizado', value: formatCurrencyBRL(totalOficialAutorizado), tone: 'emerald' },
          { label: 'Simulado (MOCK_LOCAL)', value: formatCurrencyBRL(totalSimuladoMock), tone: 'amber' },
          { label: 'Pendente Validação', value: formatCurrencyBRL(totalPendente), tone: 'slate' },
        ],
        columns,
        rows,
        csvContent: buildCsv(columns, rows),
      };
    }
  }
}
