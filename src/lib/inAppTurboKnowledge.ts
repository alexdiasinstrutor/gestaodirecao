import type { UserRole } from '../types';
import { getAuthorizedManualsForRole, SystemManualEntry } from './systemManuals';

export type InAppTurboAction =
  | { type: 'OPEN_MANUAL'; label: string; manual: SystemManualEntry }
  | { type: 'NAVIGATE_TAB'; label: string; tab: string };

export interface InAppTurboReply {
  intentId: string;
  text: string;
  manuals?: SystemManualEntry[];
  actions?: InAppTurboAction[];
  suggestions?: string[];
  deniedOtherRoleManual?: boolean;
}

function normalizeQuery(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getInAppQuickSuggestions(role: UserRole): string[] {
  if (role === 'ALUNO') {
    return ['Abrir Manual do Aluno', 'Como agendar ou remarcar aula?', 'Como pagar PIX ou baixar recibo?'];
  }
  if (role === 'SUPER_ADMIN') {
    return ['Abrir Manuais do Sistema', 'Como auditar um perfil?', 'Onde ver Denúncias e Avaliações?'];
  }
  return ['Abrir Manual do Instrutor', 'Como funciona Gestão Pessoal & IRPF?', 'Se não tiver imposto a pagar, preciso declarar?'];
}

export function getInAppWelcomeMessage(role: UserRole, userName?: string): InAppTurboReply {
  const firstName = String(userName || '').trim().split(/\s+/)[0] || '';
  const greeting = firstName ? `Olá, ${firstName}!` : 'Olá!';
  const manuals = getAuthorizedManualsForRole(role);

  if (role === 'ALUNO') {
    return {
      intentId: 'welcome_aluno',
      text: `${greeting} Sou o Turbo AD do seu Portal do Aluno. Posso explicar passo a passo sobre agenda, Check-in GPS, PIX, notas, recibos, avaliação do instrutor e abrir o seu Manual do Aluno!`,
      manuals,
      suggestions: getInAppQuickSuggestions(role),
    };
  }

  if (role === 'SUPER_ADMIN') {
    return {
      intentId: 'welcome_master',
      text: `${greeting} Sou o Turbo AD no modo Administrador Master. Posso orientar sobre todas as abas do Console Master, auditoria de perfis, denúncias jurídicas, planos SaaS e abrir qualquer um dos 3 Manuais oficiais.`,
      manuals,
      suggestions: getInAppQuickSuggestions(role),
    };
  }

  return {
    intentId: 'welcome_instrutor',
    text: `${greeting} Sou o Turbo AD do seu painel de Instrutor! Posso orientar sobre agenda, alunos, veículos, Check-in GPS, PIX, recibos em PDF, DRE, o módulo em destaque Gestão Pessoal & IRPF (com regras do Dossiê Legislador), Mapa & Notificações e abrir o Manual do Instrutor.`,
    manuals,
    suggestions: getInAppQuickSuggestions(role),
  };
}

interface RoleTopic {
  id: string;
  roles: UserRole[];
  phrases?: string[];
  keywords: string[];
  text: string;
  navTab?: { label: string; tab: string };
  includeManuals?: boolean;
  suggestions?: string[];
}

const IN_APP_TOPICS: RoleTopic[] = [
  {
    id: 'instrutor_guias_gps_previdencia',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: [
      'guia gps',
      'minhas guias gps',
      'pagar inss',
      'emitir gps',
      'sal receita',
      'meu inss',
      'cnis',
      '1163',
      '1007',
      'contribuinte individual',
    ],
    keywords: ['gps', 'inss', 'cnis', 'sal', 'previdencia', '1163', '1007', 'guia'],
    text:
      'Você pode consultar a previsão por competência (2026: CI simplificado 1163 = R$ 178,31; Jan/2027: R$ 191,73 pelo Decreto 13.219/2026), abrir a emissão oficial da GPS na Receita (SAL) ou Meu INSS, pagar no banco e registrar o pagamento e o comprovante em **Gestão Pessoal & IRPF → Minhas Guias GPS**. O Gestão AD não processa pagamentos de GPS nem acessa seu CNIS automaticamente — a confirmação oficial é feita no Meu INSS. Se trabalha também em empresa ou tem retenção, confirme o enquadramento com seu contador para evitar pagar em duplicidade.',
  },
  {
    id: 'instrutor_modulo_contabil_nfse',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: [
      'modulo contabil',
      'módulo contábil',
      'emissao nfse',
      'emissão nfs-e',
      'nfse nacional',
      'dps 1.02',
      'procuracao ecac',
      'procuração e-cac',
      'emissao_nf_instrutor',
      'emissao_nf_sistema',
      'rota contabil',
      '/contabil',
    ],
    keywords: ['contabil', 'nfse', 'nfs-e', 'dps', 'sefin', 'ecac', 'danfse', 'ibge'],
    text:
      'O **Módulo Contábil & Emissão Nacional de NFS-e** é um serviço adicional contratado à parte (`ACCOUNTING_NFSE`), isolado na rota `/contabil`. Ele separa `emissao_nf_instrutor` (instrutor → aluno) de `emissao_nf_sistema` (Gestão AD → contratante), possui catálogo de 5.571 municípios IBGE, gerador DPS v1.02, importação XML anti-XXE, DANFSe e Kit Contador. A emissão real na SEFIN permanece bloqueada (`MOCK_LOCAL`) até credenciamento e procuração eletrônica no e-CAC.',
  },
  // ================= ALUNO =================
  {
    id: 'aluno_agenda_remarcar',
    roles: ['ALUNO'],
    phrases: ['agendar aula', 'remarcar aula', 'cancelar aula', 'regra 24h', 'horarios livres', 'proxima aula', 'nova dashboard'],
    keywords: ['agendar', 'agenda', 'remarcar', 'cancelar', 'horario', 'horarios', '24h', 'proxima', 'dashboard', 'paginacao'],
    text:
      'Na nova Dashboard do Aluno, o topo já destaca sua Próxima Aula e 4 cartões de resumo.\nNa aba "Agenda & Aulas": escolha uma data liberada, observe as cores (Verde = Disponível, Vermelho Claro = Já com Aluno Agendado, Vermelho = Não Liberado), selecione o horário, use os atalhos de foco do treino (Baliza, Rampa, Trânsito, Simulado) e confirme. Você também pode filtrar aulas (Agendadas/Realizadas/Desmarcadas), escolher quantos registros ver por página (10/20/50/100/Todos) e remarcar respeitando a regra de 24h.',
    suggestions: ['Como fazer Check-in GPS?', 'Como pagar via PIX?'],
  },
  {
    id: 'aluno_checkin_gps',
    roles: ['ALUNO'],
    phrases: ['check-in gps', 'checkin gps', 'validar presenca'],
    keywords: ['checkin', 'check-in', 'gps', 'presenca', 'localizacao', 'mapa'],
    text:
      'No horário da aula prática, toque em "Check-in GPS" no seu portal e permita a localização do navegador. Caso inicie sem aula agendada, o sistema exibe um alerta: se estiver apenas testando, clique em "Modo Teste (Não Abater Aula)" para experimentar GPS e cronômetro sem descontar do seu saldo.',
    suggestions: ['Como baixar recibo de aula?', 'Como avaliar meu instrutor?'],
  },
  {
    id: 'aluno_pix_cupom',
    roles: ['ALUNO'],
    phrases: ['pagar pix', 'pagar via pix', 'qr code', 'copia e cola', 'cupom'],
    keywords: ['pix', 'pagar', 'pagamento', 'fatura', 'parcela', 'cupom', 'qrcode'],
    text:
      'Na área de Pagamentos/PIX do seu portal, você visualiza suas faturas, escaneia o QR Code ou clica em "Copiar PIX Copia e Cola" para pagar diretamente ao seu instrutor (sem taxas da plataforma).',
    suggestions: ['Como baixar recibo de aula?', 'Como ver minhas notas?'],
  },
  {
    id: 'aluno_recibos_notas',
    roles: ['ALUNO'],
    phrases: ['baixar recibo', 'comprovante de aula', 'minhas notas', 'carga horaria', 'progresso'],
    keywords: ['recibo', 'recibos', 'comprovante', 'pdf', 'nota', 'notas', 'progresso', 'detran', 'baliza'],
    text:
      'No seu portal você acompanha a barra de carga horária cumprida e suas notas práticas por habilidade. Em "Meus Recibos / Comprovantes de Aula", clique em baixar PDF para salvar qualquer comprovante assinado pelo instrutor.',
    suggestions: ['Como funciona o status Aprovado no Exame?', 'Abrir Manual do Aluno'],
  },
  {
    id: 'aluno_status_exame',
    roles: ['ALUNO'],
    phrases: ['aprovado no exame', 'status da matricula', 'matricula finalizada', 'em aula', 'aulas finalizadas'],
    keywords: ['aprovado', 'exame', 'matricula', 'finalizada', 'status', 'aula'],
    text:
      'No topo do seu Portal do Aluno aparece sua etapa atual: Em Aula, Aulas Finalizadas ou Aprovado no exame no dia DD/MM/AAAA. Quando seu instrutor registra a aprovação no exame com a data, o sistema passa sua matrícula automaticamente para "Matrícula: Finalizada". Se contratar novas aulas extras depois, o status reabre para Em Aula.',
    suggestions: ['Como agendar ou remarcar aula?', 'Abrir Manual do Aluno'],
  },
  {
    id: 'aluno_avaliar_instrutor',
    roles: ['ALUNO'],
    phrases: ['avaliar instrutor', 'avaliar meu instrutor', 'dar nota', 'estrelas', 'ranking'],
    keywords: ['avaliar', 'avaliacao', 'estrela', 'estrelas', 'comentario', 'ranking'],
    text:
      'No card "Avalie seu Instrutor" do seu portal, escolha de 1 a 5 estrelas, escreva um comentário curto (até 100 caracteres) e clique em "Enviar Avaliação". Sua nota ajuda no Ranking Mensal e Anual!',
    suggestions: ['Abrir Manual do Aluno', 'Como instalar no celular?'],
  },
  {
    id: 'aluno_pwa_senha',
    roles: ['ALUNO'],
    phrases: ['instalar no celular', 'trocar senha', 'contrato', 'lgpd'],
    keywords: ['celular', 'pwa', 'instalar', 'app', 'senha', '2fa', 'contrato', 'lgpd'],
    text:
      'Você pode instalar o Gestão AD na tela inicial do celular pelo botão "Instalar App" no topo (ou Compartilhar → Adicionar à Tela de Início no iPhone). Para trocar sua senha logado, abra o menu do seu perfil (topo direito) → "Alterar Minha Senha"; se esqueceu a senha na tela de login, clique em "Esqueci a senha?", informe CPF e E-mail e clique no link enviado ao seu e-mail.',
    suggestions: ['Abrir Manual do Aluno'],
  },

  // ================= INSTRUTOR / ADMIN_ORG =================
  {
    id: 'instrutor_agenda',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['liberar agenda', 'liberar horarios', 'remover horario', 'trava 24h', 'agendamento recorrente'],
    keywords: ['agenda', 'horario', 'horarios', 'liberar', 'remover', 'reagendar', 'recorrente', 'trava'],
    text:
      'Em "Agenda & Horários", clique em liberar horários escolhendo período personalizado, semanal, mensal ou anual (06h às 00h). As cores indicam o status na hora: Verde = Disponível, Vermelho Claro = Já com Aluno Agendado e Vermelho = Não Liberado/Bloqueado. Ao remover um horário ocupado, o sistema avisa e notifica o aluno automaticamente para remarcar.',
    navTab: { label: 'Ir para Agenda', tab: 'SCHEDULE' },
    suggestions: ['Como usar o Check-in GPS?', 'Como emitir recibo em PDF?'],
  },
  {
    id: 'instrutor_alunos_ficha',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['cadastrar aluno', 'link de convite', 'ficha do aluno', 'pacote adicional', 'aulas avulsas', 'aprovado no exame', 'finalizar aulas', 'em aula'],
    keywords: ['aluno', 'alunos', 'convite', 'codigo', 'ficha', 'avulsa', 'avulsas', 'matricula', 'aprovado', 'exame', 'finalizada'],
    text:
      'Em "Alunos", envie o link/código de convite pelo WhatsApp para o aluno se cadastrar grátis. Na Ficha do Aluno você edita notas das 8 habilidades, adiciona novos pacotes ou aulas avulsas, edita ou exclui planos contratados, emite o Comprovante de Aula Prática em PDF e atualiza o Status do Aluno para "Em Aula", "Finalizar Aulas" ou "Aprovado no Exame" (informando a data — o que finaliza a matrícula automaticamente e exibe "Aprovado no exame no dia DD/MM/AAAA").',
    navTab: { label: 'Ir para Alunos', tab: 'STUDENTS' },
    suggestions: ['Como emitir recibo em PDF?', 'Como configurar meu PIX?'],
  },
  {
    id: 'instrutor_checkin',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['check-in gps', 'checkin gps', 'snap to road', 'telemetria'],
    keywords: ['checkin', 'check-in', 'gps', 'rota', 'presenca', 'baixa'],
    text:
      'No módulo "Check-in GPS", inicie a aula prática agendada ou use o "Check-in Sem Agendamento Prévio" selecionando o aluno na listbox (A–Z) e informando o horário (com opção de Modo Teste sem abater aula). No Check-out, a aula real é computada automaticamente no plano do aluno.',
    navTab: { label: 'Abrir Check-in GPS', tab: 'LESSON_CHECKIN' },
    suggestions: ['Como cadastrar veículos?', 'Abrir Manual do Instrutor'],
  },
  {
    id: 'instrutor_veiculos',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['meus veiculos', 'cadastrar carro', 'frota', 'duplo comando', 'manutencao'],
    keywords: ['veiculo', 'veiculos', 'carro', 'moto', 'frota', 'placa', 'cambio', 'revisao'],
    text:
      'Em "Meus Veículos", cadastre carros, motos ou caminhões (placa, câmbio manual/automático, duplo comando, PCD e km de revisão) e clique em "Salvar Alterações da Frota". Os veículos alimentam automaticamente os filtros do mapa e os recibos.',
    navTab: { label: 'Ir para Meus Veículos', tab: 'VEHICLES' },
    suggestions: ['Como configurar Mapa & Notificações?', 'Como lançar despesas?'],
  },
  {
    id: 'instrutor_financeiro_pix_recibo',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['configurar pix', 'emitir recibo', 'assinatura digital', 'dre', 'pacotes', 'cupons'],
    keywords: ['pix', 'recibo', 'assinatura', 'financeiro', 'dre', 'pacote', 'pacotes', 'cupom'],
    text:
      'Configure sua chave PIX no menu do seu perfil (topo direito) para receber direto na sua conta sem comissão. Em "Finanças & DRE", controle Cobranças (com botões "Editar" e "Excluir" protegidos contra alterações abaixo do valor já pago), Pagamentos, Despesas, Pacotes/Cupons, IRPF/Carnê-Leão e anexe sua assinatura digital nos recibos em PDF — todas as tabelas contam com filtros e seletor de quantidade por página (10/20/50/100/Todos).',
    navTab: { label: 'Ir para Finanças & DRE', tab: 'FINANCE' },
    suggestions: ['Como editar despesas e categorias?', 'Como usar o IRPF / Carnê-Leão?'],
  },
  {
    id: 'instrutor_gestao_pessoal_irpf',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: [
      'gestao pessoal',
      'irpf 2026',
      'irpf 2025',
      'regras do irpf',
      'regras irpf 2026',
      'lei 15270',
      'lei 15.270',
      'in rfb 2312',
      'in 2312',
      'isencao 5000',
      'isencao 5.000',
      'declaracao de autonomo',
      'trabalho autonomo',
      'kit contador',
      'patrimonio pessoal',
      'liquido das aulas',
    ],
    keywords: [
      'pessoal',
      'patrimonio',
      'aplicacoes',
      'acoes',
      '15270',
      'contador',
      'declaracao',
      'autonomo',
      'detran',
      'liquido',
      'irpf',
      '2026',
      '2025',
      'regras',
      'redutor',
      '5000',
      '7350',
    ],
    text:
      'O módulo "Gestão Pessoal & IRPF" (em destaque em verde esmeralda no menu, habilitado a partir do plano Avançado e no Master) separa sua vida financeira pessoal do caixa das aulas:\n• Visão Geral & Líquido: calcula o líquido real das aulas e transfere para seu orçamento pessoal sem bitributar.\n• Rendas & Despesas Pessoais e Patrimônio & Aplicações: controle despesas dedutíveis, reservas de curto/longo prazo, ações/FIIs e simule rendimentos líquidos.\n• IRPF por Ano-Calendário: em 2025 aplica a IN RFB 2.312/2026 (renda tributável > R$ 35.584,00); em 2026 aplica a redução da Lei nº 15.270/2025 (isenção até R$ 5.000/mês e redutor até R$ 7.350/mês) exibindo "Regra de entrega ainda não validada" até a IN oficial do exercício, além do Kit Contador (PDF + CSVs).\n• Declaração de Autônomo (PDF): emite declaração oficial com Registro DETRAN, categorias CNH, principal fonte de renda e ganho médio mensal bruto. (Organização educativa — não substitui contador.)',
    navTab: { label: 'Abrir Gestão Pessoal & IRPF', tab: 'PERSONAL_WEALTH' },
    suggestions: ['Se não tiver imposto a pagar, preciso declarar?', 'O recibo é nota fiscal? Posso abrir MEI?'],
  },
  {
    id: 'instrutor_legislador_pf_cfc_inicio',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['dou aula e recebo de aluno ou cfc', 'recebo de cfc', 'como comeco', 'recebo de aluno ou cfc', 'trabalho clt e autonomo'],
    keywords: ['comeco', 'comecar', 'cfc', 'clt', 'vinculo', 'iss', 'prefeitura', 'betim', 'pagador'],
    text:
      'Comece separando quem pagou:\n• Aluno Pessoa Física: registre data, origem e valor e guarde os comprovantes (receber por PIX não muda a natureza da receita). Em geral, esses rendimentos PF vão para apuração mensal no Carnê-Leão (IN RFB / Receita Federal e INSS).\n• CFC / Empresa (CNPJ): separe desses recebimentos; rendimentos de PJ não entram no pagamento mensal do Carnê-Leão — guarde comprovantes e retenções de INSS/IRRF.\n• Vínculo CLT concomitante: separe salário de atividade autônoma.\nAs regras de nota fiscal e ISS dependem do município (em Betim/MG há serviço oficial para inscrição municipal de autônomo). Para confirmar seu enquadramento, informe UF/município, período e se atua como PF ou CNPJ (não envie CPF nem extratos aqui) e valide com seu contador.',
    navTab: { label: 'Abrir Gestão Pessoal & IRPF', tab: 'PERSONAL_WEALTH' },
    suggestions: ['Se não tiver imposto a pagar, preciso declarar?', 'O recibo é nota fiscal? Posso abrir MEI?'],
  },
  {
    id: 'instrutor_legislador_isencao_declarar',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['nao tiver imposto a pagar', 'nao preciso declarar', 'preciso declarar irpf', 'limite de isencao', '35.584', '35584'],
    keywords: ['isento', 'isencao', 'declarar', 'dirpf', 'obrigado', 'obrigatorio', '2312', '35584', 'imposto'],
    text:
      'Uma coisa é o valor do imposto a pagar, outra é a obrigação de enviar a declaração (DIRPF):\n• Ano-calendário 2025 (Exercício 2026 — IN RFB nº 2.312/2026): o critério de rendimentos tributáveis exige valor superior a R$ 35.584,00, e outros critérios (bens, bolsa, isentos) podem obrigar a entrega de forma independente.\n• Ano-calendário 2026 (Exercício 2027 — Lei nº 15.270/2025): a redução de imposto não define sozinha a entrega; enquanto não houver IN oficial publicada para o exercício, o sistema exibe "Regra de entrega ainda não validada".\nFonte: Receita Federal (gov.br/receitafederal). Esse foi o ano-calendário da sua dúvida? Para orientação geral, informe apenas período, UF/município e se é PF ou CNPJ (sem enviar CPF no chat) e confirme com seu contador.',
    navTab: { label: 'Ver IRPF no Gestão Pessoal', tab: 'PERSONAL_WEALTH' },
    suggestions: ['Como trabalhar como instrutor autônomo em Minas?', 'O recibo é nota fiscal? Posso abrir MEI?'],
  },
  {
    id: 'instrutor_legislador_detran_mg',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['instrutor autonomo em minas', 'trabalhar como instrutor autonomo', 'portaria detran mg', 'resolucao 1020'],
    keywords: ['minas', 'mg', 'detran', 'contran', '1020', '12302', 'autorizacao', 'credenciamento'],
    text:
      'Para dar aulas na formação de candidatos à CNH em Minas Gerais como instrutor autônomo (atuação limitada às categorias A e B pela Resolução CONTRAN 1.020/2025), confira a autorização no Portal MG (mg.gov.br — Portaria DETRAN/MG 129/2026, além da Lei 12.302/2010 art. 4º). A autorização de trânsito é uma etapa distinta da regularização fiscal (Carnê-Leão/ISS/INSS).\nSe você atua fora de MG ou ministra aulas apenas para quem já possui CNH, informe a UF e o tipo de aula para apontarmos a referência oficial correspondente.',
    suggestions: ['Dou aula e recebo de aluno ou CFC. Como começo?', 'O recibo é nota fiscal? Posso abrir MEI?'],
  },
  {
    id: 'instrutor_legislador_recibo_mei_nano',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['recibo do sistema e nota fiscal', 'recibo e nota fiscal', 'posso abrir mei', 'nanoempreendedor', 'lc 214'],
    keywords: ['mei', 'cnae', 'simples', 'cnpj', 'nanoempreendedor', 'ibs', 'cbs', '214', 'nota', 'fiscal'],
    text:
      '• Recibo × Nota Fiscal: o recibo emitido no Gestão AD comprova o pagamento entre as partes; ele não é uma nota fiscal. Confirme na prefeitura do seu município se há exigência de NFS-e/ISS.\n• MEI / Simples Nacional: não sugerimos CNAE por analogia. Confira com seu contador se a atividade efetivamente prestada consta no Anexo XI vigente da Resolução CGSN nº 140/2018.\n• Nanoempreendedor: é um conceito da reforma do consumo (IBS/CBS — LC nº 214/2025), distinto de MEI e IRPF; não estenda regras de transporte/entregas sem validar atividade, receita e vigência com seu contador.',
    suggestions: ['Se não tiver imposto a pagar, preciso declarar?', 'Abrir Gestão Pessoal & IRPF'],
  },
  {
    id: 'instrutor_despesas_irpf',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['editar despesa', 'lancar despesa', 'categorias de despesa', 'alimentacao', 'carne leao', 'carne-leao', 'livro caixa', 'apuracao mensal'],
    keywords: ['despesa', 'despesas', 'editar', 'categoria', 'alimentacao', 'combustivel', 'irpf', 'carne', 'leao', 'livro-caixa'],
    text:
      '• Despesas: ao lançar ou clicar em "Editar", escolha 1º a Categoria (Alimentação, Combustível, Manutenção, Seguro, Taxas, Marketing, Sistemas ou Outros) e 2º o Tipo correspondente (em Alimentação: Alimentação Geral, Almoço, Lanche, Água, Café, Jantar). Ao editar, a data original de lançamento é sempre mantida.\n• IRPF / Carnê-Leão: dividido em Apuração Mensal, Fontes Pagadoras (CPF) e Livro-Caixa & Investimentos, com busca, filtros, paginação e exportação CSV/PDF.',
    navTab: { label: 'Ir para Finanças & DRE', tab: 'FINANCE' },
    suggestions: ['Como funciona o Programa de Parceiros?', 'Como recolher o menu lateral?'],
  },
  {
    id: 'instrutor_parceiros_comissoes',
    roles: ['INSTRUTOR', 'ADMIN_ORG'],
    phrases: ['parceiro', 'comissao', 'indicacao', 'codigo de indicacao', '50000 pontos', '50.000 pontos', 'cupom anual', '1 ano gratis'],
    keywords: ['parceiro', 'parceiros', 'comissao', 'comissoes', 'indicacao', 'indicar', 'pontos', 'bonus', 'voucher'],
    text:
      'No Programa de Parceiros (aba "Parceiro & Comissões", habilitada pelo Master): seu código exclusivo serve para indicar novos instrutores.\n• Comissão: 10% sobre a 1ª mensalidade após confirmação de pagamento.\n• Pontos (ciclo de 24 meses): 1.000 pts por indicado confirmado; 20 no mesmo mês = +50% de bônus (30.000 pts).\n• Com 50.000 pts você gera cupom de 100% OFF por 1 ano (mantendo pontos excedentes) e baixa seus recibos PDF.',
    navTab: { label: 'Abrir Parceiro & Comissões', tab: 'PARTNER_NETWORK' },
    suggestions: ['Abrir Manual do Instrutor', 'Como recolher o menu lateral?'],
  },
  {
    id: 'menu_retratil_paginacao',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['recolher menu', 'menu lateral', 'ocultar menu', 'quantidade de registros', 'paginacao'],
    keywords: ['recolher', 'expandir', 'sidebar', 'lateral', 'itens', 'paginacao', 'quantidade', 'pagina'],
    text:
      '• Menu Lateral Retrátil: clique na seta dupla « no topo do menu lateral para ocultar o menu e ampliar a tela em 100%; clique em » para reabrir. Se houver mais itens do que a altura da tela, use "+ itens" no final do menu (sem barra de rolagem interna).\n• Paginação Global: todas as listagens do sistema possuem seletor de quantidade por página (10 / 20 / 50 / 100 / Todos).',
    suggestions: ['Abrir Manuais do Sistema'],
  },
  {
    id: 'instrutor_mapa_leads',
    roles: ['INSTRUTOR', 'ADMIN_ORG', 'SUPER_ADMIN'],
    phrases: ['mapa e notificacoes', 'alunos procurando', 'cidades atendidas', 'raio de atendimento', 'area de cobertura'],
    keywords: ['mapa', 'leads', 'notificacoes', 'procurando', 'cobertura', 'raio', 'cidades'],
    text:
      'Em "Mapa & Notificações", defina seu raio (5 a 40 km), cadastre as cidades oficiais que você atende e veja em tempo real os alunos procurando aulas na sua região para chamar direto no WhatsApp.',
    navTab: { label: 'Ir para Mapa & Notificações', tab: 'GEO_DEMAND' },
    suggestions: ['Abrir Manual do Instrutor'],
  },

  // ================= ADMINISTRADOR MASTER (SUPER_ADMIN) =================
  {
    id: 'master_auditar_perfil',
    roles: ['SUPER_ADMIN'],
    phrases: ['auditar perfil', 'acessar perfil', 'trocar de perfil', 'entrar como aluno', 'entrar como instrutor'],
    keywords: ['auditar', 'perfil', 'perfis', 'impersonar', 'acessar'],
    text:
      'Clique no seu perfil no topo direito → seção "Auditar Perfil (Master)" → botão "Acessar Perfil" (ou use os atalhos no topo do Console Master). Na modal, escolha o tipo (Aluno, Instrutor, Admin ou Todos), digite o nome para filtrar e clique em "Acessar Perfil". Enquanto estiver visualizando outro perfil, o banner superior exibe o botão "Voltar ao Painel Master" para retornar com 1 clique.',
    suggestions: ['Onde ver Denúncias e Avaliações?', 'Abrir Manuais do Sistema'],
  },
  {
    id: 'master_parceiros',
    roles: ['SUPER_ADMIN'],
    phrases: ['modulo parceiros', 'pagamento de parceiros', 'comissao de parceiro', 'relatorio de recebimentos', 'recibo de comissao'],
    keywords: ['parceiro', 'parceiros', 'comissao', 'comissoes', 'indicacao', 'pontos', 'recebimentos', 'listbox'],
    text:
      'Na aba "Parceiros" do Console Master você tem 3 sub-abas com busca, listbox e filtros:\n1) Consultar Parceiro: filtre e selecione o parceiro na listbox para ver pontos (ciclo 24m), cupons e confirmar a 1ª mensalidade dos indicados.\n2) Pagamento de Parceiros: pague comissões de 10% por mês com trava anti-duplicidade e Recibo Oficial em PDF.\n3) Relatório de Recebimentos: audite por mês quem veio por Código de Indicação e qual parceiro está vinculado.',
    navTab: { label: 'Abrir Console Master', tab: 'ADMIN' },
    suggestions: ['Como auditar um perfil?', 'Abrir Manuais do Sistema'],
  },
  {
    id: 'master_denuncias_avaliacoes',
    roles: ['SUPER_ADMIN'],
    phrases: ['denuncias juridicas', 'avaliacoes e site', 'depoimentos do site', 'criar comentario'],
    keywords: ['denuncia', 'denuncias', 'juridico', 'avaliacoes', 'depoimentos', 'comentario', 'ranking'],
    text:
      'No Console Master:\n• Aba "Denúncias Jurídicas": veja notificações do site e do mascote com protocolo, cadastro localizado e registre parecer/status.\n• Aba "Avaliações & Site": cadastre notas (1–5★) e comentários tanto para Instrutores quanto para os Depoimentos do site público.',
    navTab: { label: 'Abrir Console Master', tab: 'ADMIN_MASTER' },
    suggestions: ['Como gerenciar Planos SaaS?', 'Como auditar um perfil?'],
  },
  {
    id: 'master_planos_saas_integridade',
    roles: ['SUPER_ADMIN'],
    phrases: ['planos saas', 'verificador de cadastros', 'equipe master', 'go-live', 'supabase live', 'dossie'],
    keywords: ['saas', 'verificador', 'integridade', 'organizacoes', 'orfa', 'master', 'supabase', 'dossie', 'agentes'],
    text:
      'No Console Master você gerencia: Verificador de Cadastros (integridade, reatribuição e aulas órfãs), Instrutores, Equipe Master & Senhas, Alunos Procurando, Planos SaaS & Módulos (incluindo Gestão Pessoal & IRPF nos planos Avançado e Master), Cupons, Go-Live e Supabase Live — com botão individual "Validar Tabela" e "Limpar Fila" nas 24 tabelas. O Dossiê Técnico e os Agentes de Segurança ficam no menu do topo.',
    navTab: { label: 'Abrir Console Master', tab: 'ADMIN_MASTER' },
    suggestions: ['Abrir Manuais do Sistema', 'Como auditar um perfil?'],
  },
];

/**
 * Gera a resposta do Turbo AD dentro da aplicação autenticada, respeitando
 * estritamente o RBAC do perfil logado (ALUNO, INSTRUTOR/ADMIN_ORG ou SUPER_ADMIN).
 */
export function getInAppTurboReply(rawQuery: string, role: UserRole): InAppTurboReply {
  const q = normalizeQuery(rawQuery);
  const authorizedManuals = getAuthorizedManualsForRole(role);

  if (!q) {
    return getInAppWelcomeMessage(role);
  }

  // 1. Checa se o usuário pediu explicitamente um manual de OUTRO perfil não autorizado (RBAC)
  const askedAdminManual = /\bmanual\b.*\b(admin|administrador|master)\b|\b(admin|administrador|master)\b.*\bmanual\b/.test(q);
  const askedInstructorManual = /\bmanual\b.*\b(instrutor|cfc)\b|\b(instrutor|cfc)\b.*\bmanual\b/.test(q);

  if (role === 'ALUNO' && (askedAdminManual || askedInstructorManual)) {
    return {
      intentId: 'rbac_denied_manual',
      deniedOtherRoleManual: true,
      text:
        'Por segurança (controle por perfil), sua conta de Aluno tem acesso exclusivo ao Manual do Aluno. Você pode abrir ou baixar o seu manual oficial logo abaixo!',
      manuals: authorizedManuals,
      actions: authorizedManuals.map((m) => ({
        type: 'OPEN_MANUAL',
        label: `Abrir ${m.title} (PDF)`,
        manual: m,
      })),
      suggestions: getInAppQuickSuggestions(role),
    };
  }

  if ((role === 'INSTRUTOR' || role === 'ADMIN_ORG') && askedAdminManual) {
    return {
      intentId: 'rbac_denied_manual',
      deniedOtherRoleManual: true,
      text:
        'O Manual do Administrador Master é exclusivo para contas Master. Para o seu perfil, deixei o Manual do Instrutor completo pronto para abrir abaixo!',
      manuals: authorizedManuals,
      actions: authorizedManuals.map((m) => ({
        type: 'OPEN_MANUAL',
        label: `Abrir ${m.title} (PDF)`,
        manual: m,
      })),
      suggestions: getInAppQuickSuggestions(role),
    };
  }

  // 2. Pedido direto de manual(is) autorizado(s)
  if (/\bmanua(l|is)\b|\bapostila\b|\bguia ilustrado\b|\bpdf do manual\b/.test(q)) {
    const manualLabel =
      authorizedManuals.length > 1
        ? `Como Administrador Master, você tem acesso aos ${authorizedManuals.length} manuais oficiais ilustrados em PDF. Escolha qual deseja abrir abaixo:`
        : `Aqui está o ${authorizedManuals[0]?.title || 'manual oficial'} completo e ilustrado em PDF para o seu perfil:`;

    return {
      intentId: 'open_authorized_manuals',
      text: manualLabel,
      manuals: authorizedManuals,
      actions: authorizedManuals.map((m) => ({
        type: 'OPEN_MANUAL',
        label: `Abrir ${m.title} (${m.pages} págs)`,
        manual: m,
      })),
      suggestions: getInAppQuickSuggestions(role),
    };
  }

  // 3. Matching nos tópicos autorizados para o perfil logado
  let bestTopic: RoleTopic | null = null;
  let bestScore = 0;

  for (const topic of IN_APP_TOPICS) {
    if (!topic.roles.includes(role)) continue;
    let score = 0;

    if (topic.phrases) {
      for (const phrase of topic.phrases) {
        if (q.includes(normalizeQuery(phrase))) score += 6;
      }
    }
    for (const kw of topic.keywords) {
      const nkw = normalizeQuery(kw);
      if (nkw.length >= 3 && q.includes(nkw)) score += 2;
      else if (nkw.length < 3 && new RegExp(`\\b${nkw}\\b`).test(q)) score += 2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore >= 2) {
    const actions: InAppTurboAction[] = [];
    if (bestTopic.navTab) {
      actions.push({
        type: 'NAVIGATE_TAB',
        label: bestTopic.navTab.label,
        tab: bestTopic.navTab.tab,
      });
    }
    if (authorizedManuals.length > 0) {
      actions.push({
        type: 'OPEN_MANUAL',
        label: `Ver no ${authorizedManuals[0].title}`,
        manual: authorizedManuals[0],
      });
    }
    return {
      intentId: bestTopic.id,
      text: bestTopic.text,
      actions,
      suggestions: bestTopic.suggestions || getInAppQuickSuggestions(role),
    };
  }

  // 4. Saudações
  if (/^(oi|ola|bom dia|boa tarde|boa noite|tudo bem|eai)\b/.test(q)) {
    return getInAppWelcomeMessage(role);
  }

  // 5. Fallback inteligente com acesso direto ao manual do perfil
  const primaryManual = authorizedManuals[0];
  return {
    intentId: 'in_app_fallback',
    text:
      role === 'ALUNO'
        ? 'Posso ajudar você com agendamento, remarcação (24h), Check-in GPS, PIX, notas, recibos em PDF ou avaliação do instrutor. Se quiser o guia completo ilustrado, abra seu Manual do Aluno abaixo!'
        : role === 'SUPER_ADMIN'
          ? 'Posso orientar sobre qualquer aba do Console Master (Verificador, Organizações, Auditar Perfil, Denúncias, Avaliações, Planos SaaS e Supabase Live) ou abrir qualquer um dos 3 manuais oficiais.'
          : 'Posso ajudar com Agenda, Alunos, Veículos, Check-in GPS, Finanças/DRE, PIX, Assinatura Digital em recibos ou Mapa & Notificações. Você também pode abrir o Manual do Instrutor completo abaixo!',
    actions: primaryManual
      ? authorizedManuals.map((m) => ({
          type: 'OPEN_MANUAL',
          label: `Abrir ${m.title}`,
          manual: m,
        }))
      : undefined,
    suggestions: getInAppQuickSuggestions(role),
  };
}
