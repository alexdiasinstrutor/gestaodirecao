import jsPdfPkg from 'jspdf';
import { InstructorNfseRecord, SystemNfseRecord } from './types';

const JsPdfCtor =
  (jsPdfPkg as unknown as { jsPDF?: typeof jsPdfPkg }).jsPDF ?? jsPdfPkg;

function formatCurrencyBrl(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
}

export type DanfsePrintableRecord =
  | { kind: 'INSTRUCTOR'; record: InstructorNfseRecord }
  | { kind: 'SYSTEM'; record: SystemNfseRecord };

export function generateDanfsePdf(item: DanfsePrintableRecord): jsPdfPkg {
  const doc = new JsPdfCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const r = item.record;
  const isMock = r.origemEmissao === 'MOCK_LOCAL' || r.ambiente === 'MOCK_LOCAL';

  doc.setFillColor(15, 23, 42);
  doc.rect(10, 10, 190, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('DANFSe — DOCUMENTO AUXILIAR DA NFS-e PADRÃO NACIONAL', 15, 20);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(
    item.kind === 'INSTRUCTOR'
      ? 'Emissão Instrutor -> Aluno (emissao_nf_instrutor)'
      : 'Emissão Sistema Gestão AD -> Contratante (emissao_nf_sistema)',
    15,
    27
  );

  if (isMock) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(217, 119, 6);
    doc.rect(10, 35, 190, 10, 'FD');
    doc.setTextColor(146, 64, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(
      'SIMULAÇÃO LOCAL (MOCK_LOCAL) — SEM VALOR FISCAL ATÉ HOMOLOGAÇÃO E CREDENCIAMENTO SEFIN',
      105,
      41.5,
      { align: 'center' }
    );
  }

  let y = isMock ? 52 : 40;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Número NFS-e: ${r.numeroNfse || 'RASCUNHO'}   |   Status: ${r.status}`, 10, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`ID DPS (45 chars): ${r.idDps}`, 10, y);
  y += 5;
  doc.text(`Chave de Acesso: ${r.chaveAcesso || 'Não gerada'}`, 10, y);
  y += 5;
  doc.text(`Competência: ${r.competencia}   |   Município: ${r.municipioNome}/${r.uf} (IBGE ${r.municipioIbge})`, 10, y);

  y += 9;
  doc.setDrawColor(203, 213, 225);
  doc.line(10, y, 200, y);
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PRESTADOR DE SERVIÇOS', 10, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const prestadorDoc =
    item.kind === 'INSTRUCTOR' ? item.record.prestadorCpfCnpj : item.record.prestadorCnpj;
  doc.text(`Nome/Razão Social: ${r.prestadorNome}`, 10, y);
  y += 5;
  doc.text(`CPF/CNPJ: ${prestadorDoc}`, 10, y);

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('TOMADOR DE SERVIÇOS', 10, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Nome/Razão Social: ${r.tomadorNome}`, 10, y);
  y += 5;
  doc.text(`CPF/CNPJ: ${r.tomadorCpfCnpj || 'Não informado'}   |   E-mail: ${r.tomadorEmail || '—'}`, 10, y);

  y += 8;
  doc.line(10, y, 200, y);
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`DISCRIMINAÇÃO DOS SERVIÇOS (cTribNac ${r.ctribNac})`, 10, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const lines = doc.splitTextToSize(r.descricaoServico, 188);
  doc.text(lines, 10, y);
  y += Math.max(12, lines.length * 4.8) + 4;

  doc.line(10, y, 200, y);
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Valor dos Serviços: ${formatCurrencyBrl(r.valorServicos)}`, 10, y);
  doc.text(`Desconto: ${formatCurrencyBrl(r.valorDesconto)}`, 85, y);
  doc.text(`ISS (${r.aliquotaIss.toFixed(2)}%): ${formatCurrencyBrl(r.valorIss)}`, 145, y);
  y += 7;
  doc.setFontSize(11);
  doc.text(`Valor Líquido da NFS-e: ${formatCurrencyBrl(r.valorLiquido)}`, 10, y);

  if (r.hashSha256) {
    y += 10;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`SHA-256 XML: ${r.hashSha256}`, 10, y);
  }

  return doc;
}
