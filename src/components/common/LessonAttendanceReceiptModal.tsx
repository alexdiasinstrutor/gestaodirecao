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
  Send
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
import type { Organization, User, Student, Lesson, SavedLessonAttendanceReceipt } from '../../types';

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
  const vehicles = db.getVehicles(orgId, currentUser.papel === 'INSTRUTOR' ? currentUser.id : undefined);
  const allLessons = db.getLessons(orgId);

  const defaultStudentId = initialLesson?.alunoId || initialStudentId || students[0]?.id || '';
  const defaultVehicleObj =
    vehicles.find((v) => v.id === initialLesson?.veiculoId) || vehicles[0];
  const defaultVehicleLabel = defaultVehicleObj
    ? `${defaultVehicleObj.modelo} (${defaultVehicleObj.placa})`
    : 'Veículo de instrução';

  const todayISO = new Date().toISOString().slice(0, 10);

  const [selectedStudentId, setSelectedStudentId] = useState<string>(defaultStudentId);
  const [dataEmissao, setDataEmissao] = useState<string>(todayISO);
  const [registroDetran, setRegistroDetran] = useState<string>(currentUser.registroDetran || '');
  const [observacoes, setObservacoes] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string>('');
  const [publishToStudentPortal, setPublishToStudentPortal] = useState<boolean>(true);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [publishedToPortal, setPublishedToPortal] = useState<boolean>(false);
  const [receiptId] = useState<string>(
    () => `rcb_aula_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );

  const [aulas, setAulas] = useState<LessonAttendanceItem[]>(() => {
    if (initialLesson) {
      return [
        {
          id: initialLesson.id || `item_${Date.now()}`,
          data: initialLesson.data || todayISO,
          horaInicio: initialLesson.horaInicio || '08:00',
          horaFim: initialLesson.horaFim || '08:50',
          quantidadeAulas: 1,
          veiculoDescricao: defaultVehicleLabel,
          topico: initialLesson.topico || 'Direção prática',
        },
      ];
    }
    return [
      {
        id: `item_${Date.now()}`,
        data: todayISO,
        horaInicio: '08:00',
        horaFim: '08:50',
        quantidadeAulas: 1,
        veiculoDescricao: defaultVehicleLabel,
        topico: 'Direção prática',
      },
    ];
  });

  const [numeroComprovante] = useState<string>(() => {
    const year = new Date().getFullYear();
    const seq = String(Math.floor(100000 + Math.random() * 900000));
    return `AULA-${year}-${seq}`;
  });

  const [codigoValidacao] = useState<string>(() =>
    generateValidationCode(`${currentUser.id}-${defaultStudentId}-${Date.now()}`)
  );

  const selectedStudent: Student | undefined = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || students[0],
    [students, selectedStudentId]
  );

  if (!isOpen) return null;

  const receiptData: LessonAttendanceReceiptData = {
    numeroComprovante,
    codigoValidacao,
    dataEmissao,
    aluno: {
      id: selectedStudent?.id,
      nome: selectedStudent?.nome || 'Aluno',
      cpfMascarado: selectedStudent?.cpfMascarado || '***.***.***-**',
      telefone: selectedStudent?.telefone || '',
      categoriaCnh: selectedStudent?.categoriaCnh || 'B',
    },
    instrutor: {
      nome: currentUser.nome,
      registroDetran: registroDetran.trim() || undefined,
      documento: currentOrg.cnpjCpf || currentUser.cpfMascarado,
      organizacaoNome: currentOrg.nome,
      telefone: currentUser.telefone || currentOrg.telefone,
      cidade: currentUser.cidade || currentOrg.cidade,
      estado: currentUser.estado || currentOrg.estado,
      assinaturaUrl: currentUser.assinaturaUrl,
      assinaturaConfig: currentUser.assinaturaConfig,
    },
    aulas,
    observacoes,
  };

  const registerAudit = (acao: string) => {
    try {
      const total = aulas.reduce((acc, a) => acc + (Number(a.quantidadeAulas) || 1), 0);
      db.addAuditLog(
        orgId,
        currentUser.id,
        acao,
        'LessonAttendanceReceipt',
        codigoValidacao,
        `Comprovante ${numeroComprovante} (${codigoValidacao}) emitido para ${receiptData.aluno.nome} — ${total} aula(s).`
      );
    } catch {
      // safe audit fallback
    }
  };

  const handleAddRow = () => {
    setAulas((prev) => [
      ...prev,
      {
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        data: prev[prev.length - 1]?.data || todayISO,
        horaInicio: '09:00',
        horaFim: '09:50',
        quantidadeAulas: 1,
        veiculoDescricao: defaultVehicleLabel,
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
    setAulas(
      completed.slice(-10).map((l) => {
        const veh = vehicles.find((v) => v.id === l.veiculoId);
        return {
          id: l.id,
          data: l.data,
          horaInicio: l.horaInicio,
          horaFim: l.horaFim,
          quantidadeAulas: 1,
          veiculoDescricao: veh ? `${veh.modelo} (${veh.placa})` : defaultVehicleLabel,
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

  const totalAulas = aulas.reduce((acc, a) => acc + (Number(a.quantidadeAulas) || 1), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-white w-full max-w-3xl rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Recibo / Comprovante de Aula Prática
              </h3>
              <p className="text-[11px] text-slate-300">
                Declaração assinada com data, horários, veículo e código de validação ({codigoValidacao})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs">
          {feedback && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Dados principais */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block font-bold text-slate-700 mb-1">Aluno *</label>
              <select
                aria-label="Selecionar aluno"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold text-slate-800"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome} (CNH {s.categoriaCnh})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Cadastro / Registro DETRAN</label>
              <input
                aria-label="Cadastro ou Registro DETRAN"
                type="text"
                placeholder="Ex: DETRAN-MG 12345"
                value={registroDetran}
                onChange={(e) => setRegistroDetran(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Data de Emissão *</label>
              <input
                aria-label="Data de Emissão"
                type="date"
                value={dataEmissao}
                onChange={(e) => setDataEmissao(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
              />
            </div>
          </div>

          {/* Lista de Aulas (1 ou mais) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-600" />
                Aulas a comprovar ({totalAulas} aula{totalAulas > 1 ? 's' : ''})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleImportCompletedLessons}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold border border-blue-200 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Importar da Agenda
                </button>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar Data/Horário
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {aulas.map((item, idx) => (
                <div key={item.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                  <div className="col-span-2 sm:col-span-3">
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Data</label>
                    <input
                      type="date"
                      value={item.data}
                      onChange={(e) =>
                        setAulas((prev) => prev.map((a, i) => (i === idx ? { ...a, data: e.target.value } : a)))
                      }
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-xs"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">De</label>
                    <input
                      type="time"
                      value={item.horaInicio}
                      onChange={(e) =>
                        setAulas((prev) => prev.map((a, i) => (i === idx ? { ...a, horaInicio: e.target.value } : a)))
                      }
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-xs"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Até</label>
                    <input
                      type="time"
                      value={item.horaFim}
                      onChange={(e) =>
                        setAulas((prev) => prev.map((a, i) => (i === idx ? { ...a, horaFim: e.target.value } : a)))
                      }
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-xs"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Qtd</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={item.quantidadeAulas}
                      onChange={(e) =>
                        setAulas((prev) =>
                          prev.map((a, i) => (i === idx ? { ...a, quantidadeAulas: Math.max(1, Number(e.target.value) || 1) } : a))
                        )
                      }
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-xs text-center"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-3">
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5 flex items-center gap-1">
                      <Car className="w-3 h-3" /> Veículo
                    </label>
                    <input
                      type="text"
                      list="vehicles-datalist-attendance"
                      value={item.veiculoDescricao}
                      onChange={(e) =>
                        setAulas((prev) => prev.map((a, i) => (i === idx ? { ...a, veiculoDescricao: e.target.value } : a)))
                      }
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white text-xs"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    {aulas.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setAulas((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
                        title="Remover linha"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <datalist id="vehicles-datalist-attendance">
                {vehicles.map((v) => (
                  <option key={v.id} value={`${v.modelo} (${v.placa})`} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Observações (opcional)</label>
            <input
              type="text"
              placeholder="Ex: Aula prática de baliza e percurso urbano para comprovação de comparecimento."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>

          {/* Preview do Comprovante */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="font-black text-slate-900 uppercase tracking-wide text-[11px]">
                Prévia do Comprovante · {numeroComprovante}
              </span>
              <span className="inline-flex items-center gap-1 font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200 text-[11px]">
                <Hash className="w-3 h-3" /> {codigoValidacao}
              </span>
            </div>

            <p className="text-slate-700 leading-relaxed">
              Declaro que o(a) aluno(a) <strong>{receiptData.aluno.nome}</strong> (CPF{' '}
              <span className="font-mono">{receiptData.aluno.cpfMascarado}</span>, CNH{' '}
              <strong>{receiptData.aluno.categoriaCnh}</strong>) realizou{' '}
              <strong>{totalAulas} aula(s) prática(s)</strong> de direção com o instrutor{' '}
              <strong>{receiptData.instrutor.nome}</strong>
              {receiptData.instrutor.registroDetran ? ` (Registro DETRAN ${receiptData.instrutor.registroDetran})` : ''}:
            </p>

            <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200/80">
              {aulas.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-bold text-slate-800">
                    {formatDateBR(a.data)} · {a.horaInicio} às {a.horaFim} ({a.quantidadeAulas} aula{a.quantidadeAulas > 1 ? 's' : ''})
                  </span>
                  <span className="text-slate-600">{a.veiculoDescricao}</span>
                </div>
              ))}
            </div>

            <div className="text-center pt-2 space-y-1">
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
              <div className="w-48 mx-auto border-t border-slate-400 pt-1">
                <p className="font-bold text-slate-900">{receiptData.instrutor.nome}</p>
                <p className="text-[10px] text-slate-500">
                  {receiptData.instrutor.registroDetran || receiptData.instrutor.documento || 'Instrutor Credenciado'}
                </p>
              </div>
            </div>
          </div>

          {/* Disponibilizar na tela principal do aluno */}
          <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <label className="flex items-start sm:items-center gap-2 cursor-pointer text-slate-800">
              <input
                type="checkbox"
                checked={publishToStudentPortal}
                onChange={(e) => setPublishToStudentPortal(e.target.checked)}
                className="mt-0.5 sm:mt-0 w-4 h-4 rounded accent-blue-600 cursor-pointer shrink-0"
              />
              <span className="text-xs font-semibold">
                Disponibilizar na tela principal do aluno para ele baixar o PDF
              </span>
            </label>
            <button
              type="button"
              disabled={!selectedStudent || isPublishing}
              onClick={() => void publishReceiptToStudentPortal(false)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                publishedToPortal
                  ? 'bg-emerald-600 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              } disabled:opacity-50`}
            >
              {publishedToPortal ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Disponibilizado ao Aluno</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>{isPublishing ? 'Enviando...' : 'Disponibilizar Agora'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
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
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Enviar PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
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
