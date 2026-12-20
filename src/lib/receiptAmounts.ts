import type { AccountReceivable, StudentPackageContract } from '../types';
import { formatCurrencyBRL } from './validation';

/**
 * Composição de um recibo de aula(s) avulsa(s): quantidade de aulas, valor unitário
 * e locação do veículo. Todos os valores em centavos.
 */
export interface AvulsoReceiptBreakdown {
  quantidadeAulasAvulsas?: number;
  valorUnitarioAulaCentavos?: number;
  valorAulasCentavos?: number;
  valorLocacaoCentavos?: number;
}

const safeCents = (value: unknown): number => {
  const n = Math.round(Number(value) || 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Aceita "1.234,56", "1234,56", "1234.56" ou vazio. Retorna centavos (>= 0). */
export function parseBRLInputToCents(raw: string): number {
  const text = String(raw ?? '').trim().replace(/[^\d.,]/g, '');
  if (!text) return 0;
  const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 100);
}

/** Valor das aulas: usa o total explícito ou quantidade × unitário. */
export function avulsoLessonsCentavos(b: AvulsoReceiptBreakdown): number {
  if (b.valorAulasCentavos !== undefined && b.valorAulasCentavos !== null) return safeCents(b.valorAulasCentavos);
  return safeCents(b.quantidadeAulasAvulsas) * safeCents(b.valorUnitarioAulaCentavos);
}

/** Total do recibo avulso = aulas + locação do veículo. */
export function computeAvulsoTotalCentavos(b: AvulsoReceiptBreakdown): number {
  return avulsoLessonsCentavos(b) + safeCents(b.valorLocacaoCentavos);
}

export function hasAvulsoBreakdown(b: AvulsoReceiptBreakdown): boolean {
  return safeCents(b.quantidadeAulasAvulsas) > 0 || avulsoLessonsCentavos(b) > 0 || safeCents(b.valorLocacaoCentavos) > 0;
}

/** Texto curto da composição, usado no PDF, WhatsApp e prévia. */
export function describeAvulsoBreakdown(b: AvulsoReceiptBreakdown): string {
  const qtd = safeCents(b.quantidadeAulasAvulsas);
  const unit = safeCents(b.valorUnitarioAulaCentavos);
  const aulas = avulsoLessonsCentavos(b);
  const loc = safeCents(b.valorLocacaoCentavos);
  const parts: string[] = [];
  if (qtd > 0) {
    parts.push(
      unit > 0
        ? `${qtd} aula(s) x ${formatCurrencyBRL(unit)} = ${formatCurrencyBRL(aulas)}`
        : `${qtd} aula(s) = ${formatCurrencyBRL(aulas)}`
    );
  } else if (aulas > 0) {
    parts.push(`Aulas ${formatCurrencyBRL(aulas)}`);
  }
  if (loc > 0) parts.push(`Locação do veículo ${formatCurrencyBRL(loc)}`);
  return parts.join(' + ');
}

/**
 * Calcula o valor pendente de UM contrato, sem nunca somar ou "emprestar" o saldo de
 * outras faturas do aluno (corrige recibos avulsos saindo com o total de todas as aulas).
 */
export function resolveContractPendingAmount(
  contract: StudentPackageContract,
  studentAccounts: AccountReceivable[]
): number {
  const ownAccount = contract.contaReceberId
    ? studentAccounts.find((a) => a.id === contract.contaReceberId)
    : undefined;

  // Fallback por pacote apenas para contratos antigos sem fatura vinculada e com pacote real.
  const legacyAccount =
    !contract.contaReceberId && contract.pacoteId
      ? studentAccounts.find(
          (a) => a.pacoteId === contract.pacoteId && a.status !== 'CANCELADO' && a.saldoDevedorCentavos > 0
        )
      : undefined;

  const linkedAccount = ownAccount && ownAccount.status !== 'CANCELADO' ? ownAccount : legacyAccount;
  const diff = contract.valorDiferencaCentavos;

  if (linkedAccount) {
    if (linkedAccount.saldoDevedorCentavos > 0) return linkedAccount.saldoDevedorCentavos;
    if (diff !== undefined && diff > 0) return diff;
    return linkedAccount.valorTotalCentavos;
  }
  if (diff !== undefined && diff > 0) return diff;
  return contract.valorCentavos;
}

/** Composição (aulas + locação) do próprio contrato. */
export function resolveContractBreakdown(contract: StudentPackageContract): Required<AvulsoReceiptBreakdown> {
  const quantidade = Math.max(1, Number(contract.quantidadeAulas) || 1);
  const locacao = contract.locacaoExameContratada ? safeCents(contract.valorLocacaoExameCentavos) : 0;
  const aulas =
    contract.valorAulasCentavos !== undefined && contract.valorAulasCentavos !== null
      ? safeCents(contract.valorAulasCentavos)
      : Math.max(0, safeCents(contract.valorCentavos) - locacao);
  return {
    quantidadeAulasAvulsas: quantidade,
    valorUnitarioAulaCentavos: Math.round(aulas / quantidade),
    valorAulasCentavos: aulas,
    valorLocacaoCentavos: locacao
  };
}
