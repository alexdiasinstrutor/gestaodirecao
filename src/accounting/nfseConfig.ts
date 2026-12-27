import { FiscalEnvironment } from './types';

export const NFSE_RUNTIME_POLICY = {
  activeMode: 'MOCK_LOCAL' as FiscalEnvironment,
  realSefinAllowed: false,
  homolBlockedReason:
    'Emissão real em Homologação/Produção Nacional SEFIN bloqueada (fail-closed) até credenciamento oficial da operadora, procuração eletrônica e-CAC validada e homologação em Produção Restrita.',
  defaultCtribNacInstructor: '080201',
  defaultCtribNacSystem: '010301',
  defaultCnaeInstructor: '8599601',
  verAplic: 'GestaoAD-NFSe-1.02',
  operatorCnpj: '00000000000100',
  operatorName: 'GESTÃO AD TECNOLOGIA E SERVIÇOS LTDA',
  operatorIbge: '3106705',
  operatorMunicipio: 'Betim',
  operatorUf: 'MG',
} as const;

export const REFORMA_TRIBUTARIA_LC214_NOTICE = {
  title: 'Conformidade Tributária & LC 214/2025 (Transição 2026)',
  summary:
    'O módulo aplica o padrão nacional NFS-e (DPS v1.02), diferencia prestadores PF autônomos de PJ/MEI/Simples e exige confirmação explícita da habilitação individual do CPF/CNPJ no município antes de qualquer transmissão real.',
  warnings: [
    'Adesão municipal ao Emissor Nacional não habilita automaticamente um CPF autônomo; o status inicial é sempre VERIFICAR.',
    'Transição IBS/CBS (LC 214/2025) em 2026 possui alíquotas-teste com dispensa de recolhimento quando cumpridas as obrigações acessórias.',
    'Emissão real na SEFIN Nacional permanece desligada até validação de procuração eletrônica no e-CAC e testes em Produção Restrita.',
  ],
} as const;

export function isRealSefinEnabled(): boolean {
  try {
    const envVal = (import.meta as { env?: Record<string, string | undefined> })?.env
      ?.VITE_NFSE_REAL_SEFIN_ENABLED;
    return envVal === 'true' && NFSE_RUNTIME_POLICY.realSefinAllowed;
  } catch {
    return false;
  }
}

export function canUseEnvironment(env: FiscalEnvironment): { allowed: boolean; reason?: string } {
  if (env === 'MOCK_LOCAL') {
    return { allowed: true };
  }
  if (!isRealSefinEnabled()) {
    return {
      allowed: false,
      reason: NFSE_RUNTIME_POLICY.homolBlockedReason,
    };
  }
  return { allowed: true };
}

const SENSITIVE_KEY_PATTERN = /(pfx|passphrase|password|senha|private_?key|secret|service_?role|bearer|jwt|token)/i;

export function sanitizeSecretFields<T>(input: T): T {
  if (input === null || input === undefined || typeof input !== 'object') {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeSecretFields(item)) as unknown as T;
  }
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      output[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      output[key] = sanitizeSecretFields(value);
    } else {
      output[key] = value;
    }
  }
  return output as T;
}
