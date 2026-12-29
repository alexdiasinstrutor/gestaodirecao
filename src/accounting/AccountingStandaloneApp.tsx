import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  CheckCircle2,
  Database,
  Download,
  FileCheck2,
  FileCode2,
  FileSpreadsheet,
  Globe2,
  Lock,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { Organization, User } from '../types';
import { useEscapeKey } from '../hooks/useEscapeKey';
import {
  AccountingActor,
  SqlHealthReport,
  cancelInstructorNfse,
  cancelSystemNfse,
  checkAccountingSqlHealth,
  emitInstructorNfse,
  emitSystemNfse,
  getFiscalProfile,
  importInstructorXmlNote,
  listAuditLogs,
  listInstructorNotes,
  listSystemNotes,
  saveFiscalProfile,
  syncAccountingFromSupabase,
} from './accountingStore';
import { generateDanfsePdf } from './danfsePdfGenerator';
import { fetchReadOnlyDbSnapshot } from './dbReadBridge';
import { buildKitContadorBundle } from './kitContadorExporter';
import { loadMunicipalCatalog, searchMunicipalCatalog } from './municipalCatalog';
import { NFSE_RUNTIME_POLICY, REFORMA_TRIBUTARIA_LC214_NOTICE } from './nfseConfig';
import {
  DbReadSnapshot,
  FiscalAuditEntry,
  FiscalEcacProxyStatus,
  FiscalPersonType,
  FiscalPfEligibility,
  FiscalProfile,
  FiscalTaxRegime,
  InstructorNfseRecord,
  MunicipalCatalogData,
  ReadOnlyPaymentItem,
  SystemNfseRecord,
} from './types';

interface AccountingStandaloneAppProps {
  currentUser: User;
  currentOrg: Organization;
  onBackToMainApp: () => void;
}

type AccountingTab =
  | 'INSTRUCTOR_NOTES'
  | 'ASSISTED_DRAFT'
  | 'FISCAL_CONFIG'
  | 'KIT_CONTADOR'
  | 'MASTER_SYSTEM_NOTES'
  | 'MASTER_CLIENTS_SQL'
  | 'CATALOG_5571'
  | 'STUDENT_NOTES';

function formatBrl(v: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
}

function downloadBlob(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const AccountingStandaloneApp: React.FC<AccountingStandaloneAppProps> = ({
  currentUser,
  currentOrg,
  onBackToMainApp,
}) => {
  const isSuperAdmin = currentUser.papel === 'SUPER_ADMIN';
  const isStudent = currentUser.papel === 'ALUNO';

  const actor: AccountingActor = useMemo(
    () => ({
      userId: currentUser.id,
      organizationId: currentOrg.id,
      role: isSuperAdmin ? 'SUPER_ADMIN' : isStudent ? 'STUDENT' : 'INSTRUCTOR',
    }),
    [currentUser.id, currentOrg.id, isSuperAdmin, isStudent]
  );

  const [activeTab, setActiveTab] = useState<AccountingTab>(
    isStudent ? 'STUDENT_NOTES' : isSuperAdmin ? 'MASTER_SYSTEM_NOTES' : 'INSTRUCTOR_NOTES'
  );
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [profile, setProfile] = useState<FiscalProfile | undefined>(() => getFiscalProfile(actor));
  const [instructorNotes, setInstructorNotes] = useState<InstructorNfseRecord[]>(() =>
    listInstructorNotes(actor)
  );
  const [systemNotes, setSystemNotes] = useState<SystemNfseRecord[]>(() => listSystemNotes(actor));
  const [auditLogs, setAuditLogs] = useState<FiscalAuditEntry[]>(() => listAuditLogs(actor));
  const [snapshot, setSnapshot] = useState<DbReadSnapshot>({
    students: [],
    payments: [],
    organizations: [],
  });
  const [catalog, setCatalog] = useState<MunicipalCatalogData | null>(null);
  const [sqlHealth, setSqlHealth] = useState<SqlHealthReport | null>(null);

  // Catalog pagination & filters
  const [catQuery, setCatQuery] = useState('');
  const [catUf, setCatUf] = useState('');
  const [catEmiNacOnly, setCatEmiNacOnly] = useState(false);
  const [catPage, setCatPage] = useState(1);

  // Modal states
  const [showEmitInstructorModal, setShowEmitInstructorModal] = useState(false);
  const [showEmitSystemModal, setShowEmitSystemModal] = useState(false);
  const [showXmlImportModal, setShowXmlImportModal] = useState(false);
  const [previewXml, setPreviewXml] = useState<{ title: string; xml: string } | null>(null);

  useEscapeKey(() => {
    if (previewXml) setPreviewXml(null);
    else if (showXmlImportModal) setShowXmlImportModal(false);
    else if (showEmitSystemModal) setShowEmitSystemModal(false);
    else if (showEmitInstructorModal) setShowEmitInstructorModal(false);
  });

  // Instructor Emission form states
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedPaymentId, setSelectedPaymentId] = useState('');
  const [tomadorCpfCnpj, setTomadorCpfCnpj] = useState('');
  const [tomadorNome, setTomadorNome] = useState('');
  const [tomadorEmail, setTomadorEmail] = useState('');
  const [competencia, setCompetencia] = useState(() => new Date().toISOString().slice(0, 10));
  const [ctribNac, setCtribNac] = useState<string>(NFSE_RUNTIME_POLICY.defaultCtribNacInstructor);
  const [descricaoServico, setDescricaoServico] = useState(
    'Aulas práticas de direção veicular (instrução de trânsito)'
  );
  const [valorServicosStr, setValorServicosStr] = useState('150.00');
  const [valorDescontoStr, setValorDescontoStr] = useState('0');
  const [aliquotaIssStr, setAliquotaIssStr] = useState('2');
  const [liberarParaAluno, setLiberarParaAluno] = useState(true);

  // System Emission form states (SUPER_ADMIN -> Org/Instrutor)
  const [sysTargetOrgId, setSysTargetOrgId] = useState('');
  const [sysPlanoModulo, setSysPlanoModulo] = useState('ACCOUNTING_NFSE');
  const [sysTomadorDoc, setSysTomadorDoc] = useState('');
  const [sysTomadorNome, setSysTomadorNome] = useState('');
  const [sysTomadorEmail, setSysTomadorEmail] = useState('');
  const [sysCompetencia, setSysCompetencia] = useState(() => new Date().toISOString().slice(0, 10));
  const [sysDescricao, setSysDescricao] = useState(
    'Licenciamento SaaS Gestão AD — Módulo Contábil & Emissão Nacional NFS-e'
  );
  const [sysValorStr, setSysValorStr] = useState('49.90');

  // XML Import state
  const [importXmlText, setImportXmlText] = useState('');
  const [importStudentId, setImportStudentId] = useState('');

  // Kit Contador month
  const [kitMonth, setKitMonth] = useState(() => new Date().toISOString().slice(0, 7));

  // Fiscal Profile Form
  const [profTipoPessoa, setProfTipoPessoa] = useState<FiscalPersonType>(profile?.tipoPessoa ?? 'PF');
  const [profCpfCnpj, setProfCpfCnpj] = useState(profile?.cpfCnpj ?? '');
  const [profRazaoSocial, setProfRazaoSocial] = useState(
    profile?.razaoSocial ?? currentUser.nome ?? currentOrg.nome
  );
  const [profIm, setProfIm] = useState(profile?.inscricaoMunicipal ?? '');
  const [profRegime, setProfRegime] = useState<FiscalTaxRegime>(
    profile?.regimeTributario ?? 'AUTONOMO_PF'
  );
  const [profIbge, setProfIbge] = useState(
    profile?.municipioIbge ?? NFSE_RUNTIME_POLICY.operatorIbge
  );
  const [profHabPf, setProfHabPf] = useState<FiscalPfEligibility>(
    profile?.habilitacaoIndividualPf ?? 'VERIFICAR'
  );
  const [profEcacStatus, setProfEcacStatus] = useState<FiscalEcacProxyStatus>(
    profile?.procuracaoEcacStatus ?? 'NAO_OUTORGADA'
  );
  const [profSerieDps, setProfSerieDps] = useState(profile?.serieDps ?? '00001');

  const refreshLocalState = useCallback(() => {
    setProfile(getFiscalProfile(actor));
    setInstructorNotes(listInstructorNotes(actor));
    setSystemNotes(listSystemNotes(actor));
    setAuditLogs(listAuditLogs(actor));
  }, [actor]);

  useEffect(() => {
    let mounted = true;
    void loadMunicipalCatalog()
      .then((data) => {
        if (mounted) setCatalog(data);
      })
      .catch(() => {
        // Silencioso; banner indica se não carregado
      });

    void fetchReadOnlyDbSnapshot({
      organizationId: currentOrg.id,
      role: isSuperAdmin ? 'SUPER_ADMIN' : isStudent ? 'STUDENT' : 'INSTRUCTOR',
      fallbackOrg: {
        id: currentOrg.id,
        nome: currentOrg.nome,
        cnpj: currentOrg.cnpjCpf,
        email: currentOrg.email,
        cidade: currentOrg.cidade,
        uf: currentOrg.estado,
        plano: currentOrg.plano,
        modulosCustomizados: currentOrg.modulosCustomizados,
      },
    }).then((snap) => {
      if (mounted) setSnapshot(snap);
    });

    void syncAccountingFromSupabase(actor).then((ok) => {
      if (ok && mounted) refreshLocalState();
    });

    return () => {
      mounted = false;
    };
  }, [currentOrg, isSuperAdmin, isStudent]);

  const catalogPageData = useMemo(() => {
    if (!catalog) return null;
    return searchMunicipalCatalog(catalog, {
      query: catQuery,
      uf: catUf,
      emissorNacionalOnly: catEmiNacOnly,
      page: catPage,
      pageSize: 20,
    });
  }, [catalog, catQuery, catUf, catEmiNacOnly, catPage]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const mun = catalog?.municipios.find((m) => m.ibge === profIbge.replace(/\D/g, '').padStart(7, '0'));
    try {
      const saved = saveFiscalProfile(actor, {
        organizationId: currentOrg.id,
        userId: currentUser.id,
        tipoPessoa: profTipoPessoa,
        cpfCnpj: profCpfCnpj,
        razaoSocial: profRazaoSocial,
        inscricaoMunicipal: profIm || undefined,
        regimeTributario: profRegime,
        cnaePrincipal: NFSE_RUNTIME_POLICY.defaultCnaeInstructor,
        ctribNacPadrao: NFSE_RUNTIME_POLICY.defaultCtribNacInstructor,
        municipioIbge: mun?.ibge || profIbge,
        municipioNome: mun?.nome || NFSE_RUNTIME_POLICY.operatorMunicipio,
        uf: mun?.uf || NFSE_RUNTIME_POLICY.operatorUf,
        municipioEmissorNacional: mun?.emiNac ?? false,
        habilitacaoIndividualPf: profHabPf,
        procuracaoEcacStatus: profEcacStatus,
        serieDps: profSerieDps || '00001',
        ultimoNDps: profile?.ultimoNDps ?? 0,
        ambienteEmissao: 'MOCK_LOCAL',
      });
      setProfile(saved);
      refreshLocalState();
      setFeedback({ type: 'ok', text: 'Perfil fiscal salvo com sucesso (modo simulação local).' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao salvar perfil fiscal.',
      });
    }
  };

  const ensureActiveProfile = (): FiscalProfile => {
    if (profile) return profile;
    const mun = catalog?.municipios.find((m) => m.ibge === profIbge.replace(/\D/g, '').padStart(7, '0'));
    return saveFiscalProfile(actor, {
      organizationId: currentOrg.id,
      userId: currentUser.id,
      tipoPessoa: profTipoPessoa,
      cpfCnpj: profCpfCnpj || '11122233344',
      razaoSocial: profRazaoSocial || currentUser.nome || currentOrg.nome,
      regimeTributario: profRegime,
      cnaePrincipal: NFSE_RUNTIME_POLICY.defaultCnaeInstructor,
      ctribNacPadrao: NFSE_RUNTIME_POLICY.defaultCtribNacInstructor,
      municipioIbge: mun?.ibge || NFSE_RUNTIME_POLICY.operatorIbge,
      municipioNome: mun?.nome || NFSE_RUNTIME_POLICY.operatorMunicipio,
      uf: mun?.uf || NFSE_RUNTIME_POLICY.operatorUf,
      municipioEmissorNacional: mun?.emiNac ?? true,
      habilitacaoIndividualPf: profHabPf,
      procuracaoEcacStatus: profEcacStatus,
      serieDps: '00001',
      ultimoNDps: 0,
      ambienteEmissao: 'MOCK_LOCAL',
    });
  };

  const handleEmitInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeProf = ensureActiveProfile();
    const res = await emitInstructorNfse({
      actor,
      profile: activeProf,
      studentId: selectedStudentId || undefined,
      paymentRecordId: selectedPaymentId || undefined,
      tomadorCpfCnpj: tomadorCpfCnpj || undefined,
      tomadorNome,
      tomadorEmail: tomadorEmail || undefined,
      competencia,
      ctribNac,
      descricaoServico,
      valorServicos: Number(valorServicosStr || 0),
      valorDesconto: Number(valorDescontoStr || 0),
      aliquotaIss: Number(aliquotaIssStr || 0),
      liberarParaAluno,
      ambiente: 'MOCK_LOCAL',
    });
    if (res.ok) {
      setShowEmitInstructorModal(false);
      setSelectedPaymentId('');
      refreshLocalState();
      setFeedback({ type: 'ok', text: res.message });
    } else {
      setFeedback({ type: 'err', text: res.message });
    }
  };

  const handleEmitSystem = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await emitSystemNfse({
      actor,
      targetOrganizationId: sysTargetOrgId || currentOrg.id,
      planoOuModulo: sysPlanoModulo,
      tomadorCpfCnpj: sysTomadorDoc,
      tomadorNome: sysTomadorNome,
      tomadorEmail: sysTomadorEmail || undefined,
      competencia: sysCompetencia,
      descricaoServico: sysDescricao,
      valorServicos: Number(sysValorStr || 0),
      ambiente: 'MOCK_LOCAL',
    });
    if (res.ok) {
      setShowEmitSystemModal(false);
      refreshLocalState();
      setFeedback({ type: 'ok', text: res.message });
    } else {
      setFeedback({ type: 'err', text: res.message });
    }
  };

  const handleImportXml = (e: React.FormEvent) => {
    e.preventDefault();
    const res = importInstructorXmlNote(actor, importXmlText, importStudentId || undefined);
    if (res.ok) {
      setShowXmlImportModal(false);
      setImportXmlText('');
      refreshLocalState();
      setFeedback({ type: 'ok', text: res.message });
    } else {
      setFeedback({ type: 'err', text: res.message });
    }
  };

  const handlePrefillFromPayment = (pay: ReadOnlyPaymentItem) => {
    setSelectedStudentId(pay.studentId || '');
    setSelectedPaymentId(pay.id);
    setTomadorNome(pay.studentName || 'Aluno Contratante');
    setTomadorCpfCnpj(pay.studentCpf || '');
    setTomadorEmail(pay.studentEmail || '');
    setValorServicosStr(pay.amount.toFixed(2));
    setDescricaoServico(pay.description || 'Aulas práticas de direção veicular');
    setCompetencia(pay.paidAt.slice(0, 10));
    setShowEmitInstructorModal(true);
  };

  const kitBundle = useMemo(
    () =>
      buildKitContadorBundle({
        competenciaMonth: kitMonth,
        instructorNotes,
        systemNotesReceived: systemNotes,
      }),
    [kitMonth, instructorNotes, systemNotes]
  );

  const navTabs: Array<{ id: AccountingTab; label: string }> = isStudent
    ? [{ id: 'STUDENT_NOTES', label: 'Minhas Notas Fiscais' }]
    : [
        ...(isSuperAdmin
          ? [
              { id: 'MASTER_SYSTEM_NOTES' as const, label: 'Faturamento Sistema (emissao_nf_sistema)' },
              { id: 'MASTER_CLIENTS_SQL' as const, label: 'Clientes Adicionais & Saúde SQL' },
            ]
          : []),
        { id: 'INSTRUCTOR_NOTES', label: 'Notas Instrutor -> Aluno (emissao_nf_instrutor)' },
        { id: 'ASSISTED_DRAFT', label: 'Rascunho Assistido (Leitura DB)' },
        { id: 'FISCAL_CONFIG', label: 'Configuração Fiscal & e-CAC' },
        { id: 'KIT_CONTADOR', label: 'Kit Contador & Notas Recebidas' },
        { id: 'CATALOG_5571', label: 'Catálogo Nacional (5.571 IBGE)' },
      ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 px-4 sm:px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToMainApp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar ao Sistema
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-bold flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-400" />
                Módulo Contábil & Emissão Nacional de NFS-e
              </h1>
              <p className="text-xs text-slate-300">
                Rota isolada <code className="text-emerald-300">/contabil</code> • Padrão DPS v1.02 •{' '}
                {currentOrg.nome}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isStudent && (
              <a
                href="/manuais/Manual_Modulo_Contabil_NFSe_GestaoAD.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold border border-emerald-400/40 transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Manual NFS-e (PDF)
              </a>
            )}
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40">
              <Lock className="w-3.5 h-3.5" />
              AMBIENTE: MOCK_LOCAL (SEFIN REAL DESLIGADA)
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Fail-Closed & Normative Banner */}
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">{REFORMA_TRIBUTARIA_LC214_NOTICE.title}</p>
              <p className="text-amber-900 mt-0.5">{NFSE_RUNTIME_POLICY.homolBlockedReason}</p>
            </div>
          </div>
        </div>

        {feedback && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border-rose-300 text-rose-900'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-bold underline cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap gap-2 border-b border-slate-200 pb-3" aria-label="Abas do Módulo Contábil">
          {navTabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* TAB: INSTRUCTOR NOTES (emissao_nf_instrutor) */}
        {activeTab === 'INSTRUCTOR_NOTES' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Emissões do Instrutor para Alunos (<code className="text-xs">emissao_nf_instrutor</code>)
                </h2>
                <p className="text-xs text-slate-600">
                  Gere DPS v1.02 simulada, importe XML autorizado externamente e libere DANFSe ao aluno.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowXmlImportModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Importar XML Externo
                </button>
                <button
                  type="button"
                  onClick={() => setShowEmitInstructorModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Nova NFS-e Simulada
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Nº / Origem</th>
                    <th className="px-3 py-2.5">Competência</th>
                    <th className="px-3 py-2.5">Tomador (Aluno)</th>
                    <th className="px-3 py-2.5">Valor</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {instructorNotes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        Nenhuma NFS-e registrada em <code>emissao_nf_instrutor</code>. Clique em “Nova NFS-e Simulada” ou use “Rascunho Assistido”.
                      </td>
                    </tr>
                  ) : (
                    instructorNotes.map((n) => (
                      <tr key={n.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-semibold">
                          <div>#{n.numeroNfse || n.numeroDps}</div>
                          <div className="text-[11px] text-slate-500">{n.origemEmissao}</div>
                        </td>
                        <td className="px-3 py-2.5">{n.competencia}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-900">{n.tomadorNome}</div>
                          <div className="text-[11px] text-slate-500">{n.tomadorCpfCnpj || 'Sem CPF'}</div>
                        </td>
                        <td className="px-3 py-2.5 font-semibold">{formatBrl(n.valorServicos)}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              n.status === 'AUTORIZADA'
                                ? 'bg-emerald-100 text-emerald-800'
                                : n.status === 'SIMULADA'
                                ? 'bg-amber-100 text-amber-800'
                                : n.status === 'PENDENTE_VALIDACAO'
                                ? 'bg-sky-100 text-sky-800'
                                : n.status === 'CANCELADA'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {n.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              generateDanfsePdf({ kind: 'INSTRUCTOR', record: n }).save(
                                `DANFSe_Instrutor_${n.numeroNfse || n.numeroDps}.pdf`
                              )
                            }
                            className="text-blue-700 hover:underline font-semibold cursor-pointer"
                          >
                            PDF DANFSe
                          </button>
                          {n.xmlNfseAutorizada && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewXml({
                                  title: `XML NFS-e #${n.numeroNfse || n.numeroDps}`,
                                  xml: n.xmlNfseAutorizada!,
                                })
                              }
                              className="text-slate-700 hover:underline font-semibold cursor-pointer"
                            >
                              Ver XML
                            </button>
                          )}
                          {(n.status === 'AUTORIZADA' || n.status === 'SIMULADA' || n.status === 'PENDENTE_VALIDACAO') && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await cancelInstructorNfse(
                                  actor,
                                  n.id,
                                  'Cancelamento administrativo em simulação local'
                                );
                                refreshLocalState();
                                setFeedback({
                                  type: res.ok ? 'ok' : 'err',
                                  text: res.message,
                                });
                              }}
                              className="text-rose-700 hover:underline font-semibold cursor-pointer"
                            >
                              Cancelar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB: ASSISTED DRAFT (Read-Only DB Bridge) */}
        {activeTab === 'ASSISTED_DRAFT' && (
          <section className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Rascunho Assistido (Leitura Direta do Banco Principal)
              </h2>
              <p className="text-xs text-slate-600">
                Consulta somente leitura em <code>payment_records</code> e <code>students</code> para pré-preencher a DPS sem alterar o núcleo.
              </p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Data</th>
                    <th className="px-3 py-2.5">Aluno</th>
                    <th className="px-3 py-2.5">Descrição</th>
                    <th className="px-3 py-2.5">Valor</th>
                    <th className="px-3 py-2.5 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {snapshot.payments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        Nenhum recebimento encontrado para rascunho assistido neste tenant.
                      </td>
                    </tr>
                  ) : (
                    snapshot.payments.slice(0, 30).map((pay) => (
                      <tr key={pay.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5">{pay.paidAt.slice(0, 10)}</td>
                        <td className="px-3 py-2.5 font-medium">{pay.studentName || 'Aluno'}</td>
                        <td className="px-3 py-2.5">{pay.description}</td>
                        <td className="px-3 py-2.5 font-semibold">{formatBrl(pay.amount)}</td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handlePrefillFromPayment(pay)}
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700 cursor-pointer"
                          >
                            Gerar Rascunho DPS
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB: FISCAL CONFIG & e-CAC */}
        {activeTab === 'FISCAL_CONFIG' && (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Configuração Fiscal do Prestador & Procuração Eletrônica e-CAC
              </h2>
              <p className="text-xs text-slate-600">
                Armazenado em <code>fiscal_perfis_instrutor</code>. Certificados PFX e senhas Gov.br nunca são salvos no frontend.
              </p>
            </div>
            <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de Pessoa</label>
                <select
                  value={profTipoPessoa}
                  onChange={(e) => setProfTipoPessoa(e.target.value as FiscalPersonType)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="PF">Pessoa Física (Autônomo)</option>
                  <option value="PJ">Pessoa Jurídica (MEI / ME / EPP)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">CPF / CNPJ</label>
                <input
                  type="text"
                  value={profCpfCnpj}
                  onChange={(e) => setProfCpfCnpj(e.target.value)}
                  placeholder="Somente números"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nome / Razão Social</label>
                <input
                  type="text"
                  value={profRazaoSocial}
                  onChange={(e) => setProfRazaoSocial(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Regime Tributário</label>
                <select
                  value={profRegime}
                  onChange={(e) => setProfRegime(e.target.value as FiscalTaxRegime)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="AUTONOMO_PF">Autônomo PF (Carnê-Leão / IRPF)</option>
                  <option value="MEI">MEI</option>
                  <option value="SIMPLES_NACIONAL">Simples Nacional</option>
                  <option value="LUCRO_PRESUMIDO">Lucro Presumido</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Código IBGE do Município (7 dígitos)</label>
                <input
                  type="text"
                  value={profIbge}
                  onChange={(e) => setProfIbge(e.target.value)}
                  maxLength={7}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Inscrição Municipal (opcional)</label>
                <input
                  type="text"
                  value={profIm}
                  onChange={(e) => setProfIm(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Habilitação Individual PF no Município</label>
                <select
                  value={profHabPf}
                  onChange={(e) => setProfHabPf(e.target.value as FiscalPfEligibility)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="VERIFICAR">VERIFICAR (Padrão Seguro)</option>
                  <option value="HABILITADO">HABILITADO (Confirmado na Prefeitura)</option>
                  <option value="NAO_HABILITADO">NÃO HABILITADO</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Procuração Eletrônica e-CAC</label>
                <select
                  value={profEcacStatus}
                  onChange={(e) => setProfEcacStatus(e.target.value as FiscalEcacProxyStatus)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="NAO_OUTORGADA">Não Outorgada</option>
                  <option value="PENDENTE_VALIDACAO">Pendente de Validação</option>
                  <option value="ATIVA">Ativa</option>
                  <option value="EXPIRADA">Expirada</option>
                  <option value="REVOGADA">Revogada</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Série DPS (5 dígitos)</label>
                <input
                  type="text"
                  value={profSerieDps}
                  onChange={(e) => setProfSerieDps(e.target.value)}
                  maxLength={5}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="md:col-span-2 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Salvar Perfil Fiscal
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB: KIT CONTADOR & SYSTEM NOTES RECEIVED */}
        {activeTab === 'KIT_CONTADOR' && (
          <section className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Kit Contador Mensal</h2>
                <p className="text-xs text-slate-600">
                  Exportação consolidada de <code>emissao_nf_instrutor</code> e <code>emissao_nf_sistema</code> (recebidas).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  value={kitMonth}
                  onChange={(e) => setKitMonth(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      kitBundle.csvContent,
                      `Kit_Contador_${kitBundle.competenciaMonth}.csv`,
                      'text/csv;charset=utf-8'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Baixar CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      kitBundle.jsonContent,
                      `Kit_Contador_${kitBundle.competenciaMonth}.json`,
                      'application/json;charset=utf-8'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  <FileCode2 className="w-4 h-4" />
                  Baixar JSON
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                Notas Emitidas pelo Sistema Gestão AD para Sua Organização (<code>emissao_nf_sistema</code>)
              </h3>
              {systemNotes.length === 0 ? (
                <p className="text-xs text-slate-500">Nenhuma NFS-e do sistema emitida para este tenant.</p>
              ) : (
                <div className="space-y-2">
                  {systemNotes.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 rounded-lg p-3 text-xs"
                    >
                      <div>
                        <span className="font-bold">#{s.numeroNfse || s.numeroDps}</span> • {s.competencia} •{' '}
                        {s.planoOuModulo} • <span className="font-semibold">{formatBrl(s.valorServicos)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          generateDanfsePdf({ kind: 'SYSTEM', record: s }).save(
                            `DANFSe_Sistema_${s.numeroNfse || s.numeroDps}.pdf`
                          )
                        }
                        className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        DANFSe PDF
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB: MASTER SYSTEM NOTES (emissao_nf_sistema) */}
        {activeTab === 'MASTER_SYSTEM_NOTES' && isSuperAdmin && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Faturamento do Sistema para Instrutores/Organizações (<code className="text-xs">emissao_nf_sistema</code>)
                </h2>
                <p className="text-xs text-slate-600">
                  Notas emitidas pela operadora Gestão AD pela contratação de planos SaaS ou módulo adicional.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEmitSystemModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Emitir NFS-e do Sistema
              </button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Nº</th>
                    <th className="px-3 py-2.5">Competência</th>
                    <th className="px-3 py-2.5">Tomador (Contratante)</th>
                    <th className="px-3 py-2.5">Módulo/Plano</th>
                    <th className="px-3 py-2.5">Valor</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {systemNotes.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Nenhuma NFS-e registrada em <code>emissao_nf_sistema</code>.
                      </td>
                    </tr>
                  ) : (
                    systemNotes.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-semibold">#{s.numeroNfse || s.numeroDps}</td>
                        <td className="px-3 py-2.5">{s.competencia}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium">{s.tomadorNome}</div>
                          <div className="text-[11px] text-slate-500">{s.tomadorCpfCnpj}</div>
                        </td>
                        <td className="px-3 py-2.5">{s.planoOuModulo}</td>
                        <td className="px-3 py-2.5 font-semibold">{formatBrl(s.valorServicos)}</td>
                        <td className="px-3 py-2.5 font-bold">{s.status}</td>
                        <td className="px-3 py-2.5 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              generateDanfsePdf({ kind: 'SYSTEM', record: s }).save(
                                `DANFSe_Sistema_${s.numeroNfse || s.numeroDps}.pdf`
                              )
                            }
                            className="text-blue-700 hover:underline font-semibold cursor-pointer"
                          >
                            PDF DANFSe
                          </button>
                          {(s.status === 'AUTORIZADA' || s.status === 'SIMULADA') && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await cancelSystemNfse(
                                  actor,
                                  s.id,
                                  'Cancelamento administrativo pela operadora'
                                );
                                refreshLocalState();
                                setFeedback({
                                  type: res.ok ? 'ok' : 'err',
                                  text: res.message,
                                });
                              }}
                              className="text-rose-700 hover:underline font-semibold cursor-pointer"
                            >
                              Cancelar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB: MASTER CLIENTS & SQL HEALTH */}
        {activeTab === 'MASTER_CLIENTS_SQL' && isSuperAdmin && (
          <section className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Database className="w-4 h-4 text-blue-600" />
                    Saúde das Tabelas SQL & RLS
                  </h2>
                  <p className="text-xs text-slate-600">
                    Verifica se a migration <code>202612270001_modulo_contabil_nfse.sql</code> já foi aplicada no Supabase.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => setSqlHealth(await checkAccountingSqlHealth())}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Verificar Tabelas
                </button>
              </div>
              {sqlHealth && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {sqlHealth.tables.map((t) => (
                    <div
                      key={t.name}
                      className={`p-2.5 rounded-lg border ${
                        t.ready
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <div className="font-bold">{t.name}</div>
                      <div>{t.detail}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-600" />
                Organizações com Módulo Adicional Habilitado (<code>ACCOUNTING_NFSE</code>)
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {snapshot.organizations
                  .filter((o) => o.modulosCustomizados?.includes('ACCOUNTING_NFSE'))
                  .map((o) => (
                    <div key={o.id} className="py-2 flex items-center justify-between">
                      <span className="font-semibold">{o.nome}</span>
                      <span className="text-emerald-700 font-bold">ATIVO (Avulso)</span>
                    </div>
                  ))}
                {snapshot.organizations.filter((o) => o.modulosCustomizados?.includes('ACCOUNTING_NFSE'))
                  .length === 0 && (
                  <p className="text-slate-500 py-2">
                    Nenhuma organização com contratação avulsa listada no snapshot local. Habilite no Console Master &gt; Editar Organização.
                  </p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-sm font-bold text-slate-900 mb-2">Trilha de Auditoria Fiscal</h3>
              <div className="space-y-1.5 text-xs max-h-60 overflow-y-auto">
                {auditLogs.slice(0, 30).map((log) => (
                  <div key={log.id} className="border-b border-slate-100 pb-1.5">
                    <span className="font-semibold">{log.acao}</span> ({log.tabelaOrigem}) —{' '}
                    {log.detalhesResumo}
                  </div>
                ))}
                {auditLogs.length === 0 && <p className="text-slate-500">Sem eventos registrados.</p>}
              </div>
            </div>
          </section>
        )}

        {/* TAB: CATALOG 5.571 IBGE */}
        {activeTab === 'CATALOG_5571' && (
          <section className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Globe2 className="w-4 h-4 text-blue-600" />
                    Catálogo Nacional NFS-e ({catalog?.total ?? 5571} Municípios IBGE)
                  </h2>
                  <p className="text-xs text-slate-600">
                    Snapshot {catalog?.snapshot ?? '2026-11-24'}. Habilitação individual de PF permanece <strong>VERIFICAR</strong> em todos os municípios.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div className="sm:col-span-2 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={catQuery}
                    onChange={(e) => {
                      setCatQuery(e.target.value);
                      setCatPage(1);
                    }}
                    placeholder="Buscar por nome do município ou código IBGE..."
                    className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2"
                  />
                </div>
                <select
                  value={catUf}
                  onChange={(e) => {
                    setCatUf(e.target.value);
                    setCatPage(1);
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="">Todas as UFs</option>
                  {catalog?.resumoPorUf
                    .slice()
                    .sort((a, b) => a.uf.localeCompare(b.uf))
                    .map((u) => (
                      <option key={u.uf} value={u.uf}>
                        {u.uf} ({u.total})
                      </option>
                    ))}
                </select>
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catEmiNacOnly}
                    onChange={(e) => {
                      setCatEmiNacOnly(e.target.checked);
                      setCatPage(1);
                    }}
                  />
                  Somente Emissor Nacional
                </label>
              </div>
            </div>

            {catalogPageData && (
              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 uppercase">
                    <tr>
                      <th className="px-3 py-2.5">IBGE</th>
                      <th className="px-3 py-2.5">Município / UF</th>
                      <th className="px-3 py-2.5">Convênio SEFIN</th>
                      <th className="px-3 py-2.5">Emissor Nacional</th>
                      <th className="px-3 py-2.5">Habilitação PF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {catalogPageData.items.map((m) => (
                      <tr key={m.ibge} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono">{m.ibge}</td>
                        <td className="px-3 py-2 font-medium">
                          {m.nome} / {m.uf}
                        </td>
                        <td className="px-3 py-2">{m.status}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              m.emiNac ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {m.emiNac ? 'Sim' : 'Não'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-amber-800 font-semibold">{m.habPf}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span>
                    Exibindo página {catalogPageData.page} de {catalogPageData.totalPages} ({catalogPageData.total} municípios)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={catalogPageData.page <= 1}
                      onClick={() => setCatPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      disabled={catalogPageData.page >= catalogPageData.totalPages}
                      onClick={() => setCatPage((p) => p + 1)}
                      className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB: STUDENT NOTES ONLY */}
        {activeTab === 'STUDENT_NOTES' && isStudent && (
          <section className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-emerald-600" />
              Minhas Notas Fiscais Liberadas
            </h2>
            {instructorNotes.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhuma NFS-e liberada para o seu usuário até o momento.</p>
            ) : (
              <div className="space-y-2">
                {instructorNotes.map((n) => (
                  <div
                    key={n.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 rounded-lg p-3 text-xs"
                  >
                    <div>
                      <div className="font-bold">
                        NFS-e #{n.numeroNfse || n.numeroDps} • {n.competencia}
                      </div>
                      <div className="text-slate-600">
                        {n.prestadorNome} • {formatBrl(n.valorServicos)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        generateDanfsePdf({ kind: 'INSTRUCTOR', record: n }).save(
                          `DANFSe_${n.numeroNfse || n.numeroDps}.pdf`
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Baixar DANFSe PDF
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* MODAL: NOVA NFS-e INSTRUTOR (AGENTS.md compliant) */}
      {showEmitInstructorModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden shadow-xl">
            <div className="shrink-0 px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Nova NFS-e Simulada (emissao_nf_instrutor)</h3>
              <button
                type="button"
                onClick={() => setShowEmitInstructorModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEmitInstructor} className="flex flex-col min-h-0 flex-1">
              <div className="min-h-0 flex-1 overflow-y-auto p-5 space-y-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Aluno Cadastrado (Ordem Alfabética A–Z)
                  </label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => {
                      const sid = e.target.value;
                      setSelectedStudentId(sid);
                      const st = snapshot.students.find((s) => s.id === sid);
                      if (st) {
                        setTomadorNome(st.nome);
                        setTomadorCpfCnpj(st.cpf || '');
                        setTomadorEmail(st.email || '');
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="">Tomador avulso / manual</option>
                    {snapshot.students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nome} {st.cpf ? `(${st.cpf})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nome do Tomador</label>
                    <input
                      type="text"
                      value={tomadorNome}
                      onChange={(e) => setTomadorNome(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">CPF/CNPJ do Tomador</label>
                    <input
                      type="text"
                      value={tomadorCpfCnpj}
                      onChange={(e) => setTomadorCpfCnpj(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Competência</label>
                    <input
                      type="date"
                      value={competencia}
                      onChange={(e) => setCompetencia(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">cTribNac (6 dígitos)</label>
                    <input
                      type="text"
                      value={ctribNac}
                      onChange={(e) => setCtribNac(e.target.value)}
                      maxLength={6}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Valor Serviço (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={valorServicosStr}
                      onChange={(e) => setValorServicosStr(e.target.value)}
                      onBlur={() => {
                        const n = Number(valorServicosStr);
                        setValorServicosStr(Number.isFinite(n) && n > 0 ? n.toFixed(2) : '0.00');
                      }}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Desconto (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={valorDescontoStr}
                      onChange={(e) => setValorDescontoStr(e.target.value)}
                      onBlur={() => {
                        const n = Number(valorDescontoStr);
                        setValorDescontoStr(Number.isFinite(n) && n >= 0 ? n.toFixed(2) : '0.00');
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Alíquota ISS (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={aliquotaIssStr}
                      onChange={(e) => setAliquotaIssStr(e.target.value)}
                      onBlur={() => {
                        const n = Number(aliquotaIssStr);
                        setAliquotaIssStr(Number.isFinite(n) && n >= 0 ? n.toFixed(2) : '0.00');
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Discriminação do Serviço</label>
                  <textarea
                    rows={3}
                    value={descricaoServico}
                    onChange={(e) => setDescricaoServico(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={liberarParaAluno}
                    onChange={(e) => setLiberarParaAluno(e.target.checked)}
                  />
                  Liberar DANFSe para o aluno no portal após emissão
                </label>
              </div>
              <div className="shrink-0 px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setShowEmitInstructorModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Emitir Simulação (MOCK_LOCAL)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVA NFS-e SISTEMA (emissao_nf_sistema) */}
      {showEmitSystemModal && isSuperAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden shadow-xl">
            <div className="shrink-0 px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Emitir NFS-e do Sistema (emissao_nf_sistema)</h3>
              <button
                type="button"
                onClick={() => setShowEmitSystemModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEmitSystem} className="flex flex-col min-h-0 flex-1">
              <div className="min-h-0 flex-1 overflow-y-auto p-5 space-y-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Organização / Instrutor Contratante (Ordem Alfabética A–Z)
                  </label>
                  <select
                    value={sysTargetOrgId}
                    onChange={(e) => {
                      const oid = e.target.value;
                      setSysTargetOrgId(oid);
                      const org = snapshot.organizations.find((o) => o.id === oid);
                      if (org) {
                        setSysTomadorNome(org.nome);
                        setSysTomadorDoc(org.cnpj || org.cpf || '');
                        setSysTomadorEmail(org.email || '');
                      }
                    }}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="">Selecione a organização...</option>
                    {snapshot.organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nome / Razão Social Tomador</label>
                    <input
                      type="text"
                      value={sysTomadorNome}
                      onChange={(e) => setSysTomadorNome(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">CPF / CNPJ Tomador</label>
                    <input
                      type="text"
                      value={sysTomadorDoc}
                      onChange={(e) => setSysTomadorDoc(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Plano / Módulo</label>
                    <input
                      type="text"
                      value={sysPlanoModulo}
                      onChange={(e) => setSysPlanoModulo(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Competência</label>
                    <input
                      type="date"
                      value={sysCompetencia}
                      onChange={(e) => setSysCompetencia(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Valor (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={sysValorStr}
                      onChange={(e) => setSysValorStr(e.target.value)}
                      onBlur={() => {
                        const n = Number(sysValorStr);
                        setSysValorStr(Number.isFinite(n) && n > 0 ? n.toFixed(2) : '0.00');
                      }}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Discriminação</label>
                  <textarea
                    rows={3}
                    value={sysDescricao}
                    onChange={(e) => setSysDescricao(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="shrink-0 px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setShowEmitSystemModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
                >
                  Emitir NFS-e Sistema (MOCK_LOCAL)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: IMPORTAR XML */}
      {showXmlImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden shadow-xl">
            <div className="shrink-0 px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Importar XML NFS-e Externo (Anti-XXE)</h3>
              <button
                type="button"
                onClick={() => setShowXmlImportModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleImportXml} className="flex flex-col min-h-0 flex-1">
              <div className="min-h-0 flex-1 overflow-y-auto p-5 space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vincular ao Aluno (opcional)
                  </label>
                  <select
                    value={importStudentId}
                    onChange={(e) => setImportStudentId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="">Sem vínculo automático</option>
                    {snapshot.students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Conteúdo XML</label>
                  <textarea
                    rows={8}
                    value={importXmlText}
                    onChange={(e) => setImportXmlText(e.target.value)}
                    placeholder="Cole o XML da NFS-e emitida no Emissor Nacional ou Prefeitura..."
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>
              <div className="shrink-0 px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setShowXmlImportModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
                >
                  Validar e Importar XML
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PREVIEW XML */}
      {previewXml && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden shadow-xl">
            <div className="shrink-0 px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">{previewXml.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewXml(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <pre className="text-xs font-mono bg-slate-950 text-emerald-300 p-4 rounded-xl overflow-x-auto whitespace-pre-wrap break-all">
                {previewXml.xml}
              </pre>
            </div>
            <div className="shrink-0 px-5 py-3.5 border-t border-slate-200 flex justify-end bg-slate-50">
              <button
                type="button"
                onClick={() => setPreviewXml(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountingStandaloneApp;
