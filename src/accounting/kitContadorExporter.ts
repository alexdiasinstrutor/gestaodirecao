import { InstructorNfseRecord, SystemNfseRecord } from './types';

export interface KitContadorBundle {
  competenciaMonth: string; // YYYY-MM
  totalEmitidasInstrutor: number;
  totalRecebidasSistema: number;
  valorBrutoEmitido: number;
  valorLiquidoEmitido: number;
  valorSimuladoMock: number;
  valorPendenteValidacao: number;
  csvContent: string;
  jsonContent: string;
}

function csvEscape(value: string | number | undefined): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildKitContadorBundle(params: {
  competenciaMonth: string;
  instructorNotes: InstructorNfseRecord[];
  systemNotesReceived: SystemNfseRecord[];
}): KitContadorBundle {
  const monthPrefix = params.competenciaMonth.slice(0, 7);
  const inst = params.instructorNotes.filter((n) => n.competencia.startsWith(monthPrefix));
  const sys = params.systemNotesReceived.filter((n) => n.competencia.startsWith(monthPrefix));

  const header = [
    'TIPO_TABELA',
    'STATUS',
    'AMBIENTE',
    'NUMERO_NFSE',
    'ID_DPS',
    'COMPETENCIA',
    'PRESTADOR_DOC',
    'PRESTADOR_NOME',
    'TOMADOR_DOC',
    'TOMADOR_NOME',
    'CTRIB_NAC',
    'VALOR_SERVICOS',
    'VALOR_DESCONTO',
    'VALOR_ISS',
    'VALOR_LIQUIDO',
    'CHAVE_ACESSO',
  ].join(';');

  const rows: string[] = [header];

  for (const n of inst) {
    rows.push(
      [
        csvEscape('emissao_nf_instrutor'),
        csvEscape(n.status),
        csvEscape(n.ambiente),
        csvEscape(n.numeroNfse || 'RASCUNHO'),
        csvEscape(n.idDps),
        csvEscape(n.competencia),
        csvEscape(n.prestadorCpfCnpj),
        csvEscape(n.prestadorNome),
        csvEscape(n.tomadorCpfCnpj || ''),
        csvEscape(n.tomadorNome),
        csvEscape(n.ctribNac),
        csvEscape(n.valorServicos.toFixed(2)),
        csvEscape(n.valorDesconto.toFixed(2)),
        csvEscape(n.valorIss.toFixed(2)),
        csvEscape(n.valorLiquido.toFixed(2)),
        csvEscape(n.chaveAcesso || ''),
      ].join(';')
    );
  }

  for (const s of sys) {
    rows.push(
      [
        csvEscape('emissao_nf_sistema'),
        csvEscape(s.status),
        csvEscape(s.ambiente),
        csvEscape(s.numeroNfse || 'RASCUNHO'),
        csvEscape(s.idDps),
        csvEscape(s.competencia),
        csvEscape(s.prestadorCnpj),
        csvEscape(s.prestadorNome),
        csvEscape(s.tomadorCpfCnpj),
        csvEscape(s.tomadorNome),
        csvEscape(s.ctribNac),
        csvEscape(s.valorServicos.toFixed(2)),
        csvEscape(s.valorDesconto.toFixed(2)),
        csvEscape(s.valorIss.toFixed(2)),
        csvEscape(s.valorLiquido.toFixed(2)),
        csvEscape(s.chaveAcesso || ''),
      ].join(';')
    );
  }

  const isOfficialAuthorized = (n: InstructorNfseRecord) =>
    n.status === 'AUTORIZADA' && n.origemEmissao === 'PROVEDOR_SEFIN';

  const valorBrutoEmitido = inst
    .filter(isOfficialAuthorized)
    .reduce((acc, n) => acc + n.valorServicos, 0);

  const valorLiquidoEmitido = inst
    .filter(isOfficialAuthorized)
    .reduce((acc, n) => acc + n.valorLiquido, 0);

  const valorSimuladoMock = inst
    .filter((n) => n.status === 'SIMULADA' || n.origemEmissao === 'MOCK_LOCAL')
    .reduce((acc, n) => acc + n.valorServicos, 0);

  const valorPendenteValidacao = inst
    .filter((n) => n.status === 'PENDENTE_VALIDACAO')
    .reduce((acc, n) => acc + n.valorServicos, 0);

  return {
    competenciaMonth: monthPrefix,
    totalEmitidasInstrutor: inst.length,
    totalRecebidasSistema: sys.length,
    valorBrutoEmitido,
    valorLiquidoEmitido,
    valorSimuladoMock,
    valorPendenteValidacao,
    csvContent: `\uFEFF${rows.join('\n')}`,
    jsonContent: JSON.stringify(
      {
        competencia: monthPrefix,
        generatedAt: new Date().toISOString(),
        resumo: {
          totalEmitidasInstrutor: inst.length,
          totalRecebidasSistema: sys.length,
          valorBrutoEmitido,
          valorLiquidoEmitido,
          valorSimuladoMock,
          valorPendenteValidacao,
        },
        emissaoNfInstrutor: inst,
        emissaoNfSistemaRecebidas: sys,
      },
      null,
      2
    ),
  };
}
