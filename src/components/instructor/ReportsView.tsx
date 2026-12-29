import React, { useMemo, useState } from 'react';
import {
  FileText,
  Printer,
  Download,
  Award,
  TrendingUp,
  DollarSign,
  Users,
  CheckCircle2,
  Calendar,
  Car,
  FileCheck,
  HelpCircle,
  UserCheck,
  Check,
  GraduationCap,
  History,
  ArrowRightLeft,
  Package,
  Filter,
  Search
} from 'lucide-react';
import { db } from '../../lib/storage';
import { formatCurrencyBRL, formatDateBR } from '../../lib/validation';
import { formatStudentStageBadge } from '../../lib/studentStatus';
import {
  ManagementReportId,
  REPORT_CATALOG,
  ReportCategory,
  buildManagementReport,
  paginateReportRows,
} from '../../lib/managementReports';
import { listInstructorNotes } from '../../accounting/accountingStore';
import { canAccessModule } from '../../lib/saasPlans';
import { Organization, User, Student } from '../../types';

interface ReportsViewProps {
  currentOrg: Organization;
  currentUser: User;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ currentOrg, currentUser }) => {
  const orgId = currentOrg.id;
  const [reportType, setReportType] = useState<ManagementReportId>('PERFORMANCE');
  const [categoryFilter, setCategoryFilter] = useState<'TODOS' | ReportCategory>('TODOS');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('TODAS');
  const [vehicleFilter, setVehicleFilter] = useState('TODOS');
  const [statusFilter, setStatusFilter] = useState('TODOS');
  const [page, setPage] = useState(1);

  const students = db.getStudents(orgId);
  const sortedStudents = useMemo(
    () => students.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [students]
  );
  const lessons = db.getLessons(orgId);
  const slots = db.getSlots(orgId);
  const accounts = db.getAccountsReceivable(orgId);
  const payments = db.getPayments(orgId);
  const expenses = db.getExpenses(orgId);
  const vehicles = db.getVehicles(orgId);
  const checkins = db.getLessonCheckins(orgId);
  const packages = db.getPackages(orgId);
  const canAccessAccounting =
    currentUser.papel === 'SUPER_ADMIN' ||
    canAccessModule(currentOrg, 'ACCOUNTING_NFSE', currentUser);

  const nfseNotes = useMemo(
    () =>
      canAccessAccounting
        ? listInstructorNotes({
            userId: currentUser.id,
            organizationId: orgId,
            role: currentUser.papel === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'INSTRUCTOR',
          })
        : [],
    [canAccessAccounting, currentUser.id, currentUser.papel, orgId]
  );

  // Selected student for individual report
  const [selectedStudentId, setSelectedStudentId] = useState<string>(sortedStudents[0]?.id || '');
  const selectedStudent = sortedStudents.find((s) => s.id === selectedStudentId) || sortedStudents[0];

  const isLegacyReport =
    reportType === 'PERFORMANCE' || reportType === 'BILLING' || reportType === 'STUDENT_CARD';

  const managementDataset = useMemo(() => {
    if (isLegacyReport) return null;
    return buildManagementReport(
      reportType,
      {
        students,
        lessons,
        slots,
        accounts,
        payments,
        expenses,
        vehicles,
        checkins,
        packages,
        nfseNotes,
      },
      {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        cityFilter,
        vehicleId: vehicleFilter,
        statusFilter,
        searchQuery,
      }
    );
  }, [
    isLegacyReport,
    reportType,
    students,
    lessons,
    slots,
    accounts,
    payments,
    expenses,
    vehicles,
    checkins,
    packages,
    nfseNotes,
    startDate,
    endDate,
    cityFilter,
    vehicleFilter,
    statusFilter,
    searchQuery,
  ]);

  const paginatedRows = useMemo(() => {
    if (!managementDataset) return null;
    return paginateReportRows(managementDataset.rows, page, 15);
  }, [managementDataset, page]);

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      set.add(s.cidade ? `${s.cidade}${s.estado ? ` / ${s.estado}` : ''}` : 'Não informada');
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [students]);

  const filteredCatalog = useMemo(() => {
    const base = canAccessAccounting
      ? REPORT_CATALOG
      : REPORT_CATALOG.filter((item) => item.id !== 'NFSE_COMPETENCIA');
    return categoryFilter === 'TODOS'
      ? base
      : base.filter((item) => item.category === categoryFilter);
  }, [canAccessAccounting, categoryFilter]);

  // Financial aggregates
  const totalRecebidoCentavos = payments.reduce((acc, p) => acc + p.valorCentavos, 0);
  const totalTaxasCartaoCentavos = payments.reduce((acc, p) => acc + (p.taxaCentavos || 0), 0);
  const receitaLiquidaCentavos = totalRecebidoCentavos - totalTaxasCartaoCentavos;

  const totalDespesasCentavos = expenses
    .filter((e) => e.status === 'PAGA')
    .reduce((acc, e) => acc + e.valorCentavos, 0);
  const saldoLiquidoCentavos = receitaLiquidaCentavos - totalDespesasCentavos;

  // Student metrics
  const totalAulasCumpridas = students.reduce((acc, s) => acc + s.aulasCumpridas, 0);
  const alunosAptosExame = students.filter((s) => s.aulasCumpridas >= 18);

  // Trigger browser print dialog for PDF export
  const handleExportPDF = () => {
    window.print();
  };

  const handleExportCSV = () => {
    let csvContent = '';

    if (reportType === 'PERFORMANCE') {
      csvContent = 'Nome;CPF;Idade;Categoria;Aulas Cumpridas;Total Aulas;Media Habilidades;Status do Aluno;Matricula\n';
      students.forEach((s) => {
        const skillsVals = Object.values(s.habilidades);
        const avg = (skillsVals.reduce((a, b) => a + b, 0) / skillsVals.length).toFixed(1);
        const badge = formatStudentStageBadge(s);
        csvContent += `${s.nome};${s.cpfMascarado};${s.idade};${s.categoriaCnh};${s.aulasCumpridas};${s.totalAulasContratadas};${avg};${badge.label};${badge.enrollmentLabel}\n`;
      });
    } else if (reportType === 'BILLING') {
      csvContent = 'Data;Tipo;Descricao;Valor (R$);Metodo/Categoria;Status\n';
      payments.forEach((p) => {
        csvContent += `${p.dataPagamento};Receita;Recebimento de Mensalidade;${(p.valorCentavos / 100).toFixed(2)};${p.metodo};PAGO\n`;
      });
      expenses.forEach((e) => {
        csvContent += `${e.dataVencimento};Despesa;${e.descricao};${(e.valorCentavos / 100).toFixed(2)};${e.categoria};${e.status}\n`;
      });
    } else if (reportType === 'STUDENT_CARD' && selectedStudent) {
      csvContent = 'Aluno;Competencia;Nota (0 a 10)\n';
      Object.entries(selectedStudent.habilidades).forEach(([key, val]) => {
        csvContent += `${selectedStudent.nome};${key};${val}\n`;
      });
    } else if (managementDataset) {
      csvContent = managementDataset.csvContent;
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `relatorio_${reportType.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Header (Hidden during PDF print) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-blue-600" />
            Exportação de Relatórios Oficiais em PDF
          </h1>
          <p className="text-xs text-slate-500">
            Gere relatórios formatados para PDF com diagramação A4, dados do CFC, demonstrativos e assinaturas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar CSV / Excel
          </button>
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer touch-target"
            title="Abrir diálogo de impressão e salvar como PDF"
          >
            <Printer className="w-4 h-4" />
            <span>Exportar / Salvar como PDF</span>
          </button>
        </div>
      </div>

      {/* PDF Export Helper Callout (Hidden during PDF print) */}
      <div className="no-print p-3.5 bg-blue-50/80 border border-blue-200 rounded-2xl flex items-start gap-3 text-xs text-slate-700 shadow-xs">
        <HelpCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-bold text-blue-950">
            Dica para salvar em PDF no computador ou celular:
          </p>
          <p className="text-slate-600 text-xs leading-relaxed">
            Ao clicar no botão <strong>"Exportar / Salvar como PDF"</strong>, a janela de impressão abrirá. No campo <em>"Destino"</em> ou <em>"Impressora"</em>, selecione <strong>"Salvar como PDF"</strong> (ou <em>"Save as PDF"</em>). O documento já está configurado com folha A4, margens ideais, remoção de menus desnecessários e bloco de autenticação.
          </p>
        </div>
      </div>

      {/* Report Switcher & Management Hub (Hidden during PDF print) */}
      <div className="no-print space-y-3 p-3 bg-slate-100 border border-slate-200 rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'TODOS', label: 'Todos (15)' },
                { id: 'FINANCEIRO', label: 'Financeiro' },
                { id: 'PEDAGOGICO', label: 'Pedagógico' },
                { id: 'OPERACIONAL', label: 'Operacional' },
                { id: 'FISCAL', label: 'Fiscal / NFS-e' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  categoryFilter === cat.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              aria-label="Selecionar tipo de relatório"
              value={reportType}
              onChange={(e) => {
                setReportType(e.target.value as ManagementReportId);
                setPage(1);
                setStatusFilter('TODOS');
              }}
              className="text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-xl px-3 py-2 w-full sm:w-80 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {filteredCatalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>

            {reportType === 'STUDENT_CARD' && (
              <select
                aria-label="Selecionar aluno"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-xl px-3 py-2 w-full sm:w-64 focus:outline-none"
              >
                {sortedStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome} (CNH {s.categoriaCnh})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Quick tabs for the 3 core reports */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {filteredCatalog.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setReportType(item.id);
                setPage(1);
                setStatusFilter('TODOS');
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                reportType === item.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
              }`}
            >
              {item.shortTitle}
            </button>
          ))}
        </div>

        {/* Filters bar for the 12 management reports */}
        {!isLegacyReport && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 pt-2 border-t border-slate-200 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar aluno, descrição..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-2.5 py-1.5"
              />
            </div>
            <input
              type="date"
              aria-label="Data inicial"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
            />
            <input
              type="date"
              aria-label="Data final"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
            />
            {reportType === 'STUDENTS_BY_CITY' ? (
              <select
                aria-label="Filtrar cidade"
                value={cityFilter}
                onChange={(e) => {
                  setCityFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="TODAS">Todas as cidades</option>
                {availableCities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            ) : reportType === 'VEHICLE_COSTS' ? (
              <select
                aria-label="Filtrar veículo"
                value={vehicleFilter}
                onChange={(e) => {
                  setVehicleFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="TODOS">Todos os veículos</option>
                {vehicles
                  .slice()
                  .sort((a, b) => a.modelo.localeCompare(b.modelo, 'pt-BR'))
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.modelo} ({v.placa})
                    </option>
                  ))}
              </select>
            ) : (
              <div className="flex items-center gap-1.5 text-slate-500 px-2">
                <Filter className="w-3.5 h-3.5" />
                <span>{managementDataset?.rows.length ?? 0} registro(s)</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setSearchQuery('');
                setCityFilter('TODAS');
                setVehicleFilter('TODOS');
                setStatusFilter('TODOS');
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 cursor-pointer"
            >
              Limpar Filtros
            </button>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* OFFICIAL REPORT DOCUMENT (PRINTABLE & EXPORTABLE TO PDF VIA CSS PRINT)  */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-10 shadow-xs space-y-6 print:p-0 print:border-none print:shadow-none">
        {/* Document Official Header */}
        <div className="border-b-2 border-slate-900 pb-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold print-border shrink-0">
                <Car className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 uppercase tracking-tight">
                  {currentOrg.nome}
                </h2>
                <p className="text-xs text-slate-600 font-medium">
                  {currentOrg.tipo === 'AUTOESCOLA_CFC' ? 'Centro de Formação de Condutores Credenciado' : 'Instrutoria Autônoma Credenciada Detran'} · CNPJ/CPF: {currentOrg.cnpjCpf}
                </p>
                <p className="text-xs text-slate-500">
                  {currentOrg.cidade} - {currentOrg.estado} · Tel: {currentOrg.telefone} · E-mail: {currentOrg.email}
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right text-xs text-slate-600 space-y-0.5 border-t sm:border-t-0 pt-2 sm:pt-0 w-full sm:w-auto">
              <span className="inline-block px-2 py-0.5 rounded bg-slate-100 font-mono text-xs font-bold border border-slate-300">
                VIA OFICIAL · PDF
              </span>
              <p className="font-semibold text-slate-900 mt-1">Data: {new Date().toLocaleDateString('pt-BR')}</p>
              <p className="text-xs text-slate-500 font-mono">Autenticação: AGD-DOC-{orgId.slice(-6).toUpperCase()}</p>
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* REPORT 1: DESEMPENHO GERAL DOS ALUNOS                         */}
        {/* ------------------------------------------------------------- */}
        {reportType === 'PERFORMANCE' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-wide">
                  Relatório Pedagógico Geral de Alunos & Carga Horária Detran
                </h3>
                <p className="text-xs text-slate-600">
                  Controle das 20 aulas práticas mínimas exigidas pelo CTB/Contran e médias nas 8 competências veiculares.
                </p>
              </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:gap-2">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 print-card">
                <span className="text-xs text-slate-600 font-semibold block">Total de Alunos</span>
                <p className="text-xl font-black text-slate-900 font-mono mt-0.5">{students.length}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 print-card">
                <span className="text-xs text-slate-600 font-semibold block">Aulas Cumpridas</span>
                <p className="text-xl font-black text-slate-900 font-mono mt-0.5">{totalAulasCumpridas}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 print-card">
                <span className="text-xs text-slate-600 font-semibold block">Aptos p/ Prova Prática</span>
                <p className="text-xl font-black text-emerald-800 font-mono mt-0.5">{alunosAptosExame.length}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 print-card">
                <span className="text-xs text-slate-600 font-semibold block">Taxa de Prontidão</span>
                <p className="text-xl font-black text-blue-900 font-mono mt-0.5">
                  {students.length > 0 ? Math.round((alunosAptosExame.length / students.length) * 100) : 0}%
                </p>
              </div>
            </div>

            {/* Table of Students */}
            <div className="border border-slate-300 rounded-xl overflow-x-auto print:overflow-visible print-break-inside shadow-2xs">
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead className="bg-slate-100 text-slate-900 font-bold border-b border-slate-300 uppercase text-xs font-bold text-slate-700">
                  <tr>
                    <th className="py-2.5 px-3">Nome do Aluno</th>
                    <th className="py-2.5 px-3">CPF</th>
                    <th className="py-2.5 px-3">Idade</th>
                    <th className="py-2.5 px-3">CNH</th>
                    <th className="py-2.5 px-3">Carga Horária</th>
                    <th className="py-2.5 px-3 text-center">Baliza</th>
                    <th className="py-2.5 px-3 text-center">Rampa</th>
                    <th className="py-2.5 px-3 text-center">Trânsito</th>
                    <th className="py-2.5 px-3 text-center">Simulado</th>
                    <th className="py-2.5 px-3 text-right">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{s.nome}</td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">{s.cpfMascarado}</td>
                      <td className="py-2.5 px-3">{s.idade} anos</td>
                      <td className="py-2.5 px-3 font-bold text-blue-900">Cat. {s.categoriaCnh}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold">
                        {s.aulasCumpridas} / {s.totalAulasContratadas} aulas
                      </td>
                      <td className="py-2.5 px-3 font-mono text-center font-medium">{s.habilidades.baliza.toFixed(1)}</td>
                      <td className="py-2.5 px-3 font-mono text-center font-medium">{s.habilidades.controleEmbreagem.toFixed(1)}</td>
                      <td className="py-2.5 px-3 font-mono text-center font-medium">{s.habilidades.transitoPesado.toFixed(1)}</td>
                      <td className="py-2.5 px-3 font-mono text-center font-bold text-blue-900">{s.habilidades.simuladoExame.toFixed(1)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">
                        {s.aulasCumpridas >= 18 ? (
                          <span className="text-emerald-800">✓ Apto p/ Exame</span>
                        ) : (
                          <span className="text-slate-600">Em Formação</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* REPORT 2: FATURAMENTO & DRE CONTÁBIL                          */}
        {/* ------------------------------------------------------------- */}
        {reportType === 'BILLING' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-wide">
                Demonstrativo Contábil de Resultado (DRE) & Faturamento Gerencial
              </h3>
              <p className="text-xs text-slate-600">
                Relatório consolidado de receitas com pacotes de aulas, deduções de taxas, custos operacionais e margem líquida.
              </p>
            </div>

            {/* DRE Structured Financial Statement */}
            <div className="border border-slate-300 rounded-xl p-5 bg-slate-50/50 print-card space-y-3 text-xs sm:text-sm">
              <div className="flex justify-between items-center py-1.5 border-b border-slate-300 font-bold text-slate-900">
                <span>(+) RECEITA BRUTA OPERACIONAL (MENSALIDADES E PACOTES)</span>
                <span className="font-mono text-emerald-800 text-base">{formatCurrencyBRL(totalRecebidoCentavos)}</span>
              </div>

              <div className="flex justify-between items-center py-1 text-slate-700 pl-4">
                <span>(-) Deduções de Intermediação & Taxas de Cartão de Crédito</span>
                <span className="font-mono text-red-700">({formatCurrencyBRL(totalTaxasCartaoCentavos)})</span>
              </div>

              <div className="flex justify-between items-center py-1.5 border-y border-slate-300 font-extrabold text-slate-900 bg-white px-3 rounded-lg print-border">
                <span>(=) RECEITA OPERACIONAL LÍQUIDA</span>
                <span className="font-mono text-base">{formatCurrencyBRL(receitaLiquidaCentavos)}</span>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between items-center font-bold text-slate-900">
                  <span>(-) DESPESAS OPERACIONAIS TOTAIS (PAGAS)</span>
                  <span className="font-mono text-amber-900">({formatCurrencyBRL(totalDespesasCentavos)})</span>
                </div>
                <div className="pl-4 space-y-1 text-slate-600 text-xs">
                  <div className="flex justify-between">
                    <span>Combustível e Lubrificantes</span>
                    <span className="font-mono">
                      {formatCurrencyBRL(expenses.filter((e) => e.categoria === 'COMBUSTIVEL').reduce((a, b) => a + b.valorCentavos, 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Manutenção Corretiva e Preventiva dos Veículos</span>
                    <span className="font-mono">
                      {formatCurrencyBRL(expenses.filter((e) => e.categoria === 'MANUTENCAO_VEICULO').reduce((a, b) => a + b.valorCentavos, 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Taxas e Credenciamento Detran / CFC</span>
                    <span className="font-mono">
                      {formatCurrencyBRL(expenses.filter((e) => e.categoria === 'TAXAS_DETRAN').reduce((a, b) => a + b.valorCentavos, 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Seguro da Frota de Instrução</span>
                    <span className="font-mono">
                      {formatCurrencyBRL(expenses.filter((e) => e.categoria === 'SEGURO').reduce((a, b) => a + b.valorCentavos, 0))}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center py-3 border-t-2 border-slate-900 font-black text-slate-950 text-base bg-white px-3 rounded-lg print-border">
                <span>(=) RESULTADO LÍQUIDO DO PERÍODO (LUCRO OPERACIONAL)</span>
                <span className="font-mono text-lg text-emerald-800">{formatCurrencyBRL(saldoLiquidoCentavos)}</span>
              </div>
            </div>

            {/* Receipts Audit Table */}
            <div className="space-y-2 print-break-inside">
              <h4 className="font-bold text-slate-900 text-xs uppercase">Recebimentos no Período</h4>
              <div className="border border-slate-300 rounded-xl overflow-x-auto print:overflow-visible shadow-2xs">
                <table className="w-full text-left text-xs min-w-[550px]">
                  <thead className="bg-slate-100 text-slate-900 font-bold border-b border-slate-300 uppercase text-xs font-bold text-slate-700">
                    <tr>
                      <th className="py-2 px-3">Data</th>
                      <th className="py-2 px-3">Aluno</th>
                      <th className="py-2 px-3">Forma de Pagamento</th>
                      <th className="py-2 px-3">Comprovante</th>
                      <th className="py-2 px-3 text-right">Valor Recebido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {payments.map((p) => {
                      const student = students.find((s) => s.id === p.alunoId);
                      return (
                        <tr key={p.id}>
                          <td className="py-2 px-3 font-mono text-xs">{formatDateBR(p.dataPagamento)}</td>
                          <td className="py-2 px-3 font-bold text-slate-900">{student?.nome}</td>
                          <td className="py-2 px-3">{p.metodo} {p.parcelas ? `(${p.parcelas}x)` : ''}</td>
                          <td className="py-2 px-3 font-mono text-slate-600 text-xs">{p.comprovanteNumero || 'AUT-PIX'}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">{formatCurrencyBRL(p.valorCentavos)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* REPORT 3: BOLETIM INDIVIDUAL DO ALUNO (FICHA OFICIAL DETRAN)  */}
        {/* ------------------------------------------------------------- */}
        {reportType === 'STUDENT_CARD' && selectedStudent && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-wide">
                  Boletim Pedagógico Individual de Direção Veicular
                </h3>
                <p className="text-xs text-slate-600">
                  Ficha oficial de aptidão prática e avaliação de competências do aluno para exame Detran.
                </p>
              </div>
            </div>

            {/* Student Dossier Header */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border border-slate-300 rounded-xl p-4 bg-slate-50 print-card text-xs">
              <div>
                <span className="text-slate-500 font-semibold block">Nome Completo:</span>
                <span className="font-bold text-slate-900 text-sm break-words">{selectedStudent.nome}</span>
              </div>
              <div>
                <span className="text-slate-500 font-semibold block">CPF (Mascarado):</span>
                <span className="font-mono font-semibold text-slate-900">{selectedStudent.cpfMascarado}</span>
              </div>
              <div>
                <span className="text-slate-500 font-semibold block">Idade / Nasc.:</span>
                <span className="font-semibold text-slate-900">{selectedStudent.idade} anos ({formatDateBR(selectedStudent.dataNascimento)})</span>
              </div>
              <div>
                <span className="text-slate-500 font-semibold block">Categoria Pretendida:</span>
                <span className="font-bold text-blue-900 text-sm">CNH Categoria {selectedStudent.categoriaCnh}</span>
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                <span className="text-slate-500 font-semibold block">Instrutor Responsável Homologado:</span>
                <span className="font-bold text-slate-900">
                  {db.getUsers(orgId).find((u) => u.id === selectedStudent.instrutorId)?.nome || 'Carlos Eduardo Mendes'}
                </span>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                <span className="text-slate-500 font-semibold block">Pacote Contratado:</span>
                <span className="font-bold text-blue-900 flex items-center gap-1 flex-wrap">
                  <Package className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  <span>{selectedStudent.pacoteNome || 'Pacote Completo CNH B (20 Aulas Práticas)'}</span>
                </span>
              </div>
            </div>

            {/* Hours progression */}
            <div className="p-4 border border-slate-300 rounded-xl bg-white print-card space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs font-bold text-slate-900 gap-1">
                <span>Carga Horária Obrigatória Prática:</span>
                <span className="font-mono">{selectedStudent.aulasCumpridas} de {selectedStudent.totalAulasContratadas} aulas concluídas</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-blue-600 h-3 rounded-full print-border"
                  style={{ width: `${Math.min(100, (selectedStudent.aulasCumpridas / selectedStudent.totalAulasContratadas) * 100)}%` }}
                />
              </div>
            </div>

            {/* 8 Practical Competencies */}
            <div className="space-y-2 print-break-inside">
              <h4 className="font-bold text-slate-900 text-xs uppercase">
                Avaliação Detalhada das 8 Competências Práticas (Critérios Oficiais Detran)
              </h4>
              <div className="border border-slate-300 rounded-xl overflow-x-auto print:overflow-visible shadow-2xs">
                <table className="w-full text-left text-xs min-w-[500px]">
                  <thead className="bg-slate-100 text-slate-900 font-bold border-b border-slate-300 uppercase text-xs font-bold text-slate-700">
                    <tr>
                      <th className="py-2.5 px-3">Competência Avaliada</th>
                      <th className="py-2.5 px-3 text-center">Nota (0 a 10)</th>
                      <th className="py-2.5 px-3">Conceito Pedagógico</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {[
                      { key: 'baliza', label: '1. Baliza / Estacionamento entre Balizadores', score: selectedStudent.habilidades.baliza },
                      { key: 'controleEmbreagem', label: '2. Controle de Embreagem & Rampa em Aclive', score: selectedStudent.habilidades.controleEmbreagem },
                      { key: 'transitoPesado', label: '3. Trânsito Pesado & Fluidez na Via', score: selectedStudent.habilidades.transitoPesado },
                      { key: 'conversoesCruzamentos', label: '4. Conversões, Cruzamentos e Rotatórias', score: selectedStudent.habilidades.conversoesCruzamentos },
                      { key: 'rodoviaVelocidade', label: '5. Rodovia / Troca de Marchas e Velocidade', score: selectedStudent.habilidades.rodoviaVelocidade },
                      { key: 'sinalizacaoPreferencia', label: '6. Sinalização, Retrovisores e Preferências', score: selectedStudent.habilidades.sinalizacaoPreferencia },
                      { key: 'posturaDefensiva', label: '7. Postura ao Volante e Direção Defensiva', score: selectedStudent.habilidades.posturaDefensiva },
                      { key: 'simuladoExame', label: '8. Simulado de Exame Prático Oficial Detran', score: selectedStudent.habilidades.simuladoExame }
                    ].map((comp) => (
                      <tr key={comp.key}>
                        <td className="py-2 px-3 font-semibold text-slate-900">{comp.label}</td>
                        <td className="py-2 px-3 font-mono font-bold text-center text-sm">{comp.score.toFixed(1)}</td>
                        <td className="py-2 px-3 font-medium">
                          {comp.score >= 8.5 ? (
                            <span className="text-emerald-800">Excelente / Domínio Completo</span>
                          ) : comp.score >= 7.0 ? (
                            <span className="text-blue-800">Bom / Aprovado</span>
                          ) : (
                            <span className="text-amber-800">Necessita Prática Adicional</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Instructor Notes */}
            {selectedStudent.observacoesInstrutor && (
              <div className="p-3.5 border border-slate-300 rounded-xl bg-slate-50 print-card space-y-1 text-xs">
                <span className="font-bold text-slate-900 block uppercase tracking-wider text-xs">
                  Parecer Técnico e Observações do Instrutor de Trânsito:
                </span>
                <p className="text-slate-800 italic leading-relaxed">
                  "{selectedStudent.observacoesInstrutor}"
                </p>
              </div>
            )}

            {/* Transfer History Audit Log Table */}
            <div className="space-y-2 print-break-inside">
              <h4 className="font-bold text-slate-900 text-xs uppercase flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-blue-700" />
                Histórico Oficial de Transferências de Instrutor (Rastreabilidade & Auditoria)
              </h4>
              {selectedStudent.historicoTransferencias && selectedStudent.historicoTransferencias.length > 0 ? (
                <div className="border border-slate-300 rounded-xl overflow-x-auto print:overflow-visible shadow-2xs">
                  <table className="w-full text-left text-xs min-w-[550px]">
                    <thead className="bg-slate-100 text-slate-900 font-bold border-b border-slate-300 uppercase text-xs font-bold text-slate-700">
                      <tr>
                        <th className="py-2 px-3">Data</th>
                        <th className="py-2 px-3">Instrutor Anterior</th>
                        <th className="py-2 px-3">Novo Instrutor</th>
                        <th className="py-2 px-3">Aulas no Momento</th>
                        <th className="py-2 px-3">Motivo Registrado</th>
                        <th className="py-2 px-3 text-right">Homologado por</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {selectedStudent.historicoTransferencias.map((trf) => (
                        <tr key={trf.id}>
                          <td className="py-2 px-3 font-mono font-bold text-xs">{formatDateBR(trf.dataTransferencia.slice(0, 10))}</td>
                          <td className="py-2 px-3">{trf.instrutorAnteriorNome}</td>
                          <td className="py-2 px-3 font-bold text-blue-900">{trf.instrutorNovoNome}</td>
                          <td className="py-2 px-3 font-mono">{trf.aulasCumpridasAteTransferencia} aulas</td>
                          <td className="py-2 px-3">{trf.motivo}</td>
                          <td className="py-2 px-3 text-right font-medium text-slate-600">{trf.autorNome}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-2.5 border border-slate-200 rounded-xl bg-slate-50 text-xs text-slate-600 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Vínculo original direto com o instrutor atual. Sem transferências anteriores registradas.</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* NOVOS RELATÓRIOS GERENCIAIS (4 a 15)                          */}
        {/* ------------------------------------------------------------- */}
        {!isLegacyReport && managementDataset && paginatedRows && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-wide">
                {managementDataset.title}
              </h3>
              <p className="text-xs text-slate-600">{managementDataset.subtitle}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:gap-2">
              {managementDataset.kpis.map((kpi) => (
                <div key={kpi.label} className="p-3 bg-slate-50 rounded-xl border border-slate-200 print-card">
                  <span className="text-xs text-slate-600 font-semibold block">{kpi.label}</span>
                  <p className="text-lg sm:text-xl font-black text-slate-900 font-mono mt-0.5">{kpi.value}</p>
                </div>
              ))}
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 uppercase">
                  <tr>
                    {managementDataset.columns.map((col) => (
                      <th key={col} className="px-3 py-2.5 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedRows.items.length === 0 ? (
                    <tr>
                      <td colSpan={managementDataset.columns.length} className="px-4 py-8 text-center text-slate-500">
                        Nenhum registro encontrado para os filtros selecionados.
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.items.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 text-slate-800 whitespace-nowrap">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {paginatedRows.totalPages > 1 && (
              <div className="no-print flex items-center justify-between text-xs text-slate-600">
                <span>
                  Página {paginatedRows.page} de {paginatedRows.totalPages} ({paginatedRows.total} registros)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={paginatedRows.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded-lg border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={paginatedRows.page >= paginatedRows.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1 rounded-lg border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
                  >
                    Próxima
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* OFFICIAL SIGNATURE BLOCK FOR PRINTABLE PDF (ALWAYS PRINTED)   */}
        {/* ------------------------------------------------------------- */}
        <div className="pt-8 border-t-2 border-slate-300 print-avoid-break space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 text-center text-xs">
            <div className="space-y-1.5">
              <div className="border-b border-slate-900 w-3/4 mx-auto pb-1" />
              <p className="font-bold text-slate-900">{currentUser.nome}</p>
              <p className="text-xs text-slate-600">Instrutor de Trânsito Credenciado · Detran</p>
            </div>
            <div className="space-y-1.5">
              <div className="border-b border-slate-900 w-3/4 mx-auto pb-1" />
              <p className="font-bold text-slate-900">
                {reportType === 'STUDENT_CARD' && selectedStudent ? selectedStudent.nome : 'Diretoria de Ensino / CFC'}
              </p>
              <p className="text-xs text-slate-600">
                {reportType === 'STUDENT_CARD' ? 'Assinatura do Aluno Condutor' : 'Visto e Homologação da Instituição'}
              </p>
            </div>
          </div>

          <div className="text-center text-xs text-slate-500 space-y-0.5 pt-2">
            <p>
              Documento emitido eletronicamente pela plataforma <strong>Sistema de Administração de Gestão de Direção</strong> sob as diretrizes do CTB e Resoluções CONTRAN.
            </p>
            <p className="font-mono">
              Chave de Verificação: {orgId}-{new Date().getTime().toString(36).toUpperCase()} · Válido em todo o território nacional.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
