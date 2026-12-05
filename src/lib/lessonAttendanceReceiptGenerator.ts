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
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;

  const primaryColor: [number, number, number] = [37, 99, 235];
  const darkColor: [number, number, number] = [15, 23, 42];
  const slateColor: [number, number, number] = [71, 85, 105];
  const lightBg: [number, number, number] = [248, 250, 252];

  const totalAulas = data.aulas.reduce((acc, item) => acc + (Number(item.quantidadeAulas) || 1), 0);
  const rowHeight = 8;
  const tableHeight = Math.max(16, (data.aulas.length + 1) * rowHeight + 4);
  const cardHeight = Math.min(255, 138 + tableHeight + (data.observacoes ? 14 : 0));

  let y = margin;

  // Moldura principal
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(...lightBg);
  doc.roundedRect(margin, y, contentWidth, cardHeight, 4, 4, 'FD');

  // Faixa superior
  doc.setFillColor(...primaryColor);
  doc.roundedRect(margin, y, contentWidth, 11, 4, 4, 'F');
  doc.rect(margin, y + 6, contentWidth, 5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('SISTEMA DE GESTÃO DE DIREÇÃO · COMPROVANTE DE AULA PRÁTICA', margin + 6, y + 7.2);
  doc.text(`Nº ${data.numeroComprovante}`, margin + contentWidth - 6, y + 7.2, { align: 'right' });

  y += 19;

  // Título e resumo de carga horária
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...darkColor);
  doc.text('COMPROVANTE / DECLARAÇÃO DE AULA', margin + 6, y);

  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(margin + contentWidth - 44, y - 6, 38, 9, 2, 2, 'FD');
  doc.setFontSize(9);
  doc.setTextColor(5, 150, 105);
  doc.text(`${totalAulas} ${totalAulas === 1 ? 'AULA' : 'AULAS'}`, margin + contentWidth - 25, y - 0.3, { align: 'center' });

  y += 8;

  // Texto formal da declaração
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
  doc.setFontSize(9.5);
  doc.setTextColor(...darkColor);
  const splitDecl = doc.splitTextToSize(declarationText, contentWidth - 12);
  doc.text(splitDecl, margin + 6, y);
  y += splitDecl.length * 4.6 + 4;

  // Tabela de aulas
  const colX = {
    data: margin + 6,
    horario: margin + 32,
    qtd: margin + 66,
    veiculo: margin + 84,
    topico: margin + 132,
  };

  doc.setFillColor(226, 232, 240);
  doc.rect(margin + 5, y, contentWidth - 10, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...darkColor);
  doc.text('DATA', colX.data, y + 5);
  doc.text('HORÁRIO', colX.horario, y + 5);
  doc.text('QTD', colX.qtd, y + 5);
  doc.text('VEÍCULO', colX.veiculo, y + 5);
  doc.text('CONTEÚDO', colX.topico, y + 5);
  y += 7.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  data.aulas.forEach((item, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(241, 245, 249);
      doc.rect(margin + 5, y, contentWidth - 10, rowHeight, 'F');
    }
    doc.setTextColor(...darkColor);
    doc.text(formatDateBR(item.data), colX.data, y + 5.2);
    doc.text(`${item.horaInicio} às ${item.horaFim}`, colX.horario, y + 5.2);
    doc.text(String(item.quantidadeAulas || 1), colX.qtd + 2, y + 5.2);
    doc.text((item.veiculoDescricao || 'Veículo de instrução').slice(0, 26), colX.veiculo, y + 5.2);
    doc.setTextColor(...slateColor);
    doc.text((item.topico || 'Direção prática').slice(0, 22), colX.topico, y + 5.2);
    y += rowHeight;
  });

  y += 5;

  if (data.observacoes?.trim()) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(...slateColor);
    const obsLines = doc.splitTextToSize(`Obs.: ${data.observacoes.trim()}`, contentWidth - 12);
    doc.text(obsLines, margin + 6, y);
    y += obsLines.length * 4.2 + 4;
  }

  // Local e Data
  const cidadeUf = [data.instrutor.cidade, data.instrutor.estado].filter(Boolean).join('/');
  const localData = `${cidadeUf ? `${cidadeUf}, ` : ''}${formatLongDatePTBR(data.dataEmissao)}`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...darkColor);
  doc.text(localData, margin + contentWidth / 2, y + 3, { align: 'center' });
  y += 10;

  // Assinatura Digital do Instrutor
  const sigCenterX = margin + contentWidth / 2;
  if (data.instrutor.assinaturaUrl) {
    try {
      const cfg = data.instrutor.assinaturaConfig || { scale: 100, offsetX: 0, offsetY: 0 };
      const sigW = (38 * (cfg.scale || 100)) / 100;
      const sigH = (14 * (cfg.scale || 100)) / 100;
      const offX = ((cfg.offsetX || 0) * 0.25);
      const offY = ((cfg.offsetY || 0) * 0.25);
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

  const lineY = y + 16;
  doc.setDrawColor(100, 116, 139);
  doc.line(sigCenterX - 42, lineY, sigCenterX + 42, lineY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...darkColor);
  doc.text(data.instrutor.nome, sigCenterX, lineY + 4.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...slateColor);
  doc.text(
    `${cadastroText}${data.instrutor.telefone ? ` · Tel: ${data.instrutor.telefone}` : ''}`,
    sigCenterX,
    lineY + 8.5,
    { align: 'center' }
  );

  // Rodapé com Código de Validação
  const footerY = margin + cardHeight - 9;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin + 6, footerY - 3, margin + contentWidth - 6, footerY - 3);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...primaryColor);
  doc.text(`CÓDIGO DE VALIDAÇÃO: ${data.codigoValidacao}`, margin + 6, footerY + 1.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...slateColor);
  doc.text(`Emitido em ${formatDateBR(data.dataEmissao)}`, margin + contentWidth - 6, footerY + 1.5, { align: 'right' });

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
