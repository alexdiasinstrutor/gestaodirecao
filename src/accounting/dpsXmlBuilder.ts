import { DpsInput, DpsValidationResult } from './types';
import { escapeXml, validateXmlSecurity } from './xmlSecurityValidator';

export function onlyDigits(value: string): string {
  return String(value ?? '').replace(/\D/g, '');
}

export function buildIdDps(params: {
  cLocEmi: string;
  cpfCnpj: string;
  serie: string;
  nDPS: number;
}): string {
  const cLocEmi = onlyDigits(params.cLocEmi).padStart(7, '0').slice(0, 7);
  const docDigits = onlyDigits(params.cpfCnpj);
  const tpInsc = docDigits.length <= 11 ? '1' : '2';
  const inscFed = docDigits.padStart(14, '0').slice(-14);
  const serie = onlyDigits(params.serie || '1').padStart(5, '0').slice(-5);
  const nDPS = String(Math.max(1, Math.floor(params.nDPS || 1)))
    .padStart(15, '0')
    .slice(-15);
  return `DPS${cLocEmi}${tpInsc}${inscFed}${serie}${nDPS}`;
}

export function formatDhEmi(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mi = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}-03:00`;
}

export function validateDpsInput(input: DpsInput): DpsValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const docDigits = onlyDigits(input.prestador.cpfCnpj);
  if (docDigits.length !== 11 && docDigits.length !== 14) {
    errors.push('CPF/CNPJ do prestador deve possuir 11 ou 14 dígitos.');
  }

  const cLocEmi = onlyDigits(input.cLocEmi);
  if (cLocEmi.length !== 7) {
    errors.push('Código IBGE do município emissor (cLocEmi) deve ter 7 dígitos.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dCompet)) {
    errors.push('Competência (dCompet) deve seguir o formato AAAA-MM-DD (TSData).');
  }

  if (!/^\d{6}$/.test(onlyDigits(input.servico.cTribNac))) {
    errors.push('Código de tributação nacional (cTribNac) deve conter 6 dígitos (ex.: 080201).');
  }

  if (!input.servico.xDescServ || input.servico.xDescServ.trim().length < 5) {
    errors.push('Descrição do serviço (xDescServ) deve ter ao menos 5 caracteres.');
  }

  if (!Number.isFinite(input.valores.vServ) || input.valores.vServ <= 0) {
    errors.push('Valor do serviço (vServ) deve ser maior que zero.');
  }

  const desc = input.valores.vDescIncond ?? 0;
  if (desc < 0 || desc >= input.valores.vServ) {
    errors.push('Desconto incondicionado inválido (deve ser >= 0 e menor que vServ).');
  }

  if (input.tomador?.cpfCnpj) {
    const tomaDigits = onlyDigits(input.tomador.cpfCnpj);
    if (tomaDigits.length !== 11 && tomaDigits.length !== 14) {
      errors.push('CPF/CNPJ do tomador deve possuir 11 ou 14 dígitos.');
    }
  } else {
    warnings.push('Tomador sem CPF/CNPJ informado; aceite depende das regras municipais.');
  }

  if (input.substituicao) {
    if (!input.substituicao.chSubstda || input.substituicao.chSubstda.trim().length < 20) {
      errors.push('Substituição exige chave da NFS-e substituída (chSubstda).');
    }
    if (!input.substituicao.xMotivo || input.substituicao.xMotivo.trim().length < 5) {
      errors.push('Substituição exige justificativa (xMotivo).');
    }
  }

  const idDps = buildIdDps({
    cLocEmi: input.cLocEmi,
    cpfCnpj: docDigits,
    serie: input.serie,
    nDPS: input.nDPS,
  });

  if (idDps.length !== 45) {
    errors.push(`TSIdDPS inválido: esperado 45 caracteres, obtido ${idDps.length}.`);
  }

  if (errors.length > 0) {
    return { valid: false, idDps, errors, warnings };
  }

  const xml = buildDpsXml(input, idDps);
  const sec = validateXmlSecurity(xml);
  if (!sec.safe) {
    return { valid: false, idDps, errors: sec.errors, warnings };
  }

  return { valid: true, idDps, errors: [], warnings, xml };
}

export function buildDpsXml(input: DpsInput, precomputedId?: string): string {
  const docDigits = onlyDigits(input.prestador.cpfCnpj);
  const idDps =
    precomputedId ||
    buildIdDps({
      cLocEmi: input.cLocEmi,
      cpfCnpj: docDigits,
      serie: input.serie,
      nDPS: input.nDPS,
    });

  const prestTag =
    docDigits.length <= 11
      ? `<CPF>${docDigits.padStart(11, '0')}</CPF>`
      : `<CNPJ>${docDigits.padStart(14, '0')}</CNPJ>`;

  const imTag = input.prestador.inscricaoMunicipal
    ? `<IM>${escapeXml(input.prestador.inscricaoMunicipal.trim())}</IM>`
    : '';

  const regEspTag = input.prestador.regEspTrib
    ? `<regEspTrib>${escapeXml(input.prestador.regEspTrib)}</regEspTrib>`
    : '<regEspTrib>0</regEspTrib>';

  let substBlock = '';
  if (input.substituicao) {
    substBlock = `<subst><chSubstda>${escapeXml(input.substituicao.chSubstda)}</chSubstda><cMotivo>${escapeXml(
      input.substituicao.cMotivo
    )}</cMotivo><xMotivo>${escapeXml(input.substituicao.xMotivo)}</xMotivo></subst>`;
  }

  let tomaBlock = '';
  if (input.tomador) {
    const tomaDigits = onlyDigits(input.tomador.cpfCnpj ?? '');
    const tomaDocTag =
      tomaDigits.length === 11
        ? `<CPF>${tomaDigits}</CPF>`
        : tomaDigits.length === 14
        ? `<CNPJ>${tomaDigits}</CNPJ>`
        : '';
    const tomaEmailTag = input.tomador.email
      ? `<email>${escapeXml(input.tomador.email.trim())}</email>`
      : '';
    tomaBlock = `<toma>${tomaDocTag}<xNome>${escapeXml(
      input.tomador.xNome.trim()
    )}</xNome>${tomaEmailTag}</toma>`;
  }

  const cTribMunTag = input.servico.cTribMun
    ? `<cTribMun>${escapeXml(input.servico.cTribMun.trim())}</cTribMun>`
    : '';
  const cNbsTag = input.servico.cNBS
    ? `<cNBS>${escapeXml(input.servico.cNBS.trim())}</cNBS>`
    : '';

  const vServ = input.valores.vServ.toFixed(2);
  const vDescBlock =
    (input.valores.vDescIncond ?? 0) > 0
      ? `<vDescCondIncond><vDescIncond>${(input.valores.vDescIncond ?? 0).toFixed(2)}</vDescIncond></vDescCondIncond>`
      : '';

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<DPS xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.02">`,
    `<infDPS Id="${idDps}">`,
    `<tpAmb>${input.tpAmb}</tpAmb>`,
    `<dhEmi>${escapeXml(input.dhEmi)}</dhEmi>`,
    `<verAplic>${escapeXml(input.verAplic)}</verAplic>`,
    `<serie>${onlyDigits(input.serie || '1').padStart(5, '0').slice(-5)}</serie>`,
    `<nDPS>${Math.max(1, Math.floor(input.nDPS))}</nDPS>`,
    `<dCompet>${escapeXml(input.dCompet)}</dCompet>`,
    `<tpEmit>1</tpEmit>`,
    `<finNFSe>0</finNFSe>`,
    `<cLocEmi>${onlyDigits(input.cLocEmi).padStart(7, '0').slice(0, 7)}</cLocEmi>`,
    substBlock,
    `<prest>${prestTag}${imTag}<xNome>${escapeXml(
      input.prestador.xNome.trim()
    )}</xNome><regTrib><opSimpNac>${input.prestador.opSimpNac}</opSimpNac>${regEspTag}</regTrib></prest>`,
    tomaBlock,
    `<indDest>0</indDest>`,
    `<serv><locPrest><cLocPrestacao>${onlyDigits(input.servico.cLocPrestacao)
      .padStart(7, '0')
      .slice(0, 7)}</cLocPrestacao></locPrest><cServ><cTribNac>${onlyDigits(
      input.servico.cTribNac
    )
      .padStart(6, '0')
      .slice(0, 6)}</cTribNac>${cTribMunTag}${cNbsTag}<xDescServ>${escapeXml(
      input.servico.xDescServ.trim()
    )}</xDescServ></cServ></serv>`,
    `<valores><vServPrest><vServ>${vServ}</vServ></vServPrest>${vDescBlock}</valores>`,
    `</infDPS>`,
    `</DPS>`,
  ]
    .filter(Boolean)
    .join('');
}
