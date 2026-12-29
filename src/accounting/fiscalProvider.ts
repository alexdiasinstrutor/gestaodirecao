import { canUseEnvironment } from './nfseConfig';
import { DpsInput, EmissionProviderResult, FiscalEnvironment } from './types';
import { validateDpsInput } from './dpsXmlBuilder';

export interface FiscalProvider {
  emitirDps(input: DpsInput, ambiente: FiscalEnvironment): Promise<EmissionProviderResult>;
  cancelarNfse(chaveAcesso: string, motivo: string, ambiente: FiscalEnvironment): Promise<EmissionProviderResult>;
}

async function computeSha256Hex(text: string): Promise<string> {
  try {
    if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
      const data = new TextEncoder().encode(text);
      const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export class MockLocalFiscalProvider implements FiscalProvider {
  async emitirDps(input: DpsInput, ambiente: FiscalEnvironment): Promise<EmissionProviderResult> {
    const envCheck = canUseEnvironment(ambiente);
    if (!envCheck.allowed) {
      return {
        ok: false,
        origem: 'PROVEDOR_SEFIN',
        ambiente,
        status: 'REJEITADA',
        message: envCheck.reason || 'Ambiente SEFIN bloqueado (fail-closed).',
      };
    }

    const validation = validateDpsInput(input);
    if (!validation.valid || !validation.xml) {
      return {
        ok: false,
        origem: 'MOCK_LOCAL',
        ambiente: 'MOCK_LOCAL',
        status: 'REJEITADA',
        message: `Falha na validação DPS v1.02: ${validation.errors.join(' | ')}`,
      };
    }

    const numeroNfse = String(input.nDPS).padStart(8, '0');
    const doc14 = input.prestador.cpfCnpj.replace(/\D/g, '').padStart(14, '0').slice(-14);
    const yymm = input.dCompet.slice(2, 4) + input.dCompet.slice(5, 7);
    const chaveAcesso = `${input.cLocEmi.padStart(7, '0')}22${doc14}${yymm}${numeroNfse}000000000000000`.slice(0, 50);
    const codigoVerificacao = `SIM-${numeroNfse}-${yymm}`;
    const xmlNfseAutorizada = `<?xml version="1.0" encoding="UTF-8"?><NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.02"><infNFSe Id="NFS${chaveAcesso}"><nNFSe>${numeroNfse}</nNFSe><cVerif>${codigoVerificacao}</cVerif><ambMock>SIMULACAO_LOCAL_SEM_VALOR_FISCAL</ambMock>${validation.xml.replace(/^<\?xml[^>]*\?>/, '')}</infNFSe></NFSe>`;
    const hashSha256 = await computeSha256Hex(xmlNfseAutorizada);

    return {
      ok: true,
      origem: 'MOCK_LOCAL',
      ambiente: 'MOCK_LOCAL',
      status: 'SIMULADA',
      numeroNfse,
      chaveAcesso,
      codigoVerificacao,
      xmlNfseAutorizada,
      hashSha256,
      message: 'NFS-e simulada localmente (MOCK_LOCAL / SIMULADA — sem valor fiscal nem transmissão à SEFIN).',
    };
  }

  async cancelarNfse(
    chaveAcesso: string,
    motivo: string,
    ambiente: FiscalEnvironment
  ): Promise<EmissionProviderResult> {
    const envCheck = canUseEnvironment(ambiente);
    if (!envCheck.allowed) {
      return {
        ok: false,
        origem: 'PROVEDOR_SEFIN',
        ambiente,
        status: 'REJEITADA',
        message: envCheck.reason || 'Ambiente SEFIN bloqueado (fail-closed).',
      };
    }

    if (!motivo || motivo.trim().length < 5) {
      return {
        ok: false,
        origem: 'MOCK_LOCAL',
        ambiente: 'MOCK_LOCAL',
        status: 'REJEITADA',
        message: 'Motivo de cancelamento deve ter ao menos 5 caracteres.',
      };
    }

    return {
      ok: true,
      origem: 'MOCK_LOCAL',
      ambiente: 'MOCK_LOCAL',
      status: 'CANCELADA',
      chaveAcesso,
      message: 'Cancelamento registrado em modo simulação local (MOCK_LOCAL).',
    };
  }
}

export const defaultFiscalProvider: FiscalProvider = new MockLocalFiscalProvider();
