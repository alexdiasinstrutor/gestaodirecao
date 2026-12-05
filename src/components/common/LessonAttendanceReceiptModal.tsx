import React, { useState, useMemo } from 'react';
import {
  X,
  FileCheck2,
  Plus,
  Trash2,
  Download,
  MessageCircle,
  Copy,
  CheckCircle2,
  Printer,
  Share2,
  Calendar,
  Car,
  Sparkles,
  Hash,
  Send,
  Eye,
  Edit3
} from 'lucide-react';
import { db } from '../../lib/storage';
import { formatDateBR } from '../../lib/validation';
import { buildWhatsAppLink } from '../../lib/whatsapp';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import {
  generateValidationCode,
  generateLessonAttendancePdf,
  downloadLessonAttendancePdf,
  buildLessonAttendanceWhatsAppMessage,
  formatLongDatePTBR,
  type LessonAttendanceItem,
  type LessonAttendanceReceiptData
} from '../../lib/lessonAttendanceReceiptGenerator';
import type { Organization, User, Student, Lesson, Vehicle, SavedLessonAttendanceReceipt } from '../../types';

const CUSTOM_VEHICLE_VALUE = '__CUSTOM_VEHICLE__';

function formatVehicleOptionLabel(v: Vehicle): string {
  const base = `${v.modelo}${v.placa ? ` (${v.placa})` : ''}`;
  const extras: string[] = [];
  if (v.cambio) extras.push(v.cambio === 'AUTOMATICO' ? 'Automático' : 'Manual');
  if (v.categoriaCnh) extras.push(`Cat. ${v.categoriaCnh}`);
  return extras.length > 0 ? `${base} · ${extras.join(' · ')}` : base;
}

function formatVehicleReceiptLabel(v: Vehicle): string {
  return `${v.modelo}${v.placa ? ` (${v.placa})` : ''}`;
}

interface EditableLessonRow extends Omit<LessonAttendanceItem, 'quantidadeAulas'> {
  quantidadeAulasInput: string;
  selectedVehicleValue: string;
  customVehicleText: string;
}

interface LessonAttendanceReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentOrg: Organization;
  currentUser: User;
  initialStudentId?: string;
  initialLesson?: Lesson;
}

export const LessonAttendanceReceiptModal: React.FC<LessonAttendanceReceiptModalProps> = ({
  isOpen,
  onClose,
  currentOrg,
  currentUser,
  initialStudentId,
  initialLesson,
}) => {
  useEscapeKey(onClose, isOpen);

  const orgId = currentOrg.id;
  const students = db.getStudents(orgId, currentUser.papel === 'INSTRUTOR' ? currentUser.id : undefined);

  // Carrega TODOS os veículos cadastrados do instrutor (e da organização caso compartilhados), ordenados A-Z
  const vehicles = useMemo(() => {
    const instList = db.getVehicles(orgId, currentUser.papel === 'INSTRUTOR' ? currentUser.id : undefined);
    const orgList = db.getVehicles(orgId);
    const merged = new Map<string, Vehicle>();
    instList.forEach((v) => merged.set(v.id, v));
    // Se algum veículo da mesma org não tiver dono ou for do instrutor, já veio em instList;
    // caso instList esteja vazio, usa orgList como fallback seguro
    if (merged.size === 0) {
      orgList.forEach((v) => merged.set(v.id, v));
    }
    return Array.from(merged.values()).sort((a, b) =>
      (a.modelo || '').localeCompare(b.modelo || '', 'pt-BR', { sensitivity: 'base' })
    );
  }, [orgId, currentUser.id, currentUser.papel]);

  const allLessons = db.getLessons(orgId);

  const defaultStudentId = initialLesson?.alunoId || initialStudentId || students[0]?.id || '';
  const defaultVehicleObj =
    vehicles.find((v) => v.id === initialLesson?.veiculoId) || vehicles[0];
  const defaultVehicleReceiptLabel = defaultVehicleObj
    ? formatVehicleReceiptLabel(defaultVehicleObj)
    : 'Veículo de Instrução Credenciado';
  const defaultVehicleSelectValue = defaultVehicleObj ? defaultVehicleObj.id : CUSTOM_VEHICLE_VALUE;

  const todayISO = new Date().toISOString().slice(0, 10);

  const [mobileSection, setMobileSection] = useState<'FORM' | 'PREVIEW'>('FORM');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(defaultStudentId);
  const [dataEmissao, setDataEmissao] = useState<string>(todayISO);
  const [registroDetran, setRegistroDetran] = useState<string>(
    currentUser.registroDetran || ''
  );
  const [observacoes, setObservacoes] = useState<string>('');
  const [aulas, setAulas] = useState<EditableLessonRow[]>(() => {
    if (initialLesson) {
      return [
        {
          id: initialLesson.id || `row_${Date.now()}`,
          data: initialLesson.data || todayISO,
          horaInicio: initialLesson.horaInicio || '08:00',
          horaFim: initialLesson.horaFim || '08:50',
          quantidadeAulasInput: '1',
          veiculoDescricao: defaultVehicleReceiptLabel,
          selectedVehicleValue: defaultVehicleSelectValue,
          customVehicleText: defaultVehicleObj ? '' : defaultVehicleReceiptLabel,
          topico: initialLesson.topico || 'Direção prática',
        },
      ];
    }
    return [
      {
        id: `row_${Date.now()}`,
        data: todayISO,
        horaInicio: '08:00',
        horaFim: '08:50',
        quantidadeAulasInput: '1',
        veiculoDescricao: defaultVehicleReceiptLabel,
        selectedVehicleValue: defaultVehicleSelectValue,
        customVehicleText: defaultVehicleObj ? '' : defaultVehicleReceiptLabel,
        topico: 'Direção prática',
      },
    ];
  });

  const [numeroComprovante] = useState<string>(
    () => `AULA-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`
  );
  const [codigoValidacao] = useState<string>(() =>
    generateValidationCode(`${orgId}_${currentUser.id}_${defaultStudentId}_${Date.now()}`)
  );
  const [copied, setCopied] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string>('');
  const [publishToStudentPortal, setPublishToStudentPortal] = useState<boolean>(true);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [publishedToPortal, setPublishedToPortal] = useState<boolean>(false);
  const [receiptId] = useState<string>(
    () => `rcb_aula_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );

  const selectedStudent: Student | undefined = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || students[0],
    [students, selectedStudentId]
  );

  const normalizedAulas: LessonAttendanceItem[] = useMemo(
    () =>
      aulas.map((a) => ({
        id: a.id,
        data: a.data,
        horaInicio: a.horaInicio,
        horaFim: a.horaFim,
        quantidadeAulas: Math.max(1, parseInt(a.quantidadeAulasInput, 10) || 1),
        veiculoDescricao:
          a.selectedVehicleValue === CUSTOM_VEHICLE_VALUE
            ? a.customVehicleText.trim() || 'Veículo de Instrução'
            : a.veiculoDescricao,
        topico: a.topico,
      })),
    [aulas]
  );

  const receiptData: LessonAttendanceReceiptData = useMemo(
    () => ({
      numeroComprovante,
      codigoValidacao,
      dataEmissao,
      aluno: {
        id: selectedStudent?.id,
        nome: selectedStudent?.nome || 'Aluno não selecionado',
        cpfMascarado: selectedStudent?.cpfMascarado || '***.***.***-**',
        telefone: selectedStudent?.telefone || '',
        categoriaCnh: selectedStudent?.categoriaCnh || 'B',
      },
      instrutor: {
        nome: currentUser.nome,
        registroDetran: registroDetran.trim() || currentUser.registroDetran || '',
        documento: currentUser.cpfMascarado || currentUser.cpfCompleto || '',
        organizacaoNome: currentOrg.nome,
        telefone: currentUser.telefone,
        cidade: currentUser.cidade || currentOrg.cidade || '',
        estado: currentUser.estado || currentOrg.estado || '',
        assinaturaUrl: currentUser.assinaturaUrl,
        assinaturaConfig: currentUser.assinaturaConfig,
      },
      aulas: normalizedAulas,
      observacoes: observacoes.trim() || undefined,
    }),
    [
      numeroComprovante,
      codigoValidacao,
      dataEmissao,
      selectedStudent,
      currentUser,
      currentOrg,
      registroDetran,
      normalizedAulas,
      observacoes,
    ]
  );

  if (!isOpen) return null;

  const registerAudit = (action: string) => {
    const totalAulasCount = normalizedAulas.reduce((acc, a) => acc + a.quantidadeAulas, 0);
    db.addAuditLog(
      orgId,
      currentUser.id,
      action,
      'ComprovanteAula',
      codigoValidacao,
      `Comprovante ${numeroComprovante} (${codigoValidacao}) — Aluno: ${receiptData.aluno.nome} — ${totalAulasCount} aula(s) — Emitido em ${formatDateBR(dataEmissao)}`
    );
  };

  const handleUpdateAula = (id: string, patch: Partial<EditableLessonRow>) => {
    setPublishedToPortal(false);
    setAulas((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const handleSelectVehicleForRow = (rowId: string, value: string) => {
    setPublishedToPortal(false);
    if (value === CUSTOM_VEHICLE_VALUE) {
      setAulas((prev) =>
        prev.map((a) =>
          a.id === rowId
            ? {
                ...a,
                selectedVehicleValue: CUSTOM_VEHICLE_VALUE,
                customVehicleText: a.customVehicleText || '',
              }
            : a
        )
      );
      return;
    }
    const veh = vehicles.find((v) => v.id === value);
    if (!veh) return;
    const label = formatVehicleReceiptLabel(veh);
    setAulas((prev) =>
      prev.map((a) =>
        a.id === rowId
          ? {
              ...a,
              selectedVehicleValue: veh.id,
              veiculoDescricao: label,
            }
          : a
      )
    );
  };

  const handleRemoveAula = (id: string) => {
    if (aulas.length <= 1) return;
    setPublishedToPortal(false);
    setAulas((prev) => prev.filter((a) => a.id !== id));
  };

  const handleAddAula = () => {
    const last = aulas[aulas.length - 1];
    setPublishedToPortal(false);
    setAulas((prev) => [
      ...prev,
      {
        id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        data: last?.data || todayISO,
        horaInicio: last?.horaFim || '09:00',
        horaFim: '09:50',
        quantidadeAulasInput: '1',
        veiculoDescricao: last?.veiculoDescricao || defaultVehicleReceiptLabel,
        selectedVehicleValue: last?.selectedVehicleValue || defaultVehicleSelectValue,
        customVehicleText: last?.customVehicleText || '',
        topico: 'Direção prática',
      },
    ]);
  };

  const handleImportCompletedLessons = () => {
    if (!selectedStudent) return;
    const completed = allLessons
      .filter((l) => l.alunoId === selectedStudent.id && l.status === 'CONCLUIDA')
      .sort((a, b) => (a.data + a.horaInicio).localeCompare(b.data + b.horaInicio));
    if (completed.length === 0) {
      setFeedback('Nenhuma aula concluída encontrada na agenda para este aluno.');
      setTimeout(() => setFeedback(''), 3500);
      return;
    }
    setPublishedToPortal(false);
    setAulas(
      completed.slice(-10).map((l) => {
        const veh = vehicles.find((v) => v.id === l.veiculoId) || defaultVehicleObj;
        const label = veh ? formatVehicleReceiptLabel(veh) : defaultVehicleReceiptLabel;
        return {
          id: l.id,
          data: l.data,
          horaInicio: l.horaInicio,
          horaFim: l.horaFim,
          quantidadeAulasInput: '1',
          veiculoDescricao: label,
          selectedVehicleValue: veh ? veh.id : CUSTOM_VEHICLE_VALUE,
          customVehicleText: veh ? '' : label,
          topico: l.topico || 'Direção prática',
        };
      })
    );
    setFeedback(`${Math.min(completed.length, 10)} aula(s) concluída(s) importada(s) da agenda.`);
    setTimeout(() => setFeedback(''), 3500);
  };

  const publishReceiptToStudentPortal = async (silent = false) => {
    if (!selectedStudent) return;
    setIsPublishing(true);
    try {
      const saved: SavedLessonAttendanceReceipt = {
        id: receiptId,
        organizacaoId: currentOrg.id,
        alunoId: selectedStudent.id,
        instrutorId: currentUser.id,
        codigoValidacao: receiptData.codigoValidacao,
        dataEmissao: receiptData.dataEmissao,
        localEmissao: [receiptData.instrutor.cidade, receiptData.instrutor.estado].filter(Boolean).join('/'),
        aluno: {
          nome: receiptData.aluno.nome,
          cpfMascarado: receiptData.aluno.cpfMascarado,
          telefone: receiptData.aluno.telefone,
          categoriaCnh: receiptData.aluno.categoriaCnh,
        },
        instrutor: {
          nome: receiptData.instrutor.nome,
          registroDetran: receiptData.instrutor.registroDetran,
          documento: receiptData.instrutor.documento,
          telefone: receiptData.instrutor.telefone,
          assinaturaUrl: receiptData.instrutor.assinaturaUrl,
          assinaturaConfig: receiptData.instrutor.assinaturaConfig,
        },
        organizacao: {
          nome: currentOrg.nome,
          cnpjCpf: currentOrg.cnpjCpf,
          cidade: currentOrg.cidade,
          estado: currentOrg.estado,
        },
        aulas: receiptData.aulas.map((a) => ({
          data: a.data,
          horaInicio: a.horaInicio,
          horaFim: a.horaFim,
          veiculoDescricao: a.veiculoDescricao,
          topico: a.topico,
          quantidadeAulas: a.quantidadeAulas,
        })),
        observacoes: receiptData.observacoes,
        disponivelParaAluno: true,
        criadoEm: new Date().toISOString(),
      };
      await db.saveLessonAttendanceReceiptAsync(saved);
      setPublishedToPortal(true);
      if (!silent) {
        setFeedback(`Recibo disponibilizado na tela principal de ${selectedStudent.nome} para download em PDF!`);
        setTimeout(() => setFeedback(''), 5000);
      }
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDownloadPdf = () => {
    downloadLessonAttendancePdf(receiptData);
    registerAudit('COMPROVANTE_AULA_PDF');
    if (publishToStudentPortal) {
      void publishReceiptToStudentPortal(true);
    }
    setFeedback(
      publishToStudentPortal
        ? 'PDF baixado, código registrado e disponibilizado na tela principal do aluno!'
        : 'PDF baixado e código de validação registrado na auditoria!'
    );
    setTimeout(() => setFeedback(''), 4500);
  };

  const handleSharePdf = async () => {
    if (publishToStudentPortal) {
      void publishReceiptToStudentPortal(true);
    }
    try {
      const doc = generateLessonAttendancePdf(receiptData);
      const blob = doc.output('blob');
      const file = new File([blob], `comprovante_aula_${dataEmissao}.pdf`, { type: 'application/pdf' });
      if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Comprovante de Aula — ${receiptData.aluno.nome}`,
          text: buildLessonAttendanceWhatsAppMessage(receiptData),
          files: [file],
        });
        registerAudit('COMPROVANTE_AULA_SHARE_PDF');
        return;
      }
    } catch {
      // fallback abaixo
    }
    handleDownloadPdf();
  };

  const handleWhatsApp = () => {
    if (publishToStudentPortal) {
      void publishReceiptToStudentPortal(true);
    }
    const msg = buildLessonAttendanceWhatsAppMessage(receiptData);
    const url = buildWhatsAppLink(receiptData.aluno.telefone, msg);
    registerAudit('COMPROVANTE_AULA_WHATSAPP');
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      navigator.clipboard.writeText(msg);
      setFeedback('Telefone não cadastrado. Texto copiado para você colar no WhatsApp!');
      setTimeout(() => setFeedback(''), 4000);
    }
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(buildLessonAttendanceWhatsAppMessage(receiptData));
    registerAudit('COMPROVANTE_AULA_COPIADO');
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const totalAulas = normalizedAulas.reduce((acc, a) => acc + a.quantidadeAulas, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-white w-full max-w-5xl rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header Fixo */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 flex items-center justify-between border-b border-slate-800 shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30 shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                Recibo / Comprovante de Aula Prática
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                Declaração assinada com data, horários, veículo ({vehicles.length} cadastrado{vehicles.length === 1 ? '' : 's'}) e código <span className="font-mono text-emerald-300">{codigoValidacao}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Seletor de Abas Mobile (< lg) */}
        <div className="lg:hidden px-4 pt-3 pb-1 bg-slate-50 border-b border-slate-200 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setMobileSection('FORM')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg transition-all cursor-pointer ${
                mobileSection === 'FORM'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>1. Dados & Aulas ({totalAulas})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileSection('PREVIEW')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg transition-all cursor-pointer ${
                mobileSection === 'PREVIEW'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>2. Prévia & Aluno</span>
            </button>
          </div>
        </div>

        {/* Corpo com Scroll Interno */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs">
          {feedback && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* COLUNA ESQUERDA (7 cols): Formulário */}
            <div className={`lg:col-span-7 space-y-4 ${mobileSection === 'PREVIEW' ? 'hidden lg:block' : 'block'}`}>
              {/* Dados principais — grid 12 cols para nome completo do aluno não cortar */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <label className="block font-bold text-slate-700 mb-1">Aluno *</label>
                  <select
                    aria-label="Selecionar aluno"
                    value={selectedStudentId}
                    onChange={(e) => {
                      setSelectedStudentId(e.target.value);
                      setPublishedToPortal(false);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nome} (CNH {s.categoriaCnh})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block font-bold text-slate-700 mb-1">Registro DETRAN</label>
                  <input
                    aria-label="Cadastro ou Registro DETRAN"
                    type="text"
                    value={registroDetran}
                    onChange={(e) => {
                      setRegistroDetran(e.target.value);
                      setPublishedToPortal(false);
                    }}
                    placeholder="Ex: DETRAN-MG 12345"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block font-bold text-slate-700 mb-1">Data de Emissão *</label>
                  <input
                    aria-label="Data de emissão"
                    type="date"
                    value={dataEmissao}
                    onChange={(e) => {
                      setDataEmissao(e.target.value);
                      setPublishedToPortal(false);
                    }}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Aulas a comprovar */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-slate-800">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <span>
                      Aulas a comprovar ({totalAulas} aula{totalAulas > 1 ? 's' : ''})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleImportCompletedLessons}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold transition-colors cursor-pointer"
                      title="Preencher automaticamente com as aulas concluídas do aluno na agenda"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Importar da Agenda</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddAula}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar Data/Horário</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {aulas.map((aula, idx) => (
                    <div
                      key={aula.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2.5"
                    >
                      {/* Linha 1: Data, De, Até, Qtd e Remover */}
                      <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                        <div className="col-span-2 sm:col-span-4">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                            Data #{idx + 1}
                          </label>
                          <input
                            aria-label={`Data da aula ${idx + 1}`}
                            type="date"
                            value={aula.data}
                            onChange={(e) => handleUpdateAula(aula.id, { data: e.target.value })}
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-semibold text-slate-800"
                          />
                        </div>

                        <div className="col-span-1 sm:col-span-3">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                            De
                          </label>
                          <input
                            aria-label={`Horário início aula ${idx + 1}`}
                            type="time"
                            value={aula.horaInicio}
                            onChange={(e) => handleUpdateAula(aula.id, { horaInicio: e.target.value })}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-mono font-semibold text-slate-800"
                          />
                        </div>

                        <div className="col-span-1 sm:col-span-3">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                            Até
                          </label>
                          <input
                            aria-label={`Horário fim aula ${idx + 1}`}
                            type="time"
                            value={aula.horaFim}
                            onChange={(e) => handleUpdateAula(aula.id, { horaFim: e.target.value })}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-mono font-semibold text-slate-800"
                          />
                        </div>

                        <div className="col-span-2 sm:col-span-2 flex items-end gap-1.5">
                          <div className="flex-1">
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                              Qtd
                            </label>
                            <input
                              aria-label={`Quantidade de aulas ${idx + 1}`}
                              type="number"
                              min={1}
                              max={20}
                              value={aula.quantidadeAulasInput}
                              onChange={(e) =>
                                handleUpdateAula(aula.id, { quantidadeAulasInput: e.target.value })
                              }
                              onBlur={() => {
                                const parsed = Math.max(1, Math.min(20, parseInt(aula.quantidadeAulasInput, 10) || 1));
                                handleUpdateAula(aula.id, { quantidadeAulasInput: String(parsed) });
                              }}
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-bold text-center text-slate-800"
                            />
                          </div>
                          {aulas.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveAula(aula.id)}
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer shrink-0"
                              title="Remover linha"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Linha 2: Seletor completo de Veículos cadastrados */}
                      <div className="space-y-1.5">
                        <label className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase">
                          <span className="inline-flex items-center gap-1">
                            <Car className="w-3.5 h-3.5 text-blue-600" />
                            <span>Veículo utilizado na aula</span>
                          </span>
                          <span className="text-slate-400 font-semibold normal-case">
                            {vehicles.length} veículo{vehicles.length === 1 ? '' : 's'} cadastrado{vehicles.length === 1 ? '' : 's'}
                          </span>
                        </label>
                        <select
                          aria-label={`Veículo da aula ${idx + 1}`}
                          value={aula.selectedVehicleValue}
                          onChange={(e) => handleSelectVehicleForRow(aula.id, e.target.value)}
                          className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                        >
                          {vehicles.map((v) => (
                            <option key={v.id} value={v.id}>
                              {formatVehicleOptionLabel(v)}
                            </option>
                          ))}
                          <option value={CUSTOM_VEHICLE_VALUE}>
                            Outro veículo (digitar manualmente...)
                          </option>
                        </select>

                        {aula.selectedVehicleValue === CUSTOM_VEHICLE_VALUE && (
                          <input
                            aria-label={`Descrever outro veículo da aula ${idx + 1}`}
                            type="text"
                            value={aula.customVehicleText}
                            onChange={(e) =>
                              handleUpdateAula(aula.id, {
                                customVehicleText: e.target.value,
                                veiculoDescricao: e.target.value,
                              })
                            }
                            placeholder="Ex: Chevrolet Onix 1.0 (ABC-1D23)"
                            className="w-full px-2.5 py-1.5 border border-blue-300 rounded-lg bg-white text-slate-800 focus:border-blue-500 focus:outline-none"
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Observações */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Observações (opcional)</label>
                <input
                  aria-label="Observações do comprovante"
                  type="text"
                  value={observacoes}
                  onChange={(e) => {
                    setObservacoes(e.target.value);
                    setPublishedToPortal(false);
                  }}
                  placeholder="Ex: Aula prática de baliza e percurso urbano para comprovação de comparecimento."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {/* COLUNA DIREITA (5 cols): Prévia ao vivo + Disponibilizar ao Aluno */}
            <div className={`lg:col-span-5 space-y-3.5 ${mobileSection === 'FORM' ? 'hidden lg:block' : 'block'}`}>
              {/* Prévia do Comprovante */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white space-y-3 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                  <span className="font-extrabold text-slate-800 uppercase tracking-wide text-[11px]">
                    Prévia · {numeroComprovante}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-mono font-bold text-[10px]">
                    <Hash className="w-3 h-3" />
                    {codigoValidacao}
                  </span>
                </div>

                <p className="text-slate-700 leading-relaxed text-[11px]">
                  Declaro que o(a) aluno(a) <strong>{receiptData.aluno.nome}</strong> (CPF{' '}
                  {receiptData.aluno.cpfMascarado}, CNH <strong>{receiptData.aluno.categoriaCnh}</strong>) realizou{' '}
                  <strong>{totalAulas} aula(s) prática(s)</strong> de direção com o instrutor{' '}
                  <strong>{receiptData.instrutor.nome}</strong>
                  {receiptData.instrutor.registroDetran ? ` (Registro DETRAN ${receiptData.instrutor.registroDetran})` : ''}:
                </p>

                <div className="space-y-1.5 bg-white p-2.5 rounded-xl border border-slate-200/80 max-h-40 overflow-y-auto">
                  {normalizedAulas.map((a) => (
                    <div key={a.id} className="flex flex-col gap-0.5 text-[11px] pb-1.5 last:pb-0 border-b last:border-b-0 border-slate-100">
                      <span className="font-mono font-bold text-slate-800">
                        {formatDateBR(a.data)} · {a.horaInicio} às {a.horaFim} ({a.quantidadeAulas} aula{a.quantidadeAulas > 1 ? 's' : ''})
                      </span>
                      <span className="text-slate-600 truncate">{a.veiculoDescricao}</span>
                    </div>
                  ))}
                </div>

                <div className="text-center pt-1.5 space-y-1">
                  <p className="text-[11px] text-slate-500">
                    {[receiptData.instrutor.cidade, receiptData.instrutor.estado].filter(Boolean).join('/')}
                    {receiptData.instrutor.cidade ? ', ' : ''}
                    {formatLongDatePTBR(dataEmissao)}
                  </p>
                  {receiptData.instrutor.assinaturaUrl && (
                    <img
                      src={receiptData.instrutor.assinaturaUrl}
                      alt="Assinatura do instrutor"
                      className="h-10 mx-auto object-contain"
                    />
                  )}
                  <div className="w-44 mx-auto border-t border-slate-400 pt-1">
                    <p className="font-bold text-slate-900 text-xs">{receiptData.instrutor.nome}</p>
                    <p className="text-[10px] text-slate-500">
                      {receiptData.instrutor.registroDetran || receiptData.instrutor.documento || 'Instrutor Credenciado'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Card Portal do Aluno — sempre visível, nunca cortado */}
              <div className="p-3.5 rounded-2xl border border-blue-200 bg-blue-50/80 space-y-2.5">
                <label className="flex items-start gap-2 cursor-pointer text-slate-800">
                  <input
                    type="checkbox"
                    checked={publishToStudentPortal}
                    onChange={(e) => setPublishToStudentPortal(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-blue-600 cursor-pointer shrink-0"
                  />
                  <span className="text-xs font-semibold leading-snug">
                    Disponibilizar na tela principal do aluno para ele baixar o PDF
                  </span>
                </label>
                <button
                  type="button"
                  disabled={!selectedStudent || isPublishing}
                  onClick={() => void publishReceiptToStudentPortal(false)}
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    publishedToPortal
                      ? 'bg-emerald-600 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  } disabled:opacity-50`}
                >
                  {publishedToPortal ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Disponibilizado ao Aluno</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>{isPublishing ? 'Enviando...' : 'Disponibilizar Agora ao Aluno'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Rodapé Fixo Responsivo */}
        <div className="bg-slate-50 border-t border-slate-200 px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleWhatsApp}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copiado!' : 'Copiar Texto'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSharePdf}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Enviar PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Baixar PDF (.pdf)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
