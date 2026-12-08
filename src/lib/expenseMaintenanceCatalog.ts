import type { ExpenseCategory } from '../types';

export interface ExpenseMaintenanceItem {
  id: string;
  label: string;
  categoria: ExpenseCategory;
}

export const EXPENSE_OTHER_OPTION = 'OUTRO';

/**
 * Catálogo oficial com os 25 principais tipos de manutenção e despesas
 * de veículos de instrução prática (+ opção OUTRO para digitação manual).
 */
export const EXPENSE_MAINTENANCE_ITEMS: ExpenseMaintenanceItem[] = [
  { id: 'TROCA_OLEO', label: 'Troca de Óleo do Motor', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'ABASTECIMENTO', label: 'Abastecimento (Gasolina / Etanol / GNV / Diesel)', categoria: 'COMBUSTIVEL' },
  { id: 'TROCA_PNEU', label: 'Troca de Pneu', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'COMPRA_PNEU', label: 'Compra de Pneu(s) Novo(s)', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'TROCA_EMBREAGEM', label: 'Troca de Embreagem (Kit Embreagem / Platô / Disco)', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'PASTILHAS_FREIO', label: 'Troca de Pastilhas de Freio', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'DISCOS_FREIO', label: 'Troca de Discos / Tambores de Freio', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'FLUIDO_FREIO', label: 'Troca / Reposição de Fluido de Freio', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'ALINHAMENTO_BALANCEAMENTO', label: 'Alinhamento e Balanceamento', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'CORREIA_DENTADA', label: 'Troca de Correia Dentada / Correia de Acessórios', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'VELAS_CABOS', label: 'Troca de Velas e Cabos de Ignição', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'FILTROS_GERAIS', label: 'Troca de Filtros (Óleo, Ar, Combustível e Cabine)', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'BATERIA', label: 'Troca / Compra de Bateria Automotiva', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'AMORTECEDORES', label: 'Troca de Amortecedores e Molas', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'SUSPENSAO_BUCHAS', label: 'Reparo de Suspensão (Bandejas, Buchas, Pivôs e Terminais)', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'LIMPEZA_BICOS', label: 'Limpeza de Bicos Injetores e Corpo de Borboleta', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'ARREFECIMENTO_RADIADOR', label: 'Manutenção de Arrefecimento / Radiador / Aditivo', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'DUPLO_COMANDO', label: 'Manutenção / Regulagem de Duplo Comando (Pedais de Instrução)', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'CAMBIO_TRANSMISSAO', label: 'Manutenção de Câmbio / Transmissão e Trambulador', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'ELETRICA_LAMPADAS', label: 'Elétrica Automotiva (Lâmpadas, Setas, Fusíveis e Alternador)', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'AR_CONDICIONADO', label: 'Manutenção / Higienização / Carga de Gás do Ar-Condicionado', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'PALHETAS_LIMPADOR', label: 'Troca de Palhetas do Limpador de Para-brisa', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'LAVAGEM_HIGIENIZACAO', label: 'Lavagem e Higienização Completa do Veículo', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'BORRACHARIA_REPARO', label: 'Borracharia / Conserto / Rodízio de Pneus', categoria: 'MANUTENCAO_VEICULO' },
  { id: 'VISTORIA_DETRAN', label: 'Vistoria Veicular / Licenciamento / Taxas DETRAN', categoria: 'TAXAS_DETRAN' },
];

export const EXPENSE_CATEGORY_EXTRA_ITEMS: ExpenseMaintenanceItem[] = [
  // COMBUSTIVEL
  { id: 'COMB_GASOLINA', label: 'Abastecimento — Gasolina Comum / Aditivada', categoria: 'COMBUSTIVEL' },
  { id: 'COMB_ETANOL', label: 'Abastecimento — Etanol', categoria: 'COMBUSTIVEL' },
  { id: 'COMB_GNV', label: 'Abastecimento — GNV (Gás Natural)', categoria: 'COMBUSTIVEL' },
  { id: 'COMB_DIESEL', label: 'Abastecimento — Diesel', categoria: 'COMBUSTIVEL' },
  { id: 'COMB_ADITIVO', label: 'Aditivo de Combustível', categoria: 'COMBUSTIVEL' },

  // ALIMENTACAO
  { id: 'ALIM_GERAL', label: 'Alimentação Geral', categoria: 'ALIMENTACAO' },
  { id: 'ALIM_ALMOCO', label: 'Almoço', categoria: 'ALIMENTACAO' },
  { id: 'ALIM_LANCHE', label: 'Lanche', categoria: 'ALIMENTACAO' },
  { id: 'ALIM_AGUA', label: 'Compra de Água', categoria: 'ALIMENTACAO' },
  { id: 'ALIM_CAFE', label: 'Café', categoria: 'ALIMENTACAO' },
  { id: 'ALIM_JANTAR', label: 'Jantar / Refeição Noturna', categoria: 'ALIMENTACAO' },

  // TAXAS_DETRAN
  { id: 'TAX_IPVA', label: 'IPVA / Licenciamento Anual (CRLV)', categoria: 'TAXAS_DETRAN' },
  { id: 'TAX_CREDENCIAMENTO', label: 'Renovação de Credenciamento de Instrutor', categoria: 'TAXAS_DETRAN' },
  { id: 'TAX_EXAME_PISTA', label: 'Taxa de Exame Prático / Aluguel de Pista', categoria: 'TAXAS_DETRAN' },
  { id: 'TAX_MULTA', label: 'Multa de Trânsito / Recurso', categoria: 'TAXAS_DETRAN' },
  { id: 'TAX_DESPACHANTE', label: 'Despachante / Documentação Veicular', categoria: 'TAXAS_DETRAN' },

  // SEGURO
  { id: 'SEG_AUTO', label: 'Seguro Automotivo (Mensalidade / Parcela)', categoria: 'SEGURO' },
  { id: 'SEG_PROTECAO', label: 'Proteção Veicular / Cooperativa', categoria: 'SEGURO' },
  { id: 'SEG_FRANQUIA', label: 'Franquia de Sinistro', categoria: 'SEGURO' },
  { id: 'SEG_VIDA', label: 'Seguro de Vida / Acidentes Pessoais', categoria: 'SEGURO' },
  { id: 'SEG_RASTREADOR', label: 'Rastreador / Monitoramento Veicular', categoria: 'SEGURO' },

  // MARKETING
  { id: 'MKT_ANUNCIOS', label: 'Anúncios Online (Instagram / Facebook / Google)', categoria: 'MARKETING' },
  { id: 'MKT_IMPRESSOS', label: 'Cartão de Visita / Panfletos / Adesivagem do Carro', categoria: 'MARKETING' },
  { id: 'MKT_ARTES', label: 'Identidade Visual / Criação de Artes', categoria: 'MARKETING' },
  { id: 'MKT_DIVULGACAO', label: 'Impulsionamento / Divulgação Local', categoria: 'MARKETING' },

  // SISTEMAS_TELEFONIA
  { id: 'SIS_CELULAR', label: 'Plano de Celular / Dados Móveis (4G/5G)', categoria: 'SISTEMAS_TELEFONIA' },
  { id: 'SIS_INTERNET', label: 'Internet Banda Larga / Wi-Fi', categoria: 'SISTEMAS_TELEFONIA' },
  { id: 'SIS_GESTAOAD', label: 'Assinatura da Plataforma Gestão AD', categoria: 'SISTEMAS_TELEFONIA' },
  { id: 'SIS_APPS', label: 'Softwares / Aplicativos / Nuvem', categoria: 'SISTEMAS_TELEFONIA' },

  // OUTROS
  { id: 'OUT_ESTACIONAMENTO', label: 'Estacionamento / Pedágio', categoria: 'OUTROS' },
  { id: 'OUT_ESCRITORIO', label: 'Material de Escritório / Impressões', categoria: 'OUTROS' },
  { id: 'OUT_CONTADOR', label: 'Contador / Honorários Contábeis', categoria: 'OUTROS' },
  { id: 'OUT_UNIFORME', label: 'Uniforme / Acessórios de Trabalho', categoria: 'OUTROS' },
  { id: 'OUT_DIVERSA', label: 'Despesa Diversa / Eventual', categoria: 'OUTROS' },
];

export const ALL_EXPENSE_CATALOG_ITEMS: ExpenseMaintenanceItem[] = [
  ...EXPENSE_MAINTENANCE_ITEMS,
  ...EXPENSE_CATEGORY_EXTRA_ITEMS,
];

export function getExpenseItemsByCategory(categoria: ExpenseCategory): ExpenseMaintenanceItem[] {
  return ALL_EXPENSE_CATALOG_ITEMS.filter((item) => item.categoria === categoria);
}

export function findMaintenanceItemById(id: string): ExpenseMaintenanceItem | undefined {
  return ALL_EXPENSE_CATALOG_ITEMS.find((item) => item.id === id);
}
