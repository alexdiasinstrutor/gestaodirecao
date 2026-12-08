import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCurrencyBRL } from './validation';
import type { PartnerCommissionPayment, PartnerReferral } from './partnerCommissions';

export function buildPartnerCommissionReceiptPdf(
  payment: PartnerCommissionPayment,
  referrals: PartnerReferral[]
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Cabeçalho institucional escuro
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('GESTÃO AD (AUTO DIREÇÃO)', 14, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(125, 211, 252);
  doc.text('RECIBO DE PAGAMENTO DE COMISSÃO POR INDICAÇÃO DE INSTRUTORES', 14, 21);

  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Código de Autenticidade: ${payment.codigoAutenticidade}`, 14, 28);
  doc.text(`Mês Ref.: ${payment.mesReferencia}`, pageWidth - 14, 28, { align: 'right' });

  // Bloco de dados do Parceiro e do Pagamento
  let y = 42;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, pageWidth - 28, 34, 3, 3, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DADOS DO PARCEIRO BENEFICIÁRIO', 18, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Parceiro: ${payment.parceiroNome}`, 18, y + 14);
  doc.text(`E-mail: ${payment.parceiroEmail || 'Não informado'}`, 18, y + 20);
  doc.text(`Telefone: ${payment.parceiroTelefone || 'Não informado'}`, 18, y + 26);
  doc.text(`Chave PIX: ${payment.parceiroChavePix || 'Informada no pagamento'}`, 18, y + 31.5);

  const pagoEmStr = new Date(payment.pagoEm).toLocaleString('pt-BR');
  doc.setFont('helvetica', 'bold');
  doc.text('RESUMO FINANCEIRO', pageWidth / 2 + 6, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(`Data Pagamento: ${pagoEmStr}`, pageWidth / 2 + 6, y + 14);
  doc.text(`Forma: ${payment.formaPagamento}`, pageWidth / 2 + 6, y + 20);
  doc.text(`Indicados Quitados: ${payment.quantidadeIndicados}`, pageWidth / 2 + 6, y + 26);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(5, 150, 105);
  doc.text(
    `Total Pago (10%): ${formatCurrencyBRL(payment.valorTotalComissaoCentavos)}`,
    pageWidth / 2 + 6,
    y + 31.5
  );

  // Declaração de quitação
  y += 42;
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const decl = `Declaramos o pagamento da importância de ${formatCurrencyBRL(
    payment.valorTotalComissaoCentavos
  )}, referente à bonificação de 10% sobre a 1ª mensalidade confirmada de ${
    payment.quantidadeIndicados
  } instrutor(es) cadastrado(s) através do código de indicação do parceiro no mês ${
    payment.mesReferencia
  }, quitando integralmente a comissão devida sobre as indicações relacionadas abaixo (válida exclusivamente para o 1º mês de cada cadastro, sem acúmulo recorrente).`;
  const splitDecl = doc.splitTextToSize(decl, pageWidth - 28);
  doc.text(splitDecl, 14, y);
  y += splitDecl.length * 4.8 + 4;

  // Tabela detalhada dos instrutores indicados
  const tableRows = referrals.map((r, i) => [
    String(i + 1),
    r.instrutorNome,
    r.instrutorCidadeUf,
    r.instrutorCpfMascarado,
    r.planoContratado,
    formatCurrencyBRL(r.valorMensalidadeCentavos),
    formatCurrencyBRL(r.valorComissaoCentavos),
  ]);

  autoTable(doc, {
    startY: y,
    head: [['#', 'Instrutor Indicado', 'Cidade/UF', 'CPF', 'Plano', '1ª Mensal.', 'Comissão 10%']],
    body: tableRows,
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.2, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold', textColor: [5, 150, 105] },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY = ((doc as any).lastAutoTable?.finalY || y + 30) + 12;

  if (payment.observacao) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Observação: ${payment.observacao}`, 14, finalY);
  }

  // Bloco de assinaturas
  const sigY = Math.min(262, finalY + 18);
  doc.setDrawColor(148, 163, 184);
  doc.line(18, sigY, 92, sigY);
  doc.line(pageWidth - 92, sigY, pageWidth - 18, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Gestão AD · Departamento Contábil', 55, sigY + 5, { align: 'center' });
  doc.text(payment.parceiroNome, pageWidth - 55, sigY + 5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Responsável: ${payment.pagoPorNome}`, 55, sigY + 9.5, { align: 'center' });
  doc.text(`Recibo emitido eletronicamente · ${payment.codigoAutenticidade}`, pageWidth / 2, 286, {
    align: 'center',
  });

  return doc;
}

export function downloadPartnerCommissionReceiptPdf(
  payment: PartnerCommissionPayment,
  referrals: PartnerReferral[]
): void {
  const doc = buildPartnerCommissionReceiptPdf(payment, referrals);
  const safeName = payment.parceiroNome.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  doc.save(`Recibo_Comissao_${safeName}_${payment.mesReferencia}_${payment.codigoAutenticidade}.pdf`);
}
