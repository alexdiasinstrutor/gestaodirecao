import { ContractConditionsFields } from '../legal/ContractConditionsFields';
import React, { useState, useEffect } from 'react';
import {
  Package,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  QrCode,
  DollarSign,
  Users,
  Award,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  X,
  FileCheck,
  Search,
  List,
  LayoutGrid,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { db } from '../../lib/storage';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { formatCurrencyBRL } from '../../lib/validation';
import {
  Organization,
  User,
  PackageOffer,
  PackagePaymentType,
  CnhCategory,
  CNH_CATEGORIES
} from '../../types';

interface PackagesManagerProps {
  currentOrg: Organization;
  currentUser: User;
}

export const PackagesManager: React.FC<PackagesManagerProps> = ({
  currentOrg,
  currentUser
}) => {
  const orgId = currentOrg.id;
  const targetInstructorId = currentUser.papel !== 'SUPER_ADMIN' ? currentUser.id : undefined;
  const [, setSyncTick] = useState(0);

  useEffect(() => {
    const onSync = () => setSyncTick((t) => t + 1);
    window.addEventListener('agd:data-synced', onSync);
    return () => window.removeEventListener('agd:data-synced', onSync);
  }, []);

  const packages = db.getPackages(orgId, targetInstructorId);
  const students = db.getStudents(orgId, targetInstructorId);

  const [conditions,setConditions] = useState<NonNullable<PackageOffer['condicoesContratuais']>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [showModal, setShowModal] = useState<boolean>(false);
  useEscapeKey(() => setShowModal(false), showModal);
  const [editingPackage, setEditingPackage] = useState<PackageOffer | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ATIVOS' | 'PAUSADOS'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'LIST' | 'CARDS'>('LIST');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const PAGE_SIZE = 10;

  const activeCategories = Array.from(new Set(packages.map((p) => p.categoriaCnh).filter(Boolean)));
  const filteredPackages = packages.filter((pkg) => {
    if (statusFilter === 'ATIVOS' && !pkg.ativo) return false;
    if (statusFilter === 'PAUSADOS' && pkg.ativo) return false;
    if (categoryFilter !== 'ALL' && pkg.categoriaCnh !== categoryFilter) return false;
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      const matchName = (pkg.nome || '').toLowerCase().includes(term);
      const matchDesc = (pkg.descricao || '').toLowerCase().includes(term);
      if (!matchName && !matchDesc) return false;
    }
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filteredPackages.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPackages = filteredPackages.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const [form, setForm] = useState<{
    nome: string;
    categoriaCnh: CnhCategory;
    totalAulas: number | string;
    valorReais: string;
    formaPagamento: PackagePaymentType;
    maxParcelas: number;
    descontoAvistaPercentual: number;
    descricao: string;
    ativo: boolean;
  }>({
    nome: '',
    categoriaCnh: 'B',
    totalAulas: 20,
    valorReais: '1800.00',
    formaPagamento: 'TODAS',
    maxParcelas: 12,
    descontoAvistaPercentual: 5,
    descricao: '',
    ativo: true
  });

  const handleOpenNew = () => {
    setSaveError('');
    setEditingPackage(null);setConditions({});
    setForm({
      nome: '',
      categoriaCnh: 'B',
      totalAulas: 20,
      valorReais: '1800.00',
      formaPagamento: 'TODAS',
      maxParcelas: 12,
      descontoAvistaPercentual: 5,
      descricao: '',
      ativo: true
    });
    setShowModal(true);
  };

  const handleOpenEdit = (pkg: PackageOffer) => {
    setSaveError('');
    setEditingPackage(pkg);setConditions(pkg.condicoesContratuais || {});
    setForm({
      nome: pkg.nome,
      categoriaCnh: pkg.categoriaCnh,
      totalAulas: pkg.totalAulas,
      valorReais: (pkg.valorCentavos / 100).toFixed(2),
      formaPagamento: pkg.formaPagamento,
      maxParcelas: pkg.maxParcelas || 12,
      descontoAvistaPercentual: pkg.descontoAvistaPercentual || 0,
      descricao: pkg.descricao || '',
      ativo: pkg.ativo
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || !form.nome.trim()) return;
    setSaveError('');

    const valorCentavos = Math.round(parseFloat(form.valorReais || '0') * 100);
    if (isNaN(valorCentavos) || valorCentavos <= 0) return;
    const totalAulas = Number(form.totalAulas);
    if (!Number.isInteger(totalAulas) || totalAulas < 1 || totalAulas > 100) {
      setSaveError('Informe uma quantidade de aulas entre 1 e 100.');
      return;
    }

    setIsSaving(true);
    try {
    if (editingPackage) {
      const updated: PackageOffer = {
        ...editingPackage,
        organizacaoId: editingPackage.organizacaoId || orgId,
        instrutorId: editingPackage.instrutorId || currentUser.id,
        instrutorNome: editingPackage.instrutorNome || currentUser.nome,
        nome: form.nome.trim(),
        categoriaCnh: form.categoriaCnh,
        totalAulas,
        valorCentavos,
        formaPagamento: form.formaPagamento,
        maxParcelas: Number(form.maxParcelas) || 1,
        descontoAvistaPercentual: Number(form.descontoAvistaPercentual) || 0,
        descricao: form.descricao.trim(),
        condicoesContratuais: conditions,
        ativo: form.ativo,
        atualizadoEm: new Date().toISOString()
      };
      await db.updatePackageAsync(updated, currentUser.id);
      setFeedbackMsg(`Pacote "${updated.nome}" atualizado e sincronizado com segurança no banco!`);
    } else {
      const newPkg: PackageOffer = {
        id: `pkg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        organizacaoId: orgId,
        instrutorId: currentUser.id,
        instrutorNome: currentUser.nome,
        nome: form.nome.trim(),
        categoriaCnh: form.categoriaCnh,
        totalAulas,
        valorCentavos,
        formaPagamento: form.formaPagamento,
        maxParcelas: Number(form.maxParcelas) || 1,
        descontoAvistaPercentual: Number(form.descontoAvistaPercentual) || 0,
        descricao: form.descricao.trim(),
        condicoesContratuais: conditions,
        ativo: form.ativo,
        criadoEm: new Date().toISOString().slice(0, 10),
        atualizadoEm: new Date().toISOString()
      };
      await db.createPackageAsync(newPkg, currentUser.id);
      setFeedbackMsg(`Novo pacote "${newPkg.nome}" cadastrado e sincronizado com segurança para os alunos!`);
    }

    setShowModal(false);
    setTimeout(() => setFeedbackMsg(''), 3500);
    } catch (error) {
      setSaveError('Alteração preservada neste dispositivo. O banco não confirmou o salvamento. Confira a conexão e tente salvar novamente.');
    } finally { setIsSaving(false); }
  };

  const handleToggleStatus = async (pkg: PackageOffer) => {
    try { await db.togglePackageStatusAsync(pkg.id, currentUser.id); }
    catch { setSaveError('Status preservado neste dispositivo; sincronização pendente.'); return; }
    setFeedbackMsg(`Status do pacote "${pkg.nome}" alterado para ${!pkg.ativo ? 'ATIVO' : 'PAUSADO'}.`);
    setTimeout(() => setFeedbackMsg(''), 3000);
  };

  const handleDelete = async (pkg: PackageOffer) => {
    if (confirm(`Deseja realmente excluir o pacote "${pkg.nome}"?`)) {
      await db.deletePackageAsync(pkg.id, currentUser.id);
      setFeedbackMsg(`Pacote "${pkg.nome}" excluído.`);
      setTimeout(() => setFeedbackMsg(''), 3000);
    }
  };

  const getPaymentLabel = (type: PackagePaymentType) => {
    switch (type) {
      case 'A_VISTA':
        return { label: 'Somente À Vista (PIX / Dinheiro)', color: 'bg-emerald-100 text-emerald-800' };
      case 'PARCELADO_CARTAO':
        return { label: 'Parcelado no Cartão de Crédito', color: 'bg-blue-100 text-blue-800' };
      case 'NEGOCIADO':
        return { label: 'Condição Especial Negociada', color: 'bg-amber-100 text-amber-800' };
      case 'TODAS':
      default:
        return { label: 'À Vista, Cartão Parcelado ou Negociado', color: 'bg-purple-100 text-purple-800' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Package className="w-6 h-6 text-blue-600" />
            Gestão de Pacotes de Aulas Práticas
          </h2>
          <p className="text-xs text-slate-500">
            Monte quantos pacotes desejar (quantidade de aulas, valor e condições de pagamento: à vista, parcelado ou negociado) para escolha dos alunos.
          </p>
        </div>

        <button
          onClick={handleOpenNew}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer touch-target"
        >
          <Plus className="w-4 h-4" />
          <span>Cadastrar Novo Pacote</span>
        </button>
      </div>

      {feedbackMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {saveError && <p role="alert" className="p-4 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-sm">{saveError}</p>}

      {/* Barra de Filtros e Alternador Lista/Cards */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            aria-label="Buscar pacotes"
            type="text"
            placeholder="Buscar pacote por nome ou descrição..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none bg-slate-50/50 focus:bg-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por status do pacote"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
          >
            <option value="ALL">Status: Todos ({packages.length})</option>
            <option value="ATIVOS">Liberados</option>
            <option value="PAUSADOS">Pausados</option>
          </select>
          {activeCategories.length > 0 && (
            <select
              aria-label="Filtrar por categoria CNH"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-700 cursor-pointer"
            >
              <option value="ALL">CNH: Todas</option>
              {activeCategories.map((cat) => (
                <option key={cat} value={cat}>CNH {cat}</option>
              ))}
            </select>
          )}
          <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'LIST' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" /> Lista
            </button>
            <button
              type="button"
              onClick={() => setViewMode('CARDS')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'CARDS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Cards
            </button>
          </div>
        </div>
      </div>

      {filteredPackages.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Nenhum pacote encontrado para os filtros selecionados.
        </div>
      ) : viewMode === 'LIST' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Pacote</th>
                  <th className="py-3 px-3">CNH / Aulas</th>
                  <th className="py-3 px-3">Valor Total</th>
                  <th className="py-3 px-3">Pagamento</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedPackages.map((pkg) => {
                  const paymentInfo = getPaymentLabel(pkg.formaPagamento);
                  const enrolledCount = students.filter((s) => s.pacoteId === pkg.id).length;
                  return (
                    <tr key={pkg.id} className={`hover:bg-slate-50/70 transition-colors ${!pkg.ativo ? 'opacity-70 bg-slate-50/40' : ''}`}>
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{pkg.nome}</p>
                        <p className="text-[11px] text-slate-500">
                          {pkg.instrutorNome || 'Geral CFC'} · {enrolledCount} matrícula(s)
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[11px] font-bold mr-1.5">
                          CNH {pkg.categoriaCnh}
                        </span>
                        <span className="text-slate-700 font-semibold">{pkg.totalAulas} aulas</span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-mono font-black text-slate-900">{formatCurrencyBRL(pkg.valorCentavos)}</span>
                        <span className="block text-[11px] text-blue-700 font-mono">
                          {formatCurrencyBRL(Math.round(pkg.valorCentavos / (pkg.totalAulas || 1)))}/aula
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-semibold ${paymentInfo.color}`}>
                          {paymentInfo.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(pkg)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          {pkg.ativo ? (
                            <>
                              <ToggleRight className="w-5 h-5 text-emerald-600" />
                              <span className="text-emerald-700">Liberado</span>
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="w-5 h-5 text-slate-400" />
                              <span className="text-slate-500">Pausado</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(pkg)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                            title="Editar pacote"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(pkg)}
                            className="p-1.5 text-slate-500 hover:text-red-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                            title="Excluir pacote"
                          >
                            <Trash2 className="w-4 h-4" />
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
      /* Packages Grid */
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {paginatedPackages.map((pkg) => {
          const paymentInfo = getPaymentLabel(pkg.formaPagamento);
          const enrolledCount = students.filter((s) => s.pacoteId === pkg.id).length;
          const isMine = !pkg.instrutorId || pkg.instrutorId === currentUser.id;

          return (
            <div
              key={pkg.id}
              className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between transition-all ${pkg.ativo ? 'border-slate-200 hover:border-blue-300' : 'border-slate-200 bg-slate-50/60 opacity-80'
                }`}
            >
              <div className="space-y-3">
                {/* Top Badge Row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white font-mono text-xs font-extrabold">
                      CNH {pkg.categoriaCnh}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs border border-blue-200">
                      {pkg.totalAulas} Aulas Práticas
                    </span>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold ${pkg.ativo
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-200 text-slate-700'
                      }`}
                  >
                    {pkg.ativo ? 'LIBERADO' : 'PAUSADO'}
                  </span>
                </div>

                {/* Title and Instructor */}
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm leading-snug">{pkg.nome}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Instrutor: <span className="font-semibold text-slate-700">{pkg.instrutorNome || 'Geral CFC'}</span>
                  </p>
                </div>

                {/* Price Display */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-bold uppercase text-slate-500">Valor Total</span>
                    <span className="text-lg font-black text-slate-900 font-mono">
                      {formatCurrencyBRL(pkg.valorCentavos)}
                    </span>
                  </div>

                  <div className="mt-1 pt-1 border-t border-slate-200/60 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Valor por aula:</span>
                    <span className="font-mono font-bold text-blue-700">
                      {formatCurrencyBRL(Math.round(pkg.valorCentavos / (pkg.totalAulas || 1)))}
                    </span>
                  </div>
                </div>

                {/* Payment Condition */}
                <div>
                  <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-semibold ${paymentInfo.color}`}>
                    {paymentInfo.label}
                  </span>
                  {pkg.formaPagamento === 'PARCELADO_CARTAO' && pkg.maxParcelas && (
                    <p className="text-xs text-slate-500 mt-1">
                      Em até {pkg.maxParcelas}x de {formatCurrencyBRL(Math.round(pkg.valorCentavos / pkg.maxParcelas))}
                    </p>
                  )}
                  {pkg.descontoAvistaPercentual && pkg.descontoAvistaPercentual > 0 ? (
                    <p className="text-xs text-emerald-600 font-bold mt-0.5">
                      {pkg.descontoAvistaPercentual}% de desconto no pagamento à vista
                    </p>
                  ) : null}
                </div>

                {/* Description */}
                {pkg.descricao && (
                  <p className="text-xs text-slate-600 leading-relaxed bg-white p-2 rounded-lg border border-slate-100">
                    {pkg.descricao}
                  </p>
                )}

                {/* Enrolled Students Counter */}
                <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-1">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span>{enrolledCount} aluno(s) matriculado(s) neste pacote</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 mt-4 border-t border-slate-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleToggleStatus(pkg)}
                  className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  title={pkg.ativo ? 'Pausar oferta do pacote' : 'Ativar oferta do pacote'}
                >
                  {pkg.ativo ? (
                    <>
                      <ToggleRight className="w-5 h-5 text-emerald-600" />
                      <span>Ativo</span>
                    </>
                  ) : (
                    <>
                      <ToggleLeft className="w-5 h-5 text-slate-400" />
                      <span>Pausado</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(pkg)}
                    className="p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Editar pacote"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(pkg)}
                    className="p-1.5 text-slate-500 hover:text-red-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Excluir pacote"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {filteredPackages.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 bg-white px-4 py-3 rounded-2xl border border-slate-200 text-xs text-slate-600">
          <span>
            Mostrando <strong>{(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredPackages.length)}</strong> de <strong>{filteredPackages.length}</strong> pacote(s)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Anterior
            </button>
            <span className="font-semibold text-slate-800">Página {safePage} de {totalPages}</span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Próxima <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Package Creation/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[90vh]">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-600/30 text-blue-400 border border-blue-500/30 rounded-xl">
                  <Package className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    {editingPackage ? 'Editar Pacote de Aulas' : 'Cadastrar Novo Pacote de Aulas'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    Defina aulas, valor e formas de pagamento liberadas
                  </p>
                </div>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-4 text-xs">
              <ContractConditionsFields value={conditions} onChange={setConditions} />
              <div>
                <label className="block font-bold text-slate-800 mb-1">Nome do Pacote *</label>
                <input aria-label="Nome do Pacote *"
                  type="text"
                  required
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  placeholder="Ex: Pacote Completo CNH B - 20 Aulas Práticas"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Categoria CNH *</label>
                  <select aria-label="Categoria CNH *"
                    value={form.categoriaCnh}
                    onChange={(e) => setForm({ ...form, categoriaCnh: e.target.value as CnhCategory })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none bg-white font-semibold"
                  >
                    {CNH_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">Quantidade de Aulas *</label>
                  <input aria-label="Quantidade de Aulas *"
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={form.totalAulas}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm({ ...form, totalAulas: val === '' ? '' : Math.max(0, parseInt(val, 10) || 0) });
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Valor Total (R$) *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 font-bold text-slate-400">R$</span>
                    <input aria-label="Valor Total (R$) *"
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={form.valorReais}
                      onChange={(e) => setForm({ ...form, valorReais: e.target.value })}
                      placeholder="1800.00"
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">Forma de Pagamento Aceita *</label>
                  <select aria-label="Forma de Pagamento Aceita *"
                    value={form.formaPagamento}
                    onChange={(e) => setForm({ ...form, formaPagamento: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none bg-white font-semibold"
                  >
                    <option value="TODAS">Todas as Formas (À Vista, Cartão ou Negociado)</option>
                    <option value="A_VISTA">À Vista (PIX / Dinheiro / Transferência)</option>
                    <option value="PARCELADO_CARTAO">Parcelado no Cartão de Crédito</option>
                    <option value="NEGOCIADO">Negociado direto com o Instrutor</option>
                  </select>
                </div>
              </div>

              {/* Conditional options */}
              {(form.formaPagamento === 'PARCELADO_CARTAO' || form.formaPagamento === 'TODAS') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-blue-50/60 rounded-xl border border-blue-200">
                  <div>
                    <label className="block font-semibold text-blue-950 mb-1">Máx. de Parcelas no Cartão</label>
                    <select aria-label="Máx. de Parcelas no Cartão"
                      value={form.maxParcelas}
                      onChange={(e) => setForm({ ...form, maxParcelas: parseInt(e.target.value, 10) || 1 })}
                      className="w-full px-3 py-1.5 border border-blue-300 rounded-lg focus:outline-none bg-white text-xs"
                    >
                      {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((num) => (
                        <option key={num} value={num}>{num}x sem juros</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-blue-950 mb-1">Desconto À Vista (%)</label>
                    <input aria-label="Desconto À Vista (%)"
                      type="number"
                      min="0"
                      max="50"
                      value={form.descontoAvistaPercentual}
                      onChange={(e) => setForm({ ...form, descontoAvistaPercentual: parseInt(e.target.value, 10) || 0 })}
                      className="w-full px-3 py-1.5 border border-blue-300 rounded-lg focus:outline-none bg-white text-xs font-mono"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-800 mb-1">Descrição e Diferenciais do Pacote</label>
                <textarea aria-label="Descrição e diferenciais do pacote"
                  rows={2}
                  value={form.descricao}
                  onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                  placeholder="Ex: Inclui simulado de exame no circuito oficial do Detran, suporte a baliza e veículo novo com ar-condicionado..."
                  className="w-full p-2.5 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none text-xs"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="chk-ativo"
                  checked={form.ativo}
                  onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="chk-ativo" className="font-semibold text-slate-800 cursor-pointer">
                  Disponibilizar este pacote para novos cadastros de alunos imediatamente
                </label>
              </div>

              {saveError && <p role="alert" className="p-3 rounded-xl bg-amber-50 text-amber-800 text-sm">{saveError}</p>}
              <div className="pt-3 border-t border-slate-200 flex flex-col-reverse sm:flex-row justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl font-semibold cursor-pointer w-full sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-sm transition-colors cursor-pointer w-full sm:w-auto"
                >
                  {isSaving ? 'Salvando…' : 'Salvar Pacote'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
