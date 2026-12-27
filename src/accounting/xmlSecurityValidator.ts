export interface XmlSecurityValidationResult {
  safe: boolean;
  errors: string[];
}

export interface ParsedImportedNfseXml {
  safe: boolean;
  errors: string[];
  idDps?: string;
  numeroNfse?: string;
  chaveAcesso?: string;
  competencia?: string;
  municipioIbge?: string;
  prestadorCpfCnpj?: string;
  prestadorNome?: string;
  tomadorCpfCnpj?: string;
  tomadorNome?: string;
  ctribNac?: string;
  descricaoServico?: string;
  valorServicos?: number;
}

const MAX_XML_BYTES = 2 * 1024 * 1024;

export function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function validateXmlSecurity(rawXml: string): XmlSecurityValidationResult {
  const errors: string[] = [];
  if (typeof rawXml !== 'string' || rawXml.trim().length === 0) {
    return { safe: false, errors: ['Conteúdo XML vazio ou inválido.'] };
  }
  if (rawXml.length > MAX_XML_BYTES) {
    errors.push('Arquivo XML excede o limite seguro de 2 MB.');
  }
  if (rawXml.includes('\u0000')) {
    errors.push('XML contém byte nulo proibido.');
  }
  if (/<!DOCTYPE\b/i.test(rawXml)) {
    errors.push('Declaração <!DOCTYPE> bloqueada por política anti-XXE.');
  }
  if (/<!ENTITY\b/i.test(rawXml)) {
    errors.push('Declaração <!ENTITY> bloqueada por política anti-XXE.');
  }
  if (/<!ELEMENT\b|<!ATTLIST\b|<!NOTATION\b/i.test(rawXml)) {
    errors.push('Declarações DTD bloqueadas por política anti-XXE.');
  }
  if (/\b(?:SYSTEM|PUBLIC)\s+["'][^"']+["']/i.test(rawXml)) {
    errors.push('Referência externa DTD (SYSTEM/PUBLIC) bloqueada.');
  }
  if (/<script\b|javascript:/i.test(rawXml)) {
    errors.push('Conteúdo executável embutido bloqueado no XML.');
  }
  return {
    safe: errors.length === 0,
    errors,
  };
}

function extractTagText(xml: string, tagName: string): string | undefined {
  const regex = new RegExp(`<(?:[a-zA-Z0-9_]+:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_]+:)?${tagName}>`, 'i');
  const match = regex.exec(xml);
  return match?.[1]?.trim() || undefined;
}

function extractSection(xml: string, sectionTag: string): string {
  const regex = new RegExp(`<(?:[a-zA-Z0-9_]+:)?${sectionTag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_]+:)?${sectionTag}>`, 'i');
  return regex.exec(xml)?.[1] ?? '';
}

export function parseImportedNfseXml(rawXml: string): ParsedImportedNfseXml {
  const sec = validateXmlSecurity(rawXml);
  if (!sec.safe) {
    return { safe: false, errors: sec.errors };
  }

  const infNfseIdMatch = /<infNFSe[^>]*\bId=["']([^"']+)["']/i.exec(rawXml);
  const infDpsIdMatch = /<infDPS[^>]*\bId=["']([^"']+)["']/i.exec(rawXml);

  const prestSection = extractSection(rawXml, 'prest') || extractSection(rawXml, 'emit');
  const tomaSection = extractSection(rawXml, 'toma');

  const prestadorCpfCnpj =
    extractTagText(prestSection, 'CNPJ') ||
    extractTagText(prestSection, 'CPF') ||
    extractTagText(rawXml, 'CNPJ') ||
    extractTagText(rawXml, 'CPF');

  const tomadorCpfCnpj =
    extractTagText(tomaSection, 'CNPJ') ||
    extractTagText(tomaSection, 'CPF');

  const vServRaw =
    extractTagText(rawXml, 'vServ') ||
    extractTagText(rawXml, 'vLiq') ||
    extractTagText(rawXml, 'ValorServicos');

  const valorServicos = vServRaw ? Number(vServRaw.replace(',', '.')) : undefined;
  const numeroNfse = extractTagText(rawXml, 'nNFSe') || extractTagText(rawXml, 'Numero');
  const chaveAcesso =
    infNfseIdMatch?.[1]?.replace(/^NFS/, '') ||
    extractTagText(rawXml, 'chNFSe');

  const parsed: ParsedImportedNfseXml = {
    safe: true,
    errors: [],
    idDps: infDpsIdMatch?.[1],
    numeroNfse,
    chaveAcesso,
    competencia: extractTagText(rawXml, 'dCompet'),
    municipioIbge: extractTagText(rawXml, 'cLocEmi') || extractTagText(rawXml, 'cLocPrestacao'),
    prestadorCpfCnpj: prestadorCpfCnpj?.replace(/\D/g, ''),
    prestadorNome: extractTagText(prestSection, 'xNome') || 'Prestador Importado',
    tomadorCpfCnpj: tomadorCpfCnpj?.replace(/\D/g, ''),
    tomadorNome: extractTagText(tomaSection, 'xNome') || 'Tomador não identificado',
    ctribNac: extractTagText(rawXml, 'cTribNac') || '080201',
    descricaoServico:
      extractTagText(rawXml, 'xDescServ') || 'Serviço importado via XML Padrão Nacional',
    valorServicos: Number.isFinite(valorServicos) && (valorServicos ?? 0) > 0 ? valorServicos : undefined,
  };

  if (!parsed.valorServicos) {
    return {
      safe: false,
      errors: ['XML não possui valor de serviço válido (<vServ> / <vLiq>).'],
    };
  }

  return parsed;
}
