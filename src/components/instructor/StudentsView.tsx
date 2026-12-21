import { resolveStudentPackages } from '../../legal/legacyPackages';
import { resolveContractBreakdown } from '../../lib/receiptAmounts';
import React, { useState } from 'react';
import {
  Users,
  Plus,
  Search,
  GraduationCap,
  Award,
  CheckCircle2,
  Calendar,
  DollarSign,
  Share2,
  Phone,
  Mail,
  ChevronRight,
  ChevronLeft,
  LayoutGrid,
  List,
  ShieldAlert,
  Save,
  ArrowRightLeft,
  Package,
  History,
  X,
  FileText,
  CreditCard,
  FileSpreadsheet,
  Download,
  Receipt,
  MessageCircle,
  Ticket,
  Car,
  Sparkles,
  Layers,
  ShoppingBag,
  AlertCircle,
  FileCheck2,
  Pencil,
  Trash2
} from 'lucide-react';
import { ListPaginationBar } from '../common/ListPaginationBar';
import { db } from '../../lib/storage';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import {
  analyzePackageChange,
  applyPackageChangeDecision,
  resolvePendingReceiptAmount,
  type PackageChangeDecision,
  type PendingPackageChangeInfo
} from '../../lib/packageChangeLogic';
import { formatDateBR, formatCurrencyBRL, validateMinimumAge } from '../../lib/validation';
import type { Student, User, Organization, StudentSkills, PaymentRecord, CnhCategory, AddressFields, AccountReceivable, StudentPackageContract, StudentPracticalStage } from '../../types';
import { CNH_CATEGORIES } from '../../types';
import {
  applyStudentStageTransition,
  formatEnrollmentStatusLabel,
  formatStudentStageBadge,
  getTodayLocalISO,
  matchesStudentStatusFilter,
  resolveStudentStage
} from '../../lib/studentStatus';
import { StudentTransferModal } from './StudentTransferModal';
import { PaymentReceiptModal } from '../common/PaymentReceiptModal';
import { LessonAttendanceReceiptModal } from '../common/LessonAttendanceReceiptModal';
import { AddressCepFields } from '../common/AddressCepFields';
import { ApplyDiscountModal } from '../common/ApplyDiscountModal';
import { AddStudentPackageModal } from './AddStudentPackageModal';
import type { PaymentReceiptData } from '../../lib/receiptPdfGenerator';

interface StudentsViewProps {
  currentOrg: Organization;
  currentUser: User;
  onOpenNewStudent: () => void;
  onOpenInvite: () => void;
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  currentOrg,
  currentUser,
  onOpenNewStudent,
  onOpenInvite
}) => {
  const orgId = currentOrg.id;
  const students = db.getStudents(orgId, currentUser.papel === 'INSTRUTOR' ? currentUser.id : undefined);
  const lessons = db.getLessons(orgId);
  const accounts = db.getAccountsReceivable(orgId);
  const payments = db.getPayments(orgId);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [pendingFilter, setPendingFilter] = useState<'ALL' | 'AULAS_PENDENTES' | 'FINANCEIRO_PENDENTE'>('ALL');
  const [viewMode, setViewMode] = useState<'LIST' | 'CARDS'>('LIST');
  const [attendanceReceiptStudentId, setAttendanceReceiptStudentId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [activeStudent, setActiveStudent] = useState<Student | null>(null);
  useEscapeKey(() => setActiveStudent(null), Boolean(activeStudent));

  // Categorias que possuem pelo menos 1 aluno cadastrado para este instrutor (não polui a barra de menu com categorias vazias)
  const activeStudentCategories = React.useMemo(() => {
    const presentCats = new Set(students.map((s) => s.categoriaCnh).filter(Boolean));
    return CNH_CATEGORIES.filter((cat) => presentCats.has(cat.value));
  }, [students]);

  // Se a categoria selecionada não possuir mais alunos, reseta para 'ALL'
  React.useEffect(() => {
    if (selectedCategory !== 'ALL' && !activeStudentCategories.some((c) => c.value === selectedCategory)) {
      setSelectedCategory('ALL');
    }
  }, [activeStudentCategories, selectedCategory]);

  // Edit personal data, plan, category, skills & address state when viewing student
  const [editingNome, setEditingNome] = useState<string>('');
  const [editingEmail, setEditingEmail] = useState<string>('');
  const [editingTelefone, setEditingTelefone] = useState<string>('');
  const [editingDataNascimento, setEditingDataNascimento] = useState<string>('');
  const [editingStatus, setEditingStatus] = useState<Student['status']>('EM_ANDAMENTO');
  const [editingStage, setEditingStage] = useState<StudentPracticalStage>('MATRICULADO');
  const [editingFinishedDate, setEditingFinishedDate] = useState<string>('');
  const [editingExamDate, setEditingExamDate] = useState<string>('');
  const [editingCategory, setEditingCategory] = useState<CnhCategory>('B');
  const [editingPackageId, setEditingPackageId] = useState<string>('');
  const [editingPackageName, setEditingPackageName] = useState<string>('');
  const [editingTotalLessons, setEditingTotalLessons] = useState<number | string>('');
  const [editingSkills, setEditingSkills] = useState<StudentSkills | null>(null);
  const [editingAddress, setEditingAddress] = useState<AddressFields>({
    estado: 'MG',
    cep: '',
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: ''
  });
  const [instructorNotes, setInstructorNotes] = useState<string>('');
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [fichaError,setFichaError]=useState('');
  const [isSavingFicha, setIsSavingFicha] = useState<boolean>(false);

  // Transfer modal state
  const [transferStudentTarget, setTransferStudentTarget] = useState<Student | null>(null);
  const [transferToast, setTransferToast] = useState<string>('');

  // Payment Receipt Modal State
  const [receiptModalData, setReceiptModalData] = useState<PaymentReceiptData | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState<boolean>(false);

  // General Payments Report Modal State
  const [showGeneralPaymentModal, setShowGeneralPaymentModal] = useState<boolean>(false);
  const [generalPeriodFilter, setGeneralPeriodFilter] = useState<'ALL' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_YEAR'>('ALL');

  // Discount / Coupon Modal State
  const [discountAccount, setDiscountAccount] = useState<AccountReceivable | null>(null);
  const [showDiscountModal, setShowDiscountModal] = useState<boolean>(false);
  const [studentsVersion, setStudentsVersion] = useState<number>(0);

  // Add Package / Extra Classes Modal State
  const [showAddPackageModal, setShowAddPackageModal] = useState<boolean>(false);
  const [addPackageInitialTab, setAddPackageInitialTab] = useState<'CATALOG_PACKAGE' | 'SINGLE_CLASSES' | 'CUSTOM_PACKAGE'>('CATALOG_PACKAGE');
  const [packageToast, setPackageToast] = useState<string>('');
  const [pendingPackageChange, setPendingPackageChange] = useState<PendingPackageChangeInfo | null>(null);

  // Edit / Delete Contract & Account inside Student Ficha
  const [editingContract, setEditingContract] = useState<StudentPackageContract | null>(null);
  const [contractEditForm, setContractEditForm] = useState<{
    nome: string;
    categoriaCnh: CnhCategory;
    quantidadeAulas: number | string;
    valorAulasReais: string;
    locacaoExameContratada: boolean;
    valorLocacaoReais: string;
    formaPagamento: string;
    observacoes: string;
    syncLinkedAccount: boolean;
    dataVencimento: string;
  }>({
    nome: '',
    categoriaCnh: 'B',
    quantidadeAulas: 20,
    valorAulasReais: '0.00',
    locacaoExameContratada: false,
    valorLocacaoReais: '0.00',
    formaPagamento: 'PIX',
    observacoes: '',
    syncLinkedAccount: true,
    dataVencimento: ''
  });
  const [contractEditError, setContractEditError] = useState<string>('');
  const [isSavingContractEdit, setIsSavingContractEdit] = useState<boolean>(false);

  const [editingStudentAccount, setEditingStudentAccount] = useState<AccountReceivable | null>(null);
  const [studentAccountForm, setStudentAccountForm] = useState<{
    descricao: string;
    valorTotalReais: string;
    dataVencimento: string;
    parcelasTotal: number | string;
  }>({
    descricao: '',
    valorTotalReais: '0.00',
    dataVencimento: '',
    parcelasTotal: 1
  });
  const [studentAccountError, setStudentAccountError] = useState<string>('');
  const [isSavingStudentAccount, setIsSavingStudentAccount] = useState<boolean>(false);

  useEscapeKey(() => setEditingContract(null), Boolean(editingContract));
  useEscapeKey(() => setEditingStudentAccount(null), Boolean(editingStudentAccount));
  useEscapeKey(() => setShowGeneralPaymentModal(false), showGeneralPaymentModal && !receiptModalData);

  React.useEffect(() => {
    const onDataChanged = () => setStudentsVersion((v) => v + 1);
    window.addEventListener('agd:data-changed', onDataChanged);
    return () => window.removeEventListener('agd:data-changed', onDataChanged);
  }, []);

  const filteredStudents = students.filter((s) => {
    const term = searchTerm.toLowerCase();
    const matchSearch =
      s.nome.toLowerCase().includes(term) ||
      s.cpfMascarado.includes(term) ||
      s.email.toLowerCase().includes(term) ||
      s.telefone.includes(term);

    const matchCategory = selectedCategory === 'ALL' || s.categoriaCnh === selectedCategory;
    const matchStatus = matchesStudentStatusFilter(s, statusFilter);

    let matchPending = true;
    if (pendingFilter === 'AULAS_PENDENTES') {
      matchPending = (s.aulasCumpridas || 0) < (s.totalAulasContratadas || 20);
    } else if (pendingFilter === 'FINANCEIRO_PENDENTE') {
      const saldo = accounts
        .filter((a) => a.alunoId === s.id)
        .reduce((acc, a) => acc + a.saldoDevedorCentavos, 0);
      matchPending = saldo > 0;
    }

    return matchSearch && matchCategory && matchStatus && matchPending;
  });

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStudents = filteredStudents.slice((safePage - 1) * pageSize, safePage * pageSize);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategory, statusFilter, pendingFilter, pageSize]);

  const getInstructorPackagesForStudent = (student: Student) => {
    const targetInstructorId = student.instrutorId || (currentUser.papel === 'INSTRUTOR' ? currentUser.id : undefined);
    const list = db.getPackages(orgId, targetInstructorId).filter((p) => p.ativo);
    return list.length > 0 ? list : db.getPackages(orgId).filter((p) => p.ativo);
  };

  const handleOpenStudentModal = (student: Student) => {
    const availablePkgs = getInstructorPackagesForStudent(student);
    const matchedPkg =
      availablePkgs.find((p) => p.id === student.pacoteId) ||
      availablePkgs.find((p) => p.nome === student.pacoteNome) ||
      availablePkgs.find((p) => p.categoriaCnh === student.categoriaCnh);

    setFichaError('');setActiveStudent(student);
    setEditingNome(student.nome || '');
    setEditingEmail(student.email || '');
    setEditingTelefone(student.telefone || '');
    setEditingDataNascimento(student.dataNascimento || '');
    setEditingStatus(student.status || 'EM_ANDAMENTO');
    setEditingStage(resolveStudentStage(student));
    setEditingFinishedDate(student.dataFinalizacaoAulas || '');
    setEditingExamDate(student.dataAprovacaoExame || '');
    setEditingCategory(student.categoriaCnh || matchedPkg?.categoriaCnh || 'B');
    setEditingPackageId(student.pacoteId || matchedPkg?.id || '');
    setEditingPackageName(
      student.pacoteNome ||
      matchedPkg?.nome ||
      `Pacote CNH ${student.categoriaCnh || 'B'} (${student.totalAulasContratadas ?? 0} Aulas Práticas)`
    );
    setEditingTotalLessons(student.totalAulasContratadas ?? matchedPkg?.totalAulas ?? 0);
    setEditingSkills({ ...student.habilidades });
    setEditingAddress({
      estado: student.estado || 'MG',
      cep: student.cep || '',
      logradouro: student.logradouro || '',
      numero: student.numero || '',
      complemento: student.complemento || '',
      bairro: student.bairro || '',
      cidade: student.cidade || ''
    });
    setInstructorNotes(student.observacoesInstrutor || '');
    setSavedSuccess(false);
  };

  const handleChangeStudentStage = (nextStage: StudentPracticalStage) => {
    const transition = applyStudentStageTransition({
      currentEnrollmentStatus: editingStatus,
      currentExamDate: editingExamDate,
      currentFinishedDate: editingFinishedDate,
      nextStage,
      todayISO: getTodayLocalISO(),
    });
    setEditingStage(transition.statusAluno);
    setEditingStatus(transition.enrollmentStatus);
    setEditingFinishedDate(transition.dataFinalizacaoAulas || '');
    setEditingExamDate(transition.dataAprovacaoExame || '');
  };

  const getAdditionalLessons = (student: Student, offers: ReturnType<typeof getInstructorPackagesForStudent>) => {
    const { contracts } = resolveStudentPackages(student, offers, accounts);
    return contracts
      .filter((contract) => contract && (!contract.status || contract.status === 'ATIVO') && contract.tipo !== 'PACOTE_BASE')
      .reduce((sum, contract) => sum + (Number(contract.quantidadeAulas) || 0), 0);
  };

  const handleSelectPackageInFicha = (pkgId: string) => {
    if (!activeStudent) return;
    const availablePkgs = getInstructorPackagesForStudent(activeStudent);
    const selectedPkg = availablePkgs.find((p) => p.id === pkgId);
    if (!selectedPkg) {
      setEditingPackageId(pkgId);
      return;
    }
    const prevPkgName = editingPackageName;
    setEditingPackageId(selectedPkg.id);
    setEditingPackageName(selectedPkg.nome);
    setEditingCategory(selectedPkg.categoriaCnh);
    setEditingTotalLessons(
      selectedPkg.totalAulas + getAdditionalLessons(activeStudent, availablePkgs)
    );

    // Se o parecer técnico ainda estiver com o texto automático do plano anterior, atualiza o nome do plano nele também
    if (instructorNotes && prevPkgName && instructorNotes.includes(`"${prevPkgName}"`)) {
      setInstructorNotes(instructorNotes.replace(`"${prevPkgName}"`, `"${selectedPkg.nome}"`));
    } else if (
      instructorNotes &&
      activeStudent.pacoteNome &&
      instructorNotes.includes(`"${activeStudent.pacoteNome}"`)
    ) {
      setInstructorNotes(instructorNotes.replace(`"${activeStudent.pacoteNome}"`, `"${selectedPkg.nome}"`));
    }
  };

  const handleSelectCategoryInFicha = (newCat: CnhCategory) => {
    if (!activeStudent) return;
    setEditingCategory(newCat);
    const availablePkgs = getInstructorPackagesForStudent(activeStudent);
    const matchingPkgForCat = availablePkgs.find((p) => p.categoriaCnh === newCat);
    if (matchingPkgForCat) {
      const prevPkgName = editingPackageName;
      setEditingPackageId(matchingPkgForCat.id);
      setEditingPackageName(matchingPkgForCat.nome);
      setEditingTotalLessons(
        matchingPkgForCat.totalAulas + getAdditionalLessons(activeStudent, availablePkgs)
      );
      if (instructorNotes && prevPkgName && instructorNotes.includes(`"${prevPkgName}"`)) {
        setInstructorNotes(instructorNotes.replace(`"${prevPkgName}"`, `"${matchingPkgForCat.nome}"`));
      }
    } else {
      const fallbackName = `Pacote CNH ${newCat} (${editingTotalLessons} Aulas Práticas)`;
      setEditingPackageId('');
      setEditingPackageName(fallbackName);
    }
  };

  const handleSaveStudentProgress = async (decisionArg?: PackageChangeDecision) => {
    if (!activeStudent || !editingSkills) return;
    const decision = typeof decisionArg === 'string' ? decisionArg : undefined;
    setFichaError('');
    setIsSavingFicha(true);

    try {
      if (!editingNome.trim() || editingNome.trim().length < 3) {
        throw new Error('O nome completo do aluno deve ter pelo menos 3 caracteres.');
      }
      if (!editingEmail.trim() || !editingEmail.includes('@')) {
        throw new Error('Informe um e-mail válido para o aluno.');
      }
      if (!editingTelefone.trim()) {
        throw new Error('Informe o telefone/WhatsApp do aluno.');
      }
      let calculatedAge = activeStudent.idade;
      if (editingDataNascimento) {
        const ageCheck = validateMinimumAge(editingDataNascimento);
        if (!ageCheck.valid) {
          throw new Error(ageCheck.error || 'O aluno deve ter idade mínima de 18 anos conforme o CTB.');
        }
        calculatedAge = ageCheck.age;
      }

      const effectiveExamDate =
        editingStage === 'APROVADO_EXAME' ? editingExamDate.trim() || getTodayLocalISO() : undefined;
      const effectiveFinishedDate =
        editingStage === 'AULAS_FINALIZADAS' || editingStage === 'APROVADO_EXAME'
          ? editingFinishedDate.trim() || effectiveExamDate || getTodayLocalISO()
          : undefined;
      const effectiveEnrollmentStatus: Student['status'] =
        editingStage === 'APROVADO_EXAME' && editingStatus !== 'CANCELADO'
          ? 'CONCLUIDO'
          : editingStatus;
      if (effectiveExamDate && effectiveExamDate !== editingExamDate) {
        setEditingExamDate(effectiveExamDate);
      }
      if (effectiveEnrollmentStatus !== editingStatus) {
        setEditingStatus(effectiveEnrollmentStatus);
      }

      const availablePkgs = getInstructorPackagesForStudent(activeStudent);
      const selectedPkg = availablePkgs.find((p) => p.id === editingPackageId);
      let finalCategory = selectedPkg ? selectedPkg.categoriaCnh : editingCategory;
      let finalPackageId = selectedPkg ? selectedPkg.id : editingPackageId || undefined;
      let finalPackageName = selectedPkg
        ? selectedPkg.nome
        : editingPackageName || `Pacote CNH ${finalCategory} (${editingTotalLessons} Aulas Práticas)`;
      let finalTotalLessons = Number(editingTotalLessons);
      if (!Number.isInteger(finalTotalLessons) || finalTotalLessons < 1) {
        throw new Error('Informe a quantidade de aulas contratada, sem valores padrão.');
      }

      const studentAccounts = db.getAccountsReceivable(orgId).filter((a) => a.alunoId === activeStudent.id);
      const resolved = resolveStudentPackages(activeStudent, availablePkgs, studentAccounts);
      const activeExtras = resolved.contracts.filter(
        (contract) => (!contract.status || contract.status === 'ATIVO') && contract.tipo !== 'PACOTE_BASE'
      );
      const extrasLessons = activeExtras.reduce((sum, contract) => sum + contract.quantidadeAulas, 0);
      const changedPackage =
        !!selectedPkg &&
        (activeStudent.pacoteId !== selectedPkg.id || activeStudent.pacoteNome !== selectedPkg.nome);

      // Quando há troca de pacote, analisa se o anterior está pago ou em aberto e pergunta ao usuário
      if (changedPackage && selectedPkg) {
        const changeInfo =
          pendingPackageChange && pendingPackageChange.newPkg.id === selectedPkg.id
            ? pendingPackageChange
            : analyzePackageChange({
                student: activeStudent,
                resolvedContracts: resolved.contracts,
                studentAccounts,
                newPkg: selectedPkg
              });

        if (changeInfo && !decision) {
          setPendingPackageChange(changeInfo);
          setIsSavingFicha(false);
          return;
        }

        if (changeInfo && decision) {
          const result = applyPackageChangeDecision({
            student: activeStudent,
            resolvedContracts: resolved.contracts,
            info: changeInfo,
            decision,
            actorId: currentUser.id,
            actorName: currentUser.nome
          });

          if (result.updatedPrevAccount) {
            await db.updateAccountReceivableAsync(result.updatedPrevAccount, currentUser.id);
          }
          if (result.newAccount) {
            await db.updateAccountReceivableAsync(result.newAccount, currentUser.id);
          }

          finalCategory = result.activeCategory;
          finalPackageId = result.activePackageId;
          finalPackageName = result.activePackageName;
          finalTotalLessons = result.newTotalLessons;

          const updatedStudent: Student = {
            ...activeStudent,
            nome: editingNome.trim(),
            email: editingEmail.trim().toLowerCase(),
            telefone: editingTelefone.trim(),
            dataNascimento: editingDataNascimento || activeStudent.dataNascimento,
            idade: calculatedAge,
            status: effectiveEnrollmentStatus,
            statusAluno: editingStage,
            dataFinalizacaoAulas: effectiveFinishedDate,
            dataAprovacaoExame: effectiveExamDate,
            categoriaCnh: finalCategory,
            pacoteId: finalPackageId,
            pacoteNome: finalPackageName,
            totalAulasContratadas: finalTotalLessons,
            contratosPacotes: result.contracts,
            cep: editingAddress.cep?.trim(),
            estado: editingAddress.estado?.trim().toUpperCase(),
            cidade: editingAddress.cidade?.trim(),
            bairro: editingAddress.bairro?.trim(),
            logradouro: editingAddress.logradouro?.trim(),
            numero: editingAddress.numero?.trim(),
            complemento: editingAddress.complemento?.trim(),
            habilidades: editingSkills,
            observacoesInstrutor: instructorNotes
          };

          await db.saveStudentAsync(updatedStudent, currentUser.id);
          setActiveStudent(updatedStudent);
          setEditingCategory(finalCategory);
          setEditingPackageId(finalPackageId || '');
          setEditingPackageName(finalPackageName);
          setEditingTotalLessons(finalTotalLessons);
          setPendingPackageChange(null);
          setStudentsVersion((v) => v + 1);
          setPackageToast(`Alteração de pacote aplicada (${selectedPkg.nome}) com registro para auditoria.`);
          setSavedSuccess(true);
          setTimeout(() => setSavedSuccess(false), 3500);
          return;
        }
      }

      if (finalTotalLessons <= extrasLessons && resolved.contracts.some((c) => (!c.status || c.status === 'ATIVO') && c.tipo === 'PACOTE_BASE')) {
        throw new Error('O total deve preservar as aulas adicionais já contratadas.');
      }

      const contracts = resolved.contracts.map((contract) =>
        (!contract.status || contract.status === 'ATIVO') && contract.tipo === 'PACOTE_BASE'
          ? {
              ...contract,
              status: contract.status || ('ATIVO' as const),
              pacoteId: finalPackageId,
              nome: finalPackageName,
              categoriaCnh: finalCategory,
              quantidadeAulas: Math.max(1, finalTotalLessons - extrasLessons)
            }
          : contract
      );

      const updatedStudent: Student = {
        ...activeStudent,
        nome: editingNome.trim(),
        email: editingEmail.trim().toLowerCase(),
        telefone: editingTelefone.trim(),
        dataNascimento: editingDataNascimento || activeStudent.dataNascimento,
        idade: calculatedAge,
        status: effectiveEnrollmentStatus,
        statusAluno: editingStage,
        dataFinalizacaoAulas: effectiveFinishedDate,
        dataAprovacaoExame: effectiveExamDate,
        categoriaCnh: finalCategory,
        pacoteId: finalPackageId,
        pacoteNome: finalPackageName,
        totalAulasContratadas: finalTotalLessons,
        ...(contracts.length ? { contratosPacotes: contracts } : {}),
        cep: editingAddress.cep?.trim(),
        estado: editingAddress.estado?.trim().toUpperCase(),
        cidade: editingAddress.cidade?.trim(),
        bairro: editingAddress.bairro?.trim(),
        logradouro: editingAddress.logradouro?.trim(),
        numero: editingAddress.numero?.trim(),
        complemento: editingAddress.complemento?.trim(),
        habilidades: editingSkills,
        observacoesInstrutor: instructorNotes
      };

      await db.saveStudentAsync(updatedStudent, currentUser.id);
      setActiveStudent(updatedStudent);
      setStudentsVersion((v) => v + 1);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } catch(error) {setFichaError(error instanceof Error?error.message:'O banco não confirmou o salvamento.');
    } finally {
      setIsSavingFicha(false);
    }
  };

  const calculateSkillsAverage = (skills: StudentSkills): number => {
    const values = Object.values(skills);
    if (values.length === 0) return 0;
    const sum = values.reduce((a, b) => a + b, 0);
    return Math.round((sum / values.length) * 10) / 10;
  };

  // Helper para abrir emissão de recibo para um pagamento específico
  const handleEmitReceiptForPayment = (payment: PaymentRecord, student: Student) => {
    const account = accounts.find((a) => a.id === payment.contaReceberId);
    const receipt: PaymentReceiptData = {
      id: `rec_${payment.id}`,
      numeroRecibo: payment.comprovanteNumero?.replace('AUT-', '') || `${Math.floor(100000 + Math.random() * 900000)}`,
      dataEmissao: new Date().toISOString().slice(0, 10),
      dataPagamento: payment.dataPagamento,
      valorCentavos: payment.valorCentavos,
      metodo: payment.metodo,
      tipoRecibo: payment.parcelas && payment.parcelas > 1 ? 'PARCELA' : 'QUITACAO_TOTAL',
      parcelaReferente: payment.parcelas && payment.parcelas > 1 ? `Parcela de ${payment.parcelas}x` : 'Pagamento de Aulas',
      descricaoServico: account?.descricao || student.pacoteNome || 'Aulas Práticas de Direção Veicular',
      aluno: {
        nome: student.nome,
        cpfMascarado: student.cpfMascarado,
        telefone: student.telefone,
        email: student.email,
        categoriaCnh: student.categoriaCnh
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
      observacoes: payment.observacao || 'Comprovante emitido com valor fiscal e registrado na gestão de direção.',
      codigoAutenticacao: payment.comprovanteNumero || `AUT-${Math.floor(100000 + Math.random() * 900000)}`
    };

    setReceiptModalData(receipt);
    setShowReceiptModal(true);
  };

  // Helper para abrir emissão de recibo para um pacote/contrato específico (sempre pelo valor pendente atual DESTE contrato)
  const handleEmitReceiptForContract = (contract: StudentPackageContract, student: Student) => {
    // Leitura fresca: logo após adicionar aulas avulsas a fatura recém-criada já precisa estar visível
    const studentAccounts = db.getAccountsReceivable(orgId).filter((a) => a.alunoId === student.id);
    const pendingValue = resolvePendingReceiptAmount(contract, studentAccounts);
    const breakdown = resolveContractBreakdown(contract);
    const isAvulsa = contract.tipo === 'AULA_AVULSA';

    const receipt: PaymentReceiptData = {
      id: `rec_cnt_${contract.id}`,
      contratoId: contract.id,
      numeroRecibo: `${Math.floor(100000 + Math.random() * 900000)}`,
      dataEmissao: new Date().toISOString().slice(0, 10),
      dataPagamento: contract.dataContratacao || new Date().toISOString().slice(0, 10),
      valorCentavos: pendingValue,
      metodo: 'PIX',
      tipoRecibo: isAvulsa ? 'AVULSO' : 'PACOTE',
      pacoteReferente: contract.nome,
      totalAulasContratadas: contract.quantidadeAulas,
      ...(isAvulsa
        ? breakdown
        : { valorAulasCentavos: breakdown.valorAulasCentavos, valorLocacaoCentavos: breakdown.valorLocacaoCentavos }),
      descricaoServico:
        contract.valorDiferencaCentavos !== undefined && pendingValue === contract.valorDiferencaCentavos
          ? `${contract.nome} (Diferença Pendente)`
          : isAvulsa && breakdown.valorLocacaoCentavos > 0
            ? `${contract.nome} + Locação do Veículo`
            : contract.nome,
      aluno: {
        nome: student.nome,
        cpfMascarado: student.cpfMascarado,
        telefone: student.telefone,
        email: student.email,
        categoriaCnh: student.categoriaCnh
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
      observacoes: contract.observacoes || `Comprovante pelo valor pendente atual (${formatCurrencyBRL(pendingValue)}).`,
      codigoAutenticacao: `AUT-${Math.floor(100000 + Math.random() * 900000)}`
    };

    setReceiptModalData(receipt);
    setShowReceiptModal(true);
  };

  // Helper para abrir emissão de recibo de AULA AVULSA (quantidade de aulas + locação do veículo).
  // Nunca parte do total contratado do aluno: pré-preenche com a última contratação avulsa, se houver.
  const handleOpenAvulsoReceiptForStudent = (student: Student) => {
    const contratos = Array.isArray(student.contratosPacotes) ? student.contratosPacotes : [];
    const lastAvulsa = [...contratos]
      .filter((c) => c.tipo === 'AULA_AVULSA' && (!c.status || c.status === 'ATIVO'))
      .sort((a, b) => String(b.criadoEm || b.dataContratacao || '').localeCompare(String(a.criadoEm || a.dataContratacao || '')))[0];
    if (lastAvulsa) {
      handleEmitReceiptForContract(lastAvulsa, student);
      return;
    }

    const receipt: PaymentReceiptData = {
      id: `rec_avl_${Date.now()}`,
      numeroRecibo: `${Math.floor(100000 + Math.random() * 900000)}`,
      dataEmissao: new Date().toISOString().slice(0, 10),
      dataPagamento: new Date().toISOString().slice(0, 10),
      valorCentavos: 0,
      metodo: 'PIX',
      tipoRecibo: 'AVULSO',
      descricaoServico: `Aula(s) Prática(s) Avulsa(s) - CNH ${student.categoriaCnh}`,
      aluno: {
        nome: student.nome,
        cpfMascarado: student.cpfMascarado,
        telefone: student.telefone,
        email: student.email,
        categoriaCnh: student.categoriaCnh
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
      observacoes: 'Recibo referente a aula(s) prática(s) avulsa(s) de instrução veicular.',
      codigoAutenticacao: `AUT-${Math.floor(100000 + Math.random() * 900000)}`
    };

    setReceiptModalData(receipt);
    setShowReceiptModal(true);
  };

  // Helper para abrir emissão de recibo pelo total de aulas ministradas
  const handleEmitReceiptForLessons = (student: Student) => {
    const studentAccounts = accounts.filter((a) => a.alunoId === student.id);
    const aulas = Math.max(1, student.aulasCumpridas);
    const totalAulas = Math.max(1, student.totalAulasContratadas ?? aulas);
    const totalContratado = studentAccounts.filter(account=>account.status!=='CANCELADO').reduce((acc, a) => acc + a.valorTotalCentavos, 0);
    const valorEstimadoCentavos = Math.round((totalContratado / totalAulas) * aulas);

    const receipt: PaymentReceiptData = {
      id: `rec_lsn_${Date.now()}`,
      numeroRecibo: `${Math.floor(100000 + Math.random() * 900000)}`,
      dataEmissao: new Date().toISOString().slice(0, 10),
      dataPagamento: new Date().toISOString().slice(0, 10),
      valorCentavos: valorEstimadoCentavos,
      metodo: 'PIX',
      tipoRecibo: 'AULAS_MINISTRADAS',
      totalAulasMinistradas: aulas,
      descricaoServico: `${aulas} Aulas Práticas de Direção Veicular Ministradas - CNH ${student.categoriaCnh}`,
      periodoReferente: `Aulas concluídas até ${formatDateBR(new Date().toISOString().slice(0, 10))}`,
      aluno: {
        nome: student.nome,
        cpfMascarado: student.cpfMascarado,
        telefone: student.telefone,
        email: student.email,
        categoriaCnh: student.categoriaCnh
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
      observacoes: `Recibo referente a ${aulas} aula(s) prática(s) de instrução veicular ministrada(s) para o aluno.`,
      codigoAutenticacao: `AUT-${Math.floor(100000 + Math.random() * 900000)}`
    };

    setReceiptModalData(receipt);
    setShowReceiptModal(true);
  };

  // Helper para abrir emissão de recibo avulso / novo para o aluno ativo (pelo valor pendente atual)
  const handleOpenCustomReceiptForStudent = (student: Student) => {
    const studentAccounts = accounts.filter((a) => a.alunoId === student.id && a.status !== 'CANCELADO');
    const pendingSum = studentAccounts
      .filter((a) => a.saldoDevedorCentavos > 0)
      .reduce((sum, a) => sum + a.saldoDevedorCentavos, 0);
    const defaultDesc = student.pacoteNome || 'Pacote de Aulas Práticas CNH B';
    const defaultValor =
      pendingSum > 0
        ? pendingSum
        : studentAccounts.find((a) => a.saldoDevedorCentavos > 0)?.saldoDevedorCentavos ||
          studentAccounts[0]?.valorTotalCentavos ||
          0;

    const receipt: PaymentReceiptData = {
      id: `rec_new_${Date.now()}`,
      numeroRecibo: `${Math.floor(100000 + Math.random() * 900000)}`,
      dataEmissao: new Date().toISOString().slice(0, 10),
      dataPagamento: new Date().toISOString().slice(0, 10),
      valorCentavos: defaultValor,
      metodo: 'PIX',
      tipoRecibo: 'PARCELA',
      parcelaReferente: 'Parcela 1 de 2',
      periodoReferente: `Aulas de ${new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}`,
      descricaoServico: defaultDesc,
      aluno: {
        nome: student.nome,
        cpfMascarado: student.cpfMascarado,
        telefone: student.telefone,
        email: student.email,
        categoriaCnh: student.categoriaCnh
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
      observacoes: 'Recibo referente à prestação de serviços de instrução prática de trânsito.',
      codigoAutenticacao: `AUT-${Math.floor(100000 + Math.random() * 900000)}`
    };

    setReceiptModalData(receipt);
    setShowReceiptModal(true);
  };

  // Filtragem dos pagamentos para o Relatório Geral
  const filteredGeneralPayments = payments.filter((p) => {
    if (generalPeriodFilter === 'ALL') return true;
    const pDate = new Date(p.dataPagamento);
    const now = new Date();

    if (generalPeriodFilter === 'THIS_MONTH') {
      return pDate.getFullYear() === now.getFullYear() && pDate.getMonth() === now.getMonth();
    }
    if (generalPeriodFilter === 'LAST_MONTH') {
      const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
      const lastMonthYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      return pDate.getFullYear() === lastMonthYear && pDate.getMonth() === lastMonth;
    }
    if (generalPeriodFilter === 'THIS_YEAR') {
      return pDate.getFullYear() === now.getFullYear();
    }
    return true;
  });

  const totalGeneralRecebidoCentavos = filteredGeneralPayments.reduce((acc, p) => acc + p.valorCentavos, 0);

  return (
    <div className="space-y-6">
      {/* Header and Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Gestão de Alunos & Progresso Prático
          </h1>
          <p className="text-xs text-slate-500">
            Acompanhe as aulas contratadas, evolução de habilidades, histórico financeiro e emissão de recibos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGeneralPaymentModal(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer shadow-xs"
            title="Ver histórico de pagamentos e emitir relatórios ou recibos"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
            <span>Relatório de Pagamentos</span>
          </button>
          <button
            type="button"
            onClick={onOpenInvite}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-emerald-400" />
            <span>Convidar Aluno</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewStudent}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Aluno (18+)</span>
          </button>
        </div>
      </div>

      {transferToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">{transferToast}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input aria-label="Buscar registros"
              type="text"
              placeholder="Buscar por nome, telefone ou CPF..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none bg-slate-50/50 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrar por status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
            >
              <option value="ALL">Status: Todos</option>
              <option value="MATRICULADO">Matriculado</option>
              <option value="EM_AULA">Em Aula</option>
              <option value="AULAS_FINALIZADAS">Aulas Finalizadas</option>
              <option value="APROVADO_EXAME">Aprovado no Exame</option>
              <option value="EM_ANDAMENTO">Matrícula: Em Andamento</option>
              <option value="CONCLUIDO">Matrícula: Finalizada</option>
              <option value="CANCELADO">Matrícula: Cancelada</option>
            </select>

            <select
              aria-label="Filtrar por pendência"
              value={pendingFilter}
              onChange={(e) => setPendingFilter(e.target.value as any)}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
            >
              <option value="ALL">Pendência: Todas</option>
              <option value="AULAS_PENDENTES">Com aulas a cumprir</option>
              <option value="FINANCEIRO_PENDENTE">Com saldo pendente</option>
            </select>

            <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('LIST')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'LIST' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Visualização em lista compacta"
              >
                <List className="w-3.5 h-3.5" />
                <span>Lista</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('CARDS')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'CARDS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Visualização em cards"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
            </div>
          </div>
        </div>

        {/* Category Filters (Exibe estritamente as categorias que possuem alunos cadastrados) */}
        {activeStudentCategories.length > 0 && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full overflow-x-auto no-scrollbar">
            <button
              onClick={() => setSelectedCategory('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${selectedCategory === 'ALL'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Todas ({students.length})
            </button>
            {activeStudentCategories.map((cat) => {
              const count = students.filter((s) => s.categoriaCnh === cat.value).length;
              return (
                <button
                  key={cat.value}
                  onClick={() => setSelectedCategory(cat.value)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${selectedCategory === cat.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                  title={cat.label}
                >
                  <span>{cat.badge || `Cat. ${cat.value}`}</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-200/70 text-slate-700">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {filteredStudents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Nenhum aluno encontrado para os filtros selecionados.
        </div>
      ) : viewMode === 'LIST' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Aluno</th>
                  <th className="py-3 px-3">Categoria</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Aulas</th>
                  <th className="py-3 px-3">Financeiro</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedStudents.map((student) => {
                  const progressPercent = Math.min(
                    100,
                    Math.round((student.aulasCumpridas / student.totalAulasContratadas) * 100)
                  );
                  const studentAccs = accounts.filter((a) => a.alunoId === student.id);
                  const saldoDevedor = studentAccs.reduce((acc, a) => acc + a.saldoDevedorCentavos, 0);
                  const stageBadge = formatStudentStageBadge(student);
                  const badgeToneClass =
                    stageBadge.tone === 'emerald'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : stageBadge.tone === 'blue'
                      ? 'bg-blue-100 text-blue-800 border-blue-200'
                      : stageBadge.tone === 'amber'
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : stageBadge.tone === 'rose'
                      ? 'bg-rose-100 text-rose-800 border-rose-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200';

                  return (
                    <tr
                      key={student.id}
                      onClick={() => handleOpenStudentModal(student)}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0 border border-blue-100">
                            {student.nome.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{student.nome}</p>
                            <p className="text-[11px] text-slate-500 font-mono truncate">
                              {student.cpfMascarado} · {student.pacoteNome || `Cat. ${student.categoriaCnh}`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold text-[11px]">
                          {CNH_CATEGORIES.find((c) => c.value === student.categoriaCnh)?.badge || `Cat. ${student.categoriaCnh}`}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`px-2 py-0.5 rounded-md border font-bold text-[11px] ${badgeToneClass}`}>
                            {stageBadge.label}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500">
                            Matrícula: {stageBadge.enrollmentLabel}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-800">
                            {student.aulasCumpridas}/{student.totalAulasContratadas}
                          </span>
                          <span className="text-[11px] text-slate-500">({progressPercent}%)</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {saldoDevedor > 0 ? (
                          <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded text-[11px]">
                            Pendente {formatCurrencyBRL(saldoDevedor)}
                          </span>
                        ) : (
                          <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[11px] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Quitado
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTransferStudentTarget(student);
                            }}
                            className="px-2 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            Transferir
                          </button>
                          <button
                            type="button"
                            onClick={(event) => { event.stopPropagation(); handleOpenStudentModal(student); }}
                            className="text-blue-600 font-bold inline-flex items-center gap-0.5"
                          >
                            Ficha <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
      /* Students Grid Cards */
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {paginatedStudents.map((student) => {
          const progressPercent = Math.min(
            100,
            Math.round((student.aulasCumpridas / student.totalAulasContratadas) * 100)
          );
          const avgSkill = calculateSkillsAverage(student.habilidades);

          // Contas do aluno
          const studentAccs = accounts.filter((a) => a.alunoId === student.id);
          const saldoDevedor = studentAccs.reduce((acc, a) => acc + a.saldoDevedorCentavos, 0);
          const cardStageBadge = formatStudentStageBadge(student);
          const cardToneClass =
            cardStageBadge.tone === 'emerald'
              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
              : cardStageBadge.tone === 'blue'
              ? 'bg-blue-100 text-blue-800 border-blue-200'
              : cardStageBadge.tone === 'amber'
              ? 'bg-amber-100 text-amber-800 border-amber-200'
              : cardStageBadge.tone === 'rose'
              ? 'bg-rose-100 text-rose-800 border-rose-200'
              : 'bg-slate-100 text-slate-700 border-slate-200';

          return (
            <div
              key={student.id}
              onClick={() => handleOpenStudentModal(student)}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-4 hover:border-blue-300"
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-base shrink-0 border border-blue-100">
                    {student.nome.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 text-sm truncate flex items-center gap-1.5">
                      <span>{student.nome}</span>
                    </h3>
                    <p className="text-xs text-slate-500 font-mono break-all">
                      CPF: {student.cpfMascarado}
                    </p>
                    {student.pacoteNome && (
                      <p className="text-[11px] font-semibold text-blue-700 truncate flex items-center gap-1 mt-0.5">
                        <Package className="w-3 h-3 shrink-0" />
                        <span className="truncate">{student.pacoteNome}</span>
                      </p>
                    )}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-xs font-bold shrink-0">
                  {CNH_CATEGORIES.find((c) => c.value === student.categoriaCnh)?.badge || `Cat. ${student.categoriaCnh}`}
                </span>
              </div>

              {/* Course Progress */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1">
                  <span className={`px-2 py-0.5 rounded-md border font-bold text-[11px] ${cardToneClass}`}>
                    {cardStageBadge.label}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Matrícula: <strong className="text-slate-700">{cardStageBadge.enrollmentLabel}</strong>
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    Aulas Detran
                  </span>
                  <span className="font-bold text-slate-800 font-mono">
                    {student.aulasCumpridas}/{student.totalAulasContratadas} ({progressPercent}%)
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Financial Status Badge */}
              <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                <span className="text-slate-500 flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                  Financeiro:
                </span>
                {saldoDevedor > 0 ? (
                  <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded text-xs">
                    Pendente {formatCurrencyBRL(saldoDevedor)}
                  </span>
                ) : (
                  <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-xs flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Quitado
                  </span>
                )}
              </div>

              {/* Card Footer */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <Award className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Média: <strong className="text-slate-900">{avgSkill.toFixed(1)}/10</strong></span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTransferStudentTarget(student);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                    title="Transferir aluno para outro instrutor"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Transferir</span>
                  </button>

                  <button
                    type="button"
                    onClick={(event) => { event.stopPropagation(); handleOpenStudentModal(student); }}
                    className="text-blue-600 font-semibold flex items-center gap-1 text-xs"
                  >
                    Ver Ficha
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Pagination Bar */}
      <ListPaginationBar
        totalItems={filteredStudents.length}
        currentPage={safePage}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
        itemLabel="aluno(s)"
      />

      {/* STUDENT DETAIL MODAL */}
      {activeStudent && editingSkills && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-4xl rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] flex flex-col">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-base text-white shrink-0">
                  {activeStudent.nome.charAt(0)}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2 flex-wrap">
                    <span className="break-words">{activeStudent.nome}</span>
                    <select aria-label="Clique para alterar a categoria CNH do aluno"
                      value={editingCategory}
                      onChange={(e) => {
                        const newCat = e.target.value as CnhCategory;
                        handleSelectCategoryInFicha(newCat);
                      }}
                      className="w-full max-w-full sm:w-auto min-w-0 px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 text-xs font-semibold border border-blue-400/30 cursor-pointer focus:bg-slate-800"
                      title="Clique para alterar a categoria CNH do aluno"
                    >
                      {CNH_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value} className="bg-slate-900 text-white">
                          CNH {c.value} - {c.label.split(' - ')[1] || c.label}
                        </option>
                      ))}
                    </select>
                  </h2>
                  <p className="text-xs text-slate-300 break-words">
                    CPF: {activeStudent.cpfMascarado} · Nasc.: {formatDateBR(activeStudent.dataNascimento)} ({activeStudent.idade} anos)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-end flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setAddPackageInitialTab('CATALOG_PACKAGE');
                    setShowAddPackageModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                  title="Adicionar mais pacotes ou aulas para o aluno"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Pacote / Aulas</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenCustomReceiptForStudent(activeStudent)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                  title="Emitir recibo referente a pacote de aulas"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Recibo Pacote</span>
                  <span className="sm:hidden">Recibo</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAvulsoReceiptForStudent(activeStudent)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                  title="Emitir recibo somente das aulas avulsas (quantidade de aulas + locação do veículo)"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Avulsa</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEmitReceiptForLessons(activeStudent)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                  title="Emitir recibo pelo total de aulas práticas já ministradas"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Recibo Aulas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAttendanceReceiptStudentId(activeStudent.id)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                  title="Emitir comprovante / declaração de aulas realizadas por data em PDF com assinatura e código de validação"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Comprovante Aula</span>
                  <span className="sm:hidden">Comprov.</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTransferStudentTarget(activeStudent)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/30 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-400/30 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                  <span>Transferir</span>
                </button>
                <button
                  onClick={() => setActiveStudent(null)}
                  className="text-slate-400 hover:text-white p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 min-h-0 flex-1 overflow-y-auto space-y-6 text-xs text-slate-700">
              {savedSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold">
                    Alterações da ficha, plano contratado e evolução pedagógica salvos e sincronizados com sucesso!
                  </span>
                </div>
              )}

              {/* Instructor & Editable Package / Plan Info */}
              {(() => {
                const effectiveExamDate =
        editingStage === 'APROVADO_EXAME' ? editingExamDate.trim() || getTodayLocalISO() : undefined;
      const effectiveFinishedDate =
        editingStage === 'AULAS_FINALIZADAS' || editingStage === 'APROVADO_EXAME'
          ? editingFinishedDate.trim() || effectiveExamDate || getTodayLocalISO()
          : undefined;
      const effectiveEnrollmentStatus: Student['status'] =
        editingStage === 'APROVADO_EXAME' && editingStatus !== 'CANCELADO'
          ? 'CONCLUIDO'
          : editingStatus;
      if (effectiveExamDate && effectiveExamDate !== editingExamDate) {
        setEditingExamDate(effectiveExamDate);
      }
      if (effectiveEnrollmentStatus !== editingStatus) {
        setEditingStatus(effectiveEnrollmentStatus);
      }

      const availablePkgs = getInstructorPackagesForStudent(activeStudent);
                const planChanged =
                  editingCategory !== activeStudent.categoriaCnh ||
                  (editingPackageId && editingPackageId !== (activeStudent.pacoteId || '')) ||
                  editingPackageName !== (activeStudent.pacoteNome || '') ||
                  editingTotalLessons !== activeStudent.totalAulasContratadas;

                return (
                  <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-2xl space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-blue-200/70 pb-2.5">
                      <div>
                        <span className="text-[11px] uppercase font-bold text-slate-500 block">
                          Instrutor Responsável
                        </span>
                        <span className="font-bold text-slate-900 text-xs break-words">
                          {db.getUsers(orgId).find((u) => u.id === activeStudent.instrutorId)?.nome || currentUser.nome}
                        </span>
                      </div>
                      {planChanged && (
                        <button
                          type="button"
                          disabled={isSavingFicha}
                          onClick={() => void handleSaveStudentProgress()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isSavingFicha ? 'Salvando...' : 'Confirmar Mudança de Plano'}</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-7">
                        <label className="text-xs uppercase font-bold text-blue-900 flex items-center gap-1.5 mb-1">
                          <Package className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span>Plano / Pacote Contratado pelo Aluno:</span>
                        </label>
                        <select aria-label="Plano / Pacote Contratado pelo Aluno:"
                          value={editingPackageId}
                          onChange={(e) => handleSelectPackageInFicha(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-blue-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600 cursor-pointer"
                        >
                          {availablePkgs.length > 0 ? (
                            availablePkgs.map((pkg) => (
                              <option key={pkg.id} value={pkg.id}>
                                {pkg.nome} — CNH {pkg.categoriaCnh} ({pkg.totalAulas} aulas ·{' '}
                                {formatCurrencyBRL(pkg.valorCentavos)})
                              </option>
                            ))
                          ) : (
                            <option value="">{editingPackageName || 'Pacote Padrão'}</option>
                          )}
                          {!availablePkgs.some((p) => p.id === editingPackageId) && editingPackageName && (
                            <option value={editingPackageId}>{editingPackageName}</option>
                          )}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="text-xs uppercase font-bold text-blue-900 block mb-1">
                          Categoria CNH:
                        </label>
                        <select aria-label="Categoria CNH:"
                          value={editingCategory}
                          onChange={(e) => handleSelectCategoryInFicha(e.target.value as CnhCategory)}
                          className="w-full px-3 py-2 bg-white border border-blue-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600 cursor-pointer"
                        >
                          {CNH_CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                              CNH {c.value}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-xs uppercase font-bold text-blue-900 block mb-1">
                          Total Aulas:
                        </label>
                        <input aria-label="Total Aulas:"
                          type="number"
                          min={1}
                          max={200}
                          value={editingTotalLessons}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingTotalLessons(val === '' ? '' : Math.max(0, parseInt(val, 10) || 0));
                          }}
                          onBlur={() => {
                            if (editingTotalLessons === '' || Number(editingTotalLessons) < 1) {
                              setEditingTotalLessons(activeStudent.totalAulasContratadas ?? 0);
                            }
                          }}
                          className="w-full px-3 py-2 bg-white border border-blue-300 rounded-xl text-xs font-bold font-mono text-slate-900 focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}

              {fichaError && <p role="alert" className="p-3 rounded-lg bg-red-50 text-red-800">{fichaError}</p>}

              {/* Dados Cadastrais do Aluno (Editável) */}
              <div className="p-4 bg-slate-50/90 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-[11px] uppercase font-bold text-slate-900 tracking-wider flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Dados Cadastrais do Aluno (Editável)</span>
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">
                    CPF: {activeStudent.cpfMascarado}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-6">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      value={editingNome}
                      onChange={(e) => setEditingNome(e.target.value)}
                      placeholder="Nome completo do aluno"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-6">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      E-mail *
                    </label>
                    <input
                      type="email"
                      value={editingEmail}
                      onChange={(e) => setEditingEmail(e.target.value)}
                      placeholder="aluno@email.com"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Telefone / WhatsApp *
                    </label>
                    <input
                      type="text"
                      value={editingTelefone}
                      onChange={(e) => setEditingTelefone(e.target.value)}
                      placeholder="(31) 99999-9999"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Data de Nascimento
                    </label>
                    <input
                      type="date"
                      value={editingDataNascimento}
                      onChange={(e) => setEditingDataNascimento(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Status da Matrícula
                    </label>
                    <select
                      aria-label="Status da Matrícula"
                      value={editingStatus}
                      onChange={(e) => setEditingStatus(e.target.value as Student['status'])}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold focus:outline-none focus:border-blue-600 cursor-pointer"
                    >
                      <option value="EM_ANDAMENTO">Em Andamento</option>
                      <option value="CONCLUIDO">Finalizada</option>
                      <option value="CANCELADO">Cancelada</option>
                    </select>
                  </div>
                </div>

                {/* Bloco Dedicado: Status do Aluno (Em Aula / Finalizar Aulas / Aprovado no Exame) */}
                {(() => {
                  const previewBadge = formatStudentStageBadge({
                    status: editingStatus,
                    statusAluno: editingStage,
                    aulasCumpridas: activeStudent.aulasCumpridas,
                    dataFinalizacaoAulas: editingFinishedDate || undefined,
                    dataAprovacaoExame: editingExamDate || undefined,
                  });
                  const statusDirty =
                    editingStage !== resolveStudentStage(activeStudent) ||
                    editingStatus !== activeStudent.status ||
                    (editingFinishedDate || '') !== (activeStudent.dataFinalizacaoAulas || '') ||
                    (editingExamDate || '') !== (activeStudent.dataAprovacaoExame || '');

                  return (
                    <div className="mt-2 p-3.5 bg-white border border-blue-200 rounded-xl space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] uppercase font-bold text-slate-900 tracking-wider block">
                            Status do Aluno (Aulas &amp; Exame) e Matrícula
                          </span>
                          <span className="text-[11px] text-slate-500">
                            Ao marcar <strong>Aprovado no Exame</strong> com a data, a matrícula passa automaticamente para <strong>Finalizada</strong>.
                          </span>
                        </div>
                        {statusDirty && (
                          <button
                            type="button"
                            disabled={isSavingFicha}
                            onClick={() => void handleSaveStudentProgress()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>{isSavingFicha ? 'Salvando...' : 'Salvar Status'}</span>
                          </button>
                        )}
                      </div>

                      {/* Ações rápidas */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleChangeStudentStage('EM_AULA')}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            editingStage === 'EM_AULA'
                              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                              : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                          }`}
                        >
                          Em Aula
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChangeStudentStage('AULAS_FINALIZADAS')}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            editingStage === 'AULAS_FINALIZADAS'
                              ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                              : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          Finalizar Aulas
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChangeStudentStage('APROVADO_EXAME')}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            editingStage === 'APROVADO_EXAME'
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          Aprovado no Exame
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                        <div className={editingStage === 'APROVADO_EXAME' || editingStage === 'AULAS_FINALIZADAS' ? 'sm:col-span-6' : 'sm:col-span-12'}>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Status do Aluno
                          </label>
                          <select
                            aria-label="Status do Aluno"
                            value={editingStage}
                            onChange={(e) => handleChangeStudentStage(e.target.value as StudentPracticalStage)}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold focus:outline-none focus:border-blue-600 cursor-pointer"
                          >
                            <option value="MATRICULADO">Matriculado (Aguardando Início)</option>
                            <option value="EM_AULA">Em Aula</option>
                            <option value="AULAS_FINALIZADAS">Aulas Finalizadas</option>
                            <option value="APROVADO_EXAME">Aprovado no Exame</option>
                          </select>
                        </div>

                        {editingStage === 'APROVADO_EXAME' && (
                          <div className="sm:col-span-6">
                            <label className="block text-xs font-semibold text-emerald-800 mb-1">
                              Dia da Aprovação no Exame *
                            </label>
                            <input
                              type="date"
                              aria-label="Data da aprovação no exame"
                              value={editingExamDate}
                              onChange={(e) => setEditingExamDate(e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-emerald-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                            />
                          </div>
                        )}

                        {editingStage === 'AULAS_FINALIZADAS' && (
                          <div className="sm:col-span-6">
                            <label className="block text-xs font-semibold text-amber-800 mb-1">
                              Data de Finalização das Aulas
                            </label>
                            <input
                              type="date"
                              aria-label="Data de finalização das aulas"
                              value={editingFinishedDate}
                              onChange={(e) => setEditingFinishedDate(e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-amber-600"
                            />
                          </div>
                        )}
                      </div>

                      {/* Prévia Ao Vivo */}
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-[11px]">
                        <span className="text-slate-500 font-semibold">Exibição atual:</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-bold border ${
                            previewBadge.tone === 'emerald'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : previewBadge.tone === 'blue'
                              ? 'bg-blue-100 text-blue-800 border-blue-200'
                              : previewBadge.tone === 'amber'
                              ? 'bg-amber-100 text-amber-800 border-amber-200'
                              : previewBadge.tone === 'rose'
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {previewBadge.label}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-bold">
                          Matrícula: {formatEnrollmentStatusLabel(editingStatus)}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
              {/* SEÇÃO: PACOTES, AULAS EXTRAS & CONTRATAÇÕES DO ALUNO */}
              {(() => {
                const resolved=resolveStudentPackages(activeStudent,getInstructorPackagesForStudent(activeStudent),accounts);
                const contractsList=resolved.contracts;

                return (
                  <div className="p-4 bg-gradient-to-br from-indigo-50/70 via-blue-50/50 to-purple-50/40 border border-indigo-200/80 rounded-2xl space-y-3 shadow-xs">
                    {resolved.issue && <p role="status" className="text-sm text-amber-800">{resolved.issue}</p>}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-200/70 pb-2.5">
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                          <Package className="w-4 h-4 text-indigo-600" />
                          <span>Pacotes Contratados, Aulas Extras & Histórico ({contractsList.length})</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Adicione novos pacotes do catálogo, compre aulas avulsas ou monte um pacote personalizado sob medida
                        </p>
                      </div>

                      {/* Botões de Ação para Adicionar Pacotes */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setAddPackageInitialTab('CATALOG_PACKAGE');
                            setShowAddPackageModal(true);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                          title="Contratar novo pacote do catálogo para o aluno"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Pacote</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddPackageInitialTab('SINGLE_CLASSES');
                            setShowAddPackageModal(true);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                          title="Comprar aulas avulsas de reforço para o aluno"
                        >
                          <Car className="w-3.5 h-3.5" />
                          <span>+ Aulas Avulsas</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddPackageInitialTab('CUSTOM_PACKAGE');
                            setShowAddPackageModal(true);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                          title="Criar pacote personalizado com valor e aulas sob medida"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>+ Personalizado</span>
                        </button>
                      </div>
                    </div>

                    {packageToast && (
                      <div className="p-2.5 bg-blue-100/80 border border-blue-300 text-blue-900 rounded-xl text-xs font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{packageToast}</span>
                      </div>
                    )}

                    {/* Lista de Contratos do Aluno */}
                    <div className="grid grid-cols-1 gap-2.5">
                      {contractsList.map((contrato, idx) => {
                        const isBase = contrato.tipo === 'PACOTE_BASE';
                        const isAvulsa = contrato.tipo === 'AULA_AVULSA';
                        const isPersonalizado = contrato.tipo === 'PACOTE_PERSONALIZADO';
                        const contractStatus = contrato.status || 'ATIVO';

                        const badgeColor = isBase
                          ? 'bg-slate-100 text-slate-800 border-slate-300'
                          : isAvulsa
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : isPersonalizado
                          ? 'bg-purple-100 text-purple-800 border-purple-300'
                          : 'bg-blue-100 text-blue-800 border-blue-300';

                        const badgeLabel = isBase
                          ? 'Pacote Base'
                          : isAvulsa
                          ? 'Aula Avulsa'
                          : isPersonalizado
                          ? 'Personalizado'
                          : 'Pacote Adicional';

                        const statusBadgeClass =
                          contractStatus === 'CANCELADO'
                            ? 'bg-red-100 text-red-700 border-red-200'
                            : contractStatus === 'ALTERADO'
                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-300';

                        const statusLabel =
                          contractStatus === 'CANCELADO'
                            ? 'Cancelado · Auditoria'
                            : contractStatus === 'ALTERADO'
                            ? 'Alterado · Auditoria'
                            : 'Ativo';

                        return (
                          <div
                            key={contrato.id || idx}
                            className={`p-3 border rounded-xl flex flex-col sm:flex-row justify-between sm:items-center gap-2.5 transition-colors shadow-xs ${
                              contractStatus === 'ATIVO'
                                ? 'bg-white border-slate-200 hover:border-indigo-300'
                                : 'bg-slate-50/80 border-slate-200 opacity-85'
                            }`}
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${badgeColor}`}>
                                  {badgeLabel}
                                </span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${statusBadgeClass}`}>
                                  {statusLabel}
                                </span>
                                <span className="font-bold text-slate-900 text-xs break-words">
                                  {contrato.nome}
                                </span>
                                {contrato.categoriaCnh && (
                                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-mono">
                                    CNH {contrato.categoriaCnh}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                                <span>
                                  Carga: <strong className="text-blue-700 font-mono font-bold">{isBase?'':'+'}{contrato.quantidadeAulas} aula(s)</strong>
                                </span>
                                {contrato.valorCentavos > 0 && (
                                  <span>
                                    Valor: <strong className="text-slate-900 font-mono font-bold">{formatCurrencyBRL(contrato.valorCentavos)}</strong>
                                  </span>
                                )}
                                {contrato.valorDiferencaCentavos !== undefined && (
                                  <span>
                                    Diferença a pagar: <strong className="text-amber-700 font-mono font-bold">{formatCurrencyBRL(contrato.valorDiferencaCentavos)}</strong>
                                  </span>
                                )}
                                <span>
                                  Data: <span className="font-mono">{formatDateBR(contrato.dataContratacao)}</span>
                                </span>
                                {contrato.observacoes && (
                                  <span className="italic text-slate-400">({contrato.observacoes})</span>
                                )}
                              </div>
                            </div>

                            <div className="shrink-0 flex items-center gap-1.5 flex-wrap">
                              {contractStatus === 'ATIVO' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!activeStudent) return;
                                      const linkedAcc = contrato.contaReceberId
                                        ? accounts.find((a) => a.id === contrato.contaReceberId && a.status !== 'CANCELADO')
                                        : undefined;
                                      const rentalCents = contrato.valorLocacaoExameCentavos || 0;
                                      const lessonCents =
                                        contrato.valorAulasCentavos !== undefined
                                          ? contrato.valorAulasCentavos
                                          : Math.max(0, (contrato.valorCentavos || 0) - rentalCents);
                                      setContractEditError('');
                                      setEditingContract(contrato);
                                      setContractEditForm({
                                        nome: contrato.nome || '',
                                        categoriaCnh: contrato.categoriaCnh || activeStudent.categoriaCnh,
                                        quantidadeAulas: contrato.quantidadeAulas || 1,
                                        valorAulasReais: (lessonCents / 100).toFixed(2),
                                        locacaoExameContratada: Boolean(contrato.locacaoExameContratada || rentalCents > 0),
                                        valorLocacaoReais: (rentalCents / 100).toFixed(2),
                                        formaPagamento: contrato.formaPagamento || 'PIX',
                                        observacoes: contrato.observacoes || '',
                                        syncLinkedAccount: Boolean(linkedAcc),
                                        dataVencimento: linkedAcc?.dataVencimento || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                                    title="Editar nome, aulas, valor ou condições deste plano do aluno"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Editar Plano</span>
                                  </button>
                                  {!isBase && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (!activeStudent) return;
                                        if (!window.confirm(`Deseja realmente excluir o plano "${contrato.nome}" (${contrato.quantidadeAulas} aulas)?`)) {
                                          return;
                                        }
                                        setFichaError('');
                                        try {
                                          const res = await db.deleteStudentContractAsync({
                                            alunoId: activeStudent.id,
                                            contractId: contrato.id,
                                            deleteLinkedAccount: true,
                                            actorId: currentUser.id
                                          });
                                          setActiveStudent(res.student);
                                          setEditingTotalLessons(res.student.totalAulasContratadas);
                                          setStudentsVersion((v) => v + 1);
                                          setPackageToast(`Plano "${contrato.nome}" excluído com sucesso.`);
                                          setTimeout(() => setPackageToast(''), 4000);
                                        } catch (err: any) {
                                          setFichaError(err?.message || 'Não foi possível excluir o plano do aluno.');
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                                      title="Excluir plano adicional do aluno"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Excluir</span>
                                    </button>
                                  )}
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => handleEmitReceiptForContract(contrato, activeStudent)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs"
                                title="Emitir recibo PDF oficial pelo valor pendente atual referente a este pacote"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                <span>Emitir Recibo</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Contact info bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2 text-slate-700">
                  <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-mono">{activeStudent.telefone}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 min-w-0">
                  <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="break-all">{activeStudent.email}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Calendar className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>Cadastrado: {formatDateBR(activeStudent.dataCadastro)}</span>
                </div>
              </div>

              {/* Endereço Completo do Aluno (com Busca por CEP e Edição) */}
              <AddressCepFields
                value={editingAddress}
                onChange={setEditingAddress}
                required={false}
                title="Endereço Completo do Aluno (Consulta por CEP)"
                accentColor="blue"
              />

              {/* SEÇÃO: FINANCEIRO & RECIBOS DO ALUNO */}
              {(() => {
                const studentAccounts = accounts.filter((a) => a.alunoId === activeStudent.id);
                const activeAccounts = studentAccounts.filter((a) => a.status !== 'CANCELADO');
                const studentPayments = payments.filter((p) => p.alunoId === activeStudent.id);
                const totalContratado = activeAccounts.reduce((acc, a) => acc + a.valorTotalCentavos, 0);
                const totalPago = activeAccounts.reduce((acc, a) => acc + a.valorPagoCentavos, 0);
                const saldoDevedor = activeAccounts.reduce((acc, a) => acc + a.saldoDevedorCentavos, 0);

                return (
                  <div className="space-y-3 p-4 bg-emerald-50/40 border border-emerald-200 rounded-2xl">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-emerald-200/80 pb-2">
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                          <DollarSign className="w-4 h-4 text-emerald-600" />
                          Financeiro, Histórico de Pagamentos & Recibos
                        </h3>
                        <p className="text-xs text-slate-500">
                          Gere e envie comprovantes de pagamento de aulas por parcela, por período ou quitação integral
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleOpenCustomReceiptForStudent(activeStudent)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-xs"
                          title="Emitir recibo referente a pacote de aulas"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>Recibo por Pacote</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenAvulsoReceiptForStudent(activeStudent)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-xs"
                          title="Emitir recibo somente das aulas avulsas (quantidade de aulas + locação do veículo)"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>Recibo Aula Avulsa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEmitReceiptForLessons(activeStudent)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-xs"
                          title="Emitir recibo pelo total de aulas práticas já concluídas pelo aluno"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Recibo por Aulas Ministradas</span>
                        </button>
                      </div>
                    </div>

                    {/* Cards de Resumo Financeiro do Aluno */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-white p-3 rounded-xl border border-slate-200">
                        <span className="text-xs uppercase font-bold font-bold text-slate-500 block">Total Contratado</span>
                        <span className="text-base font-extrabold text-slate-900 font-mono">
                          {formatCurrencyBRL(totalContratado)}
                        </span>
                      </div>
                      <div className="bg-white p-3 rounded-xl border border-slate-200">
                        <span className="text-xs uppercase font-bold font-bold text-slate-500 block">Total Pago / Amortizado</span>
                        <span className="text-base font-extrabold text-emerald-700 font-mono">
                          {formatCurrencyBRL(totalPago || (totalContratado - saldoDevedor))}
                        </span>
                      </div>
                      <div className="bg-white p-3 rounded-xl border border-slate-200">
                        <span className="text-xs uppercase font-bold font-bold text-slate-500 block">Saldo Devedor Restante</span>
                        <span className={`text-base font-extrabold font-mono ${saldoDevedor > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                          {formatCurrencyBRL(saldoDevedor)}
                        </span>
                      </div>
                    </div>

                    {/* Faturas em Aberto & Saldo do Aluno */}
                    <div className="space-y-2 pt-1">
                      <span className="font-bold text-slate-900 text-xs block">
                        Faturas & Cobranças do Plano ({studentAccounts.length}):
                      </span>

                      {studentAccounts.length > 0 ? (
                        <div className="space-y-2">
                          {studentAccounts.map((acc) => (
                            <div
                              key={acc.id}
                              className="p-3 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row justify-between sm:items-center gap-2 text-xs shadow-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 break-words">{acc.descricao}</p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  Vencimento: {formatDateBR(acc.dataVencimento)} · Total: {formatCurrencyBRL(acc.valorTotalCentavos)} · Saldo:{' '}
                                  <strong className={`font-mono font-bold ${acc.saldoDevedorCentavos > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                                    {formatCurrencyBRL(acc.saldoDevedorCentavos)}
                                  </strong>
                                </p>
                              </div>
                              <div className="shrink-0 flex items-center gap-1.5 flex-wrap">
                                {acc.status !== 'CANCELADO' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setStudentAccountError('');
                                        setEditingStudentAccount(acc);
                                        setStudentAccountForm({
                                          descricao: acc.descricao || '',
                                          valorTotalReais: (acc.valorTotalCentavos / 100).toFixed(2),
                                          dataVencimento: acc.dataVencimento || new Date().toISOString().slice(0, 10),
                                          parcelasTotal: acc.parcelasTotal || 1
                                        });
                                      }}
                                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 rounded-xl font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                                      title="Editar descrição, valor ou vencimento desta cobrança"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                      <span>Editar</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if ((acc.valorPagoCentavos || 0) > 0) {
                                          setFichaError('Esta cobrança já possui pagamento registrado e não pode ser excluída. Use "Editar" para ajustar o valor.');
                                          return;
                                        }
                                        if (!window.confirm(`Deseja realmente excluir a cobrança "${acc.descricao}" (${formatCurrencyBRL(acc.valorTotalCentavos)})?`)) {
                                          return;
                                        }
                                        setFichaError('');
                                        try {
                                          await db.deleteAccountReceivableAsync(acc.id, orgId, currentUser.id);
                                          const refreshed = db.getStudentById(activeStudent.id);
                                          if (refreshed) setActiveStudent(refreshed);
                                          setStudentsVersion((v) => v + 1);
                                          setPackageToast(`Cobrança "${acc.descricao}" excluída com sucesso.`);
                                          setTimeout(() => setPackageToast(''), 4000);
                                        } catch (err: any) {
                                          setFichaError(err?.message || 'Não foi possível excluir a cobrança.');
                                        }
                                      }}
                                      className={`px-2.5 py-1.5 border rounded-xl font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer ${
                                        (acc.valorPagoCentavos || 0) > 0
                                          ? 'bg-slate-50 text-slate-400 border-slate-200'
                                          : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200'
                                      }`}
                                      title={(acc.valorPagoCentavos || 0) > 0 ? 'Cobrança com pagamento registrado não pode ser excluída' : 'Excluir cobrança'}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Excluir</span>
                                    </button>
                                  </>
                                )}
                                {acc.status === 'CANCELADO' ? (
                                  <span className="text-xs font-bold text-red-700 bg-red-50 px-2.5 py-0.5 rounded border border-red-200">
                                    Cancelado (Auditoria)
                                  </span>
                                ) : acc.saldoDevedorCentavos > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDiscountAccount(acc);
                                      setShowDiscountModal(true);
                                    }}
                                    className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                                    title="Conceder desconto manual ou aplicar cupom do catálogo no plano deste aluno"
                                  >
                                    <Ticket className="w-3.5 h-3.5 text-purple-600" />
                                    <span>Aplicar Cupom / Desconto</span>
                                  </button>
                                ) : (
                                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                    Quitado
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-slate-500 text-xs italic">Nenhuma fatura encontrada para este aluno.</p>
                      )}
                    </div>

                    {/* Tabela de Pagamentos Efetuados pelo Aluno */}
                    <div className="space-y-2 pt-1">
                      <span className="font-bold text-slate-900 text-xs block">
                        Comprovantes & Pagamentos Registrados ({studentPayments.length}):
                      </span>

                      {studentPayments.length > 0 ? (
                        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs uppercase font-bold">
                                <tr>
                                  <th className="py-2.5 px-3">Data</th>
                                  <th className="py-2.5 px-3">Forma</th>
                                  <th className="py-2.5 px-3">Valor</th>
                                  <th className="py-2.5 px-3">Autenticação</th>
                                  <th className="py-2.5 px-3 text-right">Recibo Oficial</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {studentPayments.map((pay) => (
                                  <tr key={pay.id} className="hover:bg-slate-50/70">
                                    <td className="py-2.5 px-3 font-mono font-medium text-slate-800">
                                      {formatDateBR(pay.dataPagamento)}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-700 font-semibold">
                                      {pay.metodo}
                                    </td>
                                    <td className="py-2.5 px-3 font-bold text-emerald-700 font-mono">
                                      {formatCurrencyBRL(pay.valorCentavos)}
                                    </td>
                                    <td className="py-2.5 px-3 font-mono text-xs text-slate-500">
                                      {pay.comprovanteNumero || 'AUT-REG'}
                                    </td>
                                    <td className="py-2.5 px-3 text-right">
                                      <button
                                        type="button"
                                        onClick={() => handleEmitReceiptForPayment(pay, activeStudent)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs"
                                        title="Emitir e baixar recibo PDF em 2 vias para este pagamento"
                                      >
                                        <FileText className="w-3.5 h-3.5" />
                                        <span>Emitir Recibo</span>
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 bg-white border border-slate-200 rounded-xl text-center text-slate-500 space-y-1">
                          <p>Nenhum pagamento registrado no sistema ainda para este aluno.</p>
                          <p className="text-xs">Você pode emitir um recibo avulso ou registrar o recebimento no menu Financeiro.</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Progress Bar of classes */}
              <div className="space-y-2 p-4 bg-blue-50/50 border border-blue-200 rounded-xl">
                <div className="flex justify-between items-center text-xs font-semibold text-blue-950">
                  <span>Carga Horária Prática Obrigatória (Contran/Detran)</span>
                  <span className="font-mono text-sm">
                    {activeStudent.aulasCumpridas} de {editingTotalLessons} Aulas Concluídas
                  </span>
                </div>
                <div className="w-full bg-blue-200/50 rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-blue-600 h-3 rounded-full transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        (activeStudent.aulasCumpridas / Math.max(1, Number(editingTotalLessons) || 1)) * 100
                      )}%`
                    }}
                  />
                </div>
                <div className="flex justify-between text-xs text-slate-500 pt-1">
                  <span>Início do curso prático ({editingPackageName})</span>
                  <span>
                    Faltam {Math.max(0, Number(editingTotalLessons) - activeStudent.aulasCumpridas)} aula(s) para o Exame Prático
                  </span>
                </div>
              </div>

              {/* Detailed Skills Radar / Evaluation (8 CTB competencies) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-500" />
                    Avaliação das 8 Competências Práticas (Critérios de Exame Detran)
                  </h3>
                  <span className="text-xs font-semibold text-blue-700">
                    Média Geral: {calculateSkillsAverage(editingSkills).toFixed(1)} / 10
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  {[
                    { key: 'baliza', label: '1. Baliza / Estacionamento entre Balizadores' },
                    { key: 'controleEmbreagem', label: '2. Controle de Embreagem & Rampa (Aclive)' },
                    { key: 'transitoPesado', label: '3. Trânsito Pesado & Fluidez na Via' },
                    { key: 'conversoesCruzamentos', label: '4. Conversões, Cruzamentos e Rotatórias' },
                    { key: 'rodoviaVelocidade', label: '5. Rodovia / Troca de Marchas e Velocidade' },
                    { key: 'sinalizacaoPreferencia', label: '6. Sinalização, Retrovisores e Preferências' },
                    { key: 'posturaDefensiva', label: '7. Postura ao Volante e Direção Defensiva' },
                    { key: 'simuladoExame', label: '8. Simulado de Exame Prático Detran' }
                  ].map((comp) => {
                    const score = (editingSkills as any)[comp.key];
                    return (
                      <div key={comp.key} className="space-y-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-medium text-slate-800">{comp.label}</span>
                          <span className="font-bold font-mono text-blue-700">{score.toFixed(1)}</span>
                        </div>
                        <input
                          type="range"
                          aria-label={comp.label}
                          min="0"
                          max="10"
                          step="0.5"
                          value={score}
                          onChange={(e) =>
                            setEditingSkills({
                              ...editingSkills,
                              [comp.key]: parseFloat(e.target.value)
                            })
                          }
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Instructor Notes */}
              <div>
                <label className="block font-semibold text-slate-900 mb-1">
                  Parecer Técnico e Observações do Instrutor
                </label>
                <textarea aria-label="Parecer técnico e observações do instrutor"
                  rows={3}
                  value={instructorNotes}
                  onChange={(e) => setInstructorNotes(e.target.value)}
                  placeholder="Ex: Aluno desenvolveu excelente noção de espaço na baliza. Recomendado reforçar parada obrigatória em aclive..."
                  className="w-full p-3 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none text-xs"
                />
              </div>

              {/* Recent Lessons */}
              <div>
                <h4 className="font-bold text-slate-900 mb-2">Histórico de Aulas Práticas</h4>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {lessons.filter((l) => l.alunoId === activeStudent.id).map((lsn) => (
                    <div
                      key={lsn.id}
                      className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {formatDateBR(lsn.data)} às {lsn.horaInicio} - {lsn.topico}
                        </span>
                        {lsn.observacaoInstrutor && (
                          <p className="text-xs text-slate-500">{lsn.observacaoInstrutor}</p>
                        )}
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold text-xs">
                        {lsn.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Transfer History Timeline */}
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <History className="w-4 h-4 text-blue-600" />
                  Histórico de Transferências de Instrutor & Auditoria
                </h4>
                {activeStudent.historicoTransferencias && activeStudent.historicoTransferencias.length > 0 ? (
                  <div className="space-y-1.5">
                    {activeStudent.historicoTransferencias.map((trf) => (
                      <div key={trf.id} className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-950 space-y-1">
                        <div className="flex justify-between items-center font-bold">
                          <span>De: {trf.instrutorAnteriorNome} → Para: {trf.instrutorNovoNome}</span>
                          <span className="font-mono text-xs text-amber-800">{formatDateBR(trf.dataTransferencia.slice(0, 10))}</span>
                        </div>
                        <p className="text-xs text-amber-900"><strong>Motivo:</strong> {trf.motivo}</p>
                        <p className="text-xs text-amber-800">
                          Aulas cumpridas até transferência: {trf.aulasCumpridasAteTransferencia} · Autorizado por: {trf.autorNome}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Vínculo original direto: Aluno matriculado com este instrutor (Sem histórico de transferências).</span>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 border-t border-slate-200 p-3.5 sm:p-4 flex flex-col-reverse sm:flex-row justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveStudent(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl font-semibold cursor-pointer w-full sm:w-auto"
              >
                Fechar
              </button>
              <button
                type="button"
                disabled={isSavingFicha}
                onClick={() => void handleSaveStudentProgress()}
                className="flex items-center justify-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-semibold shadow-sm transition-colors cursor-pointer w-full sm:w-auto"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingFicha ? 'Salvando...' : 'Salvar Evolução e Plano'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RELATÓRIO GERAL DE PAGAMENTOS MODAL */}
      {showGeneralPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] flex flex-col">
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    Relatório Geral de Pagamentos de Alunos
                  </h2>
                  <p className="text-xs text-slate-300 font-medium">
                    Histórico consolidado de recebimentos, datas, métodos e emissão de recibos oficiais
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar relatório de pagamentos"
                onClick={() => setShowGeneralPaymentModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 min-h-0 flex-1 overflow-y-auto space-y-4 text-xs text-slate-700">
              {/* Filtro de Período */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <span className="font-semibold text-slate-800">Filtrar por Período:</span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
                  {[
                    { id: 'ALL', label: 'Todos os Períodos' },
                    { id: 'THIS_MONTH', label: 'Este Mês' },
                    { id: 'LAST_MONTH', label: 'Mês Passado' },
                    { id: 'THIS_YEAR', label: 'Este Ano' }
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setGeneralPeriodFilter(filter.id as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${generalPeriodFilter === filter.id
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cards de Totais */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-xl text-emerald-950">
                  <span className="text-xs uppercase font-bold font-bold text-emerald-800 block">Total Recebido</span>
                  <span className="text-xl font-black font-mono text-emerald-700">
                    {formatCurrencyBRL(totalGeneralRecebidoCentavos)}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl">
                  <span className="text-xs uppercase font-bold font-bold text-slate-500 block">Quantidade de Pagamentos</span>
                  <span className="text-xl font-bold font-mono text-slate-900">
                    {filteredGeneralPayments.length} comprovantes
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl">
                  <span className="text-xs uppercase font-bold font-bold text-slate-500 block">Ticket Médio</span>
                  <span className="text-xl font-bold font-mono text-slate-900">
                    {filteredGeneralPayments.length > 0
                      ? formatCurrencyBRL(Math.round(totalGeneralRecebidoCentavos / filteredGeneralPayments.length))
                      : 'R$ 0,00'}
                  </span>
                </div>
              </div>

              {/* Tabela de Pagamentos */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs uppercase font-bold">
                      <tr>
                        <th className="py-2.5 px-3">Aluno</th>
                        <th className="py-2.5 px-3">CPF</th>
                        <th className="py-2.5 px-3">Data</th>
                        <th className="py-2.5 px-3">Forma</th>
                        <th className="py-2.5 px-3">Valor</th>
                        <th className="py-2.5 px-3 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredGeneralPayments.map((pay) => {
                        const student = students.find((s) => s.id === pay.alunoId);
                        return (
                          <tr key={pay.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              {student?.nome || 'Aluno'}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">
                              {student?.cpfMascarado || '***.***.***-**'}
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              {formatDateBR(pay.dataPagamento)}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-blue-700">
                              {pay.metodo}
                            </td>
                            <td className="py-2.5 px-3 font-extrabold text-emerald-700 font-mono">
                              {formatCurrencyBRL(pay.valorCentavos)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {student && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleEmitReceiptForPayment(pay, student);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>Recibo</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {filteredGeneralPayments.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-400">
                            Nenhum pagamento registrado no período selecionado.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border-t border-slate-200 p-3 sm:p-4 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setShowGeneralPaymentModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Fechar Relatório
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL OFICIAL DE RECIBO DE PAGAMENTO EM 2 VIAS */}
      {showReceiptModal && receiptModalData && (
        <PaymentReceiptModal
          isOpen={showReceiptModal}
          onClose={() => setShowReceiptModal(false)}
          initialData={receiptModalData}
        />
      )}

      {/* Transfer Student Modal */}
      {transferStudentTarget && (
        <StudentTransferModal
          student={transferStudentTarget}
          currentOrg={currentOrg}
          currentUser={currentUser}
          onClose={() => setTransferStudentTarget(null)}
          onSuccess={(updatedStudent) => {
            setTransferStudentTarget(null);
            if (activeStudent && activeStudent.id === updatedStudent.id) {
              setActiveStudent(updatedStudent);
            }
            setTransferToast(`Transferência de ${updatedStudent.nome} homologada com sucesso! Histórico gerado.`);
            setTimeout(() => setTransferToast(''), 4500);
          }}
        />
      )}

      {/* Modal Aplicar Cupom / Desconto no Plano do Aluno */}
      {showDiscountModal && discountAccount && (
        <ApplyDiscountModal
          isOpen={showDiscountModal}
          onClose={() => {
            setShowDiscountModal(false);
            setDiscountAccount(null);
          }}
          account={discountAccount}
          student={activeStudent}
          orgId={orgId}
          actorId={currentUser.id}
          onDiscountApplied={() => {
            setStudentsVersion((v) => v + 1);
          }}
        />
      )}

      {/* Modal Adicionar Pacote / Aulas Avulsas / Pacote Personalizado */}
      {showAddPackageModal && activeStudent && (
        <AddStudentPackageModal
          isOpen={showAddPackageModal}
          onClose={() => setShowAddPackageModal(false)}
          student={activeStudent}
          currentUser={currentUser}
          currentOrg={currentOrg}
          initialTab={addPackageInitialTab}
          onSuccess={(updatedStudent, newContract) => {
            setActiveStudent(updatedStudent);
            setEditingTotalLessons(updatedStudent.totalAulasContratadas);
            setPackageToast(`Contratação "${newContract.nome}" (+${newContract.quantidadeAulas} aulas) adicionada com sucesso!`);
            setTimeout(() => setPackageToast(''), 5000);
            setStudentsVersion((v) => v + 1);
          }}
          onRequestReceipt={(contract, std) => {
            handleEmitReceiptForContract(contract, std);
          }}
        />
      )}

      {/* MODAL: EDITAR PLANO CONTRATADO DO ALUNO */}
      {editingContract && activeStudent && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold">Editar Plano do Aluno</h3>
                <p className="text-[11px] text-slate-300">
                  Aluno: <strong className="text-white">{activeStudent.nome}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingContract(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                aria-label="Fechar modal de edição de plano"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (isSavingContractEdit) return;
                setContractEditError('');
                const qtdAulas = contractEditForm.quantidadeAulas === '' ? 0 : Math.round(Number(contractEditForm.quantidadeAulas) || 0);
                if (!Number.isInteger(qtdAulas) || qtdAulas < 1) {
                  setContractEditError('Informe uma quantidade válida de aulas (mínimo 1).');
                  return;
                }
                const valorAulasCentavos = Math.round(parseFloat(String(contractEditForm.valorAulasReais).replace(',', '.') || '0') * 100);
                const valorLocacaoExameCentavos = contractEditForm.locacaoExameContratada
                  ? Math.round(parseFloat(String(contractEditForm.valorLocacaoReais).replace(',', '.') || '0') * 100)
                  : 0;
                if (!Number.isSafeInteger(valorAulasCentavos) || valorAulasCentavos < 0 || !Number.isSafeInteger(valorLocacaoExameCentavos) || valorLocacaoExameCentavos < 0) {
                  setContractEditError('Informe valores válidos para aulas e locação.');
                  return;
                }
                setIsSavingContractEdit(true);
                try {
                  const res = await db.updateStudentContractAsync({
                    alunoId: activeStudent.id,
                    contractId: editingContract.id,
                    updates: {
                      nome: contractEditForm.nome,
                      categoriaCnh: contractEditForm.categoriaCnh,
                      quantidadeAulas: qtdAulas,
                      valorAulasCentavos,
                      locacaoExameContratada: contractEditForm.locacaoExameContratada,
                      valorLocacaoExameCentavos,
                      formaPagamento: contractEditForm.formaPagamento,
                      observacoes: contractEditForm.observacoes
                    },
                    syncLinkedAccount: contractEditForm.syncLinkedAccount,
                    dataVencimento: contractEditForm.dataVencimento || undefined,
                    actorId: currentUser.id,
                    actorNome: currentUser.nome
                  });
                  setActiveStudent(res.student);
                  setEditingTotalLessons(res.student.totalAulasContratadas);
                  setEditingCategory(res.student.categoriaCnh);
                  setEditingPackageName(res.student.pacoteNome || '');
                  setStudentsVersion((v) => v + 1);
                  setEditingContract(null);
                  setPackageToast(`Plano "${res.contract.nome}" atualizado e sincronizado com sucesso!`);
                  setTimeout(() => setPackageToast(''), 4000);
                } catch (err: any) {
                  setContractEditError(err?.message || 'Não foi possível salvar as alterações do plano.');
                } finally {
                  setIsSavingContractEdit(false);
                }
              }}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <div className="p-4 sm:p-5 space-y-3.5 text-xs min-h-0 flex-1 overflow-y-auto">
                {contractEditError && (
                  <p role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-semibold">
                    {contractEditError}
                  </p>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nome / Descrição do Plano *</label>
                  <input
                    aria-label="Nome / Descrição do Plano *"
                    type="text"
                    required
                    value={contractEditForm.nome}
                    onChange={(e) => setContractEditForm({ ...contractEditForm, nome: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Categoria CNH</label>
                    <select
                      aria-label="Categoria CNH do plano"
                      value={contractEditForm.categoriaCnh}
                      onChange={(e) => setContractEditForm({ ...contractEditForm, categoriaCnh: e.target.value as CnhCategory })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    >
                      {CNH_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          CNH {c.value}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Quantidade de Aulas *</label>
                    <input
                      aria-label="Quantidade de Aulas do plano"
                      type="number"
                      min={1}
                      max={200}
                      required
                      value={contractEditForm.quantidadeAulas}
                      onChange={(e) => {
                        const val = e.target.value;
                        setContractEditForm({
                          ...contractEditForm,
                          quantidadeAulas: val === '' ? '' : Math.max(0, parseInt(val, 10) || 0)
                        });
                      }}
                      onBlur={() => {
                        if (contractEditForm.quantidadeAulas === '' || Number(contractEditForm.quantidadeAulas) < 1) {
                          setContractEditForm({ ...contractEditForm, quantidadeAulas: editingContract.quantidadeAulas || 1 });
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Valor das Aulas (R$) *</label>
                    <input
                      aria-label="Valor das Aulas (R$)"
                      type="number"
                      step="0.01"
                      min={0}
                      required
                      value={contractEditForm.valorAulasReais}
                      onChange={(e) => setContractEditForm({ ...contractEditForm, valorAulasReais: e.target.value })}
                      onBlur={() => {
                        if (contractEditForm.valorAulasReais === '') {
                          setContractEditForm({ ...contractEditForm, valorAulasReais: '0.00' });
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                  <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={contractEditForm.locacaoExameContratada}
                      onChange={(e) =>
                        setContractEditForm({ ...contractEditForm, locacaoExameContratada: e.target.checked })
                      }
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Incluir cessão / locação de veículo para exame prático</span>
                  </label>
                  {contractEditForm.locacaoExameContratada && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Valor da Locação para Exame (R$)</label>
                      <input
                        aria-label="Valor da Locação para Exame (R$)"
                        type="number"
                        step="0.01"
                        min={0}
                        value={contractEditForm.valorLocacaoReais}
                        onChange={(e) => setContractEditForm({ ...contractEditForm, valorLocacaoReais: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold bg-white"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Forma de Pagamento</label>
                    <select
                      aria-label="Forma de Pagamento do plano"
                      value={contractEditForm.formaPagamento}
                      onChange={(e) => setContractEditForm({ ...contractEditForm, formaPagamento: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    >
                      <option value="PIX">PIX</option>
                      <option value="DINHEIRO">Dinheiro</option>
                      <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                      <option value="CARTAO_DEBITO">Cartão de Débito</option>
                      <option value="TRANSFERENCIA">Transferência</option>
                      <option value="NEGOCIADO">Negociado</option>
                    </select>
                  </div>
                  {editingContract.contaReceberId && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Vencimento da Cobrança</label>
                      <input
                        aria-label="Vencimento da Cobrança vinculada"
                        type="date"
                        value={contractEditForm.dataVencimento}
                        onChange={(e) => setContractEditForm({ ...contractEditForm, dataVencimento: e.target.value })}
                        disabled={!contractEditForm.syncLinkedAccount}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100"
                      />
                    </div>
                  )}
                </div>

                {editingContract.contaReceberId && (
                  <label className="flex items-center gap-2 font-semibold text-blue-900 bg-blue-50 border border-blue-200 rounded-xl p-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={contractEditForm.syncLinkedAccount}
                      onChange={(e) => setContractEditForm({ ...contractEditForm, syncLinkedAccount: e.target.checked })}
                      className="rounded border-blue-300 text-blue-600"
                    />
                    <span>Atualizar também a descrição, valor e vencimento da cobrança vinculada</span>
                  </label>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Observações</label>
                  <textarea
                    rows={2}
                    value={contractEditForm.observacoes}
                    onChange={(e) => setContractEditForm({ ...contractEditForm, observacoes: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl resize-none"
                  />
                </div>
              </div>

              <div className="p-4 sm:p-5 pt-3 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2 shrink-0 bg-white">
                <button
                  type="button"
                  onClick={() => setEditingContract(null)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold cursor-pointer w-full sm:w-auto text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingContractEdit}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-semibold cursor-pointer w-full sm:w-auto text-xs"
                >
                  {isSavingContractEdit ? 'Salvando...' : 'Salvar Alterações do Plano'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR COBRANÇA DENTRO DA FICHA DO ALUNO */}
      {editingStudentAccount && activeStudent && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold">Editar Cobrança do Aluno</h3>
                <p className="text-[11px] text-slate-300">
                  Aluno: <strong className="text-white">{activeStudent.nome}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudentAccount(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                aria-label="Fechar modal de edição de cobrança do aluno"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (isSavingStudentAccount) return;
                setStudentAccountError('');
                const valorCentavos = Math.round(parseFloat(String(studentAccountForm.valorTotalReais).replace(',', '.') || '0') * 100);
                if (!Number.isSafeInteger(valorCentavos) || valorCentavos <= 0) {
                  setStudentAccountError('Informe um valor total válido maior que zero.');
                  return;
                }
                const parcelas = studentAccountForm.parcelasTotal === '' ? 1 : Math.max(1, Math.round(Number(studentAccountForm.parcelasTotal) || 1));
                setIsSavingStudentAccount(true);
                try {
                  await db.editAccountReceivableAsync({
                    accountId: editingStudentAccount.id,
                    organizacaoId: orgId,
                    descricao: studentAccountForm.descricao,
                    valorTotalCentavos: valorCentavos,
                    dataVencimento: studentAccountForm.dataVencimento,
                    parcelasTotal: parcelas,
                    actorId: currentUser.id
                  });
                  setStudentsVersion((v) => v + 1);
                  setEditingStudentAccount(null);
                  setPackageToast('Cobrança atualizada com sucesso!');
                  setTimeout(() => setPackageToast(''), 4000);
                } catch (err: any) {
                  setStudentAccountError(err?.message || 'Não foi possível atualizar a cobrança.');
                } finally {
                  setIsSavingStudentAccount(false);
                }
              }}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <div className="p-4 sm:p-5 space-y-3.5 text-xs min-h-0 flex-1 overflow-y-auto">
                {studentAccountError && (
                  <p role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-semibold">
                    {studentAccountError}
                  </p>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Descrição *</label>
                  <input
                    aria-label="Descrição da cobrança do aluno"
                    type="text"
                    required
                    value={studentAccountForm.descricao}
                    onChange={(e) => setStudentAccountForm({ ...studentAccountForm, descricao: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Valor Total (R$) *</label>
                    <input
                      aria-label="Valor Total da cobrança do aluno"
                      type="number"
                      step="0.01"
                      min={editingStudentAccount.valorPagoCentavos > 0 ? (editingStudentAccount.valorPagoCentavos / 100).toFixed(2) : '0.01'}
                      required
                      value={studentAccountForm.valorTotalReais}
                      onChange={(e) => setStudentAccountForm({ ...studentAccountForm, valorTotalReais: e.target.value })}
                      onBlur={() => {
                        if (studentAccountForm.valorTotalReais === '') {
                          setStudentAccountForm({ ...studentAccountForm, valorTotalReais: (editingStudentAccount.valorTotalCentavos / 100).toFixed(2) });
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Data Vencimento *</label>
                    <input
                      aria-label="Vencimento da cobrança do aluno"
                      type="date"
                      required
                      value={studentAccountForm.dataVencimento}
                      onChange={(e) => setStudentAccountForm({ ...studentAccountForm, dataVencimento: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quantidade de Parcelas</label>
                  <input
                    aria-label="Parcelas da cobrança do aluno"
                    type="number"
                    min={1}
                    max={24}
                    value={studentAccountForm.parcelasTotal}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStudentAccountForm({ ...studentAccountForm, parcelasTotal: val === '' ? '' : Math.max(1, parseInt(val, 10) || 1) });
                    }}
                    onBlur={() => {
                      if (studentAccountForm.parcelasTotal === '' || Number(studentAccountForm.parcelasTotal) < 1) {
                        setStudentAccountForm({ ...studentAccountForm, parcelasTotal: 1 });
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="p-4 sm:p-5 pt-3 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2 shrink-0 bg-white">
                <button
                  type="button"
                  onClick={() => setEditingStudentAccount(null)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold cursor-pointer w-full sm:w-auto text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingStudentAccount}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-semibold cursor-pointer w-full sm:w-auto text-xs"
                >
                  {isSavingStudentAccount ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL INTERATIVO: CONFIRMAÇÃO DE TROCA DE PACOTE (PAGO OU EM ABERTO) */}
      {pendingPackageChange && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold">
                    {pendingPackageChange.isPaid
                      ? 'Troca de Pacote já Pago'
                      : 'Troca de Pacote com Pagamento em Aberto'}
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Escolha como deseja registrar o pacote anterior para auditoria e o valor financeiro
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingPackageChange(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <p>
                  <strong>Pacote Anterior:</strong> {pendingPackageChange.prevContract.nome} (
                  <span className="font-mono font-bold">
                    {formatCurrencyBRL(pendingPackageChange.prevTotalCents)}
                  </span>
                  {pendingPackageChange.isPaid
                    ? ` · Pago: ${formatCurrencyBRL(pendingPackageChange.paidCents)}`
                    : ' · Status: Em Aberto'}
                  )
                </p>
                <p>
                  <strong>Novo Pacote Selecionado:</strong> {pendingPackageChange.newPkg.nome} (
                  <span className="font-mono font-bold text-blue-700">
                    {formatCurrencyBRL(pendingPackageChange.newPkg.valorCentavos)}
                  </span>
                  )
                </p>
                <p className="text-amber-800 font-semibold pt-1">
                  Diferença calculada:{' '}
                  <span className="font-mono font-extrabold">
                    {formatCurrencyBRL(
                      pendingPackageChange.isPaid
                        ? pendingPackageChange.diffFromPaidCents
                        : pendingPackageChange.diffFromPrevTotalCents
                    )}
                  </span>
                </p>
              </div>

              {pendingPackageChange.isPaid ? (
                <div className="space-y-2.5">
                  <p className="font-semibold text-slate-900">
                    Este pacote já consta como <strong>PAGO</strong>. Deseja substituir o pacote atual cobrando apenas a diferença, ou manter o anterior pago e adicionar este novo pacote ao aluno?
                  </p>
                  <button
                    type="button"
                    disabled={isSavingFicha}
                    onClick={() => void handleSaveStudentProgress('PAGO_TROCAR_DIFERENCA')}
                    className="w-full text-left p-3.5 rounded-xl border-2 border-blue-600 bg-blue-50 hover:bg-blue-100 text-blue-950 font-bold transition-colors cursor-pointer space-y-1"
                  >
                    <span className="block">
                      Sim — Substituir pelo novo pacote e cobrar a diferença (
                      {formatCurrencyBRL(pendingPackageChange.diffFromPaidCents)})
                    </span>
                    <span className="block text-[11px] font-normal text-blue-800">
                      Mantém o pacote anterior no histórico como <strong>ALTERADO</strong> (pago para auditoria) e ativa o novo com a diferença pendente.
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isSavingFicha}
                    onClick={() => void handleSaveStudentProgress('PAGO_ADICIONAR_NOVO')}
                    className="w-full text-left p-3.5 rounded-xl border border-emerald-400 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold transition-colors cursor-pointer space-y-1"
                  >
                    <span className="block">
                      Manter o anterior pago e adicionar o novo pacote (
                      {formatCurrencyBRL(pendingPackageChange.newPkg.valorCentavos)})
                    </span>
                    <span className="block text-[11px] font-normal text-emerald-800">
                      Adiciona mais um pacote <strong>ATIVO</strong> no cadastro do aluno e soma as aulas.
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="font-semibold text-slate-900">
                    O pacote anterior está <strong>EM ABERTO</strong>. Deseja atualizar o pacote registrando apenas a diferença ou fazer uma troca integral?
                  </p>
                  <button
                    type="button"
                    disabled={isSavingFicha}
                    onClick={() => void handleSaveStudentProgress('ABERTO_TROCA_INTEGRAL')}
                    className="w-full text-left p-3.5 rounded-xl border-2 border-blue-600 bg-blue-50 hover:bg-blue-100 text-blue-950 font-bold transition-colors cursor-pointer space-y-1"
                  >
                    <span className="block">
                      Troca Integral — Cobrar valor do novo pacote (
                      {formatCurrencyBRL(pendingPackageChange.newPkg.valorCentavos)})
                    </span>
                    <span className="block text-[11px] font-normal text-blue-800">
                      Mantém o lançamento anterior no histórico com status <strong>CANCELADO</strong> para auditoria e ativa o novo pacote integral.
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isSavingFicha}
                    onClick={() => void handleSaveStudentProgress('ABERTO_REGISTRAR_DIFERENCA')}
                    className="w-full text-left p-3.5 rounded-xl border border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold transition-colors cursor-pointer space-y-1"
                  >
                    <span className="block">
                      Atualizar pacote e registrar apenas a diferença (+{' '}
                      {formatCurrencyBRL(pendingPackageChange.diffFromPrevTotalCents)})
                    </span>
                    <span className="block text-[11px] font-normal text-amber-900">
                      Mantém a fatura em aberto anterior, marca o pacote anterior como <strong>ALTERADO</strong> e lança a diferença a pagar.
                    </span>
                  </button>
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPendingPackageChange(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {attendanceReceiptStudentId && (
        <LessonAttendanceReceiptModal
          key={attendanceReceiptStudentId}
          isOpen={true}
          onClose={() => setAttendanceReceiptStudentId(null)}
          currentOrg={currentOrg}
          currentUser={currentUser}
          initialStudentId={attendanceReceiptStudentId}
        />
      )}
    </div>
  );
};
