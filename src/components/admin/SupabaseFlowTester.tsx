import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  Filter,
  GitBranch,
  Lock,
  Play,
  RefreshCw,
  Server,
  ShieldCheck,
  Table2,
  Trash2,
  UploadCloud,
  XCircle
} from 'lucide-react';
import { supabase, supabaseUrl, testSupabaseClientConnection } from '../../lib/supabaseClient';
import { supabaseAdapter } from '../../lib/supabaseAdapter';
import { clearPendingWrites, getPendingWrites } from '../../lib/cloudOutbox';
import { db, syncFromSupabase } from '../../lib/storage';

type NodeStatus = 'IDLE' | 'RUNNING' | 'OK' | 'RLS' | 'WARNING' | 'ERROR';

interface TableProbeSpec {
  table: string;
  label: string;
  category: 'CORE' | 'OPERACAO' | 'FINANCEIRO' | 'SISTEMA' | 'JURIDICO' | 'PESSOAL';
  localKey?: string;
  isLegal?: boolean;
  optionalMigration?: string;
  expectedColumns?: string[];
}

interface TableProbeState extends TableProbeSpec {
  status: NodeStatus;
  latencyMs?: number;
  remoteCount?: number | null;
  localCount?: number | null;
  outboxPendingCount?: number;
  missingColumns?: string[];
  message?: string;
}

interface CoreNodeState {
  status: NodeStatus;
  latencyMs?: number;
  detail: string;
  metric?: string;
}

const TABLE_SPECS: TableProbeSpec[] = [
  {
    table: 'organizations',
    label: 'Instrutores',
    category: 'CORE',
    localKey: 'agd_organizations',
    expectedColumns: ['id', 'nome', 'tipo', 'cnpj_cpf', 'telefone', 'email', 'cidade', 'estado', 'status', 'plano']
  },
  {
    table: 'users',
    label: 'Usuários & Instrutores',
    category: 'CORE',
    localKey: 'agd_users',
    expectedColumns: ['id', 'organizacao_id', 'nome', 'email', 'papel', 'telefone', 'cpf_mascarado']
  },
  {
    table: 'students',
    label: 'Alunos',
    category: 'CORE',
    localKey: 'agd_students',
    expectedColumns: ['id', 'organizacao_id', 'instrutor_id', 'nome', 'email', 'cpf_mascarado', 'categoria_cnh', 'status', 'status_aluno', 'data_finalizacao_aulas', 'data_aprovacao_exame', 'aulas_cumpridas', 'total_aulas_contratadas', 'contratos_pacotes']
  },
  {
    table: 'vehicles',
    label: 'Veículos',
    category: 'CORE',
    localKey: 'agd_vehicles',
    expectedColumns: ['id', 'organizacao_id', 'instrutor_id', 'modelo', 'placa', 'ano', 'tipo', 'status']
  },
  {
    table: 'lessons',
    label: 'Aulas Agendadas',
    category: 'OPERACAO',
    localKey: 'agd_lessons',
    expectedColumns: ['id', 'organizacao_id', 'aluno_id', 'instrutor_id', 'data', 'hora_inicio', 'hora_fim', 'status']
  },
  {
    table: 'lesson_checkins',
    label: 'Check-in / GPS Percursos',
    category: 'OPERACAO',
    localKey: 'agd_lesson_checkins',
    expectedColumns: ['id', 'organizacao_id', 'aula_id', 'aluno_id', 'instrutor_id', 'checkin_em', 'status']
  },
  {
    table: 'available_slots',
    label: 'Horários Disponíveis',
    category: 'OPERACAO',
    localKey: 'agd_slots',
    expectedColumns: ['id', 'organizacao_id', 'instrutor_id', 'data', 'hora_inicio', 'hora_fim', 'bloqueado']
  },
  {
    table: 'student_transfers',
    label: 'Transferências de Alunos',
    category: 'OPERACAO',
    expectedColumns: ['id', 'organizacao_id', 'aluno_id', 'instrutor_anterior_id', 'instrutor_novo_id', 'data_transferencia']
  },
  {
    table: 'accounts_receivable',
    label: 'Contas a Receber',
    category: 'FINANCEIRO',
    localKey: 'agd_accounts',
    expectedColumns: ['id', 'organizacao_id', 'aluno_id', 'descricao', 'valor_total_centavos', 'valor_pago_centavos', 'saldo_devedor_centavos', 'status']
  },
  {
    table: 'payment_records',
    label: 'Pagamentos Recebidos',
    category: 'FINANCEIRO',
    localKey: 'agd_payments',
    expectedColumns: ['id', 'organizacao_id', 'conta_receber_id', 'aluno_id', 'valor_centavos', 'metodo', 'data_pagamento']
  },
  {
    table: 'expenses',
    label: 'Despesas & Manutenção',
    category: 'FINANCEIRO',
    localKey: 'agd_expenses',
    expectedColumns: ['id', 'organizacao_id', 'descricao', 'categoria', 'valor_centavos', 'data_vencimento', 'status']
  },
  {
    table: 'investments',
    label: 'Investimentos',
    category: 'FINANCEIRO',
    localKey: 'agd_investments',
    expectedColumns: ['id', 'organizacao_id', 'titulo', 'categoria', 'valor_meta_centavos', 'valor_acumulado_centavos']
  },
  {
    table: 'package_offers',
    label: 'Pacotes de Aulas',
    category: 'FINANCEIRO',
    localKey: 'agd_packages',
    expectedColumns: [
      'id',
      'organizacao_id',
      'instrutor_id',
      'instrutor_nome',
      'nome',
      'categoria_cnh',
      'condicoes_contratuais',
      'quantidade_aulas',
      'valor_centavos',
      'formas_pagamento_permitidas',
      'maximo_parcelas_cartao',
      'desconto_a_vista_percentual',
      'descricao',
      'ativo',
      'criado_em',
      'atualizado_em'
    ]
  },
  {
    table: 'discount_coupons',
    label: 'Cupons de Desconto',
    category: 'FINANCEIRO',
    expectedColumns: ['id', 'codigo', 'escopo', 'tipo_desconto', 'ativo']
  },
  {
    table: 'coupon_redemptions',
    label: 'Resgates de Cupons',
    category: 'FINANCEIRO',
    expectedColumns: ['id', 'cupom_id', 'codigo', 'organizacao_id', 'valor_final_centavos']
  },
  {
    table: 'audit_logs',
    label: 'Logs de Auditoria',
    category: 'SISTEMA',
    localKey: 'agd_audit',
    expectedColumns: ['id', 'organizacao_id', 'acao', 'entidade', 'timestamp']
  },
  {
    table: 'whatsapp_logs',
    label: 'Logs de WhatsApp',
    category: 'SISTEMA',
    localKey: 'agd_whatsapp_logs',
    expectedColumns: ['id', 'organizacao_id', 'aluno_id', 'telefone', 'mensagem', 'status']
  },
  {
    table: 'legal_templates',
    label: 'Templates de Contratos',
    category: 'JURIDICO',
    isLegal: true,
    expectedColumns: ['code', 'version', 'content']
  },
  {
    table: 'legal_contract_versions',
    label: 'Versões de Contratos',
    category: 'JURIDICO',
    isLegal: true,
    expectedColumns: ['id', 'template_code', 'template_version', 'content_sha256']
  },
  {
    table: 'legal_acceptances',
    label: 'Aceites Jurídicos',
    category: 'JURIDICO',
    isLegal: true,
    expectedColumns: ['id', 'contract_version_id', 'accepted_at']
  },
  {
    table: 'personal_incomes',
    label: 'Rendas Pessoais',
    category: 'PESSOAL',
    localKey: 'agd_personal_incomes_v1',
    optionalMigration: '202612140001_personal_wealth_irpf_module.sql',
    expectedColumns: ['id', 'organizacao_id', 'usuario_id', 'titulo', 'classificacao_irpf', 'valor_centavos', 'data_recebimento']
  },
  {
    table: 'personal_expenses',
    label: 'Despesas Pessoais',
    category: 'PESSOAL',
    localKey: 'agd_personal_expenses_v1',
    optionalMigration: '202612140001_personal_wealth_irpf_module.sql',
    expectedColumns: ['id', 'organizacao_id', 'usuario_id', 'descricao', 'categoria', 'dedutivel_irpf', 'valor_centavos', 'status']
  },
  {
    table: 'personal_portfolio_assets',
    label: 'Patrimônio & Aplicações',
    category: 'PESSOAL',
    localKey: 'agd_personal_assets_v1',
    optionalMigration: '202612140001_personal_wealth_irpf_module.sql',
    expectedColumns: ['id', 'organizacao_id', 'usuario_id', 'nome', 'classe', 'valor_atual_centavos']
  },
  {
    table: 'personal_tax_profiles',
    label: 'Perfil Fiscal IRPF',
    category: 'PESSOAL',
    localKey: 'agd_personal_tax_profiles_v1',
    optionalMigration: '202612140001_personal_wealth_irpf_module.sql',
    expectedColumns: ['id', 'organizacao_id', 'usuario_id', 'ano_calendario', 'dependentes']
  }
];

function clearLocalPendingFlags(tableName?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (!tableName || tableName === 'vehicles') {
      window.localStorage.removeItem('agd_pending_vehicles');
    }
    if (!tableName || tableName === 'package_offers') {
      window.localStorage.removeItem('agd_pending_packages');
    }
    if (!tableName || tableName === 'available_slots') {
      window.localStorage.removeItem('agd_pending_new_slots');
    }
  } catch {
    // ignore
  }
}

function getLocalListCount(localKey?: string): number | null {
  if (!localKey || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(localKey);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : null;
  } catch {
    return null;
  }
}

function getStatusClasses(status: NodeStatus): {
  border: string;
  badge: string;
  dot: string;
  label: string;
} {
  switch (status) {
    case 'RUNNING':
      return {
        border: 'border-cyan-400/80 shadow-cyan-500/20 shadow-md',
        badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
        dot: 'bg-cyan-400 animate-ping',
        label: 'TESTANDO...'
      };
    case 'OK':
      return {
        border: 'border-emerald-500/60 shadow-emerald-500/10 shadow-sm',
        badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
        dot: 'bg-emerald-400',
        label: 'CONECTADA'
      };
    case 'RLS':
      return {
        border: 'border-cyan-500/50',
        badge: 'bg-cyan-500/15 text-cyan-200 border-cyan-500/35',
        dot: 'bg-cyan-400',
        label: 'RLS PROTEGIDO'
      };
    case 'WARNING':
      return {
        border: 'border-amber-400/70',
        badge: 'bg-amber-500/15 text-amber-200 border-amber-400/40',
        dot: 'bg-amber-400',
        label: 'ATENÇÃO'
      };
    case 'ERROR':
      return {
        border: 'border-red-500/80 shadow-red-500/15 shadow-sm',
        badge: 'bg-red-500/20 text-red-200 border-red-500/45',
        dot: 'bg-red-400',
        label: 'ERRO / AUSENTE'
      };
    default:
      return {
        border: 'border-slate-700/80',
        badge: 'bg-slate-800 text-slate-400 border-slate-700',
        dot: 'bg-slate-500',
        label: 'AGUARDANDO'
      };
  }
}

interface SupabaseFlowTesterProps {
  autoRun?: boolean;
  onSyncComplete?: () => void;
}

export const SupabaseFlowTester: React.FC<SupabaseFlowTesterProps> = ({
  autoRun = false,
  onSyncComplete
}) => {
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [lastRunAt, setLastRunAt] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'ALL' | 'ISSUES'>('ALL');
  const [pendingOutboxCount, setPendingOutboxCount] = useState<number>(() => getPendingWrites().length);
  const [outboxErrors, setOutboxErrors] = useState<string[]>([]);
  const hasAutoRunRef = useRef<boolean>(false);
  const outboxErrorsRef = useRef<string[]>([]);

  const [gatewayNode, setGatewayNode] = useState<CoreNodeState>({
    status: 'IDLE',
    detail: 'Pronto para validar endpoint REST do Supabase'
  });
  const [syncNode, setSyncNode] = useState<CoreNodeState>({
    status: 'IDLE',
    detail: 'Aguardando verificação da fila Outbox e sincronismo'
  });
  const [integrityNode, setIntegrityNode] = useState<CoreNodeState>({
    status: 'IDLE',
    detail: 'Aguardando varredura de integridade relacional'
  });

  const [tableNodes, setTableNodes] = useState<TableProbeState[]>(() =>
    TABLE_SPECS.map((spec) => ({
      ...spec,
      status: 'IDLE',
      localCount: getLocalListCount(spec.localKey)
    }))
  );

  const probeSingleSpec = useCallback(async (spec: TableProbeSpec): Promise<TableProbeState> => {
    const localCount = getLocalListCount(spec.localKey);
    const res = await supabaseAdapter.validateSingleTable(spec.table, spec.expectedColumns || []);
    if (res.ok) {
      const hasWarning = res.outboxPendingCount > 0 || res.missingColumns.length > 0;
      const outboxReason =
        res.outboxPendingCount > 0
          ? outboxErrorsRef.current.find((e) => e.startsWith(`${spec.table}:`))
          : undefined;
      return {
        ...spec,
        status: hasWarning ? 'WARNING' : 'OK',
        latencyMs: res.latencyMs,
        remoteCount: res.remoteCount,
        localCount,
        outboxPendingCount: res.outboxPendingCount,
        missingColumns: res.missingColumns,
        message: outboxReason
          ? `${res.message} Motivo do banco: ${outboxReason.slice(spec.table.length + 1).trim()}`
          : res.message
      };
    }
    if (res.missingTable && spec.optionalMigration) {
      return {
        ...spec,
        status: 'WARNING',
        latencyMs: res.latencyMs,
        remoteCount: 0,
        localCount,
        outboxPendingCount: res.outboxPendingCount,
        missingColumns: [],
        message: `Operando via Cloud Vault resiliente (execute a migração ${spec.optionalMigration} no SQL Editor para ativar tabela nativa).`
      };
    }
    return {
      ...spec,
      status: res.rlsProtected ? 'RLS' : 'ERROR',
      latencyMs: res.latencyMs,
      remoteCount: null,
      localCount,
      outboxPendingCount: res.outboxPendingCount,
      missingColumns: res.missingColumns,
      message:
        res.rlsProtected && spec.isLegal
          ? 'Proteção jurídica ativa (RLS/RPC): leitura direta via anon bloqueada por segurança.'
          : res.missingTable
          ? `${res.message} Execute o SQL de migração.`
          : res.message
    };
  }, []);

  const runSingleTableTest = useCallback(
    async (tableName: string) => {
      const spec = TABLE_SPECS.find((s) => s.table === tableName);
      if (!spec) return;
      setTableNodes((prev) =>
        prev.map((node) =>
          node.table === tableName ? { ...node, status: 'RUNNING', message: 'Validando tabela e colunas...' } : node
        )
      );
      const result = await probeSingleSpec(spec);
      setTableNodes((prev) => prev.map((node) => (node.table === tableName ? result : node)));
      setPendingOutboxCount(getPendingWrites().length);
      setLastRunAt(new Date().toLocaleTimeString('pt-BR'));
    },
    [probeSingleSpec]
  );

  const handleDiscardTableOutbox = useCallback(
    async (tableName: string) => {
      const discarded = supabaseAdapter.discardOutboxEntriesForTable(tableName);
      clearLocalPendingFlags(tableName);
      setPendingOutboxCount(getPendingWrites().length);
      if (discarded > 0) {
        await runSingleTableTest(tableName);
      }
    },
    [runSingleTableTest]
  );

  const runFullFlow = useCallback(async () => {
    if (isRunning) return;
    setIsRunning(true);

    // Reset visual state
    setGatewayNode({ status: 'RUNNING', detail: 'Testando conectividade HTTP/REST...' });
    setSyncNode({ status: 'IDLE', detail: 'Aguardando estágio anterior...' });
    setIntegrityNode({ status: 'IDLE', detail: 'Aguardando estágio anterior...' });
    setTableNodes(
      TABLE_SPECS.map((spec) => ({
        ...spec,
        status: 'IDLE',
        latencyMs: undefined,
        remoteCount: null,
        localCount: getLocalListCount(spec.localKey),
        message: undefined
      }))
    );

    // 1. Gateway Supabase REST
    const conn = await testSupabaseClientConnection();
    setGatewayNode({
      status: conn.connected ? 'OK' : 'ERROR',
      latencyMs: conn.latencyMs,
      detail: conn.message,
      metric: conn.latencyMs !== undefined ? `${conn.latencyMs}ms` : 'offline'
    });

    // 2. Sincronismo & Outbox (primeiro envia pendências locais, depois puxa do Supabase)
    setSyncNode({ status: 'RUNNING', detail: 'Reprocessando fila Outbox e sincronizando com Supabase...' });
    const syncStart = performance.now();
    try {
      const flush1 = await supabaseAdapter.flushPendingWrites();
      await syncFromSupabase();
      const flush2 = await supabaseAdapter.flushPendingWrites();
      const syncLatency = Math.round(performance.now() - syncStart);
      const pending = getPendingWrites().length;
      const totalFlushed = flush1.flushed + flush2.flushed;
      const combinedErrors = flush2.errors.length > 0 ? flush2.errors : flush1.errors;
      setPendingOutboxCount(pending);
      setOutboxErrors(combinedErrors);
      outboxErrorsRef.current = combinedErrors;
      setSyncNode({
        status: pending > 0 ? 'WARNING' : 'OK',
        latencyMs: syncLatency,
        detail:
          pending > 0
            ? `${totalFlushed} enviada(s) · ${pending} pendência(s) travada(s) na fila local (clique abaixo para limpar).`
            : totalFlushed > 0
            ? `${totalFlushed} pendência(s) sincronizada(s) com sucesso · Fila Outbox zerada.`
            : 'Sincronismo bidirecional em dia · Fila Outbox zerada.',
        metric: `${pending} pendente(s)`
      });
    } catch (err: any) {
      const syncLatency = Math.round(performance.now() - syncStart);
      const pending = getPendingWrites().length;
      setPendingOutboxCount(pending);
      setSyncNode({
        status: 'ERROR',
        latencyMs: syncLatency,
        detail: `Falha no sincronismo: ${err?.message || 'Erro desconhecido'}`,
        metric: 'falha'
      });
    }

    // 3. Integridade da Base
    setIntegrityNode({ status: 'RUNNING', detail: 'Auditando vínculos de alunos, aulas e contas...' });
    const integrityStart = performance.now();
    const report = db.verifyCadastrosIntegrity();
    const integrityLatency = Math.round(performance.now() - integrityStart);
    const totalIssues =
      report.orphanStudents.length +
      report.orphanLessons.length +
      report.orphanAccounts.length +
      report.duplicateStudentCPFs.length +
      report.scheduleConflicts.length;
    setIntegrityNode({
      status: report.isAllConsistent ? 'OK' : 'WARNING',
      latencyMs: integrityLatency,
      detail: report.isAllConsistent
        ? `${report.totalStudents} aluno(s), ${report.totalInstructors} instrutor(es) e ${report.totalLessons} aula(s) sem inconsistências.`
        : `${totalIssues} inconsistência(s) encontrada(s) na varredura.`,
      metric: `${report.score}%`
    });

    if (onSyncComplete) {
      onSyncComplete();
    }

    // 4. Grid de 20 tabelas (em ondas de 4 para efeito visual estilo n8n)
    const batchSize = 4;
    for (let i = 0; i < TABLE_SPECS.length; i += batchSize) {
      const batch = TABLE_SPECS.slice(i, i + batchSize);
      const batchTables = new Set(batch.map((b) => b.table));

      setTableNodes((prev) =>
        prev.map((node) =>
          batchTables.has(node.table) ? { ...node, status: 'RUNNING', message: 'Consultando tabela...' } : node
        )
      );

      const results = await Promise.all(batch.map((spec) => probeSingleSpec(spec)));

      const resultMap = new Map(results.map((r) => [r.table, r]));
      setTableNodes((prev) => prev.map((node) => resultMap.get(node.table) || node));
    }

    setLastRunAt(new Date().toLocaleTimeString('pt-BR'));
    setIsRunning(false);
  }, [isRunning, onSyncComplete]);

  useEffect(() => {
    if (autoRun && !hasAutoRunRef.current) {
      hasAutoRunRef.current = true;
      runFullFlow();
    }
  }, [autoRun, runFullFlow]);

  const summary = useMemo(() => {
    const okCount = tableNodes.filter((n) => n.status === 'OK' || n.status === 'WARNING' || n.status === 'RLS').length;
    const rlsCount = tableNodes.filter((n) => n.status === 'RLS').length;
    const errorCount = tableNodes.filter((n) => n.status === 'ERROR').length;
    const latencies = tableNodes
      .map((n) => n.latencyMs)
      .filter((v): v is number => typeof v === 'number');
    const avgLatency =
      latencies.length > 0 ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length) : null;
    return { okCount, rlsCount, errorCount, avgLatency };
  }, [tableNodes]);

  const visibleTables = useMemo(() => {
    if (filterMode === 'ISSUES') {
      return tableNodes.filter((n) => n.status === 'ERROR' || n.status === 'WARNING');
    }
    return tableNodes;
  }, [tableNodes, filterMode]);

  const handleClearStuckOutbox = () => {
    const cleared = clearPendingWrites();
    clearLocalPendingFlags();
    setPendingOutboxCount(0);
    setOutboxErrors([]);
    outboxErrorsRef.current = [];
    setSyncNode({
      status: 'OK',
      latencyMs: 0,
      detail: `${cleared} pendência(s) travada(s) removida(s) da fila local. Outbox zerada.`,
      metric: '0 pendente(s)'
    });
  };

  const gatewayStyle = getStatusClasses(gatewayNode.status);
  const syncStyle = getStatusClasses(syncNode.status);
  const integrityStyle = getStatusClasses(integrityNode.status);

  return (
    <div
      className="rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-xl overflow-hidden"
      style={{
        backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
        backgroundSize: '20px 20px'
      }}
    >
      {/* Header do Canvas estilo n8n */}
      <div className="px-4 sm:px-5 py-4 bg-slate-900/90 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shrink-0">
            <GitBranch className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-black tracking-tight text-white">
                Fluxo de Validação de Conexões & Tabelas (estilo n8n)
              </h4>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                {TABLE_SPECS.length} Tabelas · Live Pipeline
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Valida Gateway REST, Sincronismo/Outbox, Integridade Relacional e cada tabela PostgreSQL individualmente.
              {lastRunAt && <span className="text-slate-300 font-mono ml-2">Último teste: {lastRunAt}</span>}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-800/90 border border-slate-700 rounded-xl p-1 text-xs">
            <button
              type="button"
              onClick={() => setFilterMode('ALL')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                filterMode === 'ALL' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Todas ({tableNodes.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('ISSUES')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                filterMode === 'ISSUES' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Filter className="w-3 h-3" />
              <span>Erros ({summary.errorCount})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={runFullFlow}
            disabled={isRunning}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-black shadow-lg shadow-emerald-600/25 transition-all cursor-pointer"
          >
            {isRunning ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>{isRunning ? 'Validando Pipeline...' : 'Executar Fluxo Completo'}</span>
          </button>
        </div>
      </div>

      {/* KPIs rápidos do Pipeline */}
      <div className="px-4 sm:px-5 py-2.5 bg-slate-900/60 border-b border-slate-800/80 flex flex-wrap items-center gap-4 text-xs font-mono">
        <span className="flex items-center gap-1.5 text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <strong>{summary.okCount}/{tableNodes.length}</strong> tabelas conectadas
        </span>
        {summary.rlsCount > 0 && (
          <span className="flex items-center gap-1.5 text-amber-300">
            <Lock className="w-3.5 h-3.5" />
            <strong>{summary.rlsCount}</strong> RLS protegido(s)
          </span>
        )}
        <span className={`flex items-center gap-1.5 ${summary.errorCount > 0 ? 'text-red-300' : 'text-slate-400'}`}>
          <XCircle className="w-3.5 h-3.5" />
          <strong>{summary.errorCount}</strong> erro(s)
        </span>
        {summary.avgLatency !== null && (
          <span className="flex items-center gap-1.5 text-cyan-300">
            <Clock className="w-3.5 h-3.5" />
            Latência média: <strong>{summary.avgLatency}ms</strong>
          </span>
        )}
      </div>

      {/* Corpo do Canvas: Pipeline de Estágios + Grid de Tabelas */}
      <div className="p-4 sm:p-6 space-y-6">
        {/* ESTÁGIOS 1 & 2: Fluxo Horizontal de Nós Principais */}
        <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-center">
          {/* Trigger Node */}
          <div className="lg:col-span-2 relative rounded-xl bg-slate-900/95 border border-purple-500/50 p-3.5 shadow-md">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-purple-300">
                1. Trigger
              </span>
              <Activity className={`w-3.5 h-3.5 text-purple-400 ${isRunning ? 'animate-pulse' : ''}`} />
            </div>
            <p className="text-xs font-bold text-white">App Frontend</p>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate" title={supabaseUrl}>
              Client → REST API
            </p>
            <span className="hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-purple-400 border-2 border-slate-950" />
          </div>

          <div className="hidden lg:flex lg:col-span-1 justify-center">
            <div className="flex items-center w-full">
              <div className={`h-0.5 flex-1 ${gatewayNode.status === 'OK' ? 'bg-emerald-500' : isRunning ? 'bg-cyan-400 animate-pulse' : 'bg-slate-700'}`} />
              <ArrowRight className={`w-4 h-4 -ml-1 ${gatewayNode.status === 'OK' ? 'text-emerald-400' : 'text-slate-600'}`} />
            </div>
          </div>

          {/* Gateway Node */}
          <div className={`lg:col-span-2 relative rounded-xl bg-slate-900/95 border p-3.5 transition-all ${gatewayStyle.border}`}>
            <span className="hidden lg:block absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-slate-400 border-2 border-slate-950" />
            <span className="hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-emerald-400 border-2 border-slate-950" />
            <div className="flex items-center justify-between gap-1 mb-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1">
                <Server className="w-3 h-3 text-cyan-400" />
                2. Gateway
              </span>
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${gatewayStyle.badge}`}>
                {gatewayNode.metric || gatewayStyle.label}
              </span>
            </div>
            <p className="text-xs font-bold text-white">Supabase REST</p>
            <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2" title={gatewayNode.detail}>
              {gatewayNode.detail}
            </p>
          </div>

          <div className="hidden lg:flex lg:col-span-1 justify-center">
            <div className="flex items-center w-full">
              <div className={`h-0.5 flex-1 ${syncNode.status === 'OK' ? 'bg-emerald-500' : syncNode.status === 'RUNNING' ? 'bg-cyan-400 animate-pulse' : 'bg-slate-700'}`} />
              <ArrowRight className={`w-4 h-4 -ml-1 ${syncNode.status === 'OK' ? 'text-emerald-400' : 'text-slate-600'}`} />
            </div>
          </div>

          {/* Sync & Outbox Node */}
          <div className={`lg:col-span-2 relative rounded-xl bg-slate-900/95 border p-3.5 transition-all ${syncStyle.border}`}>
            <span className="hidden lg:block absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-slate-400 border-2 border-slate-950" />
            <span className="hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-emerald-400 border-2 border-slate-950" />
            <div className="flex items-center justify-between gap-1 mb-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1">
                <UploadCloud className="w-3 h-3 text-purple-400" />
                3. Sincronismo
              </span>
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${syncStyle.badge}`}>
                {syncNode.metric || syncStyle.label}
              </span>
            </div>
            <p className="text-xs font-bold text-white">Sync & Outbox</p>
            <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2" title={syncNode.detail}>
              {syncNode.detail}
            </p>
            {pendingOutboxCount > 0 && !isRunning && (
              <div className="mt-2 pt-2 border-t border-slate-800 space-y-1.5">
                {outboxErrors.length > 0 && (
                  <p className="text-[10px] text-amber-300 truncate" title={outboxErrors[0]}>
                    {outboxErrors[0]}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleClearStuckOutbox}
                  className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[10px] font-bold cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Limpar {pendingOutboxCount} Pendência(s)</span>
                </button>
              </div>
            )}
          </div>

          <div className="hidden lg:flex lg:col-span-1 justify-center">
            <div className="flex items-center w-full">
              <div className={`h-0.5 flex-1 ${integrityNode.status === 'OK' ? 'bg-emerald-500' : integrityNode.status === 'RUNNING' ? 'bg-cyan-400 animate-pulse' : 'bg-slate-700'}`} />
              <ArrowRight className={`w-4 h-4 -ml-1 ${integrityNode.status === 'OK' ? 'text-emerald-400' : 'text-slate-600'}`} />
            </div>
          </div>

          {/* Integrity Node */}
          <div className={`lg:col-span-2 relative rounded-xl bg-slate-900/95 border p-3.5 transition-all ${integrityStyle.border}`}>
            <span className="hidden lg:block absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-slate-400 border-2 border-slate-950" />
            <div className="flex items-center justify-between gap-1 mb-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                4. Integridade
              </span>
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${integrityStyle.badge}`}>
                {integrityNode.metric || integrityStyle.label}
              </span>
            </div>
            <p className="text-xs font-bold text-white">Auditoria Base</p>
            <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2" title={integrityNode.detail}>
              {integrityNode.detail}
            </p>
          </div>
        </div>

        {/* Conector vertical para o Grid de Tabelas */}
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-800" />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-[11px] font-bold text-slate-300">
            <Table2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>5. Grid de Conexão das Tabelas PostgreSQL ({visibleTables.length})</span>
          </span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        {/* ESTÁGIO 3: Grid de Nós das 20 Tabelas */}
        {visibleTables.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-slate-800 bg-slate-900/60 text-xs text-slate-400">
            Nenhum alerta ou erro encontrado nas {tableNodes.length} tabelas monitoradas.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {visibleTables.map((node) => {
              const st = getStatusClasses(node.status);
              return (
                <div
                  key={node.table}
                  className={`relative rounded-xl bg-slate-900/95 border p-3 transition-all ${st.border}`}
                >
                  {/* Porta de entrada estilo n8n */}
                  <span
                    className={`absolute -left-1.5 top-5 w-2.5 h-2.5 rounded-full border-2 border-slate-950 ${
                      node.status === 'OK'
                        ? 'bg-emerald-400'
                        : node.status === 'ERROR'
                        ? 'bg-red-400'
                        : node.status === 'RLS'
                        ? 'bg-amber-400'
                        : node.status === 'RUNNING'
                        ? 'bg-cyan-400'
                        : 'bg-slate-600'
                    }`}
                  />

                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                        {node.category}
                      </span>
                      <p className="text-xs font-bold text-white truncate" title={node.label}>
                        {node.label}
                      </p>
                      <p className="text-[10px] font-mono text-cyan-300/90 truncate" title={node.table}>
                        public.{node.table}
                      </p>
                    </div>
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${st.badge}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                      {st.label}
                    </span>
                  </div>

                  <div className="mt-2 pt-2 border-t border-slate-800/90 flex items-center justify-between text-[11px] font-mono text-slate-300">
                    <span className="flex items-center gap-1">
                      <Database className="w-3 h-3 text-slate-500" />
                      <span>
                        Nuvem:{' '}
                        <strong className="text-white">
                          {node.remoteCount !== null && node.remoteCount !== undefined ? node.remoteCount : '—'}
                        </strong>
                      </span>
                    </span>
                    {node.localCount !== null && node.localCount !== undefined && (
                      <span className="text-slate-400">
                        Local: <strong className="text-slate-200">{node.localCount}</strong>
                      </span>
                    )}
                    {node.latencyMs !== undefined && (
                      <span className="text-cyan-300">{node.latencyMs}ms</span>
                    )}
                  </div>

                  {node.message && (node.status === 'ERROR' || node.status === 'RLS' || node.status === 'WARNING') && (
                    <p
                      className={`mt-1.5 text-[10px] leading-snug rounded-lg px-2 py-1 border ${
                        node.status === 'ERROR'
                          ? 'bg-red-950/60 border-red-900/70 text-red-200'
                          : 'bg-amber-950/50 border-amber-900/60 text-amber-200'
                      }`}
                      title={node.message}
                    >
                      {node.status === 'ERROR' ? (
                        <AlertTriangle className="w-3 h-3 inline mr-1 -mt-0.5" />
                      ) : node.status === 'WARNING' ? (
                        <AlertTriangle className="w-3 h-3 inline mr-1 -mt-0.5 text-amber-300" />
                      ) : (
                        <Lock className="w-3 h-3 inline mr-1 -mt-0.5" />
                      )}
                      {node.message}
                    </p>
                  )}

                  <div className="mt-2 pt-2 border-t border-slate-800/70 flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      disabled={isRunning || node.status === 'RUNNING'}
                      onClick={() => runSingleTableTest(node.table)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-[10px] font-bold text-cyan-200 cursor-pointer transition-colors"
                      title={`Validar individualmente a tabela public.${node.table}`}
                    >
                      <RefreshCw className={`w-3 h-3 ${node.status === 'RUNNING' ? 'animate-spin' : ''}`} />
                      <span>Validar Tabela</span>
                    </button>
                    {(node.outboxPendingCount || 0) > 0 && (
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => handleDiscardTableOutbox(node.table)}
                        className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-[10px] font-bold text-amber-200 cursor-pointer transition-colors"
                        title={`Limpar ${node.outboxPendingCount} pendência(s) órfã(s) desta tabela na fila Outbox`}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Limpar Fila ({node.outboxPendingCount})</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
