import React, { useRef, useState } from 'react';
import {
  DollarSign,
  Plus,
  CreditCard,
  QrCode,
  Calendar,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  Fuel,
  Wrench,
  Shield,
  FileSpreadsheet,
  PieChart,
  ArrowUpRight,
  ArrowDownRight,
  Package,
  Printer,
  X,
  FileText,
  Download,
  Receipt,
  ShieldCheck,
  Users,
  Pencil,
  Trash2,
  HeartPulse,
  Ticket,
  Search,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { db, financeDate } from '../../lib/storage';
import { ListPaginationBar, paginateList } from '../common/ListPaginationBar';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { formatCurrencyBRL, formatDateBR } from '../../lib/validation';
import { generatePixCopiaECola } from '../../lib/whatsapp';
import { PackagesManager } from './PackagesManager';
import { CouponsManager } from '../common/CouponsManager';
import {
  buildIrpfReportData,
  downloadIrpfPdf,
  downloadIrpfCsv,
  IrpfReportData
} from '../../lib/irpfReportGenerator';
import { PaymentReceiptModal } from '../common/PaymentReceiptModal';
import { PixConfigModal } from '../common/PixConfigModal';
import { PixQrCodeModal } from '../common/PixQrCodeModal';
import { ApplyDiscountModal } from '../common/ApplyDiscountModal';
import {
  ALL_EXPENSE_CATALOG_ITEMS,
  EXPENSE_MAINTENANCE_ITEMS,
  EXPENSE_OTHER_OPTION,
  findMaintenanceItemById,
  getExpenseItemsByCategory
} from '../../lib/expenseMaintenanceCatalog';
import type { PaymentReceiptData } from '../../lib/receiptPdfGenerator';
import type {
  Organization,
  User,
  AccountReceivable,
  PaymentRecord,
  Expense,
  Investment,
  PaymentMethod,
  ExpenseCategory,
  InvestmentCategory
} from '../../types';

interface FinanceViewProps {
  currentOrg: Organization;
  currentUser: User;
  onNavigateToFinancialHealth?: () => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  currentOrg,
  currentUser,
  onNavigateToFinancialHealth
}) => {
  const orgId = currentOrg.id;

  const [activeSubTab, setActiveSubTab] = useState<'RECEIVABLES' | 'PAYMENTS' | 'EXPENSES' | 'INVESTMENTS' | 'PACKAGES' | 'COUPONS' | 'DRE' | 'IRPF'>('RECEIVABLES');

  // Filtros e paginação (Etapa 2 UX/UI)
  const [receivablesSearch, setReceivablesSearch] = useState<string>('');
  const [receivablesStatus, setReceivablesStatus] = useState<'ALL' | 'PENDENTE' | 'VENCIDO' | 'PAGO'>('ALL');
  const [hideCancelledReceivables, setHideCancelledReceivables] = useState<boolean>(true);
  const [receivablesPage, setReceivablesPage] = useState<number>(1);
  const [receivablesPageSize, setReceivablesPageSize] = useState<number>(10);
  const [paymentsSearch, setPaymentsSearch] = useState<string>('');
  const [paymentsPage, setPaymentsPage] = useState<number>(1);
  const [paymentsPageSize, setPaymentsPageSize] = useState<number>(10);
  const [expensesSearch, setExpensesSearch] = useState<string>('');
  const [expensesStatus, setExpensesStatus] = useState<'ALL' | 'PAGA' | 'PENDENTE'>('ALL');
  const [expensesPage, setExpensesPage] = useState<number>(1);
  const [expensesPageSize, setExpensesPageSize] = useState<number>(10);

  // IRPF & Receipt states
  const [irpfYear, setIrpfYear] = useState<number>(new Date().getFullYear());
  const [irpfSection, setIrpfSection] = useState<'MENSAL' | 'ALUNOS' | 'LIVRO_CAIXA'>('MENSAL');
  const [irpfMonthFilter, setIrpfMonthFilter] = useState<string>('ALL');
  const [irpfMonthsPage, setIrpfMonthsPage] = useState<number>(1);
  const [irpfMonthsPageSize, setIrpfMonthsPageSize] = useState<number>(12);
  const [irpfStudentsSearch, setIrpfStudentsSearch] = useState<string>('');
  const [irpfStudentsMethod, setIrpfStudentsMethod] = useState<string>('ALL');
  const [irpfStudentsSort, setIrpfStudentsSort] = useState<'VALOR_DESC' | 'NOME_ASC' | 'RECIBOS_DESC'>('VALOR_DESC');
  const [irpfStudentsPage, setIrpfStudentsPage] = useState<number>(1);
  const [irpfStudentsPageSize, setIrpfStudentsPageSize] = useState<number>(10);
  const [irpfDeductionsSearch, setIrpfDeductionsSearch] = useState<string>('');
  const [irpfDeductionsPage, setIrpfDeductionsPage] = useState<number>(1);
  const [irpfDeductionsPageSize, setIrpfDeductionsPageSize] = useState<number>(10);
  const [irpfInvestmentsPage, setIrpfInvestmentsPage] = useState<number>(1);
  const [irpfInvestmentsPageSize, setIrpfInvestmentsPageSize] = useState<number>(10);
  const [irpfFeedbackMsg, setIrpfFeedbackMsg] = useState<string>('');
  const [receiptModalData, setReceiptModalData] = useState<PaymentReceiptData | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState<boolean>(false);

  // Modals
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const paymentBusy = useRef(false);
  const paymentAttempt = useRef<Pick<PaymentRecord, 'id' | 'dataPagamento' | 'comprovanteNumero'> | null>(null);
  const [selectedAccountForPayment, setSelectedAccountForPayment] = useState<AccountReceivable | null>(null);

  const [showNewExpenseModal, setShowNewExpenseModal] = useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showNewInvestmentModal, setShowNewInvestmentModal] = useState<boolean>(false);
  const [showEditInvestmentModal, setShowEditInvestmentModal] = useState<boolean>(false);
  const [editingInvestment, setEditingInvestment] = useState<Investment | null>(null);
  const [showNewAccountModal, setShowNewAccountModal] = useState<boolean>(false);
  const [editingAccount, setEditingAccount] = useState<AccountReceivable | null>(null);
  const [editAccountForm, setEditAccountForm] = useState<{
    descricao: string;
    valorTotalReais: string;
    dataVencimento: string;
    parcelasTotal: number | string;
  }>({
    descricao: '',
    valorTotalReais: '',
    dataVencimento: '',
    parcelasTotal: 1
  });
  const [accountFeedback, setAccountFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSavingAccount, setIsSavingAccount] = useState<boolean>(false);
  const [showPixConfigModal, setShowPixConfigModal] = useState<boolean>(false);
  const [selectedAccountForQrModal, setSelectedAccountForQrModal] = useState<AccountReceivable | null>(null);
  const [selectedAccountForDiscount, setSelectedAccountForDiscount] = useState<AccountReceivable | null>(null);
  const [showDiscountModal, setShowDiscountModal] = useState<boolean>(false);
  useEscapeKey(() => {
    if (paymentBusy.current) return;
    setShowPaymentModal(false);
    setShowNewExpenseModal(false);
    setEditingExpense(null);
    setShowNewInvestmentModal(false);
    setShowEditInvestmentModal(false);
    setShowNewAccountModal(false);
    setEditingAccount(null);
  }, showPaymentModal || showNewExpenseModal || showNewInvestmentModal || showEditInvestmentModal || showNewAccountModal || Boolean(editingAccount));
  const [financeVersion, setFinanceVersion] = useState<number>(0);

  const [pixConfig, setPixConfig] = useState(() => db.getEffectivePixConfig(currentOrg, currentUser));
  const refreshPixConfig = () => {
    const updatedUser = db.getUserByEmail(currentUser.email) || currentUser;
    const updatedOrg = db.getOrganization(currentOrg.id) || currentOrg;
    setPixConfig(db.getEffectivePixConfig(updatedOrg, updatedUser));
  };

  // Lists
  const accounts = db.getAccountsReceivable(orgId);
  const payments = db.getPayments(orgId);
  const expenses = db.getExpenses(orgId);
  const investments = db.getInvestments(orgId);
  const students = db.getStudents(orgId);
  const vehicles = db.getVehicles(orgId);

  const filteredAccounts = accounts.filter((acc) => {
    const isCancelled = acc.status === 'CANCELADO' || (acc.descricao || '').toUpperCase().includes('[CANCELADO');
    if (hideCancelledReceivables && isCancelled) return false;
    if (receivablesStatus !== 'ALL' && acc.status !== receivablesStatus) return false;
    const term = receivablesSearch.trim().toLowerCase();
    if (term) {
      const st = students.find((s) => s.id === acc.alunoId);
      const matchName = (st?.nome || '').toLowerCase().includes(term);
      const matchDesc = (acc.descricao || '').toLowerCase().includes(term);
      if (!matchName && !matchDesc) return false;
    }
    return true;
  });
  const effectiveReceivablesPageSize =
    receivablesPageSize === 9999 ? Math.max(1, filteredAccounts.length) : receivablesPageSize;
  const totalReceivablesPages = Math.max(1, Math.ceil(filteredAccounts.length / effectiveReceivablesPageSize));
  const safeReceivablesPage = Math.min(receivablesPage, totalReceivablesPages);
  const paginatedAccounts = filteredAccounts.slice(
    (safeReceivablesPage - 1) * effectiveReceivablesPageSize,
    safeReceivablesPage * effectiveReceivablesPageSize
  );

  const filteredPayments = payments.filter((pay) => {
    const term = paymentsSearch.trim().toLowerCase();
    if (!term) return true;
    const st = students.find((s) => s.id === pay.alunoId);
    return (
      (st?.nome || '').toLowerCase().includes(term) ||
      (pay.metodo || '').toLowerCase().includes(term)
    );
  });
  const effectivePaymentsPageSize =
    paymentsPageSize === 9999 ? Math.max(1, filteredPayments.length) : paymentsPageSize;
  const totalPaymentsPages = Math.max(1, Math.ceil(filteredPayments.length / effectivePaymentsPageSize));
  const safePaymentsPage = Math.min(paymentsPage, totalPaymentsPages);
  const paginatedPayments = filteredPayments.slice(
    (safePaymentsPage - 1) * effectivePaymentsPageSize,
    safePaymentsPage * effectivePaymentsPageSize
  );

  const filteredExpenses = expenses.filter((exp) => {
    if (expensesStatus !== 'ALL' && exp.status !== expensesStatus) return false;
    const term = expensesSearch.trim().toLowerCase();
    if (term) {
      const matchDesc = (exp.descricao || '').toLowerCase().includes(term);
      const matchCat = (exp.categoria || '').toLowerCase().includes(term);
      if (!matchDesc && !matchCat) return false;
    }
    return true;
  });
  const effectiveExpensesPageSize =
    expensesPageSize === 9999 ? Math.max(1, filteredExpenses.length) : expensesPageSize;
  const totalExpensesPages = Math.max(1, Math.ceil(filteredExpenses.length / effectiveExpensesPageSize));
  const safeExpensesPage = Math.min(expensesPage, totalExpensesPages);
  const paginatedExpenses = filteredExpenses.slice(
    (safeExpensesPage - 1) * effectiveExpensesPageSize,
    safeExpensesPage * effectiveExpensesPageSize
  );

  // Totals
  const totalRecebidoCentavos = payments.reduce((acc, p) => acc + p.valorCentavos, 0);
  const totalTaxasCartaoCentavos = payments.reduce((acc, p) => acc + (p.taxaCentavos || 0), 0);
  const totalReceitaLiquidaCentavos = totalRecebidoCentavos - totalTaxasCartaoCentavos;

  const totalDespesasCentavos = expenses
    .filter((e) => e.status === 'PAGA')
    .reduce((acc, e) => acc + e.valorCentavos, 0);

  const lucroOperacionalCentavos = totalReceitaLiquidaCentavos - totalDespesasCentavos;

  const totalAportesInvestimentoCentavos = investments.reduce(
    (acc, i) => acc + i.valorAcumuladoCentavos,
    0
  );

  const saldoFinalCaixaCentavos = lucroOperacionalCentavos;

  // New Payment Form State
  const [paymentForm, setPaymentForm] = useState({
    valorReais: '',
    metodo: 'PIX' as PaymentMethod,
    parcelas: 1,
    observacao: ''
  });

  // New Expense Form State
  const [selectedMaintenanceType, setSelectedMaintenanceType] = useState<string>(
    EXPENSE_MAINTENANCE_ITEMS[0].id
  );
  const [expenseComplement, setExpenseComplement] = useState<string>('');
  const [expenseForm, setExpenseForm] = useState({
    descricao: EXPENSE_MAINTENANCE_ITEMS[0].label,
    categoria: EXPENSE_MAINTENANCE_ITEMS[0].categoria as ExpenseCategory,
    veiculoId: '',
    valorReais: '',
    dataVencimento: financeDate(),
    dataPagamento: financeDate(),
    status: 'PAGA' as 'PENDENTE' | 'PAGA'
  });

  const handleExpenseCategoryChange = (newCategory: ExpenseCategory) => {
    const itemsForCat = getExpenseItemsByCategory(newCategory);
    if (itemsForCat.length > 0) {
      setSelectedMaintenanceType(itemsForCat[0].id);
      setExpenseComplement('');
      setExpenseForm((prev) => ({
        ...prev,
        categoria: newCategory,
        descricao: itemsForCat[0].label
      }));
    } else {
      setSelectedMaintenanceType(EXPENSE_OTHER_OPTION);
      setExpenseComplement('');
      setExpenseForm((prev) => ({
        ...prev,
        categoria: newCategory,
        descricao: ''
      }));
    }
  };

  const handleMaintenanceTypeChange = (typeId: string) => {
    setSelectedMaintenanceType(typeId);
    if (typeId === EXPENSE_OTHER_OPTION) {
      setExpenseForm((prev) => ({
        ...prev,
        descricao: ''
      }));
      return;
    }
    const item = findMaintenanceItemById(typeId);
    if (item) {
      setExpenseForm((prev) => ({
        ...prev,
        descricao: item.label,
        categoria: item.categoria
      }));
    }
  };

  // New Investment Form State
  const [investmentForm, setInvestmentForm] = useState({
    titulo: '',
    categoria: 'RESERVA_EMERGENCIA' as InvestmentCategory,
    valorMetaReais: '',
    aporteMensalReais: '',
    valorAcumuladoReais: '0',
    dataPrevisao: '2027-12-31'
  });

  // New Account Receivable / Package Form State
  const [accountForm, setAccountForm] = useState({
    alunoId: students[0]?.id || '',
    descricao: 'Pacote de Aulas Práticas',
    valorTotalReais: '1800.00',
    dataVencimento: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
  });

  const [paymentError, setPaymentError] = useState<string>('');

  const handleOpenPayment = (acc: AccountReceivable) => {
    if (paymentBusy.current) return;
    paymentAttempt.current = null;
    setSelectedAccountForPayment(acc);
    setPaymentForm({
      valorReais: (acc.saldoDevedorCentavos / 100).toFixed(2),
      metodo: 'PIX',
      parcelas: 1,
      observacao: ''
    });
    setPaymentError('');
    setShowPaymentModal(true);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccountForPayment || paymentBusy.current) return;

    const valorCentavos = Math.round(parseFloat(paymentForm.valorReais || '0') * 100);
    if (isNaN(valorCentavos) || valorCentavos <= 0) {
      setPaymentError('Informe um valor de pagamento válido.');
      return;
    }

    if (valorCentavos > selectedAccountForPayment.saldoDevedorCentavos) {
      setPaymentError(
        `O valor não pode ser maior que o saldo devedor restante (${formatCurrencyBRL(
          selectedAccountForPayment.saldoDevedorCentavos
        )}).`
      );
      return;
    }

    // Calculate simulated card fees if credit card
    let taxaCentavos = 0;
    if (paymentForm.metodo === 'CARTAO_CREDITO') {
      const taxaPercentual = paymentForm.parcelas === 1 ? 0.03 : 0.035 + (paymentForm.parcelas * 0.005);
      taxaCentavos = Math.round(valorCentavos * taxaPercentual);
    }

    paymentAttempt.current ??= {
      id: 'pay_' + crypto.randomUUID(),
      dataPagamento: financeDate(),
      comprovanteNumero: 'AUT-' + crypto.randomUUID().slice(0, 8).toUpperCase()
    };
    const newPayment: PaymentRecord = {
      ...paymentAttempt.current,
      organizacaoId: orgId,
      contaReceberId: selectedAccountForPayment.id,
      alunoId: selectedAccountForPayment.alunoId,
      valorCentavos,
      metodo: paymentForm.metodo,
      parcelas: paymentForm.metodo === 'CARTAO_CREDITO' ? paymentForm.parcelas : undefined,
      taxaCentavos,
      observacao: paymentForm.observacao || `Pagamento registrado via ${paymentForm.metodo}`
    };

    paymentBusy.current = true;
    setPaymentSubmitting(true);
    setPaymentError('');
    try {
      const res = await db.recordPayment(newPayment, currentUser.id);
      if (!res.success) {
        setPaymentError(res.error || 'Erro ao registrar pagamento.');
        return;
      }
      setShowPaymentModal(false);
      paymentAttempt.current = null;
    } catch {
      setPaymentError('Não foi possível confirmar o recebimento. Tente novamente.');
    } finally {
      paymentBusy.current = false;
      setPaymentSubmitting(false);
    }
  };

  const openNewExpenseModal = () => {
    setEditingExpense(null);
    setSelectedMaintenanceType(EXPENSE_MAINTENANCE_ITEMS[0].id);
    setExpenseComplement('');
    setExpenseForm({
      descricao: EXPENSE_MAINTENANCE_ITEMS[0].label,
      categoria: EXPENSE_MAINTENANCE_ITEMS[0].categoria,
      veiculoId: '',
      valorReais: '',
      dataVencimento: financeDate(),
      dataPagamento: financeDate(),
      status: 'PAGA'
    });
    setShowNewExpenseModal(true);
  };

  const openEditExpenseModal = (exp: Expense) => {
    setEditingExpense(exp);
    const categoryItems = getExpenseItemsByCategory(exp.categoria);
    const matchedItem = categoryItems.find(
      (item) => exp.descricao === item.label || exp.descricao.startsWith(`${item.label} — `)
    );
    if (matchedItem) {
      setSelectedMaintenanceType(matchedItem.id);
      const prefix = `${matchedItem.label} — `;
      setExpenseComplement(
        exp.descricao.startsWith(prefix) ? exp.descricao.slice(prefix.length) : ''
      );
    } else {
      setSelectedMaintenanceType(EXPENSE_OTHER_OPTION);
      setExpenseComplement('');
    }
    setExpenseForm({
      descricao: exp.descricao,
      categoria: exp.categoria,
      veiculoId: exp.veiculoId || '',
      valorReais: (exp.valorCentavos / 100).toFixed(2),
      dataVencimento: exp.dataVencimento,
      dataPagamento: exp.dataPagamento || (exp.status === 'PAGA' ? exp.dataVencimento : financeDate()),
      status: exp.status
    });
    setShowNewExpenseModal(true);
  };

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const valorCentavos = Math.round(parseFloat(expenseForm.valorReais || '0') * 100);
    if (isNaN(valorCentavos) || valorCentavos <= 0) return;

    const catalogItem =
      selectedMaintenanceType !== EXPENSE_OTHER_OPTION
        ? findMaintenanceItemById(selectedMaintenanceType)
        : undefined;
    const baseLabel = catalogItem ? catalogItem.label : expenseForm.descricao.trim();
    const finalDescricao =
      catalogItem && expenseComplement.trim()
        ? `${baseLabel} — ${expenseComplement.trim()}`
        : baseLabel;

    if (!finalDescricao) return;

    if (editingExpense) {
      db.updateExpense(
        {
          ...editingExpense,
          descricao: finalDescricao,
          categoria: expenseForm.categoria,
          veiculoId: expenseForm.veiculoId || undefined,
          valorCentavos,
          dataVencimento: editingExpense.dataVencimento,
          dataPagamento: expenseForm.status === 'PAGA' ? expenseForm.dataPagamento : undefined,
          status: expenseForm.status,
        },
        currentUser.id
      );
      setEditingExpense(null);
      setShowNewExpenseModal(false);
      setFinanceVersion((v) => v + 1);
      return;
    }

    const newExp: Expense = {
      id: `exp_${Date.now()}`,
      organizacaoId: orgId,
      descricao: finalDescricao,
      categoria: expenseForm.categoria,
      veiculoId: expenseForm.veiculoId || undefined,
      valorCentavos,
      dataVencimento: expenseForm.dataVencimento,
      dataPagamento: expenseForm.status === 'PAGA' ? expenseForm.dataPagamento : undefined,
      status: expenseForm.status
    };

    db.createExpense(newExp, currentUser.id);
    setShowNewExpenseModal(false);
    setFinanceVersion((v) => v + 1);
    setSelectedMaintenanceType(EXPENSE_MAINTENANCE_ITEMS[0].id);
    setExpenseComplement('');
    setExpenseForm({
      descricao: EXPENSE_MAINTENANCE_ITEMS[0].label,
      categoria: EXPENSE_MAINTENANCE_ITEMS[0].categoria,
      veiculoId: '',
      valorReais: '',
      dataVencimento: financeDate(),
      dataPagamento: financeDate(),
      status: 'PAGA'
    });
  };

  const handleCreateInvestment = (e: React.FormEvent) => {
    e.preventDefault();
    const metaCentavos = Math.round(parseFloat(investmentForm.valorMetaReais || '0') * 100);
    const aporteCentavos = Math.round(parseFloat(investmentForm.aporteMensalReais || '0') * 100);
    const acumuladoCentavos = Math.round(parseFloat(investmentForm.valorAcumuladoReais || '0') * 100);

    const newInv: Investment = {
      id: `inv_${Date.now()}`,
      organizacaoId: orgId,
      titulo: investmentForm.titulo.trim(),
      categoria: investmentForm.categoria,
      valorMetaCentavos: metaCentavos,
      valorAcumuladoCentavos: acumuladoCentavos,
      aporteMensalCentavos: aporteCentavos,
      dataInicio: new Date().toISOString().slice(0, 10),
      dataPrevisao: investmentForm.dataPrevisao
    };

    db.createInvestment(newInv, currentUser.id);
    setShowNewInvestmentModal(false);
  };

  const handleOpenEditInvestment = (inv: Investment) => {
    setEditingInvestment(inv);
    setInvestmentForm({
      titulo: inv.titulo,
      categoria: inv.categoria,
      valorMetaReais: (inv.valorMetaCentavos / 100).toFixed(2),
      aporteMensalReais: (inv.aporteMensalCentavos / 100).toFixed(2),
      valorAcumuladoReais: (inv.valorAcumuladoCentavos / 100).toFixed(2),
      dataPrevisao: inv.dataPrevisao || '2027-12-31'
    });
    setShowEditInvestmentModal(true);
  };

  const handleUpdateInvestment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvestment) return;
    const metaCentavos = Math.round(parseFloat(investmentForm.valorMetaReais || '0') * 100);
    const aporteCentavos = Math.round(parseFloat(investmentForm.aporteMensalReais || '0') * 100);
    const acumuladoCentavos = Math.round(parseFloat(investmentForm.valorAcumuladoReais || '0') * 100);

    const updatedInv: Investment = {
      ...editingInvestment,
      titulo: investmentForm.titulo.trim(),
      categoria: investmentForm.categoria,
      valorMetaCentavos: metaCentavos,
      valorAcumuladoCentavos: acumuladoCentavos,
      aporteMensalCentavos: aporteCentavos,
      dataPrevisao: investmentForm.dataPrevisao
    };

    db.updateInvestment(updatedInv, currentUser.id);
    setShowEditInvestmentModal(false);
    setEditingInvestment(null);
  };

  const handleDeleteInvestment = (inv: Investment) => {
    if (window.confirm(`Deseja realmente excluir o plano de investimento "${inv.titulo}"?`)) {
      db.deleteInvestment(inv.id, orgId, currentUser.id);
      setActiveSubTab('RECEIVABLES');
      setTimeout(() => setActiveSubTab('INVESTMENTS'), 10);
    }
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const valorCentavos = Math.round(parseFloat(accountForm.valorTotalReais || '0') * 100);
    if (isNaN(valorCentavos) || valorCentavos <= 0) return;

    const newAccount: AccountReceivable = {
      id: `rec_${Date.now()}`,
      organizacaoId: orgId,
      alunoId: accountForm.alunoId,
      descricao: accountForm.descricao.trim(),
      valorTotalCentavos: valorCentavos,
      valorPagoCentavos: 0,
      saldoDevedorCentavos: valorCentavos,
      dataVencimento: accountForm.dataVencimento,
      status: 'PENDENTE',
      pixPayload: generatePixCopiaECola(
        pixConfig.chavePix,
        pixConfig.beneficiarioPix,
        valorCentavos,
        `REC${Date.now()}`,
        pixConfig.cidadePix
      ),
      criadoEm: new Date().toISOString()
    };

    db.createAccountReceivable(newAccount, currentUser.id);
    setShowNewAccountModal(false);
    setAccountFeedback({ type: 'success', text: `Cobrança "${newAccount.descricao}" lançada com sucesso.` });
    setTimeout(() => setAccountFeedback(null), 4000);
  };

  const handleOpenEditAccount = (acc: AccountReceivable) => {
    setAccountFeedback(null);
    setEditingAccount(acc);
    setEditAccountForm({
      descricao: acc.descricao || '',
      valorTotalReais: (acc.valorTotalCentavos / 100).toFixed(2),
      dataVencimento: acc.dataVencimento || new Date().toISOString().slice(0, 10),
      parcelasTotal: acc.parcelasTotal || 1
    });
  };

  const handleSaveEditAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount || isSavingAccount) return;
    const valorCentavos = Math.round(parseFloat(String(editAccountForm.valorTotalReais).replace(',', '.') || '0') * 100);
    if (!Number.isSafeInteger(valorCentavos) || valorCentavos <= 0) {
      setAccountFeedback({ type: 'error', text: 'Informe um valor total válido maior que zero.' });
      return;
    }
    const parcelas = editAccountForm.parcelasTotal === '' ? 1 : Math.max(1, Math.round(Number(editAccountForm.parcelasTotal) || 1));
    setIsSavingAccount(true);
    setAccountFeedback(null);
    try {
      const updated = await db.editAccountReceivableAsync({
        accountId: editingAccount.id,
        organizacaoId: orgId,
        descricao: editAccountForm.descricao,
        valorTotalCentavos: valorCentavos,
        dataVencimento: editAccountForm.dataVencimento,
        parcelasTotal: parcelas,
        actorId: currentUser.id
      });
      setEditingAccount(null);
      setFinanceVersion((v) => v + 1);
      setAccountFeedback({ type: 'success', text: `Cobrança "${updated.descricao}" atualizada e sincronizada.` });
      setTimeout(() => setAccountFeedback(null), 4000);
    } catch (err: any) {
      setAccountFeedback({ type: 'error', text: err?.message || 'Não foi possível atualizar a cobrança.' });
    } finally {
      setIsSavingAccount(false);
    }
  };

  const handleDeleteAccount = async (acc: AccountReceivable) => {
    const linkedPayments = payments.filter((p) => p.contaReceberId === acc.id);
    if ((acc.valorPagoCentavos || 0) > 0 || linkedPayments.length > 0) {
      setAccountFeedback({
        type: 'error',
        text: 'Esta cobrança já possui pagamento registrado e não pode ser excluída para preservar os recibos. Use "Editar" para ajustar o valor.'
      });
      return;
    }
    const studentName = students.find((s) => s.id === acc.alunoId)?.nome || 'Aluno';
    if (!window.confirm(`Deseja realmente excluir a cobrança "${acc.descricao}" de ${studentName} (${formatCurrencyBRL(acc.valorTotalCentavos)})?`)) {
      return;
    }
    try {
      await db.deleteAccountReceivableAsync(acc.id, orgId, currentUser.id);
      setFinanceVersion((v) => v + 1);
      setAccountFeedback({ type: 'success', text: `Cobrança "${acc.descricao}" excluída com sucesso.` });
      setTimeout(() => setAccountFeedback(null), 4000);
    } catch (err: any) {
      setAccountFeedback({ type: 'error', text: err?.message || 'Não foi possível excluir a cobrança.' });
    }
  };

  const handleEmitReceipt = (payment: PaymentRecord) => {
    const student = students.find((s) => s.id === payment.alunoId);
    const account = accounts.find((a) => a.id === payment.contaReceberId);
    const fullPayment = account?.status === 'PAGO' && account.saldoDevedorCentavos === 0 &&
      payment.valorCentavos === account.valorTotalCentavos;
    const receiptNumber = payment.comprovanteNumero?.replace(/^AUT-/, '') || payment.id;
    const receipt: PaymentReceiptData = {
      id: `rec_${payment.id}`,
      numeroRecibo: receiptNumber,
      dataEmissao: financeDate(),
      dataPagamento: payment.dataPagamento,
      valorCentavos: payment.valorCentavos,
      metodo: payment.metodo,
      tipoRecibo: fullPayment ? 'QUITACAO_TOTAL' : 'PARCELA',
      parcelaReferente: fullPayment ? undefined : 'Pagamento parcial',
      descricaoServico: account?.descricao || 'Aulas Práticas de Direção Veicular',
      aluno: {
        nome: student?.nome || 'Aluno',
        cpfMascarado: student?.cpfMascarado || '***.***.***-**',
        telefone: student?.telefone || '',
        email: student?.email || '',
        categoriaCnh: student?.categoriaCnh || 'B'
      },
      instrutor: {
        nome: currentUser.nome,
        documento: currentUser.cpfCompleto || currentUser.cpfMascarado || 'Credencial Detran Ativa',
        telefone: currentUser.telefone,
        cidade: currentOrg.nome,
        estado: 'BR',
        assinaturaUrl: currentUser.assinaturaUrl,
        assinaturaConfig: currentUser.assinaturaConfig
      },
      assinaturaUrl: currentUser.assinaturaUrl,
      assinaturaConfig: currentUser.assinaturaConfig,
      observacoes: payment.observacao || 'Comprovante de pagamento registrado na Gestão AD.',
      codigoAutenticacao: payment.comprovanteNumero || 'AUT-' + receiptNumber
    };
    setReceiptModalData(receipt);
    setShowReceiptModal(true);
  };

  const irpfReportData = buildIrpfReportData(orgId, irpfYear, currentUser);

  const handleDownloadIrpfPdf = () => {
    const success = downloadIrpfPdf(irpfReportData);
    if (success) {
      setIrpfFeedbackMsg('Relatório de apoio ao IRPF em PDF baixado.');
      setTimeout(() => setIrpfFeedbackMsg(''), 4000);
    }
  };

  const handleDownloadIrpfCsv = () => {
    downloadIrpfCsv(irpfReportData);
    setIrpfFeedbackMsg('Planilha CSV do Carnê-Leão gerada e baixada para o contador!');
    setTimeout(() => setIrpfFeedbackMsg(''), 4000);
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Top Header and Sub-tabs */}
      <div className="flex flex-col gap-4 min-w-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Gestão Financeira & DRE
          </h1>
          <p className="text-xs text-slate-500">
            Controle de receitas, emissão de recibos, relatório de apoio ao IRPF, despesas e investimentos.
          </p>
        </div>

        {/* Actions & Sub-tab navigation */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full min-w-0">
          <button
            onClick={() => window.print()}
            className="no-print hidden sm:flex items-center justify-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer touch-target shrink-0"
            title="Exportar relatório financeiro em PDF"
          >
            <Printer className="w-3.5 h-3.5 text-blue-400" />
            <span>Exportar PDF</span>
          </button>

          <div className="flex items-center gap-1.5 p-1 bg-slate-200/80 rounded-xl overflow-x-auto no-scrollbar w-full min-w-0 sm:flex-1">
            <button
              onClick={() => setActiveSubTab('RECEIVABLES')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                activeSubTab === 'RECEIVABLES'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              A Receber ({filteredAccounts.length})
            </button>
            <button
              onClick={() => setActiveSubTab('PAYMENTS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                activeSubTab === 'PAYMENTS'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Recibos ({payments.length})
            </button>
            <button
              onClick={() => setActiveSubTab('EXPENSES')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                activeSubTab === 'EXPENSES'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Despesas ({expenses.length})
            </button>
            <button
              onClick={() => setActiveSubTab('INVESTMENTS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                activeSubTab === 'INVESTMENTS'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Investimentos ({investments.length})
            </button>
            <button
              onClick={() => setActiveSubTab('PACKAGES')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                activeSubTab === 'PACKAGES'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Pacotes</span>
            </button>
            <button
              onClick={() => setActiveSubTab('COUPONS')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                activeSubTab === 'COUPONS'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Ticket className="w-3.5 h-3.5 text-blue-500" />
              <span>Cupons dos Alunos</span>
            </button>
            <button
              onClick={() => setActiveSubTab('DRE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                activeSubTab === 'DRE'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              DRE
            </button>
            <button
              onClick={() => setActiveSubTab('IRPF')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                activeSubTab === 'IRPF'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>IRPF / Carnê-Leão</span>
            </button>
          </div>
        </div>
      </div>

      {/* SUB-TAB: RECEIVABLES */}
      {activeSubTab === 'RECEIVABLES' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Cobranças & Contas a Receber</h2>
              <p className="text-xs text-slate-500">Acompanhe faturas, amortizações e pagamentos parciais</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPixConfigModal(true)}
                className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                title="Configurar chave PIX para recebimentos"
              >
                <QrCode className="w-4 h-4 text-emerald-600" />
                <span>Configurar Chave PIX</span>
              </button>
              <button
                type="button"
                onClick={() => setShowNewAccountModal(true)}
                className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl cursor-pointer shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                Lançar Nova Cobrança
              </button>
            </div>
          </div>

          {accountFeedback && (
            <div
              role={accountFeedback.type === 'error' ? 'alert' : 'status'}
              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                accountFeedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <span className="font-semibold">{accountFeedback.text}</span>
              <button type="button" onClick={() => setAccountFeedback(null)} className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Barra de Filtros de Cobranças */}
          <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                aria-label="Buscar cobranças"
                type="text"
                placeholder="Buscar por aluno ou descrição..."
                value={receivablesSearch}
                onChange={(e) => {
                  setReceivablesSearch(e.target.value);
                  setReceivablesPage(1);
                }}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none bg-slate-50/50 focus:bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrar status de cobrança"
                value={receivablesStatus}
                onChange={(e) => {
                  setReceivablesStatus(e.target.value as any);
                  setReceivablesPage(1);
                }}
                className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">Status: Todos</option>
                <option value="PENDENTE">Pendentes</option>
                <option value="VENCIDO">Vencidos</option>
                <option value="PAGO">Pagos</option>
              </select>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hideCancelledReceivables}
                  onChange={(e) => {
                    setHideCancelledReceivables(e.target.checked);
                    setReceivablesPage(1);
                  }}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Ocultar cancelados</span>
              </label>
              <select
                aria-label="Quantidade de cobranças por página"
                value={receivablesPageSize}
                onChange={(e) => {
                  setReceivablesPageSize(Number(e.target.value));
                  setReceivablesPage(1);
                }}
                className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
              >
                <option value={10}>Exibir: 10 por página</option>
                <option value={20}>Exibir: 20 por página</option>
                <option value={50}>Exibir: 50 por página</option>
                <option value={100}>Exibir: 100 por página</option>
                <option value={9999}>Exibir: Todos ({filteredAccounts.length})</option>
              </select>
            </div>
          </div>

          {/* Mobile Card View (Cards stack for small screens to prevent clipping) */}
          <div className="md:hidden space-y-3">
            {paginatedAccounts.map((acc) => {
              const student = students.find((s) => s.id === acc.alunoId);
              return (
                <div key={acc.id} className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-slate-950 text-sm break-words">{student?.nome || 'Aluno'}</h3>
                      <p className="text-xs text-slate-500">{student?.telefone || 'Telefone não informado'}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold shrink-0 ${
                        acc.status === 'PAGO'
                          ? 'bg-emerald-100 text-emerald-800'
                          : acc.status === 'VENCIDO'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {acc.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-100 break-words">
                    {acc.descricao}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
                    <div>
                      <span className="text-xs uppercase font-bold font-bold text-slate-400 block">Vencimento</span>
                      <span className="font-mono text-slate-800 font-semibold">{formatDateBR(acc.dataVencimento)}</span>
                    </div>
                    <div>
                      <span className="text-xs uppercase font-bold font-bold text-slate-400 block">Valor Total</span>
                      <span className="font-mono font-bold text-slate-900">{formatCurrencyBRL(acc.valorTotalCentavos)}</span>
                    </div>
                    <div>
                      <span className="text-xs uppercase font-bold font-bold text-slate-400 block">Valor Pago</span>
                      <span className="font-mono font-semibold text-emerald-700">{formatCurrencyBRL(acc.valorPagoCentavos)}</span>
                    </div>
                    <div>
                      <span className="text-xs uppercase font-bold font-bold text-slate-400 block">Saldo Devedor</span>
                      <span className="font-mono font-black text-rose-700">{formatCurrencyBRL(acc.saldoDevedorCentavos)}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2 flex-wrap">
                    {acc.status !== 'CANCELADO' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenEditAccount(acc)}
                          className="px-2.5 py-2 bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1"
                          title="Editar descrição, valor ou vencimento da cobrança"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteAccount(acc)}
                          className={`px-2.5 py-2 border font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1 ${
                            acc.valorPagoCentavos > 0
                              ? 'bg-slate-50 text-slate-400 border-slate-200'
                              : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200'
                          }`}
                          title={acc.valorPagoCentavos > 0 ? 'Cobrança com pagamento registrado não pode ser excluída' : 'Excluir cobrança'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir</span>
                        </button>
                      </>
                    )}
                    {acc.saldoDevedorCentavos > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAccountForDiscount(acc);
                            setShowDiscountModal(true);
                          }}
                          className="px-2.5 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1"
                          title="Aplicar cupom ou desconto no saldo deste aluno"
                        >
                          <Ticket className="w-3.5 h-3.5 text-purple-600" />
                          <span>Cupom / Desconto</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedAccountForQrModal(acc)}
                          className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <QrCode className="w-3.5 h-3.5 text-emerald-600" />
                          <span>PIX</span>
                        </button>
                        <button
                          onClick={() => handleOpenPayment(acc)}
                          className="flex-1 sm:flex-initial px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs shadow-xs transition-colors cursor-pointer text-center"
                        >
                          Registrar Pagamento
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5 py-1">
                        <CheckCircle2 className="w-4 h-4" />
                        Título Quitado
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-xs font-bold text-slate-700">
                  <tr>
                    <th className="py-3 px-4">Aluno</th>
                    <th className="py-3 px-4">Descrição</th>
                    <th className="py-3 px-4">Vencimento</th>
                    <th className="py-3 px-4">Valor Total</th>
                    <th className="py-3 px-4">Pago</th>
                    <th className="py-3 px-4">Saldo Devedor</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {paginatedAccounts.map((acc) => {
                    const student = students.find((s) => s.id === acc.alunoId);
                    return (
                      <tr key={acc.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                          {student?.nome || 'Aluno'}
                          <span className="block text-xs text-slate-600 font-medium font-normal">{student?.telefone}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{acc.descricao}</td>
                        <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                          {formatDateBR(acc.dataVencimento)}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 font-mono">
                          {formatCurrencyBRL(acc.valorTotalCentavos)}
                        </td>
                        <td className="py-3 px-4 text-emerald-700 font-medium font-mono">
                          {formatCurrencyBRL(acc.valorPagoCentavos)}
                        </td>
                        <td className="py-3 px-4 font-extrabold font-mono text-slate-900">
                          {formatCurrencyBRL(acc.saldoDevedorCentavos)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-semibold ${
                              acc.status === 'PAGO'
                                ? 'bg-emerald-100 text-emerald-800'
                                : acc.status === 'VENCIDO'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {acc.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {acc.status !== 'CANCELADO' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditAccount(acc)}
                                  className="p-1.5 bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                                  title="Editar cobrança"
                                  aria-label="Editar cobrança"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteAccount(acc)}
                                  className={`p-1.5 border rounded-lg transition-colors cursor-pointer ${
                                    acc.valorPagoCentavos > 0
                                      ? 'bg-slate-50 text-slate-300 border-slate-200'
                                      : 'bg-red-50 hover:bg-red-100 text-red-600 border-red-200'
                                  }`}
                                  title={acc.valorPagoCentavos > 0 ? 'Cobrança com pagamento registrado não pode ser excluída' : 'Excluir cobrança'}
                                  aria-label="Excluir cobrança"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            {acc.saldoDevedorCentavos > 0 ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedAccountForDiscount(acc);
                                    setShowDiscountModal(true);
                                  }}
                                  className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold rounded-lg text-xs transition-colors cursor-pointer flex items-center gap-1"
                                  title="Aplicar cupom ou desconto no saldo deste aluno"
                                >
                                  <Ticket className="w-3 h-3 text-purple-600" />
                                  <span>Cupom</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedAccountForQrModal(acc)}
                                  className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold rounded-lg text-xs transition-colors cursor-pointer flex items-center gap-1"
                                  title="Visualizar QR Code e Copia e Cola PIX"
                                >
                                  <QrCode className="w-3 h-3 text-emerald-600" />
                                  <span>PIX</span>
                                </button>
                                <button
                                  onClick={() => handleOpenPayment(acc)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs shadow-xs transition-colors cursor-pointer"
                                >
                                  Registrar Pagamento
                                </button>
                              </>
                            ) : (
                              <span className="text-xs text-emerald-700 font-medium flex items-center justify-end gap-1 pl-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Quitado
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Paginação de Cobranças */}
          {filteredAccounts.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 bg-white px-4 sm:pr-20 py-3 rounded-2xl border border-slate-200 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Mostrando <strong>{(safeReceivablesPage - 1) * effectiveReceivablesPageSize + 1}–{Math.min(safeReceivablesPage * effectiveReceivablesPageSize, filteredAccounts.length)}</strong> de <strong>{filteredAccounts.length}</strong> cobrança(s)
                </span>
                <select
                  aria-label="Registros por página (Cobranças)"
                  value={receivablesPageSize}
                  onChange={(e) => {
                    setReceivablesPageSize(Number(e.target.value));
                    setReceivablesPage(1);
                  }}
                  className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-lg bg-slate-50 text-slate-700 cursor-pointer"
                >
                  <option value={10}>10 / pág</option>
                  <option value={20}>20 / pág</option>
                  <option value={50}>50 / pág</option>
                  <option value={100}>100 / pág</option>
                  <option value={9999}>Todos</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeReceivablesPage <= 1}
                  onClick={() => setReceivablesPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Anterior
                </button>
                <span className="font-semibold text-slate-800">Página {safeReceivablesPage} de {totalReceivablesPages}</span>
                <button
                  type="button"
                  disabled={safeReceivablesPage >= totalReceivablesPages}
                  onClick={() => setReceivablesPage((p) => Math.min(totalReceivablesPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Próxima <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB: PAYMENTS / RECIBOS */}
      {activeSubTab === 'PAYMENTS' && (
        <div className="space-y-4">
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  Histórico de Recebimentos Realizados & Emissão de Recibos
                </h3>
                <p className="text-xs text-slate-500">
                  Emita o comprovante de cada pagamento recebido em duas vias.
                </p>
              </div>
              <div className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                Total Recebido: <strong>{formatCurrencyBRL(totalRecebidoCentavos)}</strong> ({payments.length} pagamentos)
              </div>
            </div>

            <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  aria-label="Buscar recibos"
                  type="text"
                  placeholder="Buscar por aluno ou método..."
                  value={paymentsSearch}
                  onChange={(e) => {
                    setPaymentsSearch(e.target.value);
                    setPaymentsPage(1);
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none bg-slate-50/50 focus:bg-white"
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-xs font-bold text-slate-700">
                    <tr>
                      <th className="py-3 px-4">Aluno / Pagador</th>
                      <th className="py-3 px-4">Data Pagamento</th>
                      <th className="py-3 px-4">Forma</th>
                      <th className="py-3 px-4">Valor Pago</th>
                      <th className="py-3 px-4">Autenticação</th>
                      <th className="py-3 px-4 text-right">Recibo Oficial</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {paginatedPayments.map((pay) => {
                      const student = students.find((s) => s.id === pay.alunoId);
                      return (
                        <tr key={pay.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                            {student?.nome || 'Aluno'}
                            <span className="block text-xs text-slate-600 font-medium font-mono font-normal">
                              CPF: {student?.cpfMascarado || '***.***.***-**'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                            {formatDateBR(pay.dataPagamento)}
                          </td>
                          <td className="py-3 px-4 font-semibold text-blue-700 whitespace-nowrap">
                            {pay.metodo}
                            {pay.parcelas && pay.parcelas > 1 ? ` (${pay.parcelas}x)` : ''}
                          </td>
                          <td className="py-3 px-4 font-black font-mono text-emerald-700 whitespace-nowrap">
                            {formatCurrencyBRL(pay.valorCentavos)}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 text-xs whitespace-nowrap">
                            {pay.comprovanteNumero || 'AUT-REG'}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleEmitReceipt(pay)}
                              className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs"
                              title="Emitir recibo em 2 vias em PDF ou enviar via WhatsApp"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Emitir Recibo</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {payments.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-400">
                          Nenhum pagamento registrado ainda.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {filteredPayments.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 bg-white px-4 sm:pr-20 py-3 rounded-2xl border border-slate-200 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Mostrando <strong>{(safePaymentsPage - 1) * effectivePaymentsPageSize + 1}–{Math.min(safePaymentsPage * effectivePaymentsPageSize, filteredPayments.length)}</strong> de <strong>{filteredPayments.length}</strong> pagamento(s)
                  </span>
                  <select
                    aria-label="Registros por página (Pagamentos)"
                    value={paymentsPageSize}
                    onChange={(e) => {
                      setPaymentsPageSize(Number(e.target.value));
                      setPaymentsPage(1);
                    }}
                    className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-lg bg-slate-50 text-slate-700 cursor-pointer"
                  >
                    <option value={10}>10 / pág</option>
                    <option value={20}>20 / pág</option>
                    <option value={50}>50 / pág</option>
                    <option value={100}>100 / pág</option>
                    <option value={9999}>Todos</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePaymentsPage <= 1}
                    onClick={() => setPaymentsPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Anterior
                  </button>
                  <span className="font-semibold text-slate-800">Página {safePaymentsPage} de {totalPaymentsPages}</span>
                  <button
                    type="button"
                    disabled={safePaymentsPage >= totalPaymentsPages}
                    onClick={() => setPaymentsPage((p) => Math.min(totalPaymentsPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    Próxima <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB: EXPENSES */}
      {activeSubTab === 'EXPENSES' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Despesas e Custos Operacionais</h2>
              <p className="text-xs text-slate-500">Controle de combustível, manutenção da frota, taxas do Detran e seguros</p>
            </div>
            <button
              onClick={openNewExpenseModal}
              className="flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Lançar Despesa
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Combustível Total</span>
              <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
                {formatCurrencyBRL(
                  expenses
                    .filter((e) => e.categoria === 'COMBUSTIVEL' && e.status === 'PAGA')
                    .reduce((a, b) => a + b.valorCentavos, 0)
                )}
              </p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Manutenção e Revisões</span>
              <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
                {formatCurrencyBRL(
                  expenses
                    .filter((e) => e.categoria === 'MANUTENCAO_VEICULO' && e.status === 'PAGA')
                    .reduce((a, b) => a + b.valorCentavos, 0)
                )}
              </p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Taxas Detran / CFC</span>
              <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
                {formatCurrencyBRL(
                  expenses
                    .filter((e) => e.categoria === 'TAXAS_DETRAN' && e.status === 'PAGA')
                    .reduce((a, b) => a + b.valorCentavos, 0)
                )}
              </p>
            </div>
          </div>

          {/* Barra de Filtros de Despesas */}
          <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                aria-label="Buscar despesas"
                type="text"
                placeholder="Buscar despesa por descrição ou categoria..."
                value={expensesSearch}
                onChange={(e) => {
                  setExpensesSearch(e.target.value);
                  setExpensesPage(1);
                }}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none bg-slate-50/50 focus:bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrar status de despesa"
                value={expensesStatus}
                onChange={(e) => {
                  setExpensesStatus(e.target.value as any);
                  setExpensesPage(1);
                }}
                className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">Status: Todos ({expenses.length})</option>
                <option value="PAGA">Pagas</option>
                <option value="PENDENTE">Pendentes</option>
              </select>
              <select
                aria-label="Quantidade de despesas por página"
                value={expensesPageSize}
                onChange={(e) => {
                  setExpensesPageSize(Number(e.target.value));
                  setExpensesPage(1);
                }}
                className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
              >
                <option value={10}>Exibir: 10 por página</option>
                <option value={20}>Exibir: 20 por página</option>
                <option value={50}>Exibir: 50 por página</option>
                <option value={100}>Exibir: 100 por página</option>
                <option value={9999}>Exibir: Todos ({filteredExpenses.length})</option>
              </select>
            </div>
          </div>

          {/* Mobile Card Stack for Expenses */}
          <div className="md:hidden space-y-3">
            {paginatedExpenses.map((exp) => {
              const vehicle = vehicles.find((v) => v.id === exp.veiculoId);
              return (
                <div key={exp.id} className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-slate-900 text-sm break-words">{exp.descricao}</h4>
                      <span className="inline-block px-2 py-0.5 mt-1 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                        {exp.categoria.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold shrink-0 ${
                        exp.status === 'PAGA'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {exp.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
                    <div>
                      <span className="text-xs uppercase font-bold font-bold text-slate-400 block">Veículo</span>
                      <span className="text-slate-700 font-medium break-words">
                        {vehicle ? `${vehicle.modelo.split(' ')[0]} (${vehicle.placa})` : 'Geral / Nenhum'}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs uppercase font-bold font-bold text-slate-400 block">Vencimento</span>
                      <span className="font-mono text-slate-800 font-semibold">{formatDateBR(exp.dataVencimento)}</span>
                    </div>
                    <div className="col-span-2 pt-1 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs text-slate-500 font-medium block">Valor Total</span>
                        <span className="font-mono font-black text-sm text-slate-900">
                          {formatCurrencyBRL(exp.valorCentavos)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditExpenseModal(exp)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Expenses Table */}
          <div className="hidden md:block border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-xs font-bold text-slate-700">
                  <tr>
                    <th className="py-3 px-4">Descrição</th>
                    <th className="py-3 px-4">Categoria</th>
                    <th className="py-3 px-4">Veículo Vinculado</th>
                    <th className="py-3 px-4">Vencimento</th>
                    <th className="py-3 px-4">Valor</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {paginatedExpenses.map((exp) => {
                    const vehicle = vehicles.find((v) => v.id === exp.veiculoId);
                    return (
                      <tr key={exp.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900">{exp.descricao}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                            {exp.categoria.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {vehicle ? `${vehicle.modelo.split(' ')[0]} (${vehicle.placa})` : 'Geral'}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">{formatDateBR(exp.dataVencimento)}</td>
                        <td className="py-3 px-4 font-bold text-slate-900 font-mono">
                          {formatCurrencyBRL(exp.valorCentavos)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-semibold ${
                              exp.status === 'PAGA'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {exp.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openEditExpenseModal(exp)}
                            title="Editar lançamento de despesa"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {filteredExpenses.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 bg-white px-4 sm:pr-20 py-3 rounded-2xl border border-slate-200 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Mostrando <strong>{(safeExpensesPage - 1) * effectiveExpensesPageSize + 1}–{Math.min(safeExpensesPage * effectiveExpensesPageSize, filteredExpenses.length)}</strong> de <strong>{filteredExpenses.length}</strong> despesa(s)
                </span>
                <select
                  aria-label="Registros por página (Despesas)"
                  value={expensesPageSize}
                  onChange={(e) => {
                    setExpensesPageSize(Number(e.target.value));
                    setExpensesPage(1);
                  }}
                  className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-lg bg-slate-50 text-slate-700 cursor-pointer"
                >
                  <option value={10}>10 / pág</option>
                  <option value={20}>20 / pág</option>
                  <option value={50}>50 / pág</option>
                  <option value={100}>100 / pág</option>
                  <option value={9999}>Todos</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeExpensesPage <= 1}
                  onClick={() => setExpensesPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Anterior
                </button>
                <span className="font-semibold text-slate-800">Página {safeExpensesPage} de {totalExpensesPages}</span>
                <button
                  type="button"
                  disabled={safeExpensesPage >= totalExpensesPages}
                  onClick={() => setExpensesPage((p) => Math.min(totalExpensesPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Próxima <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB: INVESTMENTS */}
      {activeSubTab === 'INVESTMENTS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Investimentos & Planejamento Financeiro</h2>
              <p className="text-xs text-slate-500">Reserva de emergência, troca planejada de veículos e melhorias da autoescola</p>
            </div>
            <button
              onClick={() => setShowNewInvestmentModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Novo Plano de Investimento
            </button>
          </div>

          {/* BANNER EDUCATIVO DE SAÚDE FINANCEIRA */}
          {onNavigateToFinancialHealth && (
            <div className="bg-gradient-to-r from-indigo-900 to-purple-900 text-white p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                  <HeartPulse className="w-5 h-5 text-pink-300" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-white">
                    Novo Guia: Saúde Financeira & Metodologia dos 4 Potes
                  </h4>
                  <p className="text-xs sm:text-xs text-indigo-200">
                    Aprenda a provisionar a troca de veículos pelo DETRAN, calcular o custo real por aula e evitar imprevistos.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onNavigateToFinancialHealth}
                className="px-3.5 py-1.5 bg-white text-indigo-900 text-xs font-bold rounded-xl hover:bg-indigo-50 transition-colors shrink-0 cursor-pointer shadow-xs"
              >
                Abrir Saúde Financeira →
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {investments.map((inv) => {
              const progresso = Math.min(100, Math.round((inv.valorAcumuladoCentavos / inv.valorMetaCentavos) * 100));
              return (
                <div key={inv.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                        {inv.categoria.replace(/_/g, ' ')}
                      </span>
                      <h3 className="text-base font-bold text-slate-900 mt-1">{inv.titulo}</h3>
                      {inv.notas && <p className="text-xs text-slate-500">{inv.notas}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEditInvestment(inv)}
                        title="Editar planejamento"
                        className="p-1.5 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteInvestment(inv)}
                        title="Excluir planejamento"
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-600">Acumulado: {formatCurrencyBRL(inv.valorAcumuladoCentavos)}</span>
                      <span className="text-slate-900 font-bold">{progresso}% da Meta ({formatCurrencyBRL(inv.valorMetaCentavos)})</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                      <div
                        className="bg-purple-600 h-3 rounded-full transition-all duration-500"
                        style={{ width: `${progresso}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      Aporte Mensal: <strong>{formatCurrencyBRL(inv.aporteMensalCentavos)}</strong>
                    </span>
                    <button
                      onClick={() => {
                        db.makeInvestmentContribution(inv.id, inv.aporteMensalCentavos, currentUser.id);
                        // Trigger re-render
                        setActiveSubTab('INVESTMENTS');
                      }}
                      className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      + Aporte do Mês
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB: DRE */}
      {activeSubTab === 'DRE' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div>
            <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
              Demonstrativo de Resultado do Exercício
            </span>
            <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
              DRE Gerencial do Período · {currentOrg.nome}
            </h2>
            <p className="text-xs text-slate-500">
              Visão consolidada de receitas brutas, deduções de taxas bancárias/cartão, custos operacionais e margem líquida.
            </p>
          </div>

          <div className="divide-y divide-slate-200 text-xs sm:text-sm">
            {/* 1. Receita Bruta */}
            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 font-bold text-slate-900">
              <span className="flex items-center gap-2">
                <ArrowUpRight className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>(+) RECEITA BRUTA COM AULAS E PACOTES</span>
              </span>
              <span className="font-mono text-sm sm:text-base text-emerald-600 text-right">
                {formatCurrencyBRL(totalRecebidoCentavos)}
              </span>
            </div>

            {/* 2. Deduções / Taxas */}
            <div className="py-2 pl-3 sm:pl-6 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-slate-600">
              <span>(-) Taxas de Intermediação & Cartão de Crédito</span>
              <span className="font-mono text-red-600 text-right">
                ({formatCurrencyBRL(totalTaxasCartaoCentavos)})
              </span>
            </div>

            {/* 3. Receita Líquida */}
            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 font-bold text-slate-900 bg-slate-50 px-3 rounded-lg">
              <span>(=) RECEITA OPERACIONAL LÍQUIDA</span>
              <span className="font-mono text-sm sm:text-base text-right">{formatCurrencyBRL(totalReceitaLiquidaCentavos)}</span>
            </div>

            {/* 4. Custos e Despesas */}
            <div className="py-3 font-semibold text-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="flex items-center gap-2">
                  <ArrowDownRight className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>(-) DESPESAS OPERACIONAIS TOTAIS</span>
                </span>
                <span className="font-mono text-amber-700 font-bold text-right">
                  ({formatCurrencyBRL(totalDespesasCentavos)})
                </span>
              </div>
              <div className="pl-3 sm:pl-6 pt-2 space-y-1.5 text-slate-500 text-xs font-normal">
                <div className="flex justify-between items-center gap-2">
                  <span className="truncate">Combustível e Abastecimentos</span>
                  <span className="font-mono shrink-0">
                    {formatCurrencyBRL(
                      expenses.filter((e) => e.categoria === 'COMBUSTIVEL').reduce((a, b) => a + b.valorCentavos, 0)
                    )}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="truncate">Manutenção Preventiva e Corretiva da Frota</span>
                  <span className="font-mono shrink-0">
                    {formatCurrencyBRL(
                      expenses.filter((e) => e.categoria === 'MANUTENCAO_VEICULO').reduce((a, b) => a + b.valorCentavos, 0)
                    )}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="truncate">Taxas e Credenciamento Detran</span>
                  <span className="font-mono shrink-0">
                    {formatCurrencyBRL(
                      expenses.filter((e) => e.categoria === 'TAXAS_DETRAN').reduce((a, b) => a + b.valorCentavos, 0)
                    )}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="truncate">Seguro e Proteção Veicular</span>
                  <span className="font-mono shrink-0">
                    {formatCurrencyBRL(
                      expenses.filter((e) => e.categoria === 'SEGURO').reduce((a, b) => a + b.valorCentavos, 0)
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* 5. Lucro Líquido */}
            <div className="py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1 font-extrabold text-sm sm:text-base bg-blue-50 px-3 sm:px-4 rounded-xl border border-blue-200 text-blue-950">
              <span className="leading-snug">(=) RESULTADO LÍQUIDO DO EXERCÍCIO</span>
              <span className={`font-mono text-base sm:text-lg text-right ${saldoFinalCaixaCentavos >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                {formatCurrencyBRL(saldoFinalCaixaCentavos)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB: PACKAGES */}
      {activeSubTab === 'PACKAGES' && (
        <PackagesManager currentOrg={currentOrg} currentUser={currentUser} />
      )}

      {/* SUB-TAB: COUPONS */}
      {activeSubTab === 'COUPONS' && (
        <CouponsManager scope="ALUNO" currentUser={currentUser} currentOrg={currentOrg} />
      )}

      {/* SUB-TAB: IRPF / CARNÊ-LEÃO */}
      {activeSubTab === 'IRPF' && (() => {
        const monthsWithActivity = irpfReportData.meses.filter(
          (m) => m.receitaBrutaCentavos > 0 || m.despesasOperacionaisCentavos > 0
        ).length;
        const operatingExpenseRatioPct =
          irpfReportData.totais.receitaBrutaCentavos > 0
            ? Math.min(
                100,
                Math.round(
                  (irpfReportData.totais.despesasOperacionaisCentavos /
                    irpfReportData.totais.receitaBrutaCentavos) *
                    100
                )
              )
            : 0;

        // Filtro Tabela 1: Meses
        const filteredIrpfMonths = irpfReportData.meses.filter((m) => {
          if (irpfMonthFilter === 'ALL') return true;
          if (irpfMonthFilter === 'COM_MOVIMENTO') {
            return m.receitaBrutaCentavos > 0 || m.despesasOperacionaisCentavos > 0;
          }
          return String(m.mesNumero) === irpfMonthFilter;
        });
        const pagedIrpfMonths = paginateList(filteredIrpfMonths, irpfMonthsPage, irpfMonthsPageSize);

        // Filtro Tabela 2: Alunos Pagantes (Fontes Pagadoras CPF)
        const allIrpfPaymentMethods = Array.from(
          new Set(irpfReportData.alunos.flatMap((a) => a.metodos || []))
        ).sort();
        const filteredIrpfStudents = irpfReportData.alunos
          .filter((a) => {
            if (irpfStudentsMethod !== 'ALL' && !(a.metodos || []).includes(irpfStudentsMethod)) {
              return false;
            }
            const q = irpfStudentsSearch.trim().toLowerCase();
            if (!q) return true;
            return (
              a.nome.toLowerCase().includes(q) ||
              (a.cpf || '').toLowerCase().includes(q) ||
              (a.telefone || '').toLowerCase().includes(q)
            );
          })
          .sort((a, b) => {
            if (irpfStudentsSort === 'NOME_ASC') return a.nome.localeCompare(b.nome, 'pt-BR');
            if (irpfStudentsSort === 'RECIBOS_DESC') return b.totalPagamentos - a.totalPagamentos;
            return b.totalAnoCentavos - a.totalAnoCentavos;
          });
        const pagedIrpfStudents = paginateList(
          filteredIrpfStudents,
          irpfStudentsPage,
          irpfStudentsPageSize
        );

        // Filtro Tabela 3: Livro-Caixa & Investimentos
        const filteredIrpfDeductions = irpfReportData.despesasPorCategoria.filter((cat) => {
          const q = irpfDeductionsSearch.trim().toLowerCase();
          if (!q) return true;
          return cat.categoria.replace(/_/g, ' ').toLowerCase().includes(q);
        });
        const pagedIrpfDeductions = paginateList(
          filteredIrpfDeductions,
          irpfDeductionsPage,
          irpfDeductionsPageSize
        );
        const pagedIrpfInvestments = paginateList(
          irpfReportData.investimentos,
          irpfInvestmentsPage,
          irpfInvestmentsPageSize
        );

        return (
        <div className="space-y-5">
          {/* IRPF Header & Actions */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold shrink-0">
                    <ShieldCheck className="w-5 h-5 text-emerald-700" />
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Relatório de apoio ao IRPF
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider">
                    Autônomo (PF)
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 max-w-2xl">
                  Recebimentos e despesas pagas no ano. As despesas são gerenciais e aguardam classificação fiscal.
                </p>
              </div>

              {/* Year Selector & Export Buttons */}
              <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-start lg:justify-end">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                  {[2026, 2025, 2024].map((year) => (
                    <button
                      key={year}
                      type="button"
                      onClick={() => {
                        setIrpfYear(year);
                        setIrpfMonthsPage(1);
                        setIrpfStudentsPage(1);
                        setIrpfDeductionsPage(1);
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        irpfYear === year
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {year}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleDownloadIrpfCsv}
                  className="flex items-center gap-1.5 px-3 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-xs"
                  title="Exportar planilha formatada para envio à contabilidade"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>CSV p/ Contador</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadIrpfPdf}
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-sm hover:shadow"
                  title="Baixar relatório de apoio em PDF"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar relatório em PDF</span>
                </button>
              </div>
            </div>

            {irpfFeedbackMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">{irpfFeedbackMsg}</span>
              </div>
            )}

            {/* Cards de Resumo Fiscal do Ano */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-[11px] uppercase font-bold text-slate-500 block">
                  1. Receita Bruta Anual (PF)
                </span>
                <p className="text-xl font-black text-slate-900 font-mono mt-1">
                  {formatCurrencyBRL(irpfReportData.totais.receitaBrutaCentavos)}
                </p>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  {irpfReportData.alunos.length} pagador(es) PF · {monthsWithActivity} mês(es) ativo(s)
                </span>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-[11px] uppercase font-bold text-slate-500 block">
                  2. Despesas operacionais pagas
                </span>
                <p className="text-xl font-black text-rose-700 font-mono mt-1">
                  {formatCurrencyBRL(irpfReportData.totais.despesasOperacionaisCentavos)}
                </p>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  {operatingExpenseRatioPct}% da receita bruta em despesas
                </span>
              </div>

              <div className="bg-emerald-50/80 p-4 rounded-xl border border-emerald-200">
                <span className="text-[11px] uppercase font-bold text-emerald-800 block">
                  3. Resultado gerencial
                </span>
                <p className="text-xl font-black text-emerald-700 font-mono mt-1">
                  {formatCurrencyBRL(irpfReportData.totais.rendimentoLiquidoCentavos)}
                </p>
                <span className="text-[11px] text-emerald-800 mt-0.5 block font-semibold">
                  Recebimentos menos despesas pagas
                </span>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-[11px] uppercase font-bold text-slate-500 block">
                  4. Investimentos Acumulados
                </span>
                <p className="text-xl font-black text-purple-700 font-mono mt-1">
                  {formatCurrencyBRL(irpfReportData.totais.totalInvestimentosCentavos)}
                </p>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  {irpfReportData.investimentos.length} plano(s) de reserva/frota
                </span>
              </div>
            </div>
          </div>

          {/* Navegação Segmentada das Seções do IRPF / Carnê-Leão */}
          <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'MENSAL' as const, label: 'Movimentação Mensal', icon: Calendar, badge: monthsWithActivity },
              { id: 'ALUNOS' as const, label: 'Fontes Pagadoras (CPF)', icon: Users, badge: irpfReportData.alunos.length },
              { id: 'LIVRO_CAIXA' as const, label: 'Despesas e investimentos', icon: Fuel, badge: irpfReportData.despesasPorCategoria.length },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = irpfSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setIrpfSection(tab.id)}
                  className={`flex-1 min-w-fit flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-200' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {/* SEÇÃO 1: MOVIMENTAÇÃO MENSAL */}
          {irpfSection === 'MENSAL' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs space-y-3.5 p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    Movimentação mensal de {irpfYear}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Mês a mês para preenchimento da ficha de Rendimentos do Trabalho Não-Assalariado no Carnê-Leão Web
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filtrar mês do Carnê-Leão"
                    value={irpfMonthFilter}
                    onChange={(e) => {
                      setIrpfMonthFilter(e.target.value);
                      setIrpfMonthsPage(1);
                    }}
                    className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
                  >
                    <option value="ALL">Todos os 12 meses</option>
                    <option value="COM_MOVIMENTO">Apenas meses com movimento ({monthsWithActivity})</option>
                    {irpfReportData.meses.map((m) => (
                      <option key={m.mesNumero} value={String(m.mesNumero)}>
                        {m.mesNome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-xs font-bold text-slate-700">
                      <tr>
                        <th className="py-2.5 px-3">Mês</th>
                        <th className="py-2.5 px-3 text-right">Receita Bruta (R$)</th>
                        <th className="py-2.5 px-3 text-right">Despesas pagas (R$)</th>
                        <th className="py-2.5 px-3 text-right">Resultado gerencial (R$)</th>
                        <th className="py-2.5 px-3 text-center">Alunos Pagantes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700 font-mono">
                      {pagedIrpfMonths.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-400 font-sans">
                            Nenhum mês encontrado com o filtro selecionado.
                          </td>
                        </tr>
                      ) : (
                        pagedIrpfMonths.pageItems.map((m) => (
                          <tr key={m.mesNumero} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 font-sans font-semibold text-slate-900">
                              {m.mesNome}
                            </td>
                            <td className="py-2.5 px-3 text-right font-medium text-slate-800">
                              {formatCurrencyBRL(m.receitaBrutaCentavos)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-rose-700">
                              {formatCurrencyBRL(m.despesasOperacionaisCentavos)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                              {formatCurrencyBRL(m.rendimentoLiquidoCentavos)}
                            </td>
                            <td className="py-2.5 px-3 text-center font-sans text-slate-600">
                              {m.totalAlunosPagantes} aluno(s)
                            </td>
                          </tr>
                        ))
                      )}
                      <tr className="bg-slate-100/80 font-bold border-t-2 border-slate-300 text-slate-900">
                        <td className="py-3 px-3 font-sans">TOTAL ANUAL ({irpfYear})</td>
                        <td className="py-3 px-3 text-right text-slate-900">
                          {formatCurrencyBRL(irpfReportData.totais.receitaBrutaCentavos)}
                        </td>
                        <td className="py-3 px-3 text-right text-rose-700">
                          {formatCurrencyBRL(irpfReportData.totais.despesasOperacionaisCentavos)}
                        </td>
                        <td className="py-3 px-3 text-right text-emerald-800">
                          {formatCurrencyBRL(irpfReportData.totais.rendimentoLiquidoCentavos)}
                        </td>
                        <td className="py-3 px-3 text-center font-sans text-slate-900">
                          {irpfReportData.totais.totalAlunosAtendidos} atendido(s)
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <ListPaginationBar
                totalItems={filteredIrpfMonths.length}
                currentPage={pagedIrpfMonths.safePage}
                pageSize={irpfMonthsPageSize}
                onPageChange={setIrpfMonthsPage}
                onPageSizeChange={setIrpfMonthsPageSize}
                itemLabel="mês(es)"
                pageSizeOptions={[6, 12]}
                compact
              />
            </div>
          )}

          {/* SEÇÃO 2: DISCRIMINAÇÃO INDIVIDUAL POR ALUNO (FONTE PAGADORA COM CPF) */}
          {irpfSection === 'ALUNOS' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs space-y-3.5 p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-600" />
                    Discriminação Individual por Aluno (Fontes Pagadoras PF com CPF)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Exigência da Receita Federal: lançamento dos rendimentos individualizados por CPF do pagador
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full shrink-0">
                  {filteredIrpfStudents.length} de {irpfReportData.alunos.length} pagador(es)
                </span>
              </div>

              {/* Filtros da Tabela de Fontes Pagadoras */}
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    aria-label="Buscar aluno pagador por nome, CPF ou telefone"
                    type="text"
                    placeholder="Buscar por nome do aluno, CPF ou telefone..."
                    value={irpfStudentsSearch}
                    onChange={(e) => {
                      setIrpfStudentsSearch(e.target.value);
                      setIrpfStudentsPage(1);
                    }}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-emerald-600 focus:outline-none bg-slate-50/50 focus:bg-white"
                  />
                </div>
                <select
                  aria-label="Filtrar por forma de pagamento"
                  value={irpfStudentsMethod}
                  onChange={(e) => {
                    setIrpfStudentsMethod(e.target.value);
                    setIrpfStudentsPage(1);
                  }}
                  className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
                >
                  <option value="ALL">Forma: Todas</option>
                  {allIrpfPaymentMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Ordenar fontes pagadoras"
                  value={irpfStudentsSort}
                  onChange={(e) => {
                    setIrpfStudentsSort(e.target.value as any);
                    setIrpfStudentsPage(1);
                  }}
                  className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
                >
                  <option value="VALOR_DESC">Maior valor pago</option>
                  <option value="NOME_ASC">Ordem alfabética (A–Z)</option>
                  <option value="RECIBOS_DESC">Mais recibos</option>
                </select>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-xs font-bold text-slate-700">
                      <tr>
                        <th className="py-2.5 px-3">Nome do Aluno</th>
                        <th className="py-2.5 px-3">CPF (Obrigatório RFB)</th>
                        <th className="py-2.5 px-3">Telefone</th>
                        <th className="py-2.5 px-3 text-right">Total Pago no Ano</th>
                        <th className="py-2.5 px-3">Formas de Pagamento</th>
                        <th className="py-2.5 px-3 text-center">Comprovantes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {pagedIrpfStudents.pageItems.map((aluno) => (
                        <tr key={aluno.alunoId} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                            {aluno.nome}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-blue-800 whitespace-nowrap">
                            {aluno.cpf}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap font-mono">
                            {aluno.telefone || '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-black font-mono text-emerald-700 whitespace-nowrap">
                            {formatCurrencyBRL(aluno.totalAnoCentavos)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 text-xs">
                            {aluno.metodos.join(', ')}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-xs">
                              {aluno.totalPagamentos} recibo(s)
                            </span>
                          </td>
                        </tr>
                      ))}
                      {pagedIrpfStudents.pageItems.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-400">
                            Nenhum pagamento encontrado para o filtro selecionado em {irpfYear}.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <ListPaginationBar
                totalItems={filteredIrpfStudents.length}
                currentPage={pagedIrpfStudents.safePage}
                pageSize={irpfStudentsPageSize}
                onPageChange={setIrpfStudentsPage}
                onPageSizeChange={setIrpfStudentsPageSize}
                itemLabel="pagador(es)"
              />
            </div>
          )}

          {/* SEÇÃO 3: DESPESAS LIVRO-CAIXA & INVESTIMENTOS */}
          {irpfSection === 'LIVRO_CAIXA' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Livro-Caixa Despesas */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Fuel className="w-4 h-4 text-amber-600" />
                      Despesas operacionais pagas ({irpfYear})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Gastos registrados no Financeiro, sem classificação fiscal automática
                    </p>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    aria-label="Filtrar categoria de despesa"
                    type="text"
                    placeholder="Filtrar categoria..."
                    value={irpfDeductionsSearch}
                    onChange={(e) => {
                      setIrpfDeductionsSearch(e.target.value);
                      setIrpfDeductionsPage(1);
                    }}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-amber-600 focus:outline-none bg-slate-50/50 focus:bg-white"
                  />
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-xs font-bold text-slate-700">
                      <tr>
                        <th className="py-2 px-3">Categoria Operacional</th>
                        <th className="py-2 px-3 text-center">Lançamentos</th>
                        <th className="py-2 px-3 text-right">Total pago</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedIrpfDeductions.pageItems.map((cat) => (
                        <tr key={cat.categoria} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-semibold text-slate-800">
                            {cat.categoria.replace(/_/g, ' ')}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-slate-600">
                            {cat.quantidade}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold font-mono text-rose-700">
                            {formatCurrencyBRL(cat.totalCentavos)}
                          </td>
                        </tr>
                      ))}
                      {pagedIrpfDeductions.pageItems.length === 0 && (
                        <tr>
                          <td colSpan={3} className="py-4 text-center text-slate-400">
                            Nenhuma despesa paga encontrada em {irpfYear}.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <ListPaginationBar
                  totalItems={filteredIrpfDeductions.length}
                  currentPage={pagedIrpfDeductions.safePage}
                  pageSize={irpfDeductionsPageSize}
                  onPageChange={setIrpfDeductionsPage}
                  onPageSizeChange={setIrpfDeductionsPageSize}
                  itemLabel="categoria(s)"
                  compact
                />
              </div>

              {/* Investimentos & Reserva */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-purple-600" />
                    Planejamento Patrimonial & Investimentos
                  </h3>
                  <p className="text-xs text-slate-500">
                    Aportes realizados em reservas para manutenção e expansão de frotas
                  </p>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-xs font-bold text-slate-700">
                      <tr>
                        <th className="py-2 px-3">Plano de Investimento</th>
                        <th className="py-2 px-3 text-right">Acumulado</th>
                        <th className="py-2 px-3 text-right">Meta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedIrpfInvestments.pageItems.map((inv, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-semibold text-slate-800">
                            {inv.titulo}
                            <span className="block text-xs text-purple-700 uppercase font-mono">
                              {inv.categoria.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold font-mono text-purple-700">
                            {formatCurrencyBRL(inv.valorAcumuladoCentavos)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                            {formatCurrencyBRL(inv.valorMetaCentavos)}
                          </td>
                        </tr>
                      ))}
                      {pagedIrpfInvestments.pageItems.length === 0 && (
                        <tr>
                          <td colSpan={3} className="py-4 text-center text-slate-400">
                            Nenhum investimento registrado.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <ListPaginationBar
                  totalItems={irpfReportData.investimentos.length}
                  currentPage={pagedIrpfInvestments.safePage}
                  pageSize={irpfInvestmentsPageSize}
                  onPageChange={setIrpfInvestmentsPage}
                  onPageSizeChange={setIrpfInvestmentsPageSize}
                  itemLabel="investimento(s)"
                  compact
                />
              </div>
            </div>
          )}
        </div>
        );
      })()}

      {/* MODAL: REGISTRAR PAGAMENTO */}
      {showPaymentModal && selectedAccountForPayment && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">Registrar Pagamento / Amortização</h3>
              <button disabled={paymentSubmitting} onClick={() => setShowPaymentModal(false)} className="text-slate-400 hover:text-slate-700 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPayment} className="mt-4 space-y-4 text-xs overflow-y-auto flex-1 pr-0.5">
              {paymentError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                  <span>{paymentError}</span>
                </div>
              )}

              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <p className="text-slate-500">Conta: <strong className="text-slate-900">{selectedAccountForPayment.descricao}</strong></p>
                <p className="text-slate-500">Saldo Devedor Atual: <strong className="text-blue-700 font-mono">{formatCurrencyBRL(selectedAccountForPayment.saldoDevedorCentavos)}</strong></p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Valor do Pagamento (R$) *</label>
                <input aria-label="Valor do Pagamento (R$) *"
                  type="number"
                  step="0.01"
                  required
                  value={paymentForm.valorReais}
                  onChange={(e) => setPaymentForm({ ...paymentForm, valorReais: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-bold font-mono border border-slate-300 rounded-xl focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Método de Pagamento *</label>
                <select aria-label="Método de Pagamento *"
                  value={paymentForm.metodo}
                  onChange={(e) => setPaymentForm({ ...paymentForm, metodo: e.target.value as any })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-emerald-600 focus:outline-none bg-white font-medium"
                >
                  <option value="PIX">PIX (Instantâneo)</option>
                  <option value="CARTAO_CREDITO">Cartão de Crédito (Parcelado)</option>
                  <option value="DINHEIRO">Dinheiro em Espécie</option>
                  <option value="TRANSFERENCIA">Transferência / TED</option>
                </select>
              </div>

              {paymentForm.metodo === 'CARTAO_CREDITO' && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-2">
                  <label className="block font-semibold text-blue-900">Número de Parcelas</label>
                  <select aria-label="Número de Parcelas"
                    value={paymentForm.parcelas}
                    onChange={(e) => setPaymentForm({ ...paymentForm, parcelas: parseInt(e.target.value, 10) })}
                    className="w-full px-3 py-1.5 border border-blue-300 rounded-lg bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 10, 12].map((n) => (
                      <option key={n} value={n}>
                        {n}x de {formatCurrencyBRL(Math.round(((parseFloat(paymentForm.valorReais || '0') * 100) / n)))}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-blue-700">
                    Taxa estimada da maquininha: ~{(paymentForm.parcelas === 1 ? 3.0 : 3.5 + paymentForm.parcelas * 0.5).toFixed(1)}% deduzida no DRE.
                  </p>
                </div>
              )}

              {paymentForm.metodo === 'PIX' && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" />
                      Chave PIX de Recebimento ({pixConfig.tipoChavePix})
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowPixConfigModal(true)}
                      className="text-xs text-emerald-700 hover:text-emerald-950 font-bold underline cursor-pointer"
                    >
                      Alterar chave
                    </button>
                  </div>
                  <p className="font-mono font-bold text-sm text-emerald-950">{pixConfig.chavePix}</p>
                  <p className="text-xs text-emerald-700">Beneficiário: {pixConfig.beneficiarioPix}</p>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Observações do Recibo</label>
                <input aria-label="Observações do Recibo"
                  type="text"
                  placeholder="Ex: Pago via comprovante enviado no WhatsApp"
                  value={paymentForm.observacao}
                  onChange={(e) => setPaymentForm({ ...paymentForm, observacao: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={paymentSubmitting} onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={paymentSubmitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold cursor-pointer"
                >
                  {paymentSubmitting ? 'Confirmando…' : 'Confirmar Recebimento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVA DESPESA */}
      {showNewExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">
                {editingExpense ? 'Editar Lançamento de Despesa' : 'Lançar Nova Despesa'}
              </h3>
              <button
                onClick={() => {
                  setShowNewExpenseModal(false);
                  setEditingExpense(null);
                }}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="mt-4 space-y-3.5 text-xs overflow-y-auto flex-1 pr-0.5">
              {/* 1º: Categoria (filtra automaticamente os tipos abaixo) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">1. Categoria *</label>
                  <select
                    aria-label="Categoria *"
                    value={expenseForm.categoria}
                    onChange={(e) => handleExpenseCategoryChange(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 border border-amber-400 rounded-xl bg-amber-50/30 font-semibold text-slate-900 focus:border-amber-600 focus:outline-none"
                  >
                    <option value="COMBUSTIVEL">Combustível</option>
                    <option value="MANUTENCAO_VEICULO">Manutenção Veículo</option>
                    <option value="ALIMENTACAO">Alimentação</option>
                    <option value="TAXAS_DETRAN">Taxas Detran / CFC</option>
                    <option value="SEGURO">Seguro</option>
                    <option value="MARKETING">Marketing & Anúncios</option>
                    <option value="SISTEMAS_TELEFONIA">Sistemas & Telefonia</option>
                    <option value="OUTROS">Outros</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Valor (R$) *</label>
                  <input aria-label="Valor (R$) *"
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={expenseForm.valorReais}
                    onChange={(e) => setExpenseForm({ ...expenseForm, valorReais: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              {/* 2º: Tipo correspondente à Categoria selecionada */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  2. Tipo de Manutenção / Despesa *
                </label>
                <select
                  aria-label="Tipo de Manutenção / Despesa *"
                  value={selectedMaintenanceType}
                  onChange={(e) => handleMaintenanceTypeChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:border-amber-600 focus:outline-none font-medium"
                >
                  {getExpenseItemsByCategory(expenseForm.categoria).map((item, idx) => (
                    <option key={item.id} value={item.id}>
                      {String(idx + 1).padStart(2, '0')}. {item.label}
                    </option>
                  ))}
                  <option value={EXPENSE_OTHER_OPTION}>
                    Outro (Digitar manualmente...)
                  </option>
                </select>
              </div>

              {selectedMaintenanceType === EXPENSE_OTHER_OPTION ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Digite o Tipo / Descrição da Despesa *
                  </label>
                  <input
                    aria-label="Digite o Tipo / Descrição da Despesa *"
                    type="text"
                    required
                    placeholder="Ex: Troca de retrovisor, almoço com aluno, estacionamento..."
                    value={expenseForm.descricao}
                    onChange={(e) => setExpenseForm({ ...expenseForm, descricao: e.target.value })}
                    className="w-full px-3 py-2 border border-amber-400 rounded-xl focus:border-amber-600 focus:outline-none bg-amber-50/30"
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Detalhes / Complemento <span className="font-normal text-slate-500">(opcional)</span>
                  </label>
                  <input
                    aria-label="Detalhes ou complemento da despesa"
                    type="text"
                    placeholder="Ex: Km 48.200, Posto Shell, Restaurante Central..."
                    value={expenseComplement}
                    onChange={(e) => setExpenseComplement(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-amber-600 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Veículo Relacionado</label>
                <select aria-label="Veículo Relacionado"
                  value={expenseForm.veiculoId}
                  onChange={(e) => setExpenseForm({ ...expenseForm, veiculoId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="">Nenhum / Custo Geral</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.modelo} ({v.placa})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {editingExpense ? 'Data de Lançamento (mantida)' : 'Data Vencimento'}
                  </label>
                  <input
                    aria-label={editingExpense ? 'Data de Lançamento (mantida)' : 'Data Vencimento'}
                    type="date"
                    required
                    disabled={Boolean(editingExpense)}
                    value={expenseForm.dataVencimento}
                    onChange={(e) => setExpenseForm({ ...expenseForm, dataVencimento: e.target.value })}
                    className={`w-full px-3 py-2 border rounded-xl ${
                      editingExpense
                        ? 'border-slate-200 bg-slate-100 text-slate-600 font-mono cursor-not-allowed'
                        : 'border-slate-300'
                    }`}
                  />
                  {editingExpense && (
                    <p className="mt-1 text-[10px] text-slate-500 font-medium">
                      A data original ({formatDateBR(editingExpense.dataVencimento)}) será preservada ao salvar.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select aria-label="Status"
                    value={expenseForm.status}
                    onChange={(e) => setExpenseForm({ ...expenseForm, status: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="PAGA">Já Pago</option>
                    <option value="PENDENTE">A Pagar</option>
                  </select>
                </div>
                {expenseForm.status === 'PAGA' && (
                  <label className="block min-w-0 font-semibold text-slate-700">
                    Data do pagamento
                    <input
                      type="date"
                      required
                      max={financeDate()}
                      value={expenseForm.dataPagamento}
                      onChange={(event) => setExpenseForm({ ...expenseForm, dataPagamento: event.target.value })}
                      className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                  </label>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewExpenseModal(false);
                    setEditingExpense(null);
                  }}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold cursor-pointer w-full sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-semibold cursor-pointer w-full sm:w-auto"
                >
                  {editingExpense ? 'Salvar Alterações' : 'Salvar Despesa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVO INVESTIMENTO */}
      {showNewInvestmentModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">Novo Plano de Investimento Mensal</h3>
              <button onClick={() => setShowNewInvestmentModal(false)} className="text-slate-400 hover:text-slate-700 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateInvestment} className="mt-4 space-y-3.5 text-xs overflow-y-auto flex-1 pr-0.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Título do Objetivo *</label>
                <input aria-label="Título do Objetivo *"
                  type="text"
                  required
                  placeholder="Ex: Aquisição do 2º Onix Duplo Comando"
                  value={investmentForm.titulo}
                  onChange={(e) => setInvestmentForm({ ...investmentForm, titulo: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-purple-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Categoria de Investimento *</label>
                <select aria-label="Categoria de Investimento *"
                  value={investmentForm.categoria}
                  onChange={(e) => setInvestmentForm({ ...investmentForm, categoria: e.target.value as any })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="RESERVA_EMERGENCIA">Reserva de Emergência</option>
                  <option value="FROTA_NOVO_VEICULO">Renovação / Novo Veículo</option>
                  <option value="CURSOS_ESPECIALIZACAO">Cursos & Especialização</option>
                  <option value="EQUIPAMENTOS_SIMULADORES">Equipamentos & Simuladores</option>
                  <option value="INFRAESTRUTURA">Infraestrutura</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Valor Meta (R$) *</label>
                  <input aria-label="Valor Meta (R$) *"
                    type="number"
                    step="0.01"
                    required
                    placeholder="50000.00"
                    value={investmentForm.valorMetaReais}
                    onChange={(e) => setInvestmentForm({ ...investmentForm, valorMetaReais: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Aporte Mensal (R$) *</label>
                  <input aria-label="Aporte Mensal (R$) *"
                    type="number"
                    step="0.01"
                    required
                    placeholder="1500.00"
                    value={investmentForm.aporteMensalReais}
                    onChange={(e) => setInvestmentForm({ ...investmentForm, aporteMensalReais: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewInvestmentModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold cursor-pointer w-full sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-semibold cursor-pointer w-full sm:w-auto"
                >
                  Criar Objetivo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR INVESTIMENTO */}
      {showEditInvestmentModal && editingInvestment && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900">Editar Plano de Investimento</h3>
                <p className="text-xs text-slate-500">Ajuste meta, categoria, valor acumulado ou aporte</p>
              </div>
              <button
                onClick={() => {
                  setShowEditInvestmentModal(false);
                  setEditingInvestment(null);
                }}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateInvestment} className="mt-4 space-y-3.5 text-xs overflow-y-auto flex-1 pr-0.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Título do Objetivo *</label>
                <input aria-label="Título do Objetivo *"
                  type="text"
                  required
                  placeholder="Ex: Aquisição do 2º Onix Duplo Comando"
                  value={investmentForm.titulo}
                  onChange={(e) => setInvestmentForm({ ...investmentForm, titulo: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-purple-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Categoria de Investimento *</label>
                <select aria-label="Categoria de Investimento *"
                  value={investmentForm.categoria}
                  onChange={(e) => setInvestmentForm({ ...investmentForm, categoria: e.target.value as any })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="RESERVA_EMERGENCIA">Reserva de Emergência</option>
                  <option value="FROTA_NOVO_VEICULO">Renovação / Novo Veículo</option>
                  <option value="CURSOS_ESPECIALIZACAO">Cursos & Especialização</option>
                  <option value="EQUIPAMENTOS_SIMULADORES">Equipamentos & Simuladores</option>
                  <option value="INFRAESTRUTURA">Infraestrutura</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Valor Meta (R$) *</label>
                  <input aria-label="Valor Meta (R$) *"
                    type="number"
                    step="0.01"
                    required
                    placeholder="50000.00"
                    value={investmentForm.valorMetaReais}
                    onChange={(e) => setInvestmentForm({ ...investmentForm, valorMetaReais: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Valor Já Acumulado (R$) *</label>
                  <input aria-label="Valor Já Acumulado (R$) *"
                    type="number"
                    step="0.01"
                    required
                    placeholder="12000.00"
                    value={investmentForm.valorAcumuladoReais}
                    onChange={(e) => setInvestmentForm({ ...investmentForm, valorAcumuladoReais: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Aporte Mensal (R$) *</label>
                  <input aria-label="Aporte Mensal (R$) *"
                    type="number"
                    step="0.01"
                    required
                    placeholder="1500.00"
                    value={investmentForm.aporteMensalReais}
                    onChange={(e) => setInvestmentForm({ ...investmentForm, aporteMensalReais: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Data Previsão / Conclusão</label>
                  <input aria-label="Data Previsão / Conclusão"
                    type="date"
                    value={investmentForm.dataPrevisao}
                    onChange={(e) => setInvestmentForm({ ...investmentForm, dataPrevisao: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditInvestmentModal(false);
                    setEditingInvestment(null);
                  }}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold cursor-pointer w-full sm:w-auto text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-semibold cursor-pointer w-full sm:w-auto"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVA COBRANÇA */}
      {showNewAccountModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">Lançar Nova Cobrança para Aluno</h3>
              <button onClick={() => setShowNewAccountModal(false)} className="text-slate-400 hover:text-slate-700 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="mt-4 space-y-3.5 text-xs overflow-y-auto flex-1 pr-0.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Selecione o Aluno *</label>
                <select aria-label="Selecione o Aluno *"
                  value={accountForm.alunoId}
                  onChange={(e) => setAccountForm({ ...accountForm, alunoId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  {[...students]
                    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
                    .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome} (CNH {s.categoriaCnh})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Descrição do Pacote / Serviço *</label>
                <input aria-label="Descrição do Pacote / Serviço *"
                  type="text"
                  required
                  value={accountForm.descricao}
                  onChange={(e) => setAccountForm({ ...accountForm, descricao: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Valor Total (R$) *</label>
                  <input aria-label="Valor Total (R$) *"
                    type="number"
                    step="0.01"
                    required
                    value={accountForm.valorTotalReais}
                    onChange={(e) => setAccountForm({ ...accountForm, valorTotalReais: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Data Vencimento *</label>
                  <input aria-label="Data Vencimento *"
                    type="date"
                    required
                    value={accountForm.dataVencimento}
                    onChange={(e) => setAccountForm({ ...accountForm, dataVencimento: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewAccountModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold cursor-pointer w-full sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold cursor-pointer w-full sm:w-auto"
                >
                  Gerar Cobrança
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR COBRANÇA */}
      {editingAccount && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="p-5 pb-3 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900">Editar Plano / Cobrança</h3>
                <p className="text-xs text-slate-500">
                  Aluno: <strong className="text-slate-800">{students.find((s) => s.id === editingAccount.alunoId)?.nome || 'Aluno'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                aria-label="Fechar modal de edição de cobrança"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEditAccount(e)} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="p-5 space-y-3.5 text-xs min-h-0 flex-1 overflow-y-auto">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Descrição do Plano / Serviço *</label>
                  <input
                    aria-label="Descrição do Plano / Serviço *"
                    type="text"
                    required
                    value={editAccountForm.descricao}
                    onChange={(e) => setEditAccountForm({ ...editAccountForm, descricao: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Valor Total (R$) *</label>
                    <input
                      aria-label="Valor Total da Cobrança (R$)"
                      type="number"
                      step="0.01"
                      min={editingAccount.valorPagoCentavos > 0 ? (editingAccount.valorPagoCentavos / 100).toFixed(2) : '0.01'}
                      required
                      value={editAccountForm.valorTotalReais}
                      onChange={(e) => setEditAccountForm({ ...editAccountForm, valorTotalReais: e.target.value })}
                      onBlur={() => {
                        if (editAccountForm.valorTotalReais === '') {
                          setEditAccountForm({ ...editAccountForm, valorTotalReais: (editingAccount.valorTotalCentavos / 100).toFixed(2) });
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                    />
                    {editingAccount.valorPagoCentavos > 0 && (
                      <span className="text-[11px] text-slate-500 mt-1 block">
                        Mínimo já pago: {formatCurrencyBRL(editingAccount.valorPagoCentavos)}
                      </span>
                    )}
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Data Vencimento *</label>
                    <input
                      aria-label="Data Vencimento da Cobrança"
                      type="date"
                      required
                      value={editAccountForm.dataVencimento}
                      onChange={(e) => setEditAccountForm({ ...editAccountForm, dataVencimento: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quantidade de Parcelas</label>
                  <input
                    aria-label="Quantidade de Parcelas"
                    type="number"
                    min={1}
                    max={24}
                    value={editAccountForm.parcelasTotal}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditAccountForm({ ...editAccountForm, parcelasTotal: val === '' ? '' : Math.max(1, parseInt(val, 10) || 1) });
                    }}
                    onBlur={() => {
                      if (editAccountForm.parcelasTotal === '' || Number(editAccountForm.parcelasTotal) < 1) {
                        setEditAccountForm({ ...editAccountForm, parcelasTotal: 1 });
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>

                {(() => {
                  const previewCents = Math.round(parseFloat(String(editAccountForm.valorTotalReais).replace(',', '.') || '0') * 100);
                  const newBalance = Number.isFinite(previewCents) ? Math.max(0, previewCents - (editingAccount.valorPagoCentavos || 0)) : 0;
                  return (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Já Pago:</span>
                        <span className="font-mono font-bold text-emerald-700">{formatCurrencyBRL(editingAccount.valorPagoCentavos || 0)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-700 font-semibold">Novo Saldo Devedor:</span>
                        <span className="font-mono font-extrabold text-slate-900">{formatCurrencyBRL(newBalance)}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="p-4 sm:p-5 pt-3 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2 shrink-0 bg-white">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold cursor-pointer w-full sm:w-auto text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingAccount}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-semibold cursor-pointer w-full sm:w-auto text-xs"
                >
                  {isSavingAccount ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL OFICIAL DE RECIBO DE PAGAMENTO EM 2 VIAS */}
      {showReceiptModal && receiptModalData && (
        <PaymentReceiptModal
          isOpen={showReceiptModal}
          onClose={() => setShowReceiptModal(false)}
          initialData={receiptModalData}
          paymentLocked
        />
      )}

      {/* MODAL CONFIGURAR CHAVE PIX */}
      {showPixConfigModal && (
        <PixConfigModal
          currentOrg={currentOrg}
          currentUser={currentUser}
          isOpen={showPixConfigModal}
          onClose={() => setShowPixConfigModal(false)}
          onSaved={() => refreshPixConfig()}
        />
      )}

      {/* MODAL VISUALIZAR QR CODE PIX */}
      {selectedAccountForQrModal && (
        <PixQrCodeModal
          isOpen={!!selectedAccountForQrModal}
          onClose={() => setSelectedAccountForQrModal(null)}
          alunoNome={students.find((s) => s.id === selectedAccountForQrModal.alunoId)?.nome || 'Aluno'}
          alunoTelefone={students.find((s) => s.id === selectedAccountForQrModal.alunoId)?.telefone}
          descricao={selectedAccountForQrModal.descricao}
          valorCentavos={selectedAccountForQrModal.saldoDevedorCentavos}
          dataVencimento={selectedAccountForQrModal.dataVencimento}
          chavePix={pixConfig.chavePix}
          tipoChavePix={pixConfig.tipoChavePix}
          beneficiario={pixConfig.beneficiarioPix}
          cidade={pixConfig.cidadePix}
          txid={selectedAccountForQrModal.id}
        />
      )}

      {/* MODAL APLICAR CUPOM OU DESCONTO NO PLANO DO ALUNO */}
      {showDiscountModal && selectedAccountForDiscount && (
        <ApplyDiscountModal
          isOpen={showDiscountModal}
          onClose={() => {
            setShowDiscountModal(false);
            setSelectedAccountForDiscount(null);
          }}
          account={selectedAccountForDiscount}
          student={students.find((s) => s.id === selectedAccountForDiscount.alunoId)}
          orgId={orgId}
          actorId={currentUser.id}
          onDiscountApplied={() => {
            setFinanceVersion((v) => v + 1);
          }}
        />
      )}
    </div>
  );
};
