export type FiscalEnvironment = 'MOCK_LOCAL' | 'HOMOLOGACAO_SEFIN' | 'PRODUCAO_SEFIN';
export type FiscalPersonType = 'PF' | 'PJ';
export type FiscalTaxRegime = 'AUTONOMO_PF' | 'MEI' | 'SIMPLES_NACIONAL' | 'LUCRO_PRESUMIDO';
export type FiscalPfEligibility = 'VERIFICAR' | 'HABILITADO' | 'NAO_HABILITADO';
export type FiscalEcacProxyStatus = 'NAO_OUTORGADA' | 'PENDENTE_VALIDACAO' | 'ATIVA' | 'EXPIRADA' | 'REVOGADA';
export type FiscalDocStatus =
  | 'RASCUNHO'
  | 'SIMULADA'
  | 'PENDENTE_VALIDACAO'
  | 'VALIDADA_XSD'
  | 'TRANSMITIDA'
  | 'AUTORIZADA'
  | 'REJEITADA'
  | 'CANCELADA'
  | 'SUBSTITUIDA';
export type FiscalEmissionOrigin = 'MOCK_LOCAL' | 'PROVEDOR_SEFIN' | 'IMPORTADA_XML';

export interface FiscalProfile {
  id: string;
  organizationId: string;
  userId: string;
  tipoPessoa: FiscalPersonType;
  cpfCnpj: string;
  razaoSocial: string;
  inscricaoMunicipal?: string;
  regimeTributario: FiscalTaxRegime;
  cnaePrincipal: string;
  ctribNacPadrao: string;
  municipioIbge: string;
  municipioNome: string;
  uf: string;
  municipioEmissorNacional: boolean;
  habilitacaoIndividualPf: FiscalPfEligibility;
  procuracaoEcacStatus: FiscalEcacProxyStatus;
  procuracaoValidade?: string;
  serieDps: string;
  ultimoNDps: number;
  ambienteEmissao: FiscalEnvironment;
  credencialEcacRef?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InstructorNfseRecord {
  id: string;
  organizationId: string;
  instructorUserId: string;
  studentId?: string;
  paymentRecordId?: string;
  origemEmissao: FiscalEmissionOrigin;
  ambiente: FiscalEnvironment;
  status: FiscalDocStatus;
  idDps: string;
  serieDps: string;
  numeroDps: number;
  numeroNfse?: string;
  chaveAcesso?: string;
  codigoVerificacao?: string;
  dataEmissao: string;
  competencia: string; // YYYY-MM-DD
  municipioIbge: string;
  municipioNome: string;
  uf: string;
  prestadorCpfCnpj: string;
  prestadorNome: string;
  tomadorCpfCnpj?: string;
  tomadorNome: string;
  tomadorEmail?: string;
  ctribNac: string;
  descricaoServico: string;
  valorServicos: number;
  valorDesconto: number;
  valorIss: number;
  valorLiquido: number;
  aliquotaIss: number;
  liberarParaAluno: boolean;
  motivoRejeicaoOuCancelamento?: string;
  chaveSubstituida?: string;
  xmlDpsPreview?: string;
  xmlNfseAutorizada?: string;
  hashSha256?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SystemNfseRecord {
  id: string;
  targetOrganizationId: string;
  targetUserId?: string;
  issuedByUserId: string;
  planoOuModulo: string;
  referenciaCobranca?: string;
  origemEmissao: FiscalEmissionOrigin;
  ambiente: FiscalEnvironment;
  status: FiscalDocStatus;
  idDps: string;
  serieDps: string;
  numeroDps: number;
  numeroNfse?: string;
  chaveAcesso?: string;
  codigoVerificacao?: string;
  dataEmissao: string;
  competencia: string; // YYYY-MM-DD
  municipioIbge: string;
  municipioNome: string;
  uf: string;
  prestadorCnpj: string;
  prestadorNome: string;
  tomadorCpfCnpj: string;
  tomadorNome: string;
  tomadorEmail?: string;
  ctribNac: string;
  descricaoServico: string;
  valorServicos: number;
  valorDesconto: number;
  valorIss: number;
  valorLiquido: number;
  aliquotaIss: number;
  motivoRejeicaoOuCancelamento?: string;
  chaveSubstituida?: string;
  xmlDpsPreview?: string;
  xmlNfseAutorizada?: string;
  hashSha256?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FiscalAuditEntry {
  id: string;
  organizationId: string;
  actorUserId: string;
  actorRole: string;
  tabelaOrigem: 'fiscal_perfis_instrutor' | 'emissao_nf_instrutor' | 'emissao_nf_sistema';
  registroId: string;
  acao: string;
  detalhesResumo: string;
  createdAt: string;
}

export interface MunicipalCatalogEntry {
  ibge: string;
  uf: string;
  nome: string;
  fonte: string;
  regiao: string;
  status: string;
  ambNac: boolean;
  emiNac: boolean;
  man: boolean;
  ativo: boolean;
  situacao: string;
  habPf: FiscalPfEligibility;
  snapshot: string;
}

export interface MunicipalUfSummary {
  uf: string;
  total: number;
  emissorNacionalSim: number;
  emissorMunicipalAtivo: number;
  convenioInativo: number;
}

export interface MunicipalAliasEntry {
  uf: string;
  ibge: string;
  nome: string;
  fonte: string;
}

export interface MunicipalCatalogData {
  snapshot: string;
  total: number;
  resumoPorUf: MunicipalUfSummary[];
  aliases: MunicipalAliasEntry[];
  municipios: MunicipalCatalogEntry[];
}

export interface DpsInput {
  tpAmb: '1' | '2';
  dhEmi: string;
  verAplic: string;
  serie: string;
  nDPS: number;
  dCompet: string; // YYYY-MM-DD
  cLocEmi: string; // 7-digit IBGE
  prestador: {
    cpfCnpj: string;
    xNome: string;
    inscricaoMunicipal?: string;
    opSimpNac: '1' | '2' | '3'; // 1-Não optante, 2-MEI, 3-ME/EPP Simples
    regEspTrib?: string;
  };
  tomador?: {
    cpfCnpj?: string;
    xNome: string;
    email?: string;
  };
  servico: {
    cLocPrestacao: string;
    cTribNac: string; // 6 digits
    cTribMun?: string;
    cNBS?: string;
    xDescServ: string;
  };
  valores: {
    vServ: number;
    vDescIncond?: number;
  };
  substituicao?: {
    chSubstda: string;
    cMotivo: '01' | '02' | '03' | '99';
    xMotivo: string;
  };
}

export interface DpsValidationResult {
  valid: boolean;
  idDps: string;
  errors: string[];
  warnings: string[];
  xml?: string;
}

export interface EmissionProviderResult {
  ok: boolean;
  origem: FiscalEmissionOrigin;
  ambiente: FiscalEnvironment;
  status: FiscalDocStatus;
  numeroNfse?: string;
  chaveAcesso?: string;
  codigoVerificacao?: string;
  xmlNfseAutorizada?: string;
  hashSha256?: string;
  message: string;
}

export interface ReadOnlyStudentItem {
  id: string;
  organizationId: string;
  nome: string;
  cpf?: string;
  email?: string;
  telefone?: string;
  status?: string;
}

export interface ReadOnlyPaymentItem {
  id: string;
  organizationId: string;
  studentId?: string;
  studentName?: string;
  studentCpf?: string;
  studentEmail?: string;
  amount: number;
  paidAt: string;
  description: string;
  paymentMethod?: string;
}

export interface ReadOnlyOrgItem {
  id: string;
  nome: string;
  cnpj?: string;
  cpf?: string;
  email?: string;
  cidade?: string;
  uf?: string;
  plano?: string;
  modulosCustomizados?: string[];
}

export interface DbReadSnapshot {
  students: ReadOnlyStudentItem[];
  payments: ReadOnlyPaymentItem[];
  organizations: ReadOnlyOrgItem[];
}
