import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculatePartnerPointsSummary,
  confirmFirstMonthPaymentForReferral,
  getMonthlyPartnerSettlements,
  payPartnerCommissions,
  redeemAnnualFreeVoucher,
  registerPartnerReferral,
  setInstructorAsPartner,
} from '../src/lib/partnerCommissions.ts';
import { buildPartnerCommissionReceiptPdf } from '../src/lib/partnerCommissionReceiptPdf.ts';

function resetMemoryStorage() {
  const mem = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => mem.set(k, v),
    removeItem: (k: string) => mem.delete(k),
    clear: () => mem.clear(),
  };
}

let passed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  resetMemoryStorage();
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exit(1);
  }
}

await runTest('1. Ativação de Parceiro gera código exclusivo + bloqueia auto-indicação e CPF duplicado', async () => {
  const partner = await setInstructorAsPartner(
    {
      id: 'inst_alex',
      nome: 'AlexSandro Dias',
      email: 'alex@gestaoad.com',
      telefone: '31987969608',
      cidade: 'Betim',
      estado: 'MG',
      pixChave: 'alex@gestaoad.com',
    },
    true
  );

  assert.match(partner.codigoIndicacao, /^PARC-[A-Z]{2,4}-[A-Z0-9]{4}$/);

  // Auto-indicação deve ser bloqueada
  let selfBlocked = false;
  try {
    await registerPartnerReferral({
      codigoIndicacao: partner.codigoIndicacao,
      instrutorId: 'inst_alex',
      instrutorNome: 'AlexSandro Dias',
      instrutorCidadeUf: 'Betim/MG',
      instrutorCpf: '12345678909',
      instrutorTelefone: '31987969608',
      instrutorEmail: 'alex@gestaoad.com',
      planoContratado: 'AVANCADO',
      valorMensalidadeCentavos: 3990,
    });
  } catch {
    selfBlocked = true;
  }
  assert.equal(selfBlocked, true, 'Auto-indicação deve ser bloqueada');

  // Cadastro válido
  const ref = await registerPartnerReferral({
    codigoIndicacao: partner.codigoIndicacao,
    instrutorId: 'inst_novo_1',
    instrutorNome: 'Carlos Eduardo',
    instrutorCidadeUf: 'Contagem/MG',
    instrutorCpf: '52998224725',
    instrutorTelefone: '31991112222',
    instrutorEmail: 'carlos@instrutor.com',
    planoContratado: 'AVANCADO',
    valorMensalidadeCentavos: 3990,
  });
  assert.equal(ref.valorComissaoCentavos, 399); // 10% de R$ 39,90 = R$ 3,99
  assert.equal(ref.status, 'AGUARDANDO_1A_MENSALIDADE');

  // Mesmo CPF não pode gerar segunda indicação
  let dupCpfBlocked = false;
  try {
    await registerPartnerReferral({
      codigoIndicacao: partner.codigoIndicacao,
      instrutorId: 'inst_novo_2',
      instrutorNome: 'Carlos Duplicado',
      instrutorCidadeUf: 'Contagem/MG',
      instrutorCpf: '52998224725',
      instrutorTelefone: '31993334444',
      instrutorEmail: 'carlos2@instrutor.com',
      planoContratado: 'MASTER',
      valorMensalidadeCentavos: 5990,
    });
  } catch {
    dupCpfBlocked = true;
  }
  assert.equal(dupCpfBlocked, true, 'CPF duplicado não pode gerar comissão duas vezes');
});

await runTest('2. Trava anti-duplicidade de pagamento + bloqueio antes da 1ª mensalidade + Recibo PDF válido', async () => {
  const partner = await setInstructorAsPartner(
    {
      id: 'inst_parceiro_1',
      nome: 'Parceiro Oficial',
      email: 'parceiro@gestaoad.com',
      telefone: '31999990000',
      cidade: 'Belo Horizonte',
      estado: 'MG',
      pixChave: '31999990000',
    },
    true
  );

  const ref = await registerPartnerReferral({
    codigoIndicacao: partner.codigoIndicacao,
    instrutorId: 'inst_ind_1',
    instrutorNome: 'João Instrutor',
    instrutorCidadeUf: 'Betim/MG',
    instrutorCpf: '11144477735',
    instrutorTelefone: '31988887777',
    instrutorEmail: 'joao@inst.com',
    planoContratado: 'MASTER',
    valorMensalidadeCentavos: 5990,
    dataCadastroIso: '2026-12-05T12:00:00.000Z',
  });

  // Não pode pagar antes da 1ª mensalidade confirmada
  let paidTooEarly = false;
  try {
    await payPartnerCommissions({
      parceiroId: partner.id,
      mesReferencia: '2026-12',
      referralIds: [ref.id],
      formaPagamento: 'PIX',
      pagoPorNome: 'Admin Master',
    });
  } catch {
    paidTooEarly = true;
  }
  assert.equal(paidTooEarly, true, 'Pagamento antes da 1ª mensalidade deve ser bloqueado');

  // Confirma 1ª mensalidade -> libera comissão de R$ 5,99 (10% de 59,90)
  await confirmFirstMonthPaymentForReferral(ref.id, 'Admin Master');

  const settlements = getMonthlyPartnerSettlements('2026-12');
  assert.equal(settlements.length, 1);
  assert.equal(settlements[0].valorLiberadoCentavos, 599);

  // Primeiro pagamento -> sucesso + recibo PDF válido
  const { payment, paidReferrals } = await payPartnerCommissions({
    parceiroId: partner.id,
    mesReferencia: '2026-12',
    referralIds: [ref.id],
    formaPagamento: 'PIX',
    pagoPorNome: 'Admin Master',
  });
  assert.match(payment.codigoAutenticidade, /^AUT-COM-[A-Z0-9]{6}-\d{4}$/);
  assert.equal(payment.valorTotalComissaoCentavos, 599);

  const pdfDoc = buildPartnerCommissionReceiptPdf(payment, paidReferrals);
  const pdfOutput = pdfDoc.output('datauristring');
  assert.ok(pdfOutput.startsWith('data:application/pdf'), 'Recibo de comissão deve gerar PDF válido');

  // Tentativa de pagar novamente o mesmo indicado -> BLOQUEIO ANTI-DUPLICIDADE
  let doublePayBlocked = false;
  try {
    await payPartnerCommissions({
      parceiroId: partner.id,
      mesReferencia: '2026-12',
      referralIds: [ref.id],
      formaPagamento: 'PIX',
      pagoPorNome: 'Admin Master',
    });
  } catch {
    doublePayBlocked = true;
  }
  assert.equal(doublePayBlocked, true, 'Pagamento duplicado DEVE ser estritamente bloqueado');
});

await runTest('3. Meta mensal: 19 cadastros = 19.000 pts | 20 cadastros = 30.000 pts (+50% bônus)', async () => {
  const partner = await setInstructorAsPartner(
    { id: 'p_meta', nome: 'Parceiro Meta', email: 'meta@gestaoad.com' },
    true
  );

  for (let i = 1; i <= 19; i++) {
    const r = await registerPartnerReferral({
      codigoIndicacao: partner.codigoIndicacao,
      instrutorId: `ind_${i}`,
      instrutorNome: `Instrutor ${i}`,
      instrutorCidadeUf: 'BH/MG',
      instrutorCpf: `${String(10000000000 + i * 97)}`.slice(0, 11),
      instrutorTelefone: `3199000${String(i).padStart(4, '0')}`,
      instrutorEmail: `ind${i}@test.com`,
      planoContratado: 'BASICO',
      valorMensalidadeCentavos: 1990,
      dataCadastroIso: '2026-12-03T10:00:00.000Z',
    });
    await confirmFirstMonthPaymentForReferral(r.id, 'Master');
  }

  const at19 = calculatePartnerPointsSummary(partner.id, new Date('2026-12-10T10:00:00.000Z'));
  assert.equal(at19.saldoPontosDisponiveis, 19000);
  assert.equal(at19.mesAtualBreakdown.bonus50Aplicado, false);

  // 20º cadastro confirmado no mês dispara +50% (+10.000 pts -> total 30.000 pts!)
  const r20 = await registerPartnerReferral({
    codigoIndicacao: partner.codigoIndicacao,
    instrutorId: 'ind_20',
    instrutorNome: 'Instrutor 20',
    instrutorCidadeUf: 'BH/MG',
    instrutorCpf: '99988877766',
    instrutorTelefone: '31990000020',
    instrutorEmail: 'ind20@test.com',
    planoContratado: 'AVANCADO',
    valorMensalidadeCentavos: 3990,
    dataCadastroIso: '2026-12-05T10:00:00.000Z',
  });
  await confirmFirstMonthPaymentForReferral(r20.id, 'Master');

  const at20 = calculatePartnerPointsSummary(partner.id, new Date('2026-12-10T10:00:00.000Z'));
  assert.equal(at20.mesAtualBreakdown.bonus50Aplicado, true);
  assert.equal(at20.mesAtualBreakdown.pontosBonus, 10000);
  assert.equal(at20.saldoPontosDisponiveis, 30000);
});

await runTest('4. Resgate 50.000 pts mantém excedente (54k -> 4k) e bloqueia 2º cupom 100% ativo', async () => {
  const partner = await setInstructorAsPartner(
    { id: 'p_50k', nome: 'Parceiro Top', email: 'top@gestaoad.com' },
    true
  );

  // Mês 1: 20 cadastros = 30.000 pts; Mês 2: 16 cadastros? Não: 20 + 24?
  // 20 em 2026-11 (= 30.000 pts) + 16 em 2026-12 (= 16.000 pts) + 8 em 2027-01 (= 8.000 pts) = 54.000 pts!
  const batches: Array<{ mesIso: string; count: number }> = [
    { mesIso: '2026-11-10T10:00:00.000Z', count: 20 }, // 30.000 pts
    { mesIso: '2026-12-10T10:00:00.000Z', count: 16 }, // 16.000 pts
    { mesIso: '2027-01-10T10:00:00.000Z', count: 8 },  //  8.000 pts -> total 54.000 pts
  ];

  let seq = 1;
  for (const b of batches) {
    for (let i = 0; i < b.count; i++) {
      const r = await registerPartnerReferral({
        codigoIndicacao: partner.codigoIndicacao,
        instrutorId: `u_${seq}`,
        instrutorNome: `Instrutor ${seq}`,
        instrutorCidadeUf: 'BH/MG',
        instrutorCpf: `${String(20000000000 + seq * 13)}`.slice(0, 11),
        instrutorTelefone: `3198111${String(seq).padStart(4, '0')}`,
        instrutorEmail: `u${seq}@mail.com`,
        planoContratado: 'AVANCADO',
        valorMensalidadeCentavos: 3990,
        dataCadastroIso: b.mesIso,
      });
      await confirmFirstMonthPaymentForReferral(r.id, 'Master');
      seq += 1;
    }
  }

  const now = new Date('2027-01-15T10:00:00.000Z');
  const before = calculatePartnerPointsSummary(partner.id, now);
  assert.equal(before.saldoPontosDisponiveis, 54000);
  assert.equal(before.podeGerarVoucherAnual, true);

  const voucher = await redeemAnnualFreeVoucher(partner.id, now);
  assert.match(voucher.codigo, /^ANUAL100-[A-Z0-9]{6}$/);
  assert.equal(voucher.descontoPercentual, 100);
  assert.equal(voucher.duracaoMeses, 12);

  // Saldo deve manter os 4.000 pts excedentes, e bloqueia 2º cupom 100% ativo
  const after = calculatePartnerPointsSummary(partner.id, now);
  assert.equal(after.saldoPontosDisponiveis, 4000);
  assert.equal(after.possuiCupom100Ativo, true);
  assert.equal(after.podeGerarVoucherAnual, false);

  let secondVoucherBlocked = false;
  try {
    await redeemAnnualFreeVoucher(partner.id, now);
  } catch {
    secondVoucherBlocked = true;
  }
  assert.equal(secondVoucherBlocked, true, 'Segundo cupom de 100% enquanto um está ativo deve ser bloqueado');
});

await runTest('5. Expiração em 24 meses zera pontos e reinicia ciclo no primeiro cadastro após expiração', async () => {
  const partner = await setInstructorAsPartner(
    { id: 'p_exp', nome: 'Parceiro Ciclo', email: 'ciclo@gestaoad.com' },
    true
  );

  // 1º cadastro em 2024-01-10 -> ciclo expira em 2026-01-10
  const r1 = await registerPartnerReferral({
    codigoIndicacao: partner.codigoIndicacao,
    instrutorId: 'old_1',
    instrutorNome: 'Antigo 1',
    instrutorCidadeUf: 'BH/MG',
    instrutorCpf: '33344455566',
    instrutorTelefone: '31970001111',
    instrutorEmail: 'old1@mail.com',
    planoContratado: 'BASICO',
    valorMensalidadeCentavos: 1990,
    dataCadastroIso: '2024-01-10T10:00:00.000Z',
  });
  await confirmFirstMonthPaymentForReferral(r1.id, 'Master');

  // Em 2026-02-01 (> 24 meses), pontuação expirou e zerou!
  const expiredSummary = calculatePartnerPointsSummary(partner.id, new Date('2026-02-01T10:00:00.000Z'));
  assert.equal(expiredSummary.cicloExpirado, true);
  assert.equal(expiredSummary.saldoPontosDisponiveis, 0);

  // Novo cadastro após a expiração (2026-02-15) inicia novo ciclo de 24 meses (até 2028-02-15) com 1.000 pts!
  const r2 = await registerPartnerReferral({
    codigoIndicacao: partner.codigoIndicacao,
    instrutorId: 'new_1',
    instrutorNome: 'Novo 1',
    instrutorCidadeUf: 'BH/MG',
    instrutorCpf: '77788899900',
    instrutorTelefone: '31970002222',
    instrutorEmail: 'new1@mail.com',
    planoContratado: 'MASTER',
    valorMensalidadeCentavos: 5990,
    dataCadastroIso: '2026-02-15T10:00:00.000Z',
  });
  await confirmFirstMonthPaymentForReferral(r2.id, 'Master');

  const restarted = calculatePartnerPointsSummary(partner.id, new Date('2026-02-20T10:00:00.000Z'));
  assert.equal(restarted.cicloExpirado, false);
  assert.equal(restarted.saldoPontosDisponiveis, 1000);
  assert.ok(restarted.cicloInicioEm?.startsWith('2026-02-15'));
  assert.ok(restarted.cicloExpiraEm?.startsWith('2028-02-15'));
});

await runTest('6. Validação rigorosa de todos os campos obrigatórios na indicação de parceiro', async () => {
  const partner = await setInstructorAsPartner(
    {
      id: 'p_val',
      nome: 'Parceiro Validação',
      email: 'validacao@gestaoad.com',
      telefone: '31988880000',
      cidade: 'Betim',
      estado: 'MG',
    },
    true
  );

  const validPayload = {
    codigoIndicacao: partner.codigoIndicacao,
    instrutorId: 'inst_val_ok',
    instrutorNome: 'Marcos Vinícius',
    instrutorCidadeUf: 'Betim/MG',
    instrutorCpf: '52998224725',
    instrutorTelefone: '(31) 99888-7766',
    instrutorEmail: 'marcos@instrutor.com',
    planoContratado: 'AVANCADO' as const,
    valorMensalidadeCentavos: 3990,
    dataCadastroIso: '2026-12-08T10:00:00.000Z',
  };

  const invalidCases: Array<{ label: string; override: Record<string, any> }> = [
    { label: 'código vazio', override: { codigoIndicacao: '' } },
    { label: 'código inexistente', override: { codigoIndicacao: 'PARC-FAKE-9999' } },
    { label: 'nome curto (< 3 chars)', override: { instrutorNome: 'Ab' } },
    { label: 'cidade/UF vazia', override: { instrutorCidadeUf: '' } },
    { label: 'CPF incompleto', override: { instrutorCpf: '123456' } },
    { label: 'telefone curto (< 8 dígitos)', override: { instrutorTelefone: '12345' } },
    { label: 'e-mail inválido', override: { instrutorEmail: 'email-sem-arroba' } },
  ];

  for (const tc of invalidCases) {
    let rejected = false;
    try {
      await registerPartnerReferral({ ...validPayload, ...tc.override });
    } catch {
      rejected = true;
    }
    assert.equal(rejected, true, `Deveria rejeitar cadastro com ${tc.label}`);
  }

  // Cadastro válido preenche todos os campos exigidos pelo relatório e recibo
  const ok = await registerPartnerReferral(validPayload);
  assert.equal(ok.mesCadastro, '2026-12');
  assert.equal(ok.instrutorNome, 'Marcos Vinícius');
  assert.equal(ok.instrutorCidadeUf, 'Betim/MG');
  assert.ok(ok.instrutorCpfMascarado.includes('.'));
  assert.ok(
    ok.instrutorCpfFingerprint.length >= 8 && ok.instrutorCpfFingerprint !== validPayload.instrutorCpf,
    'Fingerprint do CPF deve ser gerado e nunca armazenar o CPF em claro'
  );
  assert.equal(ok.instrutorTelefone, '(31) 99888-7766');
  assert.equal(ok.instrutorEmail, 'marcos@instrutor.com');
  assert.equal(ok.planoContratado, 'AVANCADO');
  assert.equal(ok.valorMensalidadeCentavos, 3990);
  assert.equal(ok.valorComissaoCentavos, 399);
  assert.equal(ok.codigoIndicacao, partner.codigoIndicacao);
  assert.equal(ok.parceiroId, partner.id);
  assert.equal(ok.parceiroNome, partner.nome);
  assert.equal(ok.status, 'AGUARDANDO_1A_MENSALIDADE');
});

await runTest('7. Integridade da UI: aba renomeada para "Parceiros" + busca, listbox e filtros ativos', () => {
  const masterSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/admin/AdminMasterPanel.tsx'),
    'utf8'
  );
  const partnersViewSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/admin/AdminPartnersModuleView.tsx'),
    'utf8'
  );

  // Aba Master renomeada para "Parceiros" (sem "& Contábil")
  assert.equal(
    masterSrc.includes('Parceiros & Contábil'),
    false,
    'Nome antigo "Parceiros & Contábil" não deve mais existir no painel Master'
  );
  assert.equal(
    masterSrc.includes("activeSubTab === 'PARCEIROS'") && masterSrc.includes('<span>Parceiros</span>'),
    true,
    'Aba PARCEIROS com rótulo "Parceiros" deve estar ativa no painel Master'
  );

  // Filtros + Listbox obrigatória na tela de Parceiros
  assert.ok(partnersViewSrc.includes('partnerSearchQuery'), 'Busca de parceiro obrigatória');
  assert.ok(partnersViewSrc.includes('partnerStatusFilter'), 'Filtro de status de parceiro obrigatório');
  assert.ok(partnersViewSrc.includes('selectedInstructorId'), 'Seleção via listbox de parceiro obrigatória');
  assert.ok(partnersViewSrc.includes('filteredInstructorsForListbox'), 'Lista filtrada para listbox obrigatória');
  assert.ok(partnersViewSrc.includes('referralSearchQuery'), 'Busca de indicados obrigatória');
  assert.ok(partnersViewSrc.includes('referralStatusFilter'), 'Filtro de status de indicados obrigatório');
  assert.ok(partnersViewSrc.includes('referralMonthFilter'), 'Filtro por mês de indicados obrigatório');
  assert.ok(partnersViewSrc.includes('payPartnerIdFilter'), 'Listbox de parceiro em Pagamentos obrigatória');
  assert.ok(partnersViewSrc.includes('payStatusFilter'), 'Filtro de status em Pagamentos obrigatório');
  assert.ok(partnersViewSrc.includes('reportOriginFilter'), 'Filtro de origem (Indicação/Direto) no Relatório obrigatório');
  assert.ok(partnersViewSrc.includes('reportPartnerFilter'), 'Listbox de parceiro no Relatório obrigatória');
});

console.log(`\nALL PARTNER COMMISSIONS & POINTS TESTS PASSED (${passed}/7)`);
