import React, { useEffect, useState } from 'react';
import {
  DollarSign,
  TrendingUp,
  AlertTriangle,
  Users,
  Calendar,
  Fuel,
  ArrowUpRight,
  ArrowDownRight,
  MessageSquare,
  PlusCircle,
  Clock,
  Car,
  CheckCircle2,
  Package,
  QrCode,
  LayoutGrid,
  Ticket,
  ShieldCheck,
  Sparkles,
  MapPin,
  Bell,
  Navigation,
  ChevronDown,
  ChevronUp,
  Search,
  FileCheck2
} from 'lucide-react';
import { db, financeDate } from '../../lib/storage';
import { formatCurrencyBRL, formatDateBR } from '../../lib/validation';
import { getPlanDetails, canAccessModule } from '../../lib/saasPlans';
import { buildWhatsAppLink } from '../../lib/whatsapp';
import { LessonAttendanceReceiptModal } from '../common/LessonAttendanceReceiptModal';
import { formatStudentStageBadge, matchesStudentStatusFilter } from '../../lib/studentStatus';
import { User, Organization } from '../../types';

interface InstructorDashboardProps {
  currentUser: User;
  currentOrg: Organization;
  onNavigate: (tab: string) => void;
  onOpenInvite: () => void;
  onOpenNewStudent: () => void;
  onOpenPixConfig?: () => void;
  isSimplified?: boolean;
  onSwitchToFullMode?: () => void;
}

export const InstructorDashboard: React.FC<InstructorDashboardProps> = ({
  currentUser,
  currentOrg,
  onNavigate,
  onOpenInvite,
  onOpenNewStudent,
  onOpenPixConfig,
  isSimplified = false,
  onSwitchToFullMode
}) => {
  const [cashDay, setCashDay] = useState(() => financeDate());
  useEffect(() => {
    const update = () => setCashDay(financeDate());
    const timer = window.setInterval(update, 30_000);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, []);

  const [showMoreActions, setShowMoreActions] = useState(false);
  const [showAttendanceReceiptModal, setShowAttendanceReceiptModal] = useState(false);
  const [expandedCard, setExpandedCard] = useState<null | 'LESSONS' | 'STUDENTS' | 'EXPENSES'>(null);
  const [dashStudentSearch, setDashStudentSearch] = useState('');
  const [dashStudentStatus, setDashStudentStatus] = useState<'ALL' | 'EM_ANDAMENTO' | 'CONCLUIDO'>('ALL');
  const [dashExpenseStatus, setDashExpenseStatus] = useState<'ALL' | 'PAGA' | 'PENDENTE'>('ALL');
  const [dashLessonStatus, setDashLessonStatus] = useState<'ALL' | 'AGENDADA' | 'CONCLUIDA'>('ALL');

  const toggleCard = (card: 'LESSONS' | 'STUDENTS' | 'EXPENSES') => {
    setExpandedCard((prev) => (prev === card ? null : card));
  };
  const orgId = currentOrg.id;

  const students = db.getStudents(orgId, currentUser.id);
  const lessons = db.getLessons(orgId);
  const accounts = db.getAccountsReceivable(orgId);
  const payments = db.getPayments(orgId);
  const expenses = db.getExpenses(orgId);
  const investments = db.getInvestments(orgId);
  const vehicles = db.getVehicles(orgId);
  const studentLeads = db.getStudentLeads();
  const savedCoverage = db.getInstructorCoverage(currentUser.id);

  // SaaS Plan & Coupons Information
  const planDetails = getPlanDetails(currentOrg.plano);
  const hasCheckinModule = canAccessModule(currentOrg, 'LESSON_CHECKIN_GPS', currentUser);
  const instructorCoupons = db.getCoupons({ escopo: 'ALUNO', instrutorId: currentUser.id });
  const activeCouponsCount = instructorCoupons.filter((c) => c.ativo).length;
  const totalCouponsUsed = instructorCoupons.reduce((sum, c) => sum + (c.usosRealizados || 0), 0);

  const month = cashDay.slice(0, 7);
  const year = cashDay.slice(0, 4);
  const monthLabel = new Date(month + '-15T12:00:00Z').toLocaleDateString('pt-BR', {
    month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo'
  });
  const isInstructor = currentUser.papel === 'INSTRUTOR';
  const financeStudents = isInstructor ? students : db.getStudents(orgId);
  const financeStudentIds = new Set(financeStudents.map((student) => student.id));
  const newStudentIds = new Set(financeStudents.filter((student) =>
    student.status === 'EM_ANDAMENTO' && financeDate(student.dataCadastro).slice(0, 7) === month
  ).map((student) => student.id));
  const openAccounts = accounts.filter((account) =>
    (!isInstructor || financeStudentIds.has(account.alunoId)) &&
    ['PENDENTE', 'PARCIAL', 'VENCIDO'].includes(account.status) &&
    !(account.descricao || '').toUpperCase().includes('[CANCELADO') && account.saldoDevedorCentavos > 0
  );
  const overdueAccounts = openAccounts.filter((account) => {
    const dueDate = financeDate(account.dataVencimento || '');
    return account.status === 'VENCIDO' || (dueDate !== '' && dueDate < cashDay);
  });
  const totalPendenteCentavos = openAccounts.reduce((sum, account) => sum + account.saldoDevedorCentavos, 0);
  const totalVencidoCentavos = overdueAccounts.reduce((sum, account) => sum + account.saldoDevedorCentavos, 0);
  const pendingNewStudents = openAccounts.filter((account) => newStudentIds.has(account.alunoId))
    .reduce((sum, account) => sum + account.saldoDevedorCentavos, 0);

  let receivedMonth = 0;
  let receivedYear = 0;
  let receivedNewStudents = 0;
  for (const payment of new Map(payments.map((item) => [item.id, item])).values()) {
    if (isInstructor && !financeStudentIds.has(payment.alunoId)) continue;
    const date = financeDate(payment.dataPagamento || '');
    if (!date.startsWith(year + '-') || date > cashDay || !Number.isSafeInteger(payment.valorCentavos) || payment.valorCentavos <= 0) continue;
    receivedYear += payment.valorCentavos;
    if (date.startsWith(month + '-')) {
      receivedMonth += payment.valorCentavos;
      if (newStudentIds.has(payment.alunoId)) receivedNewStudents += payment.valorCentavos;
    }
  }
  const paidExpenses = expenses.filter((expense) => expense.status === 'PAGA');
  const totalDespesasPagasCentavos = paidExpenses.reduce((sum, expense) => sum + expense.valorCentavos, 0);
  const paidThisMonth = paidExpenses.filter((expense) => {
    const date = financeDate(expense.dataPagamento || expense.dataVencimento || '');
    return date.startsWith(month + '-') && date <= cashDay;
  }).reduce((sum, expense) => sum + expense.valorCentavos, 0);

  const totalInvestimentosCentavos = investments.reduce(
    (acc, i) => acc + i.valorAcumuladoCentavos,
    0
  );

  // Lessons today
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayLessons = lessons.filter((l) => l.data === todayStr);

  return (
    <div className="space-y-3.5">
      {/* Top Banner / Actions */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 text-white rounded-2xl p-4 sm:p-5 shadow-lg border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div>
            <span className="text-xs font-bold text-blue-300 tracking-wider uppercase">
              {isSimplified ? 'Operação Rápida do Instrutor' : 'Painel de Gestão & Indicadores'}
            </span>
            <h1 className="text-lg sm:text-2xl font-extrabold text-white mt-0.5">
              Olá, {currentUser.nome.split(' ')[0]}! 🚗
            </h1>
            {!isSimplified && (
              <p className="text-xs sm:text-sm text-slate-200 mt-1 max-w-xl">
                Organização: <strong className="text-white">{currentOrg.nome}</strong>. Acompanhe seus recebíveis, aulas práticas agendadas e controle financeiro.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasCheckinModule && (
              <button
                type="button"
                onClick={() => onNavigate('LESSON_CHECKIN')}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold rounded-xl transition-colors cursor-pointer touch-target shadow-md"
                title="Iniciar Check-in de aula com rastreamento GPS e cronômetro"
              >
                <Navigation className="w-4 h-4 shrink-0" />
                <span>Iniciar Check-in</span>
              </button>
            )}
            <button
              onClick={onOpenNewStudent}
              className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer touch-target shadow-sm"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>Novo Aluno</span>
            </button>
            <button
              onClick={onOpenInvite}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer touch-target border border-slate-600"
            >
              <MessageSquare className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Convidar Aluno</span>
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowMoreActions((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer touch-target border border-slate-700"
              >
                <span>Mais ações</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMoreActions ? 'rotate-180' : ''}`} />
              </button>
              {showMoreActions && (
                <div className="absolute right-0 mt-2 w-56 bg-white text-slate-800 rounded-xl shadow-xl border border-slate-200 py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreActions(false);
                      setShowAttendanceReceiptModal(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-blue-50 text-blue-800 flex items-center gap-2 cursor-pointer"
                  >
                    <FileCheck2 className="w-4 h-4 text-blue-600" />
                    <span>Recibo de Aula (PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreActions(false);
                      onNavigate('FINANCE');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Ticket className="w-4 h-4 text-purple-600" />
                    <span>Gerar Cupom</span>
                  </button>
                  {onOpenPixConfig && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreActions(false);
                        onOpenPixConfig();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                    >
                      <QrCode className="w-4 h-4 text-emerald-600" />
                      <span>Configurar Chave PIX</span>
                    </button>
                  )}
                  {!isSimplified && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreActions(false);
                        onNavigate('FINANCE');
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                    >
                      <Package className="w-4 h-4 text-indigo-600" />
                      <span>Pacotes de Aulas</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreActions(false);
                      onNavigate('VEHICLES');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Car className="w-4 h-4 text-sky-600" />
                    <span>Meus Veículos ({vehicles.length})</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Compact Status Strip: Plan, Coupons & Geo Demand */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`px-2.5 py-0.5 rounded-full border font-extrabold ${planDetails.corBadge}`}>
            {planDetails.nome}
          </span>
          {currentOrg.status === 'TESTE' && (
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 font-bold">
              Teste
            </span>
          )}
          {currentOrg.dataVencimentoPlano && (
            <span className="text-slate-500 hidden sm:inline">
              Validade: <strong className="text-slate-800 font-mono">{formatDateBR(currentOrg.dataVencimentoPlano)}</strong>
            </span>
          )}
          <span className="text-slate-300 hidden sm:inline">|</span>
          <button
            type="button"
            onClick={() => onNavigate('FINANCE')}
            className="inline-flex items-center gap-1 text-purple-700 hover:text-purple-900 font-semibold cursor-pointer"
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>{instructorCoupons.length} cupom(ns) ({activeCouponsCount} ativo)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('GEO_DEMAND')}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold transition-colors cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5 text-emerald-400" />
          <span>Mapa ({savedCoverage?.raioAtendimentoKm || 20} km)</span>
          {studentLeads.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold inline-flex items-center gap-0.5">
              <Bell className="w-2.5 h-2.5" />
              {studentLeads.length}
            </span>
          )}
        </button>
      </div>

      {/* Essential Mobile Quick-Action Grid (Shown in Simplified Mode) */}
      {isSimplified && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {hasCheckinModule && (
            <button
              type="button"
              onClick={() => onNavigate('LESSON_CHECKIN')}
              className="p-3.5 bg-emerald-50 hover:bg-emerald-100 rounded-2xl border border-emerald-300 shadow-xs flex items-center gap-3 text-left transition-all cursor-pointer"
            >
              <div className="p-2.5 rounded-xl bg-emerald-600 text-white shrink-0">
                <Navigation className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-emerald-950 truncate">Iniciar Check-in</p>
                <p className="text-xs text-emerald-800 font-bold">GPS & Rota</p>
              </div>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('SCHEDULE')}
            className="p-3.5 bg-white hover:bg-blue-50/60 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3 text-left transition-all cursor-pointer"
          >
            <div className="p-2.5 rounded-xl bg-blue-600 text-white shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900 truncate">Agenda Hoje</p>
              <p className="text-xs text-blue-700 font-bold">{todayLessons.length} aula(s)</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('STUDENTS')}
            className="p-3.5 bg-white hover:bg-indigo-50/60 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3 text-left transition-all cursor-pointer"
          >
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900 truncate">Meus Alunos</p>
              <p className="text-xs text-indigo-700 font-bold">{students.length} ativo(s)</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('VEHICLES')}
            className="p-3.5 bg-white hover:bg-sky-50/60 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3 text-left transition-all cursor-pointer"
          >
            <div className="p-2.5 rounded-xl bg-sky-600 text-white shrink-0">
              <Car className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900 truncate">Meus Veículos</p>
              <p className="text-xs text-sky-700 font-bold">{vehicles.length} cadastrado(s)</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('WHATSAPP')}
            className="p-3.5 bg-white hover:bg-emerald-50/60 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3 text-left transition-all cursor-pointer"
          >
            <div className="p-2.5 rounded-xl bg-emerald-600 text-white shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900 truncate">Cobrar / PIX</p>
              <p className="text-xs text-emerald-800 font-bold">{overdueAccounts.length} pendente(s)</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('FINANCE')}
            className="p-3.5 bg-white hover:bg-purple-50/60 rounded-2xl border border-purple-200 shadow-xs flex items-center gap-3 text-left transition-all cursor-pointer"
          >
            <div className="p-2.5 rounded-xl bg-purple-600 text-white shrink-0">
              <Ticket className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900 truncate">Gerar Cupom</p>
              <p className="text-xs text-purple-800 font-bold">{instructorCoupons.length} gerado(s)</p>
            </div>
          </button>

          <button
            type="button"
            onClick={onSwitchToFullMode}
            className="p-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl border border-slate-800 shadow-xs flex items-center gap-3 text-left transition-all cursor-pointer col-span-2 sm:col-span-1"
          >
            <div className="p-2.5 rounded-xl bg-white/15 text-sky-300 shrink-0">
              <LayoutGrid className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white truncate">Modo Normal</p>
              <p className="text-xs text-sky-200 font-bold">Todos os Menus</p>
            </div>
          </button>
        </div>
      )}

      {/* KPI Cards Grid — 4 Indicadores Executivos */}
      <div className={`grid grid-cols-2 ${isSimplified ? 'lg:grid-cols-2' : 'lg:grid-cols-4'} gap-3 sm:gap-4`}>
        <button
          type="button"
          onClick={() => onNavigate('FINANCE')}
          className="min-w-0 bg-white p-4 rounded-2xl border border-slate-200 hover:border-emerald-300 shadow-xs text-left"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-semibold text-slate-600">Recebido no mês</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <p className="mt-2 break-words text-lg font-extrabold text-slate-900">{formatCurrencyBRL(receivedMonth)}</p>
          <p className="text-xs text-slate-600">{monthLabel}</p>
          <p className="mt-1 break-words text-xs text-slate-600">Pago no mês · {formatCurrencyBRL(paidThisMonth)}</p>
          <p className="break-words text-xs text-slate-600">Recebido no ano de {year} · {formatCurrencyBRL(receivedYear)}</p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('STUDENTS')}
          className="min-w-0 bg-white p-4 rounded-2xl border border-slate-200 hover:border-blue-300 shadow-xs text-left"
        >
          <span className="text-xs font-semibold text-slate-600">Cadastros ativos no mês</span>
          <p className="mt-2 text-lg font-extrabold text-slate-900">{newStudentIds.size}</p>
          <p className="break-words text-xs text-slate-600">{formatCurrencyBRL(pendingNewStudents)} aguardando confirmação</p>
          <p className="mt-1 break-words text-xs text-slate-600">{formatCurrencyBRL(receivedNewStudents)} recebido desses cadastros</p>
        </button>

        {/* A Receber & Atrasados */}
        <button
          type="button"
          onClick={() => onNavigate(overdueAccounts.length > 0 ? 'WHATSAPP' : 'FINANCE')}
          className={`min-w-0 bg-white p-4 rounded-2xl border shadow-xs text-left flex flex-col justify-between transition-colors cursor-pointer ${
            overdueAccounts.length > 0 ? 'border-red-200 bg-red-50/20 hover:border-red-300' : 'border-slate-200 hover:border-blue-300'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className={`text-xs font-semibold ${overdueAccounts.length > 0 ? 'text-red-700' : 'text-slate-600'}`}>
              A Receber
            </span>
            <div className={`p-1.5 rounded-xl shrink-0 ${overdueAccounts.length > 0 ? 'bg-red-100 text-red-700' : 'bg-blue-50 text-blue-600'}`}>
              {overdueAccounts.length > 0 ? <AlertTriangle className="w-4 h-4" /> : <DollarSign className="w-4 h-4" />}
            </div>
          </div>
          <div className="mt-2">
            <p className={`text-lg sm:text-xl font-extrabold tracking-tight break-words ${overdueAccounts.length > 0 ? 'text-red-600' : 'text-blue-700'}`}>
              {formatCurrencyBRL(totalPendenteCentavos)}
            </p>
            <p className={`text-[11px] font-semibold mt-0.5 break-words ${overdueAccounts.length > 0 ? 'text-red-700' : 'text-slate-500'}`}>
              {overdueAccounts.length > 0
                ? `${overdueAccounts.length} vencida(s) (${formatCurrencyBRL(totalVencidoCentavos)})`
                : 'Nenhuma parcela vencida'}
            </p>
          </div>
        </button>

        {!isSimplified && (
          <>
            {/* Alunos Ativos */}
            <div
              onClick={() => onNavigate('STUDENTS')}
              className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-blue-300 shadow-xs flex flex-col justify-between transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-slate-600">Alunos Ativos</span>
                <div className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  {students.length}
                </p>
                <p className="text-[11px] text-blue-600 font-semibold mt-0.5">
                  Ver lista completa →
                </p>
              </div>
            </div>

            {/* Aulas Hoje */}
            <div
              onClick={() => onNavigate('SCHEDULE')}
              className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-emerald-300 shadow-xs flex flex-col justify-between transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-slate-600">Aulas Hoje</span>
                <div className="p-1.5 rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  {todayLessons.length}
                </p>
                <p className="text-[11px] text-slate-500 font-semibold mt-0.5 truncate">
                  Investimentos: {formatCurrencyBRL(totalInvestimentosCentavos)}
                </p>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Overdue Alert Banner if any */}
      {overdueAccounts.length > 0 && (
        <div className="bg-gradient-to-r from-red-500 to-rose-600 text-white p-4 rounded-2xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-xl">
              <MessageSquare className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold">
                Existem {overdueAccounts.length} aluno(s) com parcelas vencidas aguardando cobrança
              </p>
              <p className="text-xs text-red-100">
                Total em atraso: {formatCurrencyBRL(totalVencidoCentavos)}. Envie um lembrete com PIX copia e cola pelo WhatsApp em 1 clique.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('WHATSAPP')}
            className="px-4 py-2 bg-white text-red-600 hover:bg-red-50 text-xs font-bold rounded-xl transition-colors shadow-xs cursor-pointer shrink-0"
          >
            Cobrar via WhatsApp
          </button>
        </div>
      )}

      {/* 3 Compact Collapsible Summary Cards (fits viewport without vertical scroll) */}
      <div className={`grid grid-cols-1 ${isSimplified ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-3`}>
        {/* Card 1: Aulas Práticas de Hoje */}
        <div
          onClick={() => toggleCard('LESSONS')}
          className={`bg-white rounded-2xl border p-4 shadow-xs transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
            expandedCard === 'LESSONS' ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200 hover:border-blue-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Aulas Práticas de Hoje</span>
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold text-[11px]">
              {todayLessons.length}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {todayLessons.length === 0
              ? 'Nenhuma aula agendada para hoje.'
              : `${todayLessons.filter((l) => l.status !== 'CONCLUIDA').length} agendada(s) · ${todayLessons.filter((l) => l.status === 'CONCLUIDA').length} concluída(s)`}
          </p>
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
            <span className="font-bold text-blue-600 inline-flex items-center gap-1">
              {expandedCard === 'LESSONS' ? (
                <>Recolher <ChevronUp className="w-3.5 h-3.5" /></>
              ) : (
                <>Ver detalhes <ChevronDown className="w-3.5 h-3.5" /></>
              )}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('SCHEDULE');
              }}
              className="font-semibold text-slate-500 hover:text-blue-700 cursor-pointer"
            >
              Agenda →
            </button>
          </div>
        </div>

        {/* Card 2: Meus Alunos */}
        <div
          onClick={() => toggleCard('STUDENTS')}
          className={`bg-white rounded-2xl border p-4 shadow-xs transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
            expandedCard === 'STUDENTS' ? 'border-emerald-500 ring-2 ring-emerald-100' : 'border-slate-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Meus Alunos</span>
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">
              {students.length}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {students.filter((s) => s.status !== 'CONCLUIDO').length} em treinamento · {students.filter((s) => s.status === 'CONCLUIDO').length} formado(s)
          </p>
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
            <span className="font-bold text-emerald-700 inline-flex items-center gap-1">
              {expandedCard === 'STUDENTS' ? (
                <>Recolher <ChevronUp className="w-3.5 h-3.5" /></>
              ) : (
                <>Filtrar / Expandir <ChevronDown className="w-3.5 h-3.5" /></>
              )}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('STUDENTS');
              }}
              className="font-semibold text-slate-500 hover:text-emerald-700 cursor-pointer"
            >
              Todos →
            </button>
          </div>
        </div>

        {/* Card 3: Despesas Operacionais (ou Modo Normal no Simplificado) */}
        {!isSimplified ? (
          <div
            onClick={() => toggleCard('EXPENSES')}
            className={`bg-white rounded-2xl border p-4 shadow-xs transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
              expandedCard === 'EXPENSES' ? 'border-amber-500 ring-2 ring-amber-100' : 'border-slate-200 hover:border-amber-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <Fuel className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Despesas Operacionais</span>
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold text-[11px]">
                {expenses.length}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Pagas: <strong className="text-slate-900 font-mono">{formatCurrencyBRL(totalDespesasPagasCentavos)}</strong> · {expenses.filter((e) => e.status !== 'PAGA').length} pendente(s)
            </p>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
              <span className="font-bold text-amber-700 inline-flex items-center gap-1">
                {expandedCard === 'EXPENSES' ? (
                  <>Recolher <ChevronUp className="w-3.5 h-3.5" /></>
                ) : (
                  <>Filtrar / Expandir <ChevronDown className="w-3.5 h-3.5" /></>
                )}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigate('FINANCE');
                }}
                className="font-semibold text-slate-500 hover:text-amber-700 cursor-pointer"
              >
                Finanças →
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-sky-600 shrink-0" />
              <span>Recursos Avançados</span>
            </h2>
            <p className="text-xs text-slate-600">Acesse DRE, Despesas, Pacotes e Relatórios completos.</p>
            <button
              type="button"
              onClick={onSwitchToFullMode}
              className="w-full py-1.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Abrir Modo Normal
            </button>
          </div>
        )}
      </div>

      {/* Expanded Detail Panel (only rendered when a card is clicked) */}
      {expandedCard === 'LESSONS' && (
        <div className="bg-white rounded-2xl border border-blue-200 p-4 sm:p-5 shadow-sm space-y-3 animate-in fade-in duration-150">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>Aulas Práticas de Hoje ({todayLessons.length})</span>
            </h3>
            <div className="flex items-center gap-2">
              <select
                aria-label="Filtrar aulas de hoje"
                value={dashLessonStatus}
                onChange={(e) => setDashLessonStatus(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">Todas</option>
                <option value="AGENDADA">Agendadas</option>
                <option value="CONCLUIDA">Concluídas</option>
              </select>
              <button
                type="button"
                onClick={() => onNavigate('SCHEDULE')}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Ver Agenda Completa →
              </button>
            </div>
          </div>

          {todayLessons.filter((l) => dashLessonStatus === 'ALL' || l.status === dashLessonStatus).length === 0 ? (
            <div className="p-5 text-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs">
              Nenhuma aula encontrada para este filtro hoje.{' '}
              <button onClick={() => onNavigate('SCHEDULE')} className="text-blue-600 font-bold hover:underline cursor-pointer">
                Liberar horários na agenda
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {todayLessons
                .filter((l) => dashLessonStatus === 'ALL' || l.status === dashLessonStatus)
                .map((lesson) => {
                  const student = students.find((s) => s.id === lesson.alunoId);
                  const vehicle = vehicles.find((v) => v.id === lesson.veiculoId);
                  return (
                    <div
                      key={lesson.id}
                      className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-lg bg-blue-600 text-white font-mono font-bold shrink-0">
                          {lesson.horaInicio}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{student?.nome || 'Aluno'}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {lesson.topico} · {vehicle?.modelo.split(' ')[0] || 'Carro'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-bold shrink-0 ${
                          lesson.status === 'CONCLUIDA' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {lesson.status === 'CONCLUIDA' ? '✓ Concluída' : 'Agendada'}
                      </span>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {expandedCard === 'STUDENTS' && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-3 animate-in fade-in duration-150">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600" />
              <span>Meus Alunos ({students.length})</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  aria-label="Filtrar alunos na dashboard"
                  type="text"
                  placeholder="Buscar aluno..."
                  value={dashStudentSearch}
                  onChange={(e) => setDashStudentSearch(e.target.value)}
                  className="pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
                />
              </div>
              <select
                aria-label="Filtrar status de alunos"
                value={dashStudentStatus}
                onChange={(e) => setDashStudentStatus(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">Status: Todos</option>
                <option value="EM_AULA">Em Aula</option>
                <option value="AULAS_FINALIZADAS">Aulas Finalizadas</option>
                <option value="APROVADO_EXAME">Aprovados no Exame</option>
                <option value="EM_ANDAMENTO">Matrícula: Em Andamento</option>
                <option value="CONCLUIDO">Matrícula: Finalizada</option>
              </select>
              <button
                type="button"
                onClick={() => onNavigate('STUDENTS')}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Ver Lista Completa →
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
            {students
              .filter((s) => {
                if (!matchesStudentStatusFilter(s, dashStudentStatus)) return false;
                const q = dashStudentSearch.trim().toLowerCase();
                return !q || s.nome.toLowerCase().includes(q) || (s.pacoteNome || '').toLowerCase().includes(q);
              })
              .slice(0, 8)
              .map((student) => {
                const studentLessons = lessons.filter((l) => l.alunoId === student.id && l.status === 'CONCLUIDA');
                const whatsappUrl = buildWhatsAppLink(student.telefone, `Olá ${student.nome}, sou seu instrutor!`) || null;
                const stageBadge = formatStudentStageBadge(student);
                return (
                  <div key={student.id} className="px-3 py-2.5 bg-white hover:bg-slate-50 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 truncate">{student.nome}</span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-900 text-white font-mono text-[10px]">
                          CNH {student.categoriaCnh}
                        </span>
                        <span
                          className={`px-1.5 py-0.2 rounded font-bold text-[10px] ${
                            stageBadge.tone === 'emerald'
                              ? 'bg-emerald-100 text-emerald-800'
                              : stageBadge.tone === 'blue'
                              ? 'bg-blue-100 text-blue-800'
                              : stageBadge.tone === 'amber'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {stageBadge.label}
                        </span>
                        <span className="text-[11px] text-slate-500 truncate">
                          · {student.pacoteNome || `Pacote CNH ${student.categoriaCnh}`}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-slate-700 text-[11px]">
                        {studentLessons.length}/{student.totalAulasContratadas || 20} aulas
                      </span>
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {expandedCard === 'EXPENSES' && !isSimplified && (
        <div className="bg-white rounded-2xl border border-amber-200 p-4 sm:p-5 shadow-sm space-y-3 animate-in fade-in duration-150">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Fuel className="w-4 h-4 text-amber-600" />
              <span>Despesas e Gastos Operacionais ({expenses.length})</span>
            </h3>
            <div className="flex items-center gap-2">
              <select
                aria-label="Filtrar status de despesas"
                value={dashExpenseStatus}
                onChange={(e) => setDashExpenseStatus(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">Status: Todas</option>
                <option value="PAGA">Pagas</option>
                <option value="PENDENTE">Pendentes</option>
              </select>
              <button
                type="button"
                onClick={() => onNavigate('FINANCE')}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Ver Finanças & DRE →
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
            {expenses
              .filter((e) => dashExpenseStatus === 'ALL' || e.status === dashExpenseStatus)
              .slice(0, 8)
              .map((exp) => (
                <div key={exp.id} className="px-3 py-2.5 bg-white hover:bg-slate-50 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 truncate">{exp.descricao}</p>
                    <p className="text-[11px] text-slate-500">
                      {exp.categoria.replace(/_/g, ' ')} · Venc: {formatDateBR(exp.dataVencimento)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-slate-900">{formatCurrencyBRL(exp.valorCentavos)}</span>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                        exp.status === 'PAGA' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {exp.status}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
      {showAttendanceReceiptModal && (
        <LessonAttendanceReceiptModal
          isOpen={true}
          onClose={() => setShowAttendanceReceiptModal(false)}
          currentOrg={currentOrg}
          currentUser={currentUser}
        />
      )}
    </div>
  );
};
function ArrowRight(props: any) {
  return (
    <svg {...props} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
    </svg>
  );
}
