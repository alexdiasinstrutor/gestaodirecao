import { jsPDF } from 'jspdf';
import { formatDateBR } from './validation';
import type { SignatureConfig } from '../types';

export interface LessonAttendanceItem {
  id: string;
  data: string; // YYYY-MM-DD
  horaInicio: string; // HH:MM
  horaFim: string; // HH:MM
  quantidadeAulas: number;
  veiculoDescricao: string;
  topico?: string;
}

export interface LessonAttendanceReceiptData {
  numeroComprovante: string;
  codigoValidacao: string;
  dataEmissao: string; // YYYY-MM-DD
  aluno: {
    id?: string;
    nome: string;
    cpfMascarado: string;
    telefone: string;
    categoriaCnh: string;
  };
  instrutor: {
    nome: string;
    registroDetran?: string;
    documento?: string;
    organizacaoNome?: string;
    telefone?: string;
    cidade?: string;
    estado?: string;
    assinaturaUrl?: string;
    assinaturaConfig?: SignatureConfig;
  };
  aulas: LessonAttendanceItem[];
  observacoes?: string;
}

export function generateValidationCode(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `AUT-AULA-${hex.slice(0, 6)}-${suffix}`;
}

export function formatLongDatePTBR(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return formatDateBR(isoDate);
  const months = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
  ];
  const year = parts[0];
  const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  const day = Number(parts[2]);
  return `${day} de ${months[monthIdx]} de ${year}`;
}

export function generateLessonAttendancePdf(data: LessonAttendanceReceiptData): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const primaryColor: [number, number, number] = [37, 99, 235];
  const darkColor: [number, number, number] = [15, 23, 42];
  const slateColor: [number, number, number] = [71, 85, 105];
  const lightBg: [number, number, number] = [248, 250, 252];

  const totalAulas = data.aulas.reduce((acc, item) => acc + (Number(item.quantidadeAulas) || 1), 0);

  // Texto formal da declaração (pré-calculado para dimensionar a moldura com precisão)
  const cadastroText = data.instrutor.registroDetran
    ? `Registro DETRAN nº ${data.instrutor.registroDetran}`
    : data.instrutor.documento
      ? `Cadastro ${data.instrutor.documento}`
      : 'Instrutor Credenciado';

  const declarationText =
    `Declaro, para os devidos fins de comprovação de presença e comparecimento, que o(a) aluno(a) ` +
    `${data.aluno.nome} (CPF ${data.aluno.cpfMascarado || '***.***.***-**'}, Categoria CNH ${data.aluno.categoriaCnh}) ` +
    `realizou aula(s) prática(s) de direção veicular sob orientação do instrutor ${data.instrutor.nome} ` +
    `(${cadastroText}${data.instrutor.organizacaoNome ? ` · ${data.instrutor.organizacaoNome}` : ''}), ` +
    `conforme datas, horários e veículos discriminados abaixo:`;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  const splitDecl = doc.splitTextToSize(declarationText, contentWidth - 14);
  const declHeight = splitDecl.length * 6.4;

  const headerRowHeight = 9.5;
  const rowHeight = 10;
  const tableHeight = headerRowHeight + Math.max(1, data.aulas.length) * rowHeight;

  let obsLines: string[] = [];
  let obsHeight = 0;
  if (data.observacoes?.trim()) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(11);
    obsLines = doc.splitTextToSize(`Obs.: ${data.observacoes.trim()}`, contentWidth - 14);
    obsHeight = obsLines.length * 5.6 + 6;
  }

  // Altura total exata da moldura: topo + título + declaração + tabela + obs + data/assinatura + rodapé
  const estimatedHeight = 13 + 18 + declHeight + 8 + tableHeight + 8 + obsHeight + 62 + 16;
  const cardHeight = Math.min(pageHeight - margin * 2, Math.max(185, estimatedHeight));

  let y = margin;

  // Moldura principal
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(...lightBg);
  doc.roundedRect(margin, y, contentWidth, cardHeight, 4, 4, 'FD');

  // Faixa superior
  doc.setFillColor(...primaryColor);
  doc.roundedRect(margin, y, contentWidth, 13, 4, 4, 'F');
  doc.rect(margin, y + 7, contentWidth, 6, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text('SISTEMA DE GESTÃO DE DIREÇÃO · COMPROVANTE DE AULA PRÁTICA', margin + 7, y + 8.5);
  doc.text(`Nº ${data.numeroComprovante}`, margin + contentWidth - 7, y + 8.5, { align: 'right' });

  y += 23;

  // Título e resumo de carga horária
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16.5);
  doc.setTextColor(...darkColor);
  doc.text('COMPROVANTE / DECLARAÇÃO DE AULA', margin + 7, y);

  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(margin + contentWidth - 47, y - 7.5, 40, 11, 2.5, 2.5, 'FD');
  doc.setFontSize(11);
  doc.setTextColor(5, 150, 105);
  doc.text(`${totalAulas} ${totalAulas === 1 ? 'AULA' : 'AULAS'}`, margin + contentWidth - 27, y - 0.5, { align: 'center' });

  y += 10;

  // Declaração principal (fonte 13pt)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(...darkColor);
  doc.text(splitDecl, margin + 7, y, { lineHeightFactor: 1.35 });
  y += declHeight + 7;

  // Tabela de aulas
  const colX = {
    data: margin + 8,
    horario: margin + 35,
    qtd: margin + 74,
    veiculo: margin + 89,
    topico: margin + 143,
  };

  doc.setFillColor(226, 232, 240);
  doc.rect(margin + 6, y, contentWidth - 12, headerRowHeight, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...darkColor);
  doc.text('DATA', colX.data, y + 6.4);
  doc.text('HORÁRIO', colX.horario, y + 6.4);
  doc.text('QTD', colX.qtd, y + 6.4);
  doc.text('VEÍCULO', colX.veiculo, y + 6.4);
  doc.text('CONTEÚDO', colX.topico, y + 6.4);
  y += headerRowHeight;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  data.aulas.forEach((item, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(241, 245, 249);
      doc.rect(margin + 6, y, contentWidth - 12, rowHeight, 'F');
    }
    doc.setTextColor(...darkColor);
    doc.text(formatDateBR(item.data), colX.data, y + 6.6);
    doc.text(`${item.horaInicio} às ${item.horaFim}`, colX.horario, y + 6.6);
    doc.text(String(item.quantidadeAulas || 1), colX.qtd + 2.5, y + 6.6);
    doc.text((item.veiculoDescricao || 'Veículo de instrução').slice(0, 26), colX.veiculo, y + 6.6);
    doc.setTextColor(...slateColor);
    doc.text((item.topico || 'Direção prática').slice(0, 19), colX.topico, y + 6.6);
    y += rowHeight;
  });

  y += 7;

  if (obsLines.length > 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(11);
    doc.setTextColor(...slateColor);
    doc.text(obsLines, margin + 7, y, { lineHeightFactor: 1.3 });
    y += obsHeight;
  }

  // Local e Data
  const cidadeUf = [data.instrutor.cidade, data.instrutor.estado].filter(Boolean).join('/');
  const localData = `${cidadeUf ? `${cidadeUf}, ` : ''}${formatLongDatePTBR(data.dataEmissao)}`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(...darkColor);
  doc.text(localData, margin + contentWidth / 2, y + 4, { align: 'center' });
  y += 12;

  // Assinatura Digital do Instrutor
  const sigCenterX = margin + contentWidth / 2;
  if (data.instrutor.assinaturaUrl) {
    try {
      const cfg = data.instrutor.assinaturaConfig || { scale: 100, offsetX: 0, offsetY: 0 };
      const sigW = (48 * (cfg.scale || 100)) / 100;
      const sigH = (18 * (cfg.scale || 100)) / 100;
      const offX = ((cfg.offsetX || 0) * 0.28);
      const offY = ((cfg.offsetY || 0) * 0.28);
      const fmt = data.instrutor.assinaturaUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(
        data.instrutor.assinaturaUrl,
        fmt,
        sigCenterX - sigW / 2 + offX,
        y + offY,
        sigW,
        sigH
      );
    } catch {
      // ignora erro de imagem inválida
    }
  }

  const lineY = y + 20;
  doc.setDrawColor(100, 116, 139);
  doc.line(sigCenterX - 48, lineY, sigCenterX + 48, lineY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...darkColor);
  doc.text(data.instrutor.nome, sigCenterX, lineY + 6, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...slateColor);
  doc.text(
    `${cadastroText}${data.instrutor.telefone ? ` · Tel: ${data.instrutor.telefone}` : ''}`,
    sigCenterX,
    lineY + 11,
    { align: 'center' }
  );

  // Rodapé com Código de Validação
  const footerY = margin + cardHeight - 10;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin + 7, footerY - 4, margin + contentWidth - 7, footerY - 4);
  doc.setFont('courier', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...primaryColor);
  doc.text(`CÓDIGO DE VALIDAÇÃO: ${data.codigoValidacao}`, margin + 7, footerY + 2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...slateColor);
  doc.text(`Emitido em ${formatDateBR(data.dataEmissao)}`, margin + contentWidth - 7, footerY + 2, { align: 'right' });

  return doc;
}

export function downloadLessonAttendancePdf(data: LessonAttendanceReceiptData): void {
  const doc = generateLessonAttendancePdf(data);
  const safeName = (data.aluno.nome || 'aluno')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .toLowerCase();
  doc.save(`comprovante_aula_${safeName}_${data.dataEmissao}.pdf`);
}

export function buildLessonAttendanceWhatsAppMessage(data: LessonAttendanceReceiptData): string {
  const totalAulas = data.aulas.reduce((acc, item) => acc + (Number(item.quantidadeAulas) || 1), 0);
  const linhas = data.aulas
    .map(
      (a) =>
        `• *${formatDateBR(a.data)}* | ${a.horaInicio} às ${a.horaFim} (${a.quantidadeAulas} aula${a.quantidadeAulas > 1 ? 's' : ''}) — Veículo: ${a.veiculoDescricao}`
    )
    .join('\n');

  const cadastro = data.instrutor.registroDetran
    ? `Registro DETRAN: ${data.instrutor.registroDetran}`
    : data.instrutor.documento
      ? `Cadastro: ${data.instrutor.documento}`
      : 'Instrutor Credenciado';

  return (
    `*COMPROVANTE DE AULA PRÁTICA — GESTÃO AD*\n` +
    `Comprovante nº: ${data.numeroComprovante}\n\n` +
    `Aluno(a): *${data.aluno.nome}* (CNH ${data.aluno.categoriaCnh})\n` +
    `Instrutor: *${data.instrutor.nome}* (${cadastro})\n` +
    `Total comprovado: *${totalAulas} aula(s)*\n\n` +
    `*Aulas realizadas:*\n${linhas}\n\n` +
    `Data de emissão: ${formatDateBR(data.dataEmissao)}\n` +
    `Código de validação: *${data.codigoValidacao}*`
  );
}
