# DOSSIÊ COMPLETO DO SISTEMA — GESTÃO AD (AUTO DIREÇÃO)

**17/12/2026 · Convite de aluno pelo celular.** Os campos de nome, WhatsApp e e-mail mantêm o foco quando a abertura do teclado reduz a altura da tela. O teste de regressão abre o convite pelo painel do instrutor e verifica a digitação após o redimensionamento em larguras de 320 e 390 px.

> **Revisão de 21/12/2026 — v9.4 Homologada em Produção (Vercel HTTPS + Supabase Auth JWT + RLS Multi-Tenant nas 24 Tabelas + Login Instantâneo + Status Prático & Aprovação no Exame do Aluno + Gestão Pessoal & IRPF 2025/2026 + Recibo Avulso + Manuais Oficiais 300+ DPI v9.4).** Veja a seção 19 para a ativação inicial de RLS, ordem alfabética (A–Z), catálogo de 25 manutenções e módulo **Check-in & Rota GPS**; a seção 20 para o **Motor de Precisão GPS + Snap-to-Road (OSRM)** e **Validador Visual n8n**; a **seção 21** para a virada arquitetural **v2** (Supabase Auth JWT, RLS Multi-Tenant estrito e IndexedDB), **reforma de UX/UI**, **Recibo de Aula Prática em PDF**, **Manuais Oficiais 300+ DPI** e **Programa de Parceiros**; e as seções finais para **Gestão Pessoal & IRPF 2025/2026**, **Recibo de Aula Avulsa**, **Menu Responsivo 2×2**, **Login Instantâneo** e **Status do Aluno (`Em Aula`, `Aulas Finalizadas`, `Aprovado no exame no dia X` e Matrícula `Finalizada`)** (commits até `f8588aa`).
**Documento Oficial de Registro Técnico, Arquitetura de Software v2 (Supabase Único + Auth JWT + RLS Multi-Tenant 24 Tabelas + IndexedDB), Interface Adaptativa & UX/UI v9.4, Login Instantâneo, Status Prático & Aprovação no Exame do Aluno, Gestão Pessoal & IRPF 2025/2026, Manuais Oficiais Ilustrados por Perfil (RBAC) v9.4, Mapa Geográfico (5–40 km), Blindagem Cloud Vault, Frota de Veículos, Pacotes Adicionais e Aulas Avulsas, Recibos de Pagamento e Comprovantes de Aula Prática em PDF, Check-in & Telemetria GPS com Snap-to-Road, Validador Visual n8n (24 Tabelas), Ordem Alfabética A–Z, Catálogo de 25 Manutenções, Blindagem Global Anti-Crash (ErrorBoundary), Regras de Negócio e Agentes de Segurança**  
*Data de Homologação: 21 de Dezembro de 2026 | Versão da Plataforma: v9.4 Homologada (Vercel HTTPS + Supabase Auth JWT + RLS 24 Tabelas + Login Instantâneo + Status & Exame do Aluno + Manuais Oficiais 300 DPI v9.4)*

---

## 1. RESUMO EXECUTIVO E IDENTIFICAÇÃO DO SISTEMA

O **Sistema de Administração de Gestão de Direção** é uma solução tecnológica full-stack de alta performance, projetada especialmente para **Instrutores de Trânsito Autônomos**, **Centros de Formação de Condutores (CFCs / Autoescolas)** e **Candidatos à Habilitação (Alunos)**.

A plataforma resolve a carência histórica de ferramentas integradas no setor de formação de condutores no Brasil, unificando em um único ambiente seguro:
1. **Gestão Pedagógica Completa**: Acompanhamento aula a aula das habilidades práticas do candidato conforme a matriz de competências do CONTRAN.
2. **Gestão Financeira Especializada**: Controle de receitas, contas a receber, parcelamento, integração PIX dinâmico (Copia e Cola + QR Code), despesas operacionais detalhadas (combustível, manutenção, seguro), metas de investimento e Demonstrativo do Resultado do Exercício (DRE).
3. **Agenda Inteligente Noturna e Diurna**: Calendário adaptativo operando das **06:00 às 00:00**, atendendo rigorosamente à exigência de carga horária noturna do Código de Trânsito Brasileiro.
4. **Governança Estrita de Acessos (RBAC)**: Separação categórica entre Administrador Master, Gestor do CFC, Instrutor Credenciado e Aluno.
5. **Auditoria LGPD e Perpetuidade de Dados**: Rastreamento imutável de todas as ações no sistema, mascaramento de CPFs e proteção ativa contra quebras de código por agentes autônomos de segurança.

---

## 2. MATRIZ DE PERFIS, HIERARQUIA E CONTROLE DE ACESSO (RBAC)

O sistema opera com controle de acesso baseado em papéis (*Role-Based Access Control*), garantindo que cada usuário visualize exclusivamente os dados pertinentes à sua alçada:

| Perfil | Identificador Interno | Descrição e Escopo de Acesso |
| :--- | :--- | :--- |
| **Administrador Master** | `SUPER_ADMIN` | Administrador supremo do sistema (**`cassiordcosta@gmail.com`**). Possui acesso irrestrito a todas as organizações, monitoramento de saúde do banco de dados, **Verificador de Cadastros e Integridade**, reatribuição forçada de alunos, manutenção do Firestore e **acesso exclusivo ao Dossiê Técnico e Agentes de Segurança**. |
| **Administrador do CFC** | `ADMIN_ORG` | Gestor da Autoescola. Gerencia múltiplos instrutores de sua própria unidade, veículos da frota, relatórios financeiros consolidados da instituição e auditoria de alunos da sua autoescola. |
| **Instrutor Credenciado** | `INSTRUTOR` | Profissional de trânsito (autônomo ou credenciado). Gerencia sua própria carteira de alunos vinculados, cria seus pacotes de aulas e planos, define sua agenda de horários (06h às 00h), avalia habilidades práticas, controla suas contas a receber e despesas operacionais, e emite cobranças/lembretes via WhatsApp. |
| **Aluno / Candidato** | `ALUNO` | Candidato à CNH (Categorias A, B, AB, C, D, E). Acessa exclusivamente o **Portal do Aluno**, visualizando seu instrutor responsável, carga horária cumprida versus restante, próximas aulas práticas agendadas, extrato financeiro com botão de pagamento PIX e notas pedagógicas de avaliação. |

### 2.1 Acesso Exclusivo do Administrador Master (`cassiordcosta@gmail.com`)
- O botão e link do **Dossiê Técnico & Agentes de Segurança** são restritos estritamente ao e-mail `cassiordcosta@gmail.com` e ao papel `SUPER_ADMIN`.
- Se qualquer outro usuário (mesmo com token alterado) tentar acessar o modal ou a rota, o sistema dispara bloqueio visual e registra tentativa não autorizada no `AuditLog`.
- O Administrador Master conta com atalho direto de autenticação com o **Google Social Login** e interface dedicada de gestão global.

### 2.2 Sistema de Recuperação de Senha Segura
- Caso o Administrador Master ou qualquer usuário perca o acesso:
  - O sistema disponibiliza o fluxo de recuperação cruzada exigindo obrigatoriamente **E-mail de cadastro + CPF completo cadastrado**.
  - O algoritmo valida a correspondência exata dos dígitos do CPF no banco de dados.
  - Sendo validado, gera um código temporário de verificação de uso único com expiração em 15 minutos e permite a redefinição segura da senha, prevenindo sequestro de contas por força bruta.

### 2.3 Autenticação em Duas Etapas (2FA)
- Proteção adicional por código de 6 dígitos para acessos administrativos.
- Interface responsiva adaptada para qualquer resolução de tela (mobile e desktop) sem corte de dígitos.

---

## 3. CATÁLOGO COMPLETO DE TELAS DO SISTEMA

Abaixo estão descritas todas as 19 interfaces que compõem o sistema (incluindo o módulo de Saúde Financeira e o Migrador Supabase):

### TELA 1: Login Unificado e Autenticação (`LoginScreen.tsx`)
- **Finalidade**: Ponto de entrada do sistema para todos os perfis.
- **Recursos Principais**:
  - Formulário de login por e-mail e senha com validação sintática em tempo real.
  - Botão **"Continuar com Google"** para login social ágil.
  - Acesso direto com 1 clique para o Administrador Master (`cassiordcosta@gmail.com`) e perfis de demonstração (Instrutor e Aluno).
  - Link de auto-cadastro para novos instrutores autônomos.
  - Link de auto-cadastro para alunos (condicionado obrigatoriamente ao código de indicação do instrutor).
  - Link "Esqueceu a senha?" acionando o modal de recuperação por CPF e e-mail.

### TELA 2: Recuperação de Senha por CPF e E-mail (`PasswordRecoveryModal.tsx`)
- **Finalidade**: Redefinição de senha com dupla validação de identidade.
- **Recursos Principais**:
  - Campo de entrada do e-mail cadastrado.
  - Campo de CPF com aplicação de máscara automática (`999.999.999-99`) e validação dos dígitos verificadores.
  - Checagem cruzada na base de dados (o CPF informado precisa pertencer exatamente ao titular do e-mail).
  - Geração de código de verificação de segurança descartável.
  - Formulário para definição e confirmação da nova senha com indicador de força da senha.

### TELA 3: Autenticação em Duas Etapas - 2FA (`TwoFactorModal.tsx`)
- **Finalidade**: Barreira criptográfica secundária para transações sensíveis e login seguro.
- **Recursos Principais**:
  - 6 caixas de entrada numéricas com foco automático consecutivo (*auto-focus chaining*).
  - Teclado numérico otimizado para dispositivos móveis (`inputMode="numeric"`).
  - Layout anti-quebra testado para telas estreitas de smartphones (a partir de 320px).
  - Temporizador de expiração de código e botão de reenvio.

### TELA 4: Cadastro de Novo Instrutor (`InstructorRegisterModal.tsx`)
- **Finalidade**: Credenciamento de novos profissionais na plataforma.
- **Recursos Principais**:
  - Dados pessoais: Nome completo, E-mail profissional, Telefone/WhatsApp, CPF completo e data de nascimento.
  - Dados profissionais: Número do registro de credencial de instrutor no DETRAN, Categoria da CNH em que atua (A, B, AB, C, D, E).
  - Definição do modelo de trabalho: Instrutor Autônomo ou Vinculado a CFC existente.
  - Criação da senha de acesso e termos de responsabilidade técnica.

### TELA 5: Disparo de Convites para Alunos (`StudentInviteModal.tsx`)
- **Finalidade**: Permitir que o instrutor envie links de matrícula personalizados para novos candidatos.
- **Recursos Principais**:
  - Geração automática de link com token criptográfico vinculado ao ID exclusivo do instrutor (`token = inv_[instrutorId]_[timestamp]`).
  - Campo para digitar o WhatsApp do aluno e botão com deep link direto abrindo o WhatsApp com mensagem formatada e link embutido.
  - Campo para digitar o e-mail do aluno e botão com disparador `mailto:` pré-preenchido.
  - Botão de cópia rápida para a área de transferência com confirmação tátil ("Link Copiado!").
  - Exibição destacada do código de indicação do instrutor.

### TELA 6: Matrícula de Aluno por Auto-Cadastro (`StudentSelfRegisterModal.tsx`)
- **Finalidade**: Formulário pelo qual o aluno conclui sua matrícula no sistema.
- **Recursos Principais**:
  - **Bloqueio de Cadastro Avulso**: É obrigatório que haja um instrutor selecionado ou fixado via link de convite. Não é permitido aluno "sem instrutor".
  - Se acessado por link com token do instrutor, o campo do instrutor fica **bloqueado e confirmado com selo verde**.
  - **Validação de CPF**: Máscara automática, cálculo de dígitos verificadores e checagem de duplicidade no banco (regra 1 CPF = 1 Instrutor).
  - **Seleção de Pacotes**: Lista em tempo real os pacotes de aulas criados pelo instrutor selecionado, exibindo carga horária, valor e formas de pagamento aceitas.
  - Coleta de dados complementares: Telefone, Data de Nascimento (validação de idade mínima de 18 anos) e Categoria de CNH pretendida.
  - Ao concluir, gera automaticamente o perfil do aluno, a conta de acesso e as parcelas a receber no financeiro do instrutor.

### TELA 7: Painel do Administrador Master (`AdminMasterPanel.tsx`)
- **Finalidade**: Cockpit de governança exclusiva do Administrador Master (`cassiordcosta@gmail.com`).
- **Subtelas e Funcionalidades**:
  1. **Verificador de Cadastros e Integridade**:
     - Varredura em tempo real de todas as relações do sistema.
     - **Card de Saúde Global**: Exibe a pontuação de integridade percentual da base (ex: 100% Saudável).
     - **Tabela de Instrutores e Alunos**: Lista cada instrutor, quantidade de alunos ativos, total de aulas agendadas e faturamento realizado versus pendente.
     - **Diagnóstico Ativo de Inconsistências**: Localiza e emite alertas visuais sobre:
       - Alunos órfãos (sem instrutor atribuído);
       - Aulas agendadas com instrutor inativo ou inexistente;
       - Títulos financeiros sem aluno vinculado;
       - Conflitos de horários em agendas;
       - Tentativas de duplicidade de CPF.
     - **Reatribuição Rápida de Alunos**: Ferramenta que permite ao Master transferir qualquer aluno de um instrutor para outro em caso de emergência ou descredenciamento com 1 clique.
  2. **Organizações e Autoescolas (CFCs)**:
     - Visualização de todas as autoescolas clientes, CNPJ, responsável, número de instrutores associados e plano assinado (Básico, Pro, Enterprise).
  3. **Manutenção do Banco de Dados**:
     - Monitor de armazenamento local e status da sincronização com o Cloud Firestore.
     - Ferramenta de migração de dados em lote (`MigrateLocalToFirebase`).
     - Botão de restauração e reset de dados para testes homologados.

### TELA 8: Dossiê & Agentes de Segurança (`SecurityAgentsModal.tsx`)
- **Finalidade**: Centro de comando de proteção de código, auditoria e conformidade técnica.
- **Acesso**: 100% exclusivo do Administrador Master.
- **Abas Integradas**:
  1. **Dossiê do Sistema**: Visualizador completo das especificações com botão de **Imprimir / Gerar PDF** formatado com cabeçalho oficial.
  2. **Agente de Monitoramento (Watchdog Agent)**: Métricas em tempo real de latência, integridade do storage, taxa de sucesso de operações e console de eventos estruturados com filtro por severidade (`INFO`, `SECURE`, `WARNING`, `CRITICAL`).
  3. **Agente de Proteção e Trava de Código (Code Guard Agent)**: Status da trava de código (`Trava Ativa`), gerenciador de Snapshots de restauração (Checkpoints) e formulário de autorização humana obrigatória para alterações estruturais.
  4. **Validação Multidisciplinar**: Matriz de checagem com critérios de UX/UI, Engenharia de Software, Arquitetura de Dados e Acessibilidade WCAG Mobile.
  5. **Banco de Dados & Firebase**: Monitor do Cloud Firestore, teste ativo de conectividade em tempo real, barra de progresso de migração e log de sincronização offline-first.

### TELA 9: Dashboard do Instrutor (`InstructorDashboard.tsx`)
- **Finalidade**: Tela inicial do instrutor com visão panorâmica do seu negócio.
- **Recursos Principais**:
  - Cards de métricas imediatas: Total de Alunos Ativos, Aulas Agendadas Hoje, Faturamento Recebido no Mês e Saldo a Receber.
  - Lista de próximas aulas do dia com horário, nome do aluno, tipo de treino e botão de chamada rápida via WhatsApp.
  - Atalhos rápidos de ação: "Novo Aluno", "Agendar Aula", "Lançar Despesa", "Enviar Convite".
  - Alertas pedagógicos: Notificação de alunos com aulas pendentes de agendamento ou próximos do exame prático do DETRAN.

### TELA 10: Gestão de Alunos, Financeiro Individual e Transferências (`StudentsView.tsx`)
- **Finalidade**: Cadastro, acompanhamento pedagógico, financeiro individual, histórico de pagamentos e transferências de alunos do instrutor.
- **Recursos Principais**:
  - Tabela responsiva com busca instantânea por nome ou CPF mascarado, filtros por Categoria (A, B, etc.) e Status (Em Andamento, Concluído, Cancelado).
  - Modal de cadastro direto de aluno pelo instrutor com campos obrigatórios: Nome, CPF completo, Telefone, Categoria, Pacote Contratado e Observações Iniciais.
  - **Ficha Pedagógica e Financeira do Aluno**:
    - Radar de habilidades (baliza, embreagem, trânsito pesado, conversões, rodovia, postura defensiva, simulado), histórico de aulas ministradas e parecer do instrutor.
    - **Financeiro & Recibos do Aluno**: Resumo financeiro imediato com Total Contratado, Total Pago / Amortizado e Saldo Devedor Restante.
    - Tabela de comprovantes e pagamentos registrados para o aluno com data, forma, valor, código de autenticação e botão **"Emitir Recibo"** individual para cada recebimento.
    - Botão **"+ Novo Recibo"**: Permite emitir recibo personalizado avulso, por parcela ou por período com 1 clique.
  - **Relatório Geral de Pagamentos de Alunos**:
    - Modal acessado pelo botão no cabeçalho com filtros por período (*Todos os Períodos*, *Este Mês*, *Mês Passado*, *Este Ano*).
    - Cards de totais: Total Recebido no Período, Quantidade de Comprovantes e Ticket Médio.
    - Tabela de pagamentos com Nome do Aluno, CPF, Data, Forma, Valor e botão para emitir o recibo oficial.
  - **Transferência Formal de Aluno (`StudentTransferModal.tsx`)**:
    - Permite repassar o aluno para outro instrutor credenciado.
    - Exige preenchimento obrigatório do **Motivo Formal da Transferência**.
    - Mantém 100% das aulas já concluídas preservadas.
    - Cria registro permanente no `StudentTransferHistory` e log de auditoria LGPD com autoria e timestamp.

### TELA 11: Gestão de Pacotes de Aulas e Planos (`PackagesManager.tsx`)
- **Finalidade**: Criação e administração dos planos comerciais oferecidos pelo instrutor.
- **Recursos Principais**:
  - Listagem dos pacotes em formato de cards com distinção visual entre **Ativo** e **Pausado**.
  - Modal de criação e edição com os seguintes parâmetros:
    - **Nome do Pacote**: Ex: "Pacote CNH B Completo 20 Aulas", "Intensivo Baliza e Garagem", "Treinamento para Habilitados Recém-Aprovados".
    - **Categoria de CNH**: A (Moto), B (Carro), AB (Carro e Moto), C (Caminhão), D (Ônibus), E (Carreta).
    - **Quantidade de Aulas Práticas**: Configurável (padrão 20 aulas ou avulso).
    - **Valor Total em Reais (R$)**: Armazenado em centavos para precisão centesimal.
    - **Formas de Pagamento Aceitas**: À Vista, Parcelado no Cartão, Negociado Direto, ou Todas as Opções.
    - **Condições Especiais**: Desconto percentual configurável para pagamento à vista (%) e número máximo de parcelas no cartão.
    - **Descrição Comercial**: Texto explicativo das competências incluídas.
  - Botão de ativação/pausa de pacote (pacotes pausados não aparecem para novos alunos, mas mantêm contratos vigentes).
  - Botão de clonagem rápida para criar variações de pacotes com 1 clique.

### TELA 12: Agenda de Aulas Práticas (`ScheduleView.tsx`)
- **Finalidade**: Agendamento, controle de presença e avaliação de aulas diurnas e noturnas.
- **Recursos Principais**:
  - **Horário Estendido (06:00 às 00:00)**: Suporta aulas desde a primeira hora da manhã até a meia-noite para cumprimento de exigências de direção noturna do CONTRAN.
  - Modos de visualização: Visão Diária detalhada e Visão Semanal em grade.
  - Modal de agendamento de aula: Seleção de aluno matriculado, data, horário de início e término, veículo a ser utilizado e foco pedagógico (Ex: Baliza, Estacionamento, Trânsito Urbano, Rodovia, Noturna).
  - **Lançamento de Presença e Nota de Desempenho**: O instrutor registra se o aluno compareceu ou faltou, atribui nota de 1 a 10 e assinala competências trabalhadas na sessão.
  - **Bloqueio de Horários**: Permite que o instrutor reserve slots para descanso, almoço, manutenção veicular ou compromissos particulares, impedindo agendamentos no período.

### TELA 13: Gestão Financeira Completa, DRE e IRPF Carnê-Leão (`FinanceView.tsx`)
- **Finalidade**: Controle financeiro profissional com fluxo de caixa, cobranças, emissão de recibos, DRE e relatório fiscal para IRPF (Carnê-Leão para autônomos).
- **Sub-Abas Especializadas**:
  1. **Contas a Receber (Recebíveis)**:
     - Tabela detalhada de parcelas e contratos dos alunos com status (Pago, Pendente, Vencido).
     - Baixa manual de pagamento registrando forma (PIX, Cartão, Dinheiro, Transferência) e número de comprovante.
     - **Gerador de Cobrança PIX**: Criação instantânea de chave PIX com QR Code de alta resolução e Copia e Cola.
     - **Histórico de Recebimentos Realizados & Emissão de Recibos**: Relação de todos os pagamentos baixados com dados do pagador, CPF, data, método, código de autenticação e botão **"Emitir Recibo"** oficial.
     - **Recibo Oficial em Via Única Digital**: Emissão de comprovante em layout vetorial moderno (Via do Aluno / Pagador), sem picote físico nem linha de corte ("✄"), com data formatada no padrão brasileiro (`DD/MM/YYYY`), valor por extenso automático (`numberToWordsBRL`), identificação do aluno com CPF protegido, credencial do instrutor e autenticação digital inviolável (`AUT-XXXXXX`), pronto para download em PDF ou compartilhamento instantâneo via WhatsApp.
  2. **Gestão de Despesas Operacionais**:
     - Lançamento de saídas com categorização profissional (*Combustível*, *Manutenção*, *Seguro*, *Taxas DETRAN*, *Alimentação*, *Marketing*).
     - Associação opcional da despesa com veículo específico da frota.
  3. **Metas de Investimento e Reservas (Planejamento Patrimonial e de Frota)**:
     - Planejamento estratégico de médio e longo prazo (Reserva de Emergência, Troca Programada de Frota exigida pelo DETRAN, Cursos de Especialização, Simuladores e Infraestrutura).
     - **Criação de Objetivos**: Definição de título, categoria, meta total (R$), aporte mensal sugerido (R$) e data prevista de conclusão.
     - **Edição em Tempo Real**: Botão de lápis em cada card abrindo modal completo para ajuste de título, categoria, valor da meta, aporte mensal e conciliação do valor já acumulado com o saldo real em banco.
     - **Exclusão Rastreada**: Botão de lixeira com confirmação para arquivar objetivos descontinuados, gerando registro auditado em `auditLogs`.
     - **Aporte Rápido do Mês**: Botão "+ Aporte do Mês" para integralizar cotas mensais diretamente ao saldo acumulado em 1 clique.
     - **Barra de Progresso Dinâmica**: Percentual visual comparando o valor acumulado em caixa com o teto estabelecido.
     - **Banner Integrado com Saúde Financeira**: Acesso direto ao módulo de diagnóstico, regras do Detran e simulador de custos de aula.
  4. **Demonstrativo do Resultado do Exercício (DRE)**:
     - Relatório gerencial consolidando Receita Bruta, Taxas de Intermediação/Cartão, Receita Líquida, Despesas Operacionais e Lucro Líquido do Exercício.
  5. **IRPF / Carnê-Leão (Livro-Caixa do Instrutor Autônomo)**:
     - **Ano-Calendário Selecionável** (2026, 2025, 2024).
     - **Resumo Fiscal Global**: Receita Bruta Anual (PF), Despesas Livro-Caixa Dedutíveis, Rendimento Líquido Tributável (Base Carnê-Leão) e Investimentos Acumulados.
     - **Apuração Mensal do Carnê-Leão**: Tabela de 12 meses (Janeiro a Dezembro) contendo Receita Bruta, Livro-Caixa, Líquido Tributável e quantidade de alunos pagantes no mês.
     - **Discriminação Individual por Aluno (Fontes Pagadoras PF com CPF)**: Tabela completa exigida pela Receita Federal, listando cada aluno pagador, CPF obrigatório, telefone, valor total anual pago, formas de pagamento e total de recibos gerados.
     - **Despesas Dedutíveis do Livro-Caixa**: Consolidação por categoria operacional (Combustível, Manutenção do Veículo de Instrução, Seguro e Taxas Detran/CFC).
     - **Investimentos e Reserva de Manutenção**: Aportes patrimoniais para expansão da atividade.
     - **Exportação Multiformato**:
       - Botão **"Baixar Relatório Fiscal PDF"**: Gera PDF oficial completo com cabeçalho contábil, tabelas e rodapés de declaração.
       - Botão **"CSV p/ Contador"**: Exporta arquivo `.csv` formatado pronto para importação direta no software do escritório de contabilidade ou preenchimento do Carnê-Leão Web.

### TELA 13B: Saúde Financeira & Blindagem Estratégica (`FinancialHealthView.tsx`)
- **Finalidade**: Educação financeira aplicada e gestão de risco para que o instrutor de trânsito e o CFC trabalhem com estabilidade, previnam a obsolescência da frota pelo DETRAN, monitorem sua margem unitária por aula e alcancem independência sem sobressaltos.
- **Recursos e Módulos Integrados**:
  1. **Score de Saúde Financeira (0 a 100) & Termômetro Dinâmico**:
     - Avalia em tempo real a cobertura da reserva de emergência (meses de custos fixos cobertos), taxa de inadimplência, idade da frota e margem operacional.
     - Classificação visual: *Crítico*, *Atenção*, *Bom (Estável)* e *Excelente (Negócio Blindado)*.
  2. **Os 4 Pilares da Blindagem do Instrutor de Trânsito**:
     - **Pilar 1: A Regra dos 4 Potes**: Metodologia de repartição de cada pagamento recebido (40% Pró-labore livre do instrutor, 25% Despesas operacionais imediatas, 20% Depreciação e fundo de troca do veículo, 15% Reserva de emergência e Carnê-Leão). Inclui simulador de pacotes em tempo real.
     - **Pilar 2: A Armadilha da Frota Vencida no DETRAN**: Alerta sobre o limite de 8 anos para automóveis (Cat B) e 5 anos para motocicletas (Cat A), acrescido da provisão obrigatória do kit de pedais de duplo comando e laudo do INMETRO (CSV).
     - **Pilar 3: Manutenção Preventiva vs. Quebra no Exame**: Análise de perdas por quebra de embreagem ou suspensão com alunos e cálculo do prejuízo de dias parados.
     - **Pilar 4: Blindagem Fiscal e Carnê-Leão**: Como emitir recibos com CPF do aluno, deduzir custos de combustível no Livro-Caixa e evitar multas da Receita Federal.
  3. **Calculadora Interativa de Custo Real da Aula Prática (50 min)**:
     - Permite parametrizar preço do combustível, consumo urbano (km/l), km médio por aula (12 a 16 km), custos fixos de seguro/IPVA e média de aulas/mês.
     - Apura instantaneamente: Custo de combustível por aula, rateio fixo, desgaste de pneus/óleo, Custo Total por Aula, Lucro Líquido por Aula e Margem Percentual Real.
  4. **Checklist Interativo de Ação Anti-Aperto**:
     - 5 tarefas essenciais do mês com persistência no armazenamento local e links diretos para telas de ação (Recebíveis, Despesas, Metas, Frota e WhatsApp).

### TELA 14: Central de Cobranças e Lembretes por WhatsApp (`WhatsAppRemindersView.tsx`)
- **Finalidade**: Comunicação automatizada e redução de inadimplência e faltas em aulas práticas.
- **Recursos Principais**:
  - Modelos profissionais de mensagens prontos para disparo:
    - *Lembrete de Aula Prática*: Informa dia, horário e local de encontro da aula com recomendação de calçado adequado e documento de identidade;
    - *Aviso de Vencimento de Parcela*: Mensagem cordial alertando que a parcela vencerá em breve;
    - *Cobrança de Parcela Vencida com PIX*: Mensagem informativa com valor do débito e chave PIX Copia e Cola para quitação imediata;
    - *Confirmação de Matrícula*: Boas-vindas ao candidato com detalhes do plano contratado;
    - *Parabéns pela Aprovação*: Mensagem comemorativa após o aluno ser aprovado no exame prático do DETRAN.
  - Disparo nativo sem intermediários pagos através de deep link padrão da API do WhatsApp (`https://wa.me/55[telefone]?text=[mensagem]`).
  - Histórico de lembretes enviados registrado em `WhatsAppReminderLog`.

### TELA 15: Central de Relatórios Oficiais e Impressão (`ReportsView.tsx`)
- **Finalidade**: Geração de documentos formais para arquivamento no CFC e apresentação a órgãos de trânsito.
- **Recursos Principais**:
  - **Ficha Cadastral e Pedagógica Completa do Aluno**:
    - Layout oficial adaptado ao formato de folha A4 com regras CSS de impressão (`@media print` e `-webkit-print-color-adjust: exact`).
    - Dados do candidato (com proteção LGPD do CPF).
    - Dados do instrutor credenciado e identificação da autoescola.
    - Pacote de aulas contratado e formas de pagamento.
    - Tabela completa de aulas práticas realizadas com data, horários, veículo e notas.
    - Histórico formal de eventuais transferências de instrutores com motivo.
    - Campo oficial de assinaturas físicas/digitais do Instrutor e do Aluno para homologação no DETRAN.
  - **Relatório de Desempenho Financeiro e DRE**: Exportação do fechamento mensal para fins contábeis.
  - **Relatório de Frequência de Aulas**: Resumo de assiduidade e percentual de aproveitamento.
  - **Visualizador de Auditoria LGPD (`AuditLogViewer.tsx`)**: Tabela cronológica com busca e paginação de todas as transações, contendo: Data/Hora, Usuário Autor, Ação Executada, Entidade Afetada e IP/Fingerprint de origem.

### TELA 16: Portal do Aluno (`StudentPortal.tsx`)
- **Finalidade**: Espaço exclusivo e restrito do candidato autenticado.
- **Recursos Principais**:
  - **Identificação do Instrutor Responsável**: Exibe foto, nome, credencial e botão para contato direto por WhatsApp ou telefone.
  - **Progresso Pedagógico**: Barra percentual de evolução demonstrando quantas aulas foram executadas versus a carga horária total contratada (Ex: "14 de 20 aulas concluídas - 70%").
  - **Agenda de Próximas Aulas**: Lista das aulas confirmadas com data, horário e ponto de encontro.
  - **Extrato Financeiro e Pagamento PIX**:
    - Relação de parcelas pagas e parcelas pendentes.
    - Botão que gera instantaneamente a chave PIX Copia e Cola para pagamento sem precisar solicitar ao instrutor.
  - **Quadro de Habilidades Prontas para Exame**: Acompanhamento das notas atribuídas pelo instrutor nos fundamentos de baliza, controle de embreagem, conversões, rodovia e simulação de exame prático.

### TELA 17: Cabeçalho do Sistema e Barra de Navegação Mobile (`Header.tsx`)
- **Finalidade**: Navegação principal, alternância de perfis e indicador de conectividade.
- **Recursos Principais**:
  - Exibição da logomarca oficial e nome da organização ou CFC ativo.
  - **Indicador de Sincronização Online / Offline**: Exibe badge pulsante verde quando conectado e amarelo com contador de fila de sincronização pendente quando em modo desconectado.
  - **Botão Exclusivo do Dossiê & Agentes de Segurança**: Renderizado estritamente para o Administrador Master (`cassiordcosta@gmail.com`).
  - Menu do usuário com exibição do nome, papel e botão de logout seguro.
  - **Barra de Navegação Inferior Mobile**: Menu tátil fixado na base da tela com alvos de toque maiores que 44x44px (padrão WCAG AA), garantindo que o instrutor ou administrador navegue com facilidade pelo celular enquanto está em campo.

### TELA 18: Conector & Migrador Supabase / PostgreSQL (`SupabaseMigrationModal.tsx`)
- **Finalidade**: Integração com banco de dados relacional externo (Supabase / PostgreSQL), geração de DDL SQL, teste de conectividade e sincronização de dados via API REST ou Dump SQL.
- **Recursos Principais**:
  - **Aba 1: Credenciais Supabase**: Configuração e teste ativo da `Project URL` e `API Key` (anon ou service_role) com diagnóstico de rede em tempo real.
  - **Aba 2: Esquema Relacional SQL (DDL Completo)**: Geração do script oficial com 12 tabelas relacionais (`organizations`, `users`, `students`, `vehicles`, `lessons`, `accounts_receivable`, `payment_records`, `expenses`, `investments`, `package_offers`, `audit_logs`), chaves primárias, chaves estrangeiras com regras de cascata (`ON DELETE CASCADE` e `ON DELETE RESTRICT`), validações de maioridade (`idade >= 18`) e índices de busca. Inclui botões para copiar com 1 clique e baixar o arquivo `.sql`.
  - **Aba 3: Cópia e Sincronização**: Transmissão direta em lotes para a API PostgREST do Supabase com barra de progresso visual percentual, ou exportação completa de comandos transacionais `INSERT INTO` (Dump SQL).

---

## 4. TODOS OS TIPOS DE CADASTROS DO SISTEMA

Abaixo está o detalhamento técnico de todas as entidades de cadastro manipuladas pelo sistema:

### 4.1 Cadastro de Organizações (CFCs / Autoescolas ou Instrutores Autônomos)
- **Atributos**: ID único, Razão Social / Nome Fantasia, Tipo (`INSTRUTOR_AUTONOMO` ou `AUTOESCOLA_CFC`), CNPJ/CPF, Telefone, E-mail oficial, Cidade, Estado (UF), Status (`ATIVO`, `BLOQUEADO`, `TESTE`), Plano contratado (`BASICO`, `PRO`, `ENTERPRISE`), Data de criação.

### 4.2 Cadastro de Usuários (Contas de Acesso)
- **Atributos**: ID único, Vínculo de Organização (`organizacaoId`), Nome Completo, E-mail (chave de login), Papel de Acesso (`SUPER_ADMIN`, `ADMIN_ORG`, `INSTRUTOR`, `ALUNO`), Telefone celular, Últimos 4 dígitos do CPF (`cpfUltimos4`), Hash do CPF (`cpfFingerprint`), CPF Mascarado (`cpfMascarado`), CPF Completo protegido para recuperação (`cpfCompleto`), Status do 2FA (`twoFactorAtivo`), Chave Secreta 2FA (`twoFactorSecret`), Data do último acesso e URL do Avatar.

### 4.3 Cadastro de Alunos (Candidatos à Habilitação)
- **Atributos**: ID único, Vínculo de Organização (`organizacaoId`), Vínculo de Instrutor Responsável (`instrutorId` - **obrigatório**), Nome Completo, E-mail, Telefone/WhatsApp, CPF Mascarado com padrão LGPD, Hash do CPF, Data de Nascimento, Idade apurada (mínimo legal de 18 anos), Categoria de CNH pretendida (A, B, AB, C, D, E), Status Cadastral (`EM_ANDAMENTO`, `CONCLUIDO`, `CANCELADO`), Aulas Práticas Cumpridas, Carga Horária Total Contratada, Objeto de Habilidades Pedagógicas (`StudentSkills`), Observações Técnicas do Instrutor, Data de Matrícula, ID do Pacote Contratado, Nome do Pacote e Array de Histórico de Transferências.

### 4.4 Cadastro de Pacotes de Aulas e Planos
- **Atributos**: ID único, Vínculo de Organização, Vínculo de Instrutor (`instrutorId`), Nome Comercial do Pacote, Carga Horária em Aulas (padrão 20 ou avulso), Categoria de CNH, Valor Total em Centavos (`valorCentavos`), Forma de Pagamento Permitida (`A_VISTA`, `PARCELADO_CARTAO`, `NEGOCIADO`, `TODAS`), Máximo de Parcelas no Cartão, Percentual de Desconto para Pagamento à Vista, Descrição Comercial detalhada, Status de Ativação (`ativo: boolean`) e Data de Criação.

### 4.5 Cadastro de Veículos e Frota
- **Atributos**: ID único, Vínculo de Organização, Modelo e Marca do Veículo, Placa Oficial Mercosul, Ano de Fabricação, Tipo de Veículo (`CARRO`, `MOTO`, `CAMINHAO`, `ONIBUS`), Status Operacional (`DISPONIVEL`, `EM_AULA`, `MANUTENCAO`), Quilometragem Atual (`kmAtual`), Quilometragem da Próxima Revisão Obrigatória (`proximaRevisaoKm`).

### 4.6 Cadastro de Aulas Práticas (Agenda de Instrução)
- **Atributos**: ID único, Vínculo de Organização, Aluno Selecionado (`alunoId`), Instrutor Ministrante (`instrutorId`), Veículo Utilizado (`veiculoId`), Data da Aula (`YYYY-MM-DD`), Horário de Início (`HH:mm`), Horário de Término (`HH:mm`), Tópico Pedagógico da Aula, Status da Sessão (`AGENDADA`, `EM_ANDAMENTO`, `CONCLUIDA`, `CANCELADA`, `FALTA`), Observações do Instrutor, Nota da Sessão (1 a 10), Lista de Competências Trabalhadas e Timestamp de Criação.

### 4.7 Cadastro de Contas a Receber (Receitas / Cobranças)
- **Atributos**: ID único, Vínculo de Organização, Aluno Pagador (`alunoId`), Pacote Vinculado (`pacoteId`), Descrição da Cobrança, Valor Total em Centavos (`valorTotalCentavos`), Valor Efetivamente Pago em Centavos (`valorPagoCentavos`), Saldo Devedor em Centavos (`saldoDevedorCentavos`), Data de Vencimento, Status de Liquidação (`PENDENTE`, `PARCIAL`, `PAGO`, `VENCIDO`, `CANCELADO`), Código PIX Copia e Cola (`pixPayload`), URL do QR Code PIX, Total de Parcelas e Data de Emissão.

### 4.8 Cadastro de Registros de Pagamento (Baixas de Títulos)
- **Atributos**: ID único, Vínculo de Organização, Referência da Conta a Receber (`contaReceberId`), Aluno (`alunoId`), Valor Pago em Centavos (`valorCentavos`), Método de Pagamento (`PIX`, `CARTAO_CREDITO`, `DINHEIRO`, `TRANSFERENCIA`), Número de Parcelas, Taxa de Intermediação em Centavos, Data e Hora do Pagamento, Número do Comprovante Bancário e Observações.

### 4.9 Cadastro de Despesas Operacionais (Contas a Pagar)
- **Atributos**: ID único, Vínculo de Organização, Descrição do Gasto, Categoria da Despesa (`COMBUSTIVEL`, `MANUTENCAO_VEICULO`, `SEGURO`, `TAXAS_DETRAN`, `ALIMENTACAO`, `MARKETING`, `SISTEMAS_TELEFONIA`, `OUTROS`), Veículo Relacionado (opcional), Valor em Centavos (`valorCentavos`), Data de Vencimento, Data de Pagamento Efetivo, Status (`PENDENTE` ou `PAGA`) e URL/Arquivo do Comprovante.

### 4.10 Cadastro de Metas Financeiras e Investimentos
- **Atributos**: ID único, Vínculo de Organização, Título da Meta, Categoria (`RESERVA_EMERGENCIA`, `FROTA_NOVO_VEICULO`, `CURSOS_ESPECIALIZACAO`, `EQUIPAMENTOS_SIMULADORES`, `INFRAESTRUTURA`), Valor Meta em Centavos, Valor já Acumulado em Centavos, Aporte Mensal Programado em Centavos, Data de Início, Data Prevista para Atingimento da Meta e Anotações Estratégicas.

### 4.11 Cadastro de Histórico Perpétuo de Transferências
- **Atributos**: ID único, Vínculo de Organização, Identificação do Aluno (ID, Nome, CPF Mascarado), Identificação do Instrutor Anterior (ID e Nome), Identificação do Novo Instrutor (ID e Nome), Motivo Formal Detalhado da Mudança, Quantidade de Aulas Práticas Cumpridas até a data da transferência, Data e Hora da Transferência e Identificação do Autor da Operação (ID e Nome).

### 4.12 Cadastro de Logs de Auditoria LGPD (`AuditLog`)
- **Atributos**: ID único, Vínculo de Organização, ID e Nome do Usuário Responsável, Ação Executada (Ex: `CRIAR_ALUNO`, `TRANSFERIR_ALUNO`, `RECEBER_PAGAMENTO`, `ALTERAR_SENHA`), Entidade Afetada, ID do Objeto, Detalhes Textuais da Alteração, Endereço IP / Fingerprint da Conexão e Timestamp Imutável ISO 8601.

---

## 5. REGRAS DE NEGÓCIO E POLÍTICAS DE INTEGRIDADE

1. **Regra Impeditiva: 1 Aluno (CPF) = 1 Instrutor**:
   - Cada CPF de aluno só pode estar vinculado a **um único instrutor** de cada vez.
   - Qualquer tentativa de cadastrar um CPF já existente gera bloqueio imediato com aviso claro de alocação prévia.
2. **Proibição de Alunos Avulsos sem Instrutor**:
   - A plataforma impede o auto-cadastro solto. Todo aluno obrigatoriamente se registra por meio da indicação e vínculo com um instrutor credenciado.
3. **Preservação Perpétua de Histórico de Ensino**:
   - Transferências de alunos entre instrutores **nunca apagam aulas realizadas, notas ou histórico**. O novo instrutor assume a continuidade pedagógica exatamente de onde o aluno parou.
4. **Precisão Centesimal Financeira**:
   - Todos os valores monetários são calculados em centavos inteiros (`number` inteiro) para eliminar imprecisões de arredondamento inerentes a números de ponto flutuante (*floating point issues*).
5. **Horários Noturnos das 06:00 às 00:00**:
   - A agenda atende aos parâmetros legais das aulas práticas noturnas estipuladas pelo art. 158 do CTB.
6. **Privacidade e LGPD**:
   - O CPF do aluno é exibido de forma mascarada nas listagens e relatórios (`***.***.123-45`), prevenindo vazamento de dados sensíveis em conformidade com a Lei 13.709/2018.

---

## 6. GESTÃO DO FINANCEIRO EM DETALHES

O módulo financeiro do sistema foi estruturado para fornecer autonomia contábil tanto para o instrutor autônomo quanto para a direção do CFC:

1. **Contas a Receber e Carnê de Parcelas**:
   - Na contratação de um pacote, o sistema divide automaticamente o valor acordado no número de parcelas escolhido, gerando o cronograma de vencimentos.
   - Cada parcela pode ser baixada individualmente mediante comprovação de recebimento.
2. **Tecnologia de Cobrança PIX Integrada**:
   - Gera dinamicamente a string EMV padrão do Banco Central com chave PIX, identificador da transação e valor em centavos.
   - Fornece botão de cópia instantânea ("PIX Copia e Cola") e renderiza imagem de QR Code escaneável por qualquer aplicativo bancário.
3. **Plano de Contas para Despesas Operacionais**:
   - Permite ao instrutor lançar todos os custos inerentes à sua profissão (combustível diário, revisões periódicas de suspensão e freios, seguro veicular com cobertura para terceiros e aprendizes, taxas sindicais e do DETRAN).
4. **Metas de Reserva e Expansão**:
   - Ferramenta de educação financeira que incentiva a criação de colchão de liquidez para imprevistos (ex: quebra de veículo de trabalho) e programação de troca de veículo a cada 3 ou 5 anos.
5. **DRE Automatizado**:
   - Consolida receitas e despesas no período selecionado, informando com precisão contábil o **Lucro Líquido Real**, permitindo ao instrutor saber exatamente quanto sobrou no mês.

---

## 7. GESTÃO DE PLANOS E PACOTES DE AULAS

1. **Autonomia de Criação por Instrutor**:
   - O instrutor não depende de tabelas pré-fixadas; ele tem autonomia comercial para criar planos ajustados ao mercado local da sua cidade.
2. **Configuração Comercial Flexível**:
   - Carga horária ajustável (ex: pacote de 20 aulas para 1ª habilitação, pacote de 10 aulas para adição de categoria, pacote de 5 aulas para aperfeiçoamento de baliza).
   - Definição de regras de desconto: incentivo a pagamentos à vista via PIX (ex: 5% a 10% de desconto) ou parcelamento facilitado em até 12x no cartão.
3. **Vínculo Automático com a Matrícula**:
   - Ao se matricular pelo link do instrutor, o aluno seleciona o pacote desejado; o sistema já configura a quantidade de aulas contratadas no cadastro pedagógico e lança a cobrança no financeiro.

---

## 8. CATÁLOGO COMPLETO DE RELATÓRIOS DO SISTEMA

1. **Ficha Oficial do Aluno para Impressão / PDF (A4)**:
   - Documento padrão para comprovação pedagógica perante a fiscalização do DETRAN e arquivo do CFC.
   - Inclui cabeçalho do CFC, dados protegidos do aluno, carga horária cumprida, notas por habilidade, histórico de transferências e campos para assinaturas formais.
2. **Relatório Gerencial Financeiro e DRE**:
   - Extrato consolidado de faturamento, recebimentos efetivados, valores a vencer e despesas categorizadas com cálculo de margem líquida.
3. **Relatório de Aulas e Frequência**:
   - Listagem cronológica de todas as sessões práticas ministradas, veículos empregados, quilometragem percorrida e faltas registradas.
4. **Relatório de Integridade de Cadastros (Master)**:
   - Relatório técnico do Administrador Master contendo o diagnóstico de consistência da base de dados, lista de todos os instrutores e faturamento da rede.
5. **Livro de Auditoria e Conformidade LGPD**:
   - Registro cronológico imutável com filtros avançados para auditorias forenses e investigações de acessos indevidos.
6. **Recibo Digital de Pagamento de Aulas Práticas (PDF e WhatsApp)**:
   - Documento emitido em PDF direto pelo sistema como comprovante digital de pagamento (Via do Aluno), sem picote ou duplicidade, pronto para envio direto via WhatsApp ou e-mail.
   - Contém número sequencial, valor numérico e valor por extenso em reais (`numberToWordsBRL`), identificação do aluno com CPF, identificação do instrutor, serviço prestado, modalidade (parcela, período ou quitação integral) e código criptográfico de autenticação digital (`AUT-XXXXXX`).
   - Botão integrado de disparo no WhatsApp com mensagem formatada e autenticação.
7. **Relatório Fiscal Anual para IRPF e Carnê-Leão (Livro-Caixa de Autônomo)**:
   - Relatório gerado em PDF e CSV estruturado para atender estritamente às exigências da Receita Federal do Brasil para profissionais autônomos que operam pelo Carnê-Leão Web.
   - Apuração mensal dos 12 meses do ano-calendário: Receita Bruta Não-Assalariada de Pessoas Físicas, Deduções do Livro-Caixa e Rendimento Tributável Líquido.
   - **Discriminação Individual por Aluno com CPF**: Listagem obrigatória contendo Nome, CPF do pagador, total pago no ano e formas de pagamento.
   - Despesas operacionais do Livro-Caixa agrupadas por categoria (combustível, manutenção veicular, taxas do Detran e seguro) e aportes em planos de investimento.
8. **Planilha CSV Formatada para Escritório de Contabilidade**:
   - Arquivo `.csv` gerado com 1 clique para importação direta em softwares fiscais e contábeis de contadores parceiros.
9. **Relatório Geral de Pagamentos por Período**:
   - Visualização consolidada acessada na gestão de alunos, permitindo filtrar recebimentos por Mês Atual, Mês Anterior, Ano Corrente ou Histórico Total, com cálculo dinâmico de ticket médio e atalho para emitir recibos individuais.

---

## 9. AMBIENTE DO ADMINISTRADOR MASTER, GESTÃO DE CFCS E PLANOS SAAS

O Administrador Master possui o controle supremo e irrestrito sobre todo o ecossistema da plataforma:
- **E-mail Soberano Designado**: `cassiordcosta@gmail.com`
- **Gestão Centralizada de Instituições e CFCs**:
  - Consulta detalhada da ficha cadastral de cada autoescola/instrutor, incluindo seus instrutores vinculados, alunos ativos e métricas financeiras.
  - Edição completa de dados, alteração de plano contratado, prorrogação de vigência e valor da mensalidade.
  - **Controle Granular de Módulos (Menu Override)**: O Master pode ligar ou desligar individualmente qualquer um dos 16 módulos do sistema para uma organização específica através de caixas de seleção (*checkboxes*).
  - **Geração e Envio de Chaves de Acesso**: Geração de chaves criptográficas exclusivas (`KEY-CFC-XXXXXX` / `KEY-INST-XXXXXX`) e encaminhamento instantâneo com mensagem formatada para WhatsApp ou E-mail.
  - **Aprovação Obrigatória de Novos Cadastros**: Nenhum novo usuário entra na plataforma sem a liberação explícita do Master. Solicitações de auto-cadastro entram como `PENDENTE_APROVACAO` e aguardam autorização e concessão de chave.
  - **Reset de Senha de Usuários pelo Master**: O Administrador Master pode gerar uma nova senha temporária para qualquer instrutor ou gestor da organização com 1 clique.
  - **Bloqueio e Desbloqueio**: Suspensão manual ou por inadimplência com motivo registrado.
  - **Exclusão de Organizações**: Remoção segura de tenants com preservação de integridade.

### 9.1 Matriz Oficial dos 3 Planos SaaS + Plano DEMO

| Recurso / Módulo | DEMO (Degustação) | BÁSICO (Operacional) | AVANÇADO (Profissional) | MASTER (CFC Enterprise) |
| :--- | :---: | :---: | :---: | :---: |
| **Público Recomendado** | Visitante avaliando | Instrutor autônomo | Instrutores experientes | Autoescolas e CFCs |
| **Preço Sugerido** | **Grátis (7 dias)** | **R$ 69,90 / mês** | **R$ 139,90 / mês** | **R$ 249,90 / mês** |
| **Limite de Alunos Ativos** | Até 3 alunos | Até 25 alunos | Até 100 alunos | **Ilimitado** |
| **Limite de Instrutores** | 1 instrutor | 1 instrutor | Até 3 instrutores | **Ilimitado** |
| **Painel Geral & Métricas** | Sim | Sim | Sim | Sim |
| **Alunos & Matriz CONTRAN** | Sim | Sim | Sim | Sim |
| **Agenda Prática (06h às 00h)** | Sim | Sim | Sim | Sim |
| **Contas a Receber & PIX** | Não | Sim | Sim | Sim |
| **Catálogo de Pacotes/Planos** | Não | Sim | Sim | Sim |
| **Despesas do Veículo/Oficina** | Não | Não | Sim | Sim |
| **Metas de Investimento & Frota**| Não | Não | Sim | Sim |
| **DRE - Demonstrativo Gerencial**| Não | Não | Sim | Sim |
| **Recibo Digital Oficial Aluno** | Não | Não | Sim | Sim |
| **Cobrança/Lembretes WhatsApp**| Não | Não | Sim | Sim |
| **Relatórios e Ficha A4 PDF** | Não | Não | Sim | Sim |
| **Saúde Financeira & DETRAN** | Não | Não | Não | **Sim** |
| **IRPF / Carnê-Leão (PDF/CSV)** | Não | Não | Não | **Sim** |
| **Gestão de Frota Veicular** | Não | Não | Não | **Sim** |
| **Múltiplos Instrutores CFC** | Não | Não | Não | **Sim** |
| **Auditoria LGPD Perpétua** | Não | Não | Não | **Sim** |

### 9.2 Ferramenta de Varredura de Integridade (`verifyCadastrosIntegrity`)
- Algoritmo que executa validação cruzada entre Alunos, Instrutores, Organizações, Aulas e Pagamentos.
- Verifica:
  - Se existem alunos sem instrutor atribuído ou vinculados a instrutor inexistente;
  - Se há aulas práticas sem instrutor ou aluno associado;
  - Se há contas a receber sem titular correspondente;
  - Se existem CPFs duplicados na base;
  - Se existem agendamentos com sobreposição de horários para o mesmo instrutor ou veículo.
- **Ação Corretiva Imediata**: Em caso de descredenciamento ou substituição de instrutor, o Administrador Master utiliza o modal de **Reatribuição de Alunos** para transferir a carteira de alunos com 1 clique, sem perdas pedagógicas.
- **Acesso ao Dossiê**: O botão do Dossiê Técnico é restrito exclusivamente ao Master, garantindo sigilo das regras de segurança e agentes de governança.



### 9.3 Ferramenta de Limpeza Segura para Produção (Modo Go-Live)
- **Finalidade**: Preparar a base de dados para a entrada em produção real com clientes e alunos verdadeiros.
- **Segurança e Preservação Absoluta**:
  - Remove com segurança todos os registros de teste e demonstração (alunos fictícios Pedro e Mariana, histórico simulado de aulas, contas a receber de teste e despesas fictícias).
  - **Preserva 100% intacta a conta do Administrador Master (`cassiordcosta@gmail.com`)** com permissão soberana `SUPER_ADMIN`.
  - **Preserva a Organização Principal** vinculada com o plano `MASTER` e chave mestra.
  - Registra o evento de inicialização `SISTEMA_GOLIVE_LIMPEZA` no livro de auditoria forense.
- **Localização**: Console Master → Aba "Manutenção & Banco Demo" → Botão "Limpar e Iniciar Produção".

### 9.4 Módulo de Integração, Migração e Esquema Relacional Supabase (PostgreSQL)
- **Finalidade**: Permitir ao Administrador Master conectar a plataforma a um banco relacional externo PostgreSQL gerenciado no Supabase.
- **Recursos Principais**:
  - **Gerador de DDL Oficial com Integridade Relacional**:
    - Script SQL pronto para execução no SQL Editor do Supabase criando 12 tabelas relacionais (`organizations`, `users`, `students`, `vehicles`, `lessons`, `accounts_receivable`, `payment_records`, `expenses`, `investments`, `package_offers`, `audit_logs`).
    - Chaves estrangeiras com regras de cascata (`ON DELETE CASCADE` para isolamento por organização e `ON DELETE RESTRICT` para vínculos de instrutores).
    - Regras de integridade rígidas: restrição de idade legal do Código de Trânsito Brasileiro (`idade >= 18`), integridade financeira em centavos inteiros (eliminando erros de arredondamento) e notas de 1 a 10.
    - Criação automática de índices de alta performance para queries por aluno, instrutor, data e organização.
  - **Conector Nativo via API REST PostgREST**:
    - Teste de conectividade com a URL do projeto (`https://xxx.supabase.co`) e chave de API (`anon` ou `service_role`).
    - Sincronização e cópia em lotes com tratamento de erro e barra de progresso visual percentual.
  - **Gerador de Dump SQL Transacional**:
    - Exportação de script `.sql` completo com comandos `INSERT INTO ... ON CONFLICT DO NOTHING`, envolvidos em transação (`BEGIN / COMMIT`) para carga instantânea via terminal ou SQL Editor.
- **Localização**: Console Master → Botão "Supabase / PostgreSQL [SQL]" no menu de navegação ou aba "Manutenção & Banco Demo".

### 9.5 Fluxo Ágil de Aprovação de Cadastros e Gestão de Chaves de Acesso (Tokens)
- **Controle de Entrada (Zero-Trust)**: Nenhum novo usuário opera no sistema sem que o Administrador Master aprove sua solicitação. Cadastros de novos CFCs e instrutores entram com status `PENDENTE_APROVACAO`.
- **Card de Alerta e Aprovação com 1 Clique**:
  - Destaque no topo da aba "Instituições & CFCs" com o número de solicitações pendentes e botão "Aprovar & Gerar Chave".
  - Botão de aprovação direta na linha da tabela de instituições.
  - Ao aprovar, o status é alterado para `ATIVO` e uma chave de acesso segura é emitida imediatamente (`KEY-CFC-XXXXXX` / `KEY-INST-XXXXXX`).
- **Encaminhamento Multicanal**:
  - Modal com visualização da chave, botão de cópia e botões de disparo direto:
    - **WhatsApp**: Abre a conversa com mensagem cordial pré-formatada contendo nome da instituição, plano liberado, chave de acesso e link direto de login.
    - **E-mail**: Disparo com assunto e corpo configurados para envio formal.
  - Botão de regeneração para revogar e emitir nova chave em caso de perda ou suspeita de vazamento.

---

## 10. ARQUITETURA DE SEGURANÇA, AGENTES E BANCO DE DADOS

### 10.1 Agente de Monitoramento em Tempo Real (Watchdog Agent)
- Observa ativamente em background todas as transações, requisições e mutações de dados.
- Mede em tempo real a latência do sistema, saúde das entidades e integridade do storage.
- Classifica eventos por criticidade (`INFO`, `SECURE`, `WARNING`, `CRITICAL`).

### 10.2 Agente de Proteção e Travamento de Código (Code Guard Agent)
- Bloqueia modificações estruturais destrutivas acidentais geradas por automações ou terceiros sem autorização explícita do administrador.
- Mantém **Snapshots de Restauração** que permitem reverter o banco e esquemas para um ponto anterior com segurança instantânea.

### 10.3 Arquitetura de Dados Híbrida: Offline-First + Cloud Firestore
- **Operação Offline-First**: O instrutor pode ministrar aulas e registrar presenças em locais com sinal de internet fraco ou inexistente; os dados são persistidos localmente de forma segura.
- **Sincronização com Cloud Firestore**: Assim que a conexão é restabelecida, a fila de eventos (`SyncQueueItem`) sincroniza as operações com a nuvem do Firebase, garantindo backup perpétuo e integridade remota.
- **Regras de Segurança Estritas (`firestore.rules`)**:
  - Restrição de leitura e escrita baseada na autenticação (`request.auth != null`).
  - Cada instrutor só altera registros da sua organização e dos seus respectivos alunos.
  - O Administrador Master possui permissão de leitura e auditoria global.

---

## 11. RESPONSIVIDADE MOBILE E DESIGN SYSTEM

- **Diretriz Touch Target (WCAG 2.1 AA)**: Todos os botões, links de menus e alvos de toque possuem área mínima de **44 x 44 pixels**, evitando toques acidentais em smartphones.
- **Arquitetura Bottom-Sheet**: Todos os modais em telas móveis abrem suavemente a partir da borda inferior da tela, facilitando a operação com uma só mão pelo instrutor durante as aulas.
- **Proteção Contra Vazamento e Cortes de Texto**:
  - Grids flexíveis (`grid-cols-1 sm:grid-cols-2`);
  - Tabelas com rolagem horizontal suave e cabeçalhos fixos;
  - Cards informativos com quebra de linha inteligente (`break-words` e `text-ellipsis`), eliminando qualquer corte em telas pequenas de 320px a 375px.

---

## 12. ARQUITETURA DE BANCO DE DADOS, ENTIDADES, CAMPOS E RELACIONAMENTOS

### 12.1 Visão Geral da Modelagem de Dados
O banco de dados do **Sistema de Gestão de Direção** foi projetado com uma arquitetura híbrida de alta disponibilidade:
1. **Camada Operacional Local (Offline-First)**: Estruturada em memória e persistida via `LocalStorage` / `IndexedDB`, permitindo que instrutores ministrem aulas e computem frequências e notas mesmo sem conexão com a internet.
2. **Camada em Nuvem Persistente (Google Cloud Firestore)**: Banco de dados NoSQL NoOps, distribuído globalmente, com validação de esquema estrita via `firebase-blueprint.json` e regras de segurança granulares em `firestore.rules`.
3. **Padrão de Precisão Monetária em Centavos**: Nenhum valor financeiro é manipulado ou persistido como número de ponto flutuante (*float/double*). Todos os valores monetários utilizam o sufixo `Centavos` e tipo inteiro (ex: R$ 1.850,50 é armazenado como `185050`), prevenindo erros de arredondamento em balancetes e relatórios contábeis.
4. **Camada Criptográfica e LGPD de Documentos**: O CPF de alunos e instrutores é armazenado com 3 representações distintas:
   - `cpfMascarado` (ex: `***.***.892-01`): Para visualização operacional e impressão de relatórios sem expor dados sensíveis;
   - `cpfFingerprint`: Hash SHA-256 criptográfico unívoco, utilizado como índice de busca e trava de segurança anti-duplicidade em todo o sistema;
   - `cpfUltimos4`: Para confirmações ágeis de identidade e 2FA (Autenticação de Dois Fatores).
5. **Isolamento Estrito Multi-Tenancy**: Toda entidade operacional possui a chave de particionamento `organizacaoId`, garantindo que autoescolas e instrutores autônomos nunca tenham acesso cruzado aos dados uns dos outros.

---

### 12.2 Diagrama de Entidade-Relacionamento (DER) e Matriz de Cardinalidades

| Entidade Origem (1) | Cardinalidade | Entidade Destino (N) | Chave Estrangeira (FK) | Regra de Integridade Referencial |
| :--- | :---: | :--- | :--- | :--- |
| `organizations` | **1 : N** | `users` | `users.organizacaoId` | Todo usuário pertence obrigatoriamente a uma organização/CFC ou conta autônoma. |
| `organizations` | **1 : N** | `students` | `students.organizacaoId` | Alunos são vinculados unicamente à organização cadastrada. |
| `organizations` | **1 : N** | `vehicles` | `vehicles.organizacaoId` | Cada veículo de aprendizagem pertence exclusivamente a um CFC ou instrutor autônomo. |
| `organizations` | **1 : N** | `packages` | `packages.organizacaoId` | Catálogo de pacotes e preços configurado por organização. |
| `organizations` | **1 : N** | `expenses` | `expenses.organizacaoId` | Controle financeiro segregado por organização. |
| `organizations` | **1 : N** | `investments` | `investments.organizacaoId` | Metas de capital e reservas financeiras exclusivas do tenant. |
| `users` *(Papel INSTRUTOR)* | **1 : N** | `students` | `students.instrutorId` | **Regra 1 CPF = 1 Instrutor**: Um aluno ativo tem um único instrutor titular responsável. |
| `users` *(Papel INSTRUTOR)* | **1 : N** | `availableSlots` | `availableSlots.instrutorId` | Grade horária configurada pelo próprio instrutor (06:00 às 00:00). |
| `users` *(Papel INSTRUTOR)* | **1 : N** | `lessons` | `lessons.instrutorId` | Aulas práticas ministradas pelo instrutor credenciado. |
| `students` | **1 : N** | `lessons` | `lessons.alunoId` | Diário de bordo de aulas práticas cumpridas e agendadas pelo aluno. |
| `students` | **1 : N** | `accountsReceivable`| `accountsReceivable.alunoId` | Carnê financeiro e títulos de cobrança emitidos em nome do aluno. |
| `students` | **1 : N** | `studentTransfers` | `studentTransfers.alunoId` | Trilha de auditoria histórica de transferências de instrutor. |
| `students` | **1 : N** | `whatsappLogs` | `whatsappLogs.alunoId` | Histórico de cobranças e lembretes enviados via WhatsApp ao aluno. |
| `vehicles` | **1 : N** | `lessons` | `lessons.veiculoId` | Registro do veículo utilizado em cada aula prática para controle de quilometragem. |
| `vehicles` | **1 : N** | `expenses` | `expenses.veiculoId` *(opcional)* | Custo de combustível ou manutenção associado a um veículo específico da frota. |
| `packages` | **1 : N** | `students` | `students.pacoteId` *(opcional)* | Pacote contratado pelo aluno no ato de matrícula. |
| `packages` | **1 : N** | `accountsReceivable`| `accountsReceivable.pacoteId` *(opcional)* | Vínculo comercial da fatura gerada. |
| `accountsReceivable` | **1 : N** | `paymentRecords` | `paymentRecords.contaReceberId` | Registro de quitações parciais ou integrais efetuadas para a conta a receber. |
| `users` | **1 : N** | `auditLogs` | `auditLogs.usuarioId` | Trilha de auditoria forense registrando o autor de cada modificação no sistema. |

---

### 12.3 Dicionário de Dados Completo e Especificação de Entidades

#### 12.3.1 Coleção: `organizations` (Organizações e Centros de Formação de Condutores)
Representa os clientes empresariais ou autônomos que utilizam a plataforma (Tenants).
- **Caminho Firestore**: `/organizations/{orgId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo da organização (UUID v4). |
| `nome` | `string` | `string` | Sim | Razão social ou nome fantasia da autoescola ou instrutor autônomo. |
| `tipo` | `'INSTRUTOR_AUTONOMO' \| 'AUTOESCOLA_CFC'` | `string` | Sim | Categoria da empresa/profissional no ecossistema. |
| `cnpjCpf` | `string` | `string` | Sim | CNPJ formatado (`XX.XXX.XXX/0001-XX`) ou CPF do autônomo. |
| `telefone` | `string` | `string` | Sim | Telefone de contato e atendimento via WhatsApp. |
| `email` | `string` | `string` | Sim | E-mail corporativo principal do tenant. |
| `cep` | `string` | `string` | Não | CEP formatado (`00000-000`) com preenchimento automático de endereço via ViaCEP/BrasilAPI. |
| `logradouro` | `string` | `string` | Não | Rua, Avenida ou Praça preenchida automaticamente pela busca de CEP. |
| `numero` | `string` | `string` | Não | Número do imóvel ou `S/N` informado pelo usuário. |
| `complemento` | `string` | `string` | Não | Complemento do endereço (Sala, Bloco, Apto, etc.). |
| `bairro` | `string` | `string` | Não | Bairro preenchido automaticamente pela consulta de CEP. |
| `cidade` | `string` | `string` | Sim | Município de atuação cadastrado junto ao DETRAN. |
| `estado` | `string` | `string` | Sim | Sigla da Unidade Federativa (UF, 2 caracteres — Padrão inicial: **`MG`** - Minas Gerais). |
| `chavePix` | `string` | `string` | Não | Chave PIX oficial da instituição para recebimento dinâmico. |
| `tipoChavePix` | `PixKeyType` | `string` | Não | Tipo da chave PIX (`'CPF' \| 'CNPJ' \| 'EMAIL' \| 'TELEFONE' \| 'ALEATORIA'`). |
| `beneficiarioPix` | `string` | `string` | Não | Nome do titular/beneficiário PIX (até 50 caracteres). |
| `cidadePix` | `string` | `string` | Não | Cidade do beneficiário no payload EMV PIX. |
| `status` | `'ATIVO' \| 'BLOQUEADO' \| 'PENDENTE_APROVACAO' \| 'VENCIDO' \| 'TESTE'` | `string` | Sim | Situação cadastral da instituição e liberação pelo Master. |
| `plano` | `'DEMO' \| 'BASICO' \| 'AVANCADO' \| 'MASTER'` | `string` | Sim | Plano SaaS contratado com regras e limites de recursos. |
| `dataVencimentoPlano` | `string` | `string` | Não | Data de validade da mensalidade/assinatura (`YYYY-MM-DD`). |
| `valorMensalidadeCentavos` | `number` | `number` | Não | Valor nominal da mensalidade acordada em centavos. |
| `chaveAcesso` | `string` | `string` | Não | Chave de liberação oficial emitida pelo Master (`KEY-CFC-XXXXXX`). |
| `chaveAcessoGeradaEm` | `string` | `string` | Não | Timestamp ISO 8601 da emissão da chave de acesso. |
| `modulosCustomizados` | `string[]` | `array` | Não | Lista personalizada de módulos liberados pelo Master (Menu Override). |
| `criadoEm` | `string` | `string` | Sim | Data e hora de criação no padrão ISO 8601. |

---

#### 12.3.2 Coleção: `users` (Contas de Acesso e Usuários do Sistema)
Armazena todos os perfis autenticáveis do sistema (Administradores Master, Gestores, Instrutores e Alunos).
- **Caminho Firestore**: `/users/{userId}`
- **Chave Primária**: `id` (String UUID / Firebase Auth UID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo do usuário (UID de autenticação). |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `nome` | `string` | `string` | Sim | Nome completo do usuário. |
| `email` | `string` | `string` | Sim | E-mail único de autenticação (suporta Google OAuth e login por senha). |
| `papel` | `UserRole` | `string` | Sim | Enums: `'SUPER_ADMIN'` \| `'ADMIN_ORG'` \| `'INSTRUTOR'` \| `'ALUNO'`. |
| `telefone` | `string` | `string` | Sim | Número de telefone/WhatsApp com DDD. |
| `cpfUltimos4` | `string` | `string` | Sim | Últimos 4 dígitos do CPF para validações rápidas. |
| `cpfFingerprint` | `string` | `string` | Sim | Hash criptográfico SHA-256 do CPF completo para busca sem quebra de sigilo. |
| `cpfMascarado` | `string` | `string` | Não | Representação protegida do documento (ex: `***.***.892-01`). |
| `cpfCompleto` | `string` | `string` | Não | CPF em claro (usado para validação cruzada LGPD na recuperação de senha). |
| `cep` | `string` | `string` | Não | CEP (`00000-000`) com localização automática do endereço completo. |
| `estado` | `string` | `string` | Não | UF do endereço do usuário (Padrão inicial: **`MG`** - Minas Gerais). |
| `cidade` | `string` | `string` | Não | Município preenchido automaticamente via CEP. |
| `bairro` | `string` | `string` | Não | Bairro preenchido automaticamente via CEP. |
| `logradouro` | `string` | `string` | Não | Rua/Avenida preenchida automaticamente via CEP. |
| `numero` | `string` | `string` | Não | Número do endereço preenchido manualmente pelo usuário. |
| `complemento` | `string` | `string` | Não | Complemento opcional (Apto, Bloco, Casa). |
| `senhaTemporaria` | `string` | `string` | Não | Hash/senha de acesso persistida e sincronizada no Supabase (`users.senha_temporaria`). |
| `chavePix` | `string` | `string` | Não | Chave PIX individual do instrutor para recebimento direto. |
| `tipoChavePix` | `PixKeyType` | `string` | Não | Tipo da chave PIX (`'CPF' \| 'CNPJ' \| 'EMAIL' \| 'TELEFONE' \| 'ALEATORIA'`). |
| `beneficiarioPix` | `string` | `string` | Não | Nome do titular da conta PIX (até 50 caracteres). |
| `cidadePix` | `string` | `string` | Não | Cidade do titular PIX. |
| `twoFactorAtivo` | `boolean` | `boolean` | Sim | Flag indicando se a autenticação de 2 fatores está habilitada. |
| `twoFactorSecret` | `string` | `string` | Não | Segredo TOTP criptografado para geração de códigos 2FA. |
| `ultimoAcesso` | `string` | `string` | Não | Timestamp ISO 8601 do último login realizado na plataforma. |
| `avatarUrl` | `string` | `string` | Não | URL da foto de perfil ou gravatar do usuário. |

---

#### 12.3.3 Coleção: `students` (Ficha Cadastral e Pedagógica de Alunos)
Armazena os dados cadastrais, pedagógicos e status de formação dos candidatos à CNH.
- **Caminho Firestore**: `/students/{studentId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo do aluno. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `instrutorId` | `string` | `string` | Sim | Chave estrangeira para `users.id` (Instrutor titular). |
| `nome` | `string` | `string` | Sim | Nome completo do aluno. |
| `email` | `string` | `string` | Sim | E-mail para contato, envio de relatórios e acesso. |
| `telefone` | `string` | `string` | Sim | WhatsApp do aluno para envio de cobranças e lembretes. |
| `cpfMascarado` | `string` | `string` | Sim | CPF no padrão LGPD (`***.***.892-01`). |
| `cpfFingerprint` | `string` | `string` | Sim | Hash SHA-256 do CPF, garantindo que 1 CPF pertença a apenas 1 instrutor. |
| `dataNascimento` | `string` | `string` | Sim | Data de nascimento no formato `YYYY-MM-DD`. |
| `idade` | `number` | `number` | Sim | Idade calculada (validação de sistema: deve ser >= 18 anos conforme CTB). |
| `categoriaCnh` | `CnhCategory` | `string` | Sim | Suporte completo às 12 categorias: `'ACC'\|'A'\|'B'\|'AB'\|'C'\|'AC'\|'D'\|'AD'\|'E'\|'AE'\|'PCD'\|'OUTRA'`. |
| `cep` | `string` | `string` | Não | CEP residencial do aluno (`00000-000`) validado automaticamente. |
| `estado` | `string` | `string` | Não | UF residencial do aluno (Padrão inicial: **`MG`** - Minas Gerais). |
| `cidade` | `string` | `string` | Não | Cidade residencial localizada pelo CEP. |
| `bairro` | `string` | `string` | Não | Bairro residencial localizado pelo CEP. |
| `logradouro` | `string` | `string` | Não | Logradouro residencial localizado pelo CEP. |
| `numero` | `string` | `string` | Não | Número da residência informado pelo aluno/instrutor. |
| `complemento` | `string` | `string` | Não | Complemento residencial (Apto, Bloco, Casa). |
| `status` | `'EM_ANDAMENTO' \| 'CONCLUIDO' \| 'CANCELADO'` | `string` | Sim | Situação do processo pedagógico de habilitação. |
| `aulasCumpridas` | `number` | `number` | Sim | Quantidade de aulas práticas já concluídas e assinadas. |
| `totalAulasContratadas` | `number` | `number` | Sim | Carga horária total contratada (padrão 20 aulas). |
| `habilidades` | `StudentSkills` | `map / object` | Sim | Objeto aninhado com as 8 notas práticas de trânsito (0 a 10). |
| `observacoesInstrutor` | `string` | `string` | Sim | Diário e observações gerais de evolução pedagógica. |
| `dataCadastro` | `string` | `string` | Sim | Data e hora ISO 8601 da matrícula do aluno. |
| `pacoteId` | `string` | `string` | Não | Chave estrangeira para `packages.id` (Pacote comercial adquirido). |
| `pacoteNome` | `string` | `string` | Não | Nome legível do pacote para relatórios e recibos. |
| `historicoTransferencias` | `StudentTransferHistory[]` | `array` | Não | Lista histórica e imutável de transferências de instrutor. |

---

#### 12.3.4 Objeto Embutido: `StudentSkills` (Matriz de Habilidades Práticas de Direção)
Embutido dentro de cada documento em `students/{studentId}` no campo `habilidades`. Avaliado aula a aula pelo instrutor conforme as diretrizes do CONTRAN.

| Campo | Tipo | Escala | Descrição da Competência Avaliada |
| :--- | :---: | :---: | :--- |
| `baliza` | `number` | `0 a 10` | Alinhamento, noções de espaço, ré e estacionamento em vagas delimitadas. |
| `controleEmbreagem` | `number` | `0 a 10` | Ponto de fricção em rampas, aclives acentuados e arrancadas suaves. |
| `transitoPesado` | `number` | `0 a 10` | Fluidez em tráfego denso, trocas de faixa e leitura dinâmica do trânsito. |
| `conversoesCruzamentos` | `number` | `0 a 10` | Entrada correta em esquinas, conversões à esquerda/direita e rotatórias. |
| `rodoviaVelocidade` | `number` | `0 a 10` | Desenvolvimento de velocidade, uso da 4ª/5ª marchas e ultrapassagens. |
| `sinalizacaoPreferencia` | `number` | `0 a 10` | Respeito rigoroso a placas (PARE/Preferência), faixas e semáforos. |
| `posturaDefensiva` | `number` | `0 a 10` | Distância regulamentar de seguimento, espelhos retrovisores e antecipação. |
| `simuladoExame` | `number` | `0 a 10` | Simulação pontuada segundo a tabela oficial de faltas do DETRAN. |

---

#### 12.3.5 Coleção: `vehicles` (Frota de Veículos de Treinamento)
Controla a frota de automóveis, motocicletas e veículos pesados utilizados nas aulas.
- **Caminho Firestore**: `/vehicles/{vehicleId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo do veículo. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `modelo` | `string` | `string` | Sim | Marca e modelo (ex: "Volkswagen Gol 1.0", "Honda CG 160 Fan"). |
| `placa` | `string` | `string` | Sim | Placa de identificação oficial no padrão Mercosul ou clássico. |
| `ano` | `number` | `number` | Sim | Ano de fabricação do veículo. |
| `tipo` | `'CARRO' \| 'MOTO' \| 'CAMINHAO' \| 'ONIBUS'` | `string` | Sim | Categoria veicular de acordo com a CNH pretendida. |
| `status` | `'DISPONIVEL' \| 'EM_AULA' \| 'MANUTENCAO'` | `string` | Sim | Disponibilidade operacional para agendamento de aulas. |
| `proximaRevisaoKm` | `number` | `number` | Sim | Quilometragem programada para a próxima troca de óleo e manutenção. |
| `kmAtual` | `number` | `number` | Sim | Hodômetro atual do veículo, atualizado a cada aula ou abastecimento. |

---

#### 12.3.6 Coleção: `lessons` (Aulas Práticas e Diário de Bordo)
Registra todas as sessões de treinamento prático de direção veicular.
- **Caminho Firestore**: `/lessons/{lessonId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo da aula prática. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `alunoId` | `string` | `string` | Sim | Chave estrangeira para `students.id`. |
| `instrutorId` | `string` | `string` | Sim | Chave estrangeira para `users.id` (Instrutor ministrante). |
| `veiculoId` | `string` | `string` | Sim | Chave estrangeira para `vehicles.id`. |
| `data` | `string` | `string` | Sim | Data da aula no formato `YYYY-MM-DD`. |
| `horaInicio` | `string` | `string` | Sim | Horário de início (`HH:mm`), permitindo janela ampla das 06:00 às 00:00. |
| `horaFim` | `string` | `string` | Sim | Horário de término (`HH:mm`). |
| `topico` | `string` | `string` | Sim | Conteúdo pedagógico abordado (ex: "Baliza em 2 etapas", "Aclive"). |
| `status` | `'AGENDADA' \| 'EM_ANDAMENTO' \| 'CONCLUIDA' \| 'CANCELADA' \| 'FALTA'` | `string` | Sim | Situação atual da aula prática. |
| `observacaoInstrutor` | `string` | `string` | Não | Parecer descritivo do desempenho do aluno durante a sessão. |
| `notaAula` | `number` | `number` | Não | Nota pedagógica da aula (escala de 1 a 10). |
| `competenciasTrabalhadas` | `string[]` | `array` | Não | Tags de habilidades desenvolvidas durante a sessão. |
| `criadoEm` | `string` | `string` | Sim | Timestamp ISO 8601 da criação do agendamento. |

---

#### 12.3.7 Coleção: `availableSlots` (Grade de Horários e Disponibilidade)
Permite ao instrutor definir e bloquear janelas de atendimento na sua agenda diurna e noturna.
- **Caminho Firestore**: `/availableSlots/{slotId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo da janela de horário. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `instrutorId` | `string` | `string` | Sim | Chave estrangeira para `users.id` (Instrutor titular da agenda). |
| `data` | `string` | `string` | Sim | Data do slot no formato `YYYY-MM-DD`. |
| `horaInicio` | `string` | `string` | Sim | Horário de abertura da janela (`HH:mm`). |
| `horaFim` | `string` | `string` | Sim | Horário de encerramento da janela (`HH:mm`). |
| `bloqueado` | `boolean` | `boolean` | Sim | Indica se o horário está travado para compromissos pessoais ou folga. |
| `motivoBloqueio` | `string` | `string` | Não | Justificativa do travamento (ex: "Manutenção do veículo", "Feriado"). |

---

#### 12.3.8 Coleção: `accountsReceivable` (Contas a Receber e Faturas)
Gerencia as cobranças emitidas para os alunos, controlando recebimentos, saldo devedor e faturamento.
- **Caminho Firestore**: `/accountsReceivable/{accountId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo do título financeiro. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `alunoId` | `string` | `string` | Sim | Chave estrangeira para `students.id`. |
| `pacoteId` | `string` | `string` | Não | Chave estrangeira para `packages.id` (se originado de pacote). |
| `descricao` | `string` | `string` | Sim | Discriminação do serviço (ex: "Matrícula CNH B - 20 Aulas"). |
| `valorTotalCentavos` | `number` | `number` | Sim | Valor nominal total em centavos (ex: R$ 2.000,00 = `200000`). |
| `valorPagoCentavos` | `number` | `number` | Sim | Total já liquidado em centavos através de amortizações. |
| `saldoDevedorCentavos` | `number` | `number` | Sim | Saldo remanescente em aberto (`valorTotalCentavos - valorPagoCentavos`). |
| `dataVencimento` | `string` | `string` | Sim | Data limite para pagamento sem juros (`YYYY-MM-DD`). |
| `status` | `'PENDENTE' \| 'PARCIAL' \| 'PAGO' \| 'VENCIDO' \| 'CANCELADO'` | `string` | Sim | Situação da cobrança financeira. |
| `pixPayload` | `string` | `string` | Não | Linha digitável do PIX Copia e Cola (padrão EMVCo / BACEN). |
| `pixQrCodeUrl` | `string` | `string` | Não | Imagem em Base64 ou URL para renderização do QR Code PIX dinâmico. |
| `parcelasTotal` | `number` | `number` | Não | Número total de parcelas contratadas pelo aluno. |
| `criadoEm` | `string` | `string` | Sim | Timestamp ISO 8601 da emissão da cobrança. |

---

#### 12.3.9 Coleção: `paymentRecords` (Registros de Pagamento e Amortizações)
Guarda as confirmações de pagamentos e quitações vinculadas às contas a receber.
- **Caminho Firestore**: `/paymentRecords/{paymentId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo do comprovante de pagamento. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `contaReceberId` | `string` | `string` | Sim | Chave estrangeira para `accountsReceivable.id`. |
| `alunoId` | `string` | `string` | Sim | Chave estrangeira para `students.id`. |
| `valorCentavos` | `number` | `number` | Sim | Montante amortizado na transação em centavos. |
| `metodo` | `'PIX' \| 'CARTAO_CREDITO' \| 'DINHEIRO' \| 'TRANSFERENCIA'` | `string` | Sim | Meio de pagamento utilizado pelo cliente. |
| `parcelas` | `number` | `number` | Não | Quantidade de parcelas selecionadas caso pago via cartão de crédito. |
| `taxaCentavos` | `number` | `number` | Não | Tarifa de intermediação cobrada pela adquirente ou gateway. |
| `dataPagamento` | `string` | `string` | Sim | Data e hora em que a liquidação financeira foi registrada. |
| `comprovanteNumero` | `string` | `string` | Não | Número da autorização bancária, NSU ou hash de transferência. |
| `observacao` | `string` | `string` | Não | Notas internas lançadas pelo operador financeiro. |

---

#### 12.3.10 Coleção: `expenses` (Despesas Operacionais e Custos de Manutenção)
Controla o fluxo de saídas financeiras, combustíveis, revisões veiculares e custos fixos.
- **Caminho Firestore**: `/expenses/{expenseId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo da despesa. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `descricao` | `string` | `string` | Sim | Descrição do gasto (ex: "Abastecimento Gasolina 45L", "Seguro Frota"). |
| `categoria` | `ExpenseCategory` | `string` | Sim | Enums: `'COMBUSTIVEL'`, `'MANUTENCAO_VEICULO'`, `'SEGURO'`, `'TAXAS_DETRAN'`, `'ALIMENTACAO'`, `'MARKETING'`, `'SISTEMAS_TELEFONIA'`, `'OUTROS'`. |
| `veiculoId` | `string` | `string` | Não | Chave estrangeira para `vehicles.id` (caso o gasto seja atrelado a um carro/moto). |
| `valorCentavos` | `number` | `number` | Sim | Valor nominal do custo em centavos. |
| `dataVencimento` | `string` | `string` | Sim | Data de vencimento do boleto ou fatura (`YYYY-MM-DD`). |
| `dataPagamento` | `string` | `string` | Não | Data em que o pagamento foi efetivamente compensado. |
| `status` | `'PENDENTE' \| 'PAGA'` | `string` | Sim | Situação da despesa no fluxo de caixa. |
| `comprovanteUrl` | `string` | `string` | Não | Link de anexo de cupom fiscal ou recibo digitalizado. |

---

#### 12.3.11 Coleção: `investments` (Metas Financeiras e Reservas de Capital)
Registra metas de longo prazo para renovação de frota, aquisição de simuladores e reservas de emergência.
- **Caminho Firestore**: `/investments/{investmentId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo da meta de investimento. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `titulo` | `string` | `string` | Sim | Título da meta (ex: "Reserva de Emergência 6 Meses", "Entrada Novo Carro"). |
| `categoria` | `InvestmentCategory` | `string` | Sim | Enums: `'RESERVA_EMERGENCIA'`, `'FROTA_NOVO_VEICULO'`, `'CURSOS_ESPECIALIZACAO'`, `'EQUIPAMENTOS_SIMULADORES'`, `'INFRAESTRUTURA'`. |
| `valorMetaCentavos` | `number` | `number` | Sim | Valor total pretendido para o objetivo em centavos. |
| `valorAcumuladoCentavos` | `number` | `number` | Sim | Saldo acumulado até o momento na reserva em centavos. |
| `aporteMensalCentavos` | `number` | `number` | Sim | Valor médio planejado para economizar mensalmente em centavos. |
| `dataInicio` | `string` | `string` | Sim | Data de início do plano financeiro (`YYYY-MM-DD`). |
| `dataPrevisao` | `string` | `string` | Sim | Data limite planejada para atingimento da meta total. |
| `notas` | `string` | `string` | Não | Justificativas e anotações do plano de investimento. |

---

#### 12.3.12 Coleção: `packages` (Tabelas de Pacotes e Planos de Treinamento)
Catálogo comercial de serviços e pacotes de aulas oferecidos aos alunos.
- **Caminho Firestore**: `/packages/{packageId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo do pacote. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `instrutorId` | `string` | `string` | Não | Chave estrangeira para `users.id` (opcional, caso seja pacote exclusivo de um autônomo). |
| `instrutorNome` | `string` | `string` | Não | Nome legível do instrutor para exibição rápida. |
| `nome` | `string` | `string` | Sim | Nome comercial (ex: "Primeira Habilitação B Completa", "Treinamento para Habilitados"). |
| `totalAulas` | `number` | `number` | Sim | Carga horária total de aulas práticas inclusas no pacote. |
| `categoriaCnh` | `'A' \| 'B' \| 'AB' \| 'C' \| 'D' \| 'E'` | `string` | Sim | Categoria da Carteira Nacional de Habilitação do plano. |
| `valorCentavos` | `number` | `number` | Sim | Preço comercial do pacote em centavos (ex: `190000`). |
| `formaPagamento` | `PackagePaymentType` | `string` | Sim | Enums: `'A_VISTA'`, `'PARCELADO_CARTAO'`, `'NEGOCIADO'`, `'TODAS'`. |
| `maxParcelas` | `number` | `number` | Não | Limite máximo de parcelas permitidas na modalidade a prazo. |
| `descontoAvistaPercentual` | `number` | `number` | Não | Porcentagem de desconto concedida para liquidação à vista (0 a 100). |
| `descricao` | `string` | `string` | Sim | Detalhamento dos diferenciais, material incluso e condições de contrato. |
| `ativo` | `boolean` | `boolean` | Sim | Define se o pacote aparece listado para novas matrículas. |
| `criadoEm` | `string` | `string` | Não | Data e hora ISO 8601 da criação do produto. |

---

#### 12.3.13 Coleção: `studentTransfers` (Histórico Imutável de Transferências de Alunos)
Auditoria perpétua de reatribuição de candidatos entre instrutores credenciados.
- **Caminho Firestore**: `/studentTransfers/{transferId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo do registro forense de transferência. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `alunoId` | `string` | `string` | Sim | Chave estrangeira para `students.id`. |
| `alunoNome` | `string` | `string` | Sim | Nome completo do aluno no momento da reatribuição. |
| `alunoCpfMascarado` | `string` | `string` | Sim | Documento protegido arquivado no momento da alteração. |
| `instrutorAnteriorId` | `string` | `string` | Sim | Chave estrangeira para `users.id` (Instrutor anterior desvinculado). |
| `instrutorAnteriorNome` | `string` | `string` | Sim | Nome do instrutor anterior para leitura histórica imediata. |
| `instrutorNovoId` | `string` | `string` | Sim | Chave estrangeira para `users.id` (Novo instrutor titular atribuído). |
| `instrutorNovoNome` | `string` | `string` | Sim | Nome do novo instrutor receptor. |
| `motivo` | `string` | `string` | Sim | Justificativa formal da transferência (ex: "Troca de turno", "Mudança de cidade"). |
| `aulasCumpridasAteTransferencia` | `number` | `number` | Sim | Saldo de aulas já realizadas preservado integralmente. |
| `dataTransferencia` | `string` | `string` | Sim | Data e hora ISO 8601 em que a transferência foi oficializada. |
| `autorId` | `string` | `string` | Sim | Chave estrangeira para `users.id` do Administrador que aprovou a troca. |
| `autorNome` | `string` | `string` | Sim | Nome legível do administrador que efetuou a operação. |

---

#### 12.3.14 Coleção: `auditLogs` (Trilha de Auditoria Forense e LGPD)
Registra de maneira perene cada alteração de dados, acessos, exclusões e modificações no banco de dados.
- **Caminho Firestore**: `/auditLogs/{logId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo do log de auditoria. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `usuarioId` | `string` | `string` | Sim | Chave estrangeira para `users.id` do autor do evento. |
| `usuarioNome` | `string` | `string` | Sim | Nome do operador registrado no instante da ação. |
| `acao` | `string` | `string` | Sim | Código da ação executada (ex: `'CRIAR_ALUNO'`, `'TRANSFERIR_ALUNO'`, `'BAIXA_PAGAMENTO'`). |
| `entidade` | `string` | `string` | Sim | Nome da tabela/coleção modificada (ex: `'students'`, `'accountsReceivable'`). |
| `entidadeId` | `string` | `string` | Sim | Identificador do registro específico que sofreu a mutação. |
| `detalhes` | `string` | `string` | Sim | Dados complementares, campos alterados ou parâmetros em formato JSON/texto. |
| `ipOrigem` | `string` | `string` | Não | Endereço IP ou metadados de conexão do cliente requisitante. |
| `timestamp` | `string` | `string` | Sim | Carimbo temporal ISO 8601 com milissegundos do evento. |

---

#### 12.3.15 Coleção: `whatsappLogs` (Registro de Cobranças e Lembretes por WhatsApp)
Armazena a trilha de mensagens geradas e transmitidas via WhatsApp para confirmações e cobranças.
- **Caminho Firestore**: `/whatsappLogs/{logId}`
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo do registro de envio. |
| `organizacaoId` | `string` | `string` | Sim | Chave estrangeira para `organizations.id`. |
| `alunoId` | `string` | `string` | Sim | Chave estrangeira para `students.id`. |
| `alunoNome` | `string` | `string` | Sim | Nome do aluno que recebeu a comunicação. |
| `telefone` | `string` | `string` | Sim | Telefone celular destinatário com código DDI e DDD. |
| `valorCentavos` | `number` | `number` | Sim | Valor financeiro mencionado na mensagem em centavos. |
| `dataVencimento` | `string` | `string` | Sim | Data de vencimento do débito mencionado na notificação. |
| `mensagem` | `string` | `string` | Sim | Texto exato gerado para o corpo da mensagem via deep link. |
| `enviadoEm` | `string` | `string` | Sim | Timestamp ISO 8601 do acionamento do envio. |
| `status` | `'ENVIADO' \| 'FALHA'` | `string` | Sim | Situação do disparo da notificação. |

---

#### 12.3.16 Coleção: `syncQueue` (Fila de Sincronização Offline-First)
Controla a fila transacional armazenada localmente no cliente, transmitida ao Firestore após restabelecimento de internet.
- **Armazenamento**: `IndexedDB` / `LocalStorage` (`auto_gestao_sync_queue`)
- **Chave Primária**: `id` (String UUID)

| Campo | Tipo TypeScript | Tipo Firestore/JSON | Obrigatório | Descrição e Regras |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | Identificador exclusivo do item em espera na fila. |
| `timestamp` | `number` | `number` | Sim | Epoch timestamp em milissegundos para ordenação cronológica estrita. |
| `action` | `string` | `string` | Sim | Operação a ser replicada no Firestore: `'CREATE'`, `'UPDATE'` ou `'DELETE'`. |
| `entity` | `string` | `string` | Sim | Coleção de destino no Firestore (`'students'`, `'lessons'`, `'payments'`, etc.). |
| `payload` | `any` | `map / object` | Sim | Documento completo serializado a ser gravado no banco de dados. |
| `retryCount` | `number` | `number` | Sim | Contador de tentativas de retransmissão em caso de intermitência de rede. |

---

### 12.4 Regras de Validação, Restrições de Integridade e Índices do Banco

1. **Unicidade de CPF por Instrutor**:
   - Cada aluno cadastrado gera um `cpfFingerprint` (SHA-256).
   - O sistema impede a criação de dois alunos ativos com o mesmo `cpfFingerprint` dentro da mesma ou entre organizações diferentes sem transferência formal aprovada pelo Administrador Master.
2. **Restrição de Idade Legal**:
   - O campo `dataNascimento` é submetido à validação de idade mínima no ato da criação: `idade >= 18 anos`. Candidatos menores de 18 anos são impedidos de cadastro por força do Código de Trânsito Brasileiro.
3. **Carga Horária e Diário de Aulas**:
   - A soma de aulas de um aluno (`aulasCumpridas`) é incrementada automaticamente apenas quando uma aula em `lessons` atinge o status `'CONCLUIDA'`.
   - Cancelamentos e faltas não computam como presença pedagógica cumprida.
4. **Política de Centavos Financeiros (Zero Floating-Point Error)**:
   - Todo cálculo de saldo devedor obedece rigorosamente à fórmula:  
     `saldoDevedorCentavos = valorTotalCentavos - valorPagoCentavos`
   - O status da conta muda automaticamente para `'PAGO'` quando `saldoDevedorCentavos === 0` e para `'PARCIAL'` quando `valorPagoCentavos > 0 && saldoDevedorCentavos > 0`.
5. **Auditoria LGPD e Imutabilidade**:
   - Nenhum registro na coleção `auditLogs` ou `studentTransfers` pode ser alterado ou excluído via aplicação.
   - Qualquer tentativa de deleção é bloqueada nas regras de segurança do Firestore (`firestore.rules`).

---

## 13. EVOLUÇÃO v6.2: IDENTIDADE VISUAL GESTÃO AD, MODO MOBILE/NORMAL, MULTI-MASTER, LOGIN SEGURO E ENDEREÇO AUTOMÁTICO POR CEP (DEFAULT MG)

### 13.1 Identidade Visual Oficial "Gestão AD (Auto Direção)" e Menu de Perfil Inteligente (`Logo.tsx` & `Header.tsx`)
- **Logomarca Oficial e Branding**: Sistema batizado oficialmente como **Gestão AD (Auto Direção)**, contando com componente vetorial exclusivo (`Logo.tsx`) com escudo automotivo, volante estilizado e tipografia corporativa na tela inicial de Login (`LoginScreen.tsx`) e no cabeçalho (`Header.tsx`).
- **Fechamento Automático do Menu de Perfil**: O dropdown de perfil do usuário no cabeçalho fecha automaticamente ao clicar em qualquer área externa da tela (`mousedown` / `touchstart`), ao pressionar a tecla `Escape` ou ao navegar entre abas do sistema.

### 13.2 Detecção Automática de Dispositivo, Modo Mobile Simplificado vs. Modo Normal e Barra Inteligente (`useInterfaceMode.ts` & `SmartScrollNav.tsx`)
- **Identificação em Tempo Real da Interface**: O sistema detecta automaticamente a interface física do usuário (`Mobile` `< 768px`, `Tablet` `768px–1023px`, `Desktop` `>= 1024px`) e exibe o indicador correspondente no cabeçalho e na barra superior.
- **Modo Mobile Simplificado (`SIMPLIFIED`)**:
  - Ativado automaticamente em smartphones (ou sob demanda em qualquer tela), apresentando apenas os recursos essenciais para operação rápida em campo:
    - **Instrutor**: 4 acessos essenciais (`Início`, `Agenda`, `Alunos`, `Cobrar/PIX`), KPIs vitais de recebimento e lista de aulas práticas do dia.
    - **Aluno**: Navegação rápida em 3 abas diretas (`Agendar Aula`, `Pagar PIX`, `Aulas & Notas`).
    - **Administrador Master**: Foco imediato nas abas operacionais (`Instituições & CFCs` e `Equipe Master & Senhas`).
- **Modo Normal Completo (`FULL`) e Barra de Navegação Desktop Inteligente (`SmartScrollNav.tsx`)**:
  - Ao clicar no botão **"Modo Normal (Todos os Menus)"**, o sistema libera instantaneamente todos os menus (`Finanças & DRE`, `Saúde Financeira`, `Relatórios Automáticos`, `Verificador de Cadastros`, `Planos SaaS`, `Manutenção & Supabase SQL`).
  - No **Modo Desktop**, a barra de navegação principal e as sub-abas do Console Master exibem todos os itens distribuídos integralmente na tela sem cortar e contam com **movimentação automática suave guiada pelo mouse** (ao posicionar o mouse na extremidade direita, o menu desliza para a esquerda; na extremidade esquerda, desliza para a direita) além de setas indicadoras laterais.

### 13.3 Segurança de Autenticação Master (Remoção de Entrada Automática) e Governança Multi-Master
- **Autenticação Explícita Obrigatória do Master**: Foi removida qualquer entrada automática (auto-login) ou autopreenchimento da conta Master ao iniciar ou limpar a plataforma. Para entrar como Administrador Master, o usuário deve digitar explicitamente o seu e-mail de cadastro (`cassiordcosta@gmail.com` ou outro Master cadastrado) e a respectiva senha na tela de login (`LoginScreen.tsx`).
- **Troca de Senha no Módulo Master (`MasterPasswordModal.tsx`)**: Qualquer usuário Master pode alterar sua própria senha ou redefinir a senha de outro Master diretamente pela interface, com sincronização imediata no `localStorage` e no **Supabase PostgreSQL** (`users.senha_temporaria`).
- **Recuperação de Senha por E-mail + CPF (`PasswordRecoveryModal.tsx`)**: Validação estrita cruzando E-mail e CPF cadastrado (em conformidade com a LGPD), envio de código de 6 dígitos e gravação persistente da nova senha validada no `LoginScreen.tsx`.
- **Edição de Dados Cadastrais e Multi-Master (`MasterUserEditModal.tsx`)**: Permite editar Nome, E-mail, Telefone, CPF e Endereço completo do Administrador Master e incluir novos usuários com papel `SUPER_ADMIN` na aba **"Equipe Master & Senhas"** do `AdminMasterPanel.tsx`.

### 13.4 Validação e Preenchimento Automático de Endereço por CEP com Estado Padrão MG (`cepService.ts` & `AddressCepFields.tsx`)
- **Estado Padrão `MG - Minas Gerais`**: Todos os formulários de cadastro e edição de endereço iniciam com o estado **`MG - Minas Gerais`** pré-selecionado por padrão (`DEFAULT_UF = 'MG'`).
- **Busca Automática de CEP (ViaCEP + Fallback BrasilAPI)**:
  - Ao selecionar o Estado (UF) e digitar os 8 dígitos do CEP (`00000-000`), o sistema consulta automaticamente a base nacional dos Correios (ViaCEP com contingência automática na BrasilAPI).
  - Preenche instantaneamente **Logradouro (Rua/Avenida)**, **Bairro**, **Cidade/Município** e **Estado (UF)**, posicionando o cursor automaticamente no campo **Número** e deixando **Número** e **Complemento** prontos para preenchimento manual.
- **Sincronização Completa no Banco de Dados (Local e Supabase PostgreSQL)**:
  - Todas as 7 colunas de endereço (`cep`, `logradouro`, `numero`, `complemento`, `bairro`, `cidade`, `estado`) estão criadas, validadas (`200 OK`) e sincronizadas em tempo real nas tabelas `organizations`, `users` e `students` do projeto Supabase (`ozizhwejagjlhmaygvlf`).

### 13.5 Suporte às 12 Categorias Oficiais de CNH e Configuração PIX Dinâmica
- **12 Categorias de CNH**: `ACC`, `A`, `B`, `AB`, `C`, `AC`, `D`, `AD`, `E`, `AE`, `PCD` e `OUTRA` disponíveis em matrículas, pacotes, fichas de alunos e filtros.
- **Configuração PIX Completa (`PixConfigModal.tsx`)**: Edição de Tipo de Chave, Chave PIX, Cidade e Nome do Beneficiário expandido para até **50 caracteres**, gerando automaticamente o payload EMV Copia e Cola e o QR Code escaneável para pagamento dos alunos.

---

## 14. EVOLUÇÃO v6.8: CADASTRO DE ALUNO EM 3 ETAPAS, CONFIDENCIALIDADE POR CÓDIGO, MAPA GEOGRÁFICO (5–40 KM), DEMANDA REVERSA, AGENDA POR PERÍODO, BLINDAGEM CLOUD VAULT E GESTÃO DE VEÍCULOS DOS INSTRUTORES

Abaixo estão registradas todas as melhorias estruturais, correções de sincronização em tempo real e blindagens de segurança implementadas desde a versão v6.2 até a homologação **v6.8 (17/17 testes automatizados aprovados)**:

### 14.1 Otimização do Cadastro do Aluno em 3 Etapas (Wizard) e Exibição Fiel de Todos os Pacotes (`StudentSelfRegisterModal.tsx` & `StudentsView.tsx`)
- **Fluxo Dividido em 3 Telas Claras**:
  1. **Etapa 1 — Instrutor, Categoria CNH & Plano/Pacote**: Localização do instrutor por código (ou preenchimento automático via link do WhatsApp), seleção das categorias efetivamente oferecidas pelo instrutor, escolha do pacote de aulas práticas e aplicação opcional de cupom de desconto.
  2. **Etapa 2 — Dados Pessoais & Credenciais**: Nome completo, CPF validado (dígitos verificadores + anti-duplicidade), Data de Nascimento (`idade >= 18 anos`), Telefone/WhatsApp obrigatório (bloqueando máscaras vazias) e E-mail/Senha.
  3. **Etapa 3 — Endereço (Busca Automática por CEP) & Revisão Final**: Preenchimento automático de Logradouro, Bairro, Cidade e Estado (UF) via CEP e confirmação da matrícula.
- **Exibição Completa dos Pacotes do Instrutor**: Todos os pacotes ativos criados pelo instrutor selecionado são listados sem limite ou corte, com sincronização em tempo real a partir do Supabase e do **Cloud Sync Vault**.

### 14.2 Confidencialidade de Instrutores no Auto-Cadastro e Vínculo Automático via WhatsApp (`StudentSelfRegisterModal.tsx`)
- **Proteção de Confidencialidade Comercial**: O sistema **não exibe nenhuma lista ou dropdown com o nome dos instrutores cadastrados** na tela pública de auto-cadastro, protegendo os planos e preços de cada profissional contra concorrentes.
- **Busca Exclusiva por Código do Instrutor ou Link Direto**:
  - Quando o aluno acessa pelo **link de convite enviado pelo WhatsApp**, o código do instrutor é preenchido e validado automaticamente, carregando imediatamente os planos daquele instrutor.
  - Quando o aluno acessa diretamente pela página principal, ele deve informar o **Código do Instrutor** para que o sistema localize o profissional e apresente exclusivamente os planos dele.
  - Caso o aluno ainda não possua o código de um instrutor, a tela oferece o botão **"Localizar Instrutor Próximo (Mapa)"**.

### 14.3 Localizador Geográfico de Instrutores (Mapa 5 a 40 km), Seleção de Estado Primeiro, Auto-Preenchimento por CEP e Privacidade de Bairro (`InstructorLocatorMapModal.tsx` & `geoService.ts`)
- **Mapa Interativo de Alta Performance (Leaflet / OpenStreetMap + Fórmula de Haversine)**:
  - Permite ao aluno localizar instrutores próximos via geolocalização GPS do navegador, seleção de Estado/Cidade ou digitação do CEP, com barra deslizante de raio ajustável entre **5 km e 40 km**.
- **Seleção de Estado (UF) em Primeiro Lugar & Inteligência por CEP**:
  - O usuário seleciona o **Estado (UF)** primeiro ou digita seu **CEP** para preenchimento automático da cidade e coordenadas.
  - Se o usuário estiver pesquisando em **outro estado diferente da sua localização**, o seletor passa a listar automaticamente **apenas as cidades daquele estado que possuem instrutores cadastrados**.
- **Filtros Completos para o Aluno**:
  - Filtro por **Categoria CNH** (`A`, `B`, `AB`, `C`, `D`, `E`, `ACC`, `PCD`), **Tipo de Câmbio** (`MANUAL`, `AUTOMATICO`, `AMBOS`), **Tipo de Veículo** (`MOTO`, `CARRO`, `CAMINHAO`, `ONIBUS`), **Cidade** e **Distância (5 a 40 km)**.
- **Privacidade do Endereço do Instrutor e Contato Direto via WhatsApp**:
  - Os cards e marcadores do mapa exibem **apenas a(s) cidade(s) que o instrutor cadastrou que atende**, **nunca exibindo o bairro do endereço residencial do instrutor**.
  - O botão *"Ver Planos / Matricular"* foi removido do mapa público para que o primeiro contato do aluno com o instrutor ocorra diretamente pelo botão **"Chamar no WhatsApp"**.

### 14.4 Demanda Reversa (Alunos à Procura de Instrutor) e Mapa Interno Exclusivo para Instrutores Logados (`InstructorGeoDemandView.tsx`)
- **Cadastro de Alunos à Procura de Instrutor (`StudentLeadRequest`)**:
  - Caso o aluno não encontre instrutor na sua região ou cidade, ele pode preencher seu Nome, WhatsApp, CEP (com auto-preenchimento de cidade/UF e bairro), Categoria CNH e Câmbio desejado, ficando salvo na lista de alunos em busca de instrutor.
- **Seção "Mapa & Notificações" Exclusiva para Instrutores Logados**:
  - Dentro do painel autenticado do instrutor, a aba **Mapa & Notificações** notifica os instrutores sobre novos alunos procurando atendimento em cada cidade, permitindo chamá-los com 1 clique via WhatsApp.
  - O **Mapa Interno de Mercado** (acessível somente para instrutores logados) exibe quantos alunos ativos, quantos alunos procurando instrutor e quantos instrutores existem por cidade, área, bairro e distância até o instrutor.
  - O instrutor configura na própria tela seu **Raio de Atendimento (5 a 40 km)** e cadastra/remove todas as **Cidades que Atende**.

### 14.5 Liberação e Remoção de Agenda por Período (Semanal, Mensal, Anual) com Alerta de Conflito e Notificação ao Aluno (`ScheduleView.tsx` & `StudentPortal.tsx`)
- **Liberação de Horários por Escopo**: O instrutor pode liberar horários na agenda escolhendo entre **Período Personalizado**, **Semanal**, **Mensal** ou **Anual**, com sincronização imediata no banco de dados.
- **Confirmação ao Remover Horários & Proteção de Aulas Marcadas**:
  - Ao remover um horário ou período, o sistema pergunta se deseja remover **somente no dia**, **na semana**, **no mês** ou **no ano**.
  - Se houver qualquer aluno com aula agendada no(s) horário(s) que o instrutor está indisponibilizando, o sistema exibe um alerta detalhando o nome do aluno, a data e o horário, perguntando: *"Deseja remover o horário e notificar o aluno sobre a mudança?"*.
  - Ao confirmar, a aula é desmarcada e o sistema envia automaticamente uma **Notificação na Tela do Aluno** (`StudentPortal.tsx`) informando que o horário `X` da data `X` foi desmarcado pelo instrutor e solicitando que o aluno remarque para uma nova data e horário disponível na agenda.
- **Visibilidade Mobile Completa**: No modo mobile da agenda do instrutor, cada horário ocupado exibe claramente o nome do aluno cadastrado, categoria CNH e telefone/WhatsApp.

### 14.6 Edição e Persistência de Mudança de Plano na Ficha do Aluno (`StudentsView.tsx`)
- Ao abrir a **Ficha Pedagógica e Cadastral do Aluno**, o instrutor pode alterar a **Categoria CNH**, mudar o **Plano / Pacote Contratado**, ajustar a carga horária total e atualizar as notas das 8 competências práticas.
- Ao clicar em **"Salvar Evolução e Alterações da Ficha"**, o sistema grava de forma assíncrona (`saveStudentAsync` + `StudentFichaMeta` + `updateAccountReceivableAsync`), atualizando automaticamente a fatura em aberto do aluno e garantindo persistência perpétua no banco local e no Supabase.

### 14.7 Blindagem Absoluta Contra Perda de Pacotes Criados pelo Instrutor e Cloud Sync Vault (`storage.ts`, `supabaseAdapter.ts` & `PackagesManager.tsx`)
- **Proibição Estrita de Apagar ou Inventar Pacotes**:
  - O sistema **jamais apaga, sobrescreve ou substitui** pacotes criados ou editados pelos instrutores, e **jamais inventa pacotes aleatórios** de categorias que o instrutor não cadastrou.
  - Na tela de **Alunos**, a barra de filtro exibe **apenas as categorias CNH em que realmente há aluno cadastrado**, evitando poluição visual no menu.
- **Arquitetura Cloud Sync Vault (`__agd_vault_*`) + Cofre Local Redundante (`PACKAGES_BACKUP`)**:
  - Implementado motor de persistência resiliente em duas camadas (`localStorage` + Cloud Vault no Supabase PostgreSQL) com controle de carimbo temporal (`atualizadoEm`), fila de alterações pendentes (`PENDING_PACKAGES`) e registro explícito de exclusão (`DELETED_PACKAGES`), assegurando que nenhuma atualização de código ou sincronização perca cadastros feitos pelos instrutores.

### 14.8 Cadastro e Gestão Completa de Veículos / Carros dos Instrutores (`VehiclesView.tsx`)
- **Nova Tela e Menu Dedicado "Meus Veículos"**:
  - Disponível na barra de navegação principal, no menu mobile inferior e nos atalhos rápidos do Painel Geral para todos os planos (`DEMO`, `BASICO`, `AVANCADO`, `MASTER`).
  - Permite a cada instrutor cadastrar, editar, alternar status operacional (`DISPONÍVEL`, `EM AULA`, `MANUTENÇÃO`) e remover seus veículos de instrução:
    - **Marca e Modelo**, **Placa** (Mercosul ou padrão antigo com máscara automática), **Ano** e **Cor**;
    - **Tipo de Veículo** (`CARRO`, `MOTO`, `CAMINHAO`, `ONIBUS`), **Tipo de Câmbio** (`MANUAL` ou `AUTOMATICO`) e **Categoria CNH** (`A`, `B`, `AB`, `C`, `D`, `E`);
    - **Duplo Comando Credenciado**, **Adaptação PCD**, **Quilometragem Atual (km)** e **Próxima Revisão (km)**.
  - Sincroniza automaticamente os tipos de veículos e câmbio do instrutor com os filtros do **Mapa de Localização de Instrutores** e protege os dados com `VEHICLES_BACKUP` e Cloud Vault (`__agd_vault_vehicles`).

### 14.9 Sanitização Global de Telefone / WhatsApp (`validation.ts`)
- **Telefone Obrigatório e Proibição de Máscara como Número**: No convite de aluno e em todas as telas do sistema, o número de telefone é validado estritamente (10 ou 11 dígitos reais, rejeitando sequências repetidas ou caracteres de máscara `'() -'`).

### 14.10 Correção na Digitação Completa do Número de Aulas (`StudentsView.tsx`, `PackagesManager.tsx` & `FinancialHealthView.tsx`)
- **Eliminação do Travamento ao Digitar**:
  - Anteriormente, ao apagar o campo de número de aulas na Ficha do Aluno ou no Cadastro de Pacotes, a função `parseInt(e.target.value) || 1` forçava imediatamente o campo para `1` ou `0`, impedindo o usuário de limpar e dificultando a digitação completa de novos números (ex: ao tentar digitar `35` ficava `135` ou mantinha o dígito anterior).
  - O sistema foi corrigido para aceitar estado limpo (`""`) durante a edição, permitindo digitar 1, 2 ou 3 dígitos livremente.
  - No evento `onBlur` e no envio do formulário, o valor é devidamente validado e normalizado (`Math.max(1, Number(val) || 20)`), proporcionando uma experiência de digitação fluida e intuitiva.

### 14.11 Anexação de Assinatura Digital do Instrutor para o Recibo de Pagamento (`PaymentReceiptModal.tsx`, `receiptPdfGenerator.ts`, `storage.ts` & `supabaseAdapter.ts`)
- **Upload de Imagem da Assinatura (PNG, JPG/JPEG até 2MB)**:
  - Na página/modal de emissão de recibo (`PaymentReceiptModal.tsx`), o instrutor conta com um painel dedicado para anexar a foto ou imagem de sua assinatura digital.
  - O sistema valida com precisão o limite estrito de **2MB (máximo de 2.097.152 bytes)** e formato de imagem (`PNG`, `JPG`, `JPEG`, `WEBP`), rejeitando arquivos excedentes com alerta explicativo.
- **Visualização do Posicionamento no Documento e no PDF**:
  - No documento do recibo exibido em tela (prévia oficial em 2 vias), a assinatura digital do instrutor aparece posicionada com harmonia visual exatamente centralizada sobre a linha oficial de assinatura do instrutor credenciado.
  - No gerador de PDF (`receiptPdfGenerator.ts`), a imagem é renderizada via jsPDF logo acima da linha de assinatura, preservando aspecto nítido e profissional tanto na tela quanto no arquivo `.pdf` baixado ou impresso.
- **Salvamento Permanente Vinculado ao Perfil do Instrutor**:
  - O modal disponibiliza o botão **"💾 Salvar no Meu Perfil"**. Ao clicar, a assinatura é persistida no cadastro do instrutor (`currentUser.assinaturaUrl`), sincronizada no banco de dados Supabase e registrada com cópia de segurança no cofre de auditoria (`InstructorSignatureMeta`).
  - Uma vez salva no perfil, todos os próximos recibos emitidos pelo instrutor já carregam a sua assinatura digital automaticamente, com opções de substituir ou remover a qualquer momento.

### 14.12 Posicionamento Interativo e Redimensionamento da Assinatura Digital no Recibo (`PaymentReceiptModal.tsx`, `receiptPdfGenerator.ts` & `storage.ts`)
- **Redimensionamento Interativo em Tamanho (Escala de 50% a 200%)**:
  - O painel de ajuste da assinatura conta com controle de zoom/escala de 50% a 200%, botões rápidos de incremento e decremento `[-]` e `[+]` (passo de 10%), além de atalhos rápidos com presets dimensionais (`75% Pequena`, `100% Padrão`, `135% Grande`, `175% Máxima`).
- **Ajuste de Posição Fina Vertical e Horizontal**:
  - **Deslocamento Vertical**: Slider de -35px a +35px com botões `Subir ↑`, `Descer ↓` e atalho para o `Nível Linha (0)`.
  - **Deslocamento Horizontal**: Slider de -60px a +60px com botões `← Esquerda`, `Centro` (reset horizontal) e `Direita →`.
  - **Botão Redefinir Padrão**: Restaura instantaneamente escala em 100% e deslocamento em (0, 0).
- **Manipulação Direta por Drag & Drop no Documento**:
  - Na prévia oficial do recibo, o instrutor pode clicar ou tocar diretamente na assinatura e **arrastá-la livremente com o mouse ou dedo** (`onMouseDown` / `onTouchStart` / `window.mousemove`), posicionando-a milimetricamente sobre a linha do documento com feedback tátil e visual em tempo real.
- **Persistência das Configurações de Posição e Escala (`SignatureConfig`)**:
  - Ao clicar em **"💾 Salvar Assinatura e Posição no Meu Perfil"**, o sistema persiste a imagem e as preferências `{ scale, offsetY, offsetX }` no perfil do usuário (`User.assinaturaConfig`), no `localStorage` e na nuvem via Supabase.
  - O gerador de PDF (`receiptPdfGenerator.ts`) replica proporcionalmente a escala e as coordenadas no documento final baixado ou impresso.

### 14.13 Validação em Tempo Real e Autocompletar de Cidades Atendidas pelo Instrutor por Estado (`InstructorGeoDemandView.tsx` & `cityValidationService.ts`)
- **Validação Imediata ao Digitar a Cidade**:
  - Na tela de configuração de área de cobertura do instrutor (aba *"Minha Área de Atendimento & Cidades"*), o sistema valida em tempo real se o município digitado existe oficialmente ou não.
  - O instrutor pode escolher o **Estado (UF)** de pesquisa através de um seletor completo com todos os 27 estados do Brasil (`ESTADOS_BRASIL`), que assume como padrão o estado base do instrutor (ex: `MG`).
- **Autocompletar com Listagem de Cidades Oficiais**:
  - Conforme o usuário digita no campo *"Digite o nome de uma cidade..."*, o sistema lista automaticamente todas as cidades correspondentes àquele termo dentro do estado selecionado em uma lista suspensa interativa e fluida.
  - Ao clicar em uma cidade da lista, ela é automaticamente preenchida no campo com sua grafia oficial.
- **Feedback Visual Claro e Proteção Contra Entradas Inválidas**:
  - **Identificação Exata**: Exibe selo verde com ícone de confirmação (*"Cidade oficial identificada: [Nome da Cidade]"*).
  - **Sugestões Encontradas**: Exibe contador de cidades encontradas com texto explicativo.
  - **Cidade Inexistente**: Quando o termo digitado não corresponde a nenhum município oficial daquele estado, o sistema exibe aviso em destaque (*"Nenhuma cidade com o nome '[termo]' foi encontrada no estado selecionado"*), bloqueia o botão de adicionar e emite alerta amigável caso tente inserir sem validação.
- **Arquitetura Híbrida Offline-First (IBGE API + Cache + Dicionário Estático)**:
  - O motor de consulta busca os dados oficiais via API do IBGE (`servicodados.ibge.gov.br`), armazena os resultados em cache em memória e no `localStorage`, e inclui um dicionário local embarcado (`BASE_CITIES_BY_STATE`) das principais regiões metropolitanas de todos os estados, garantindo resposta instantânea (< 1ms) e funcionamento 100% resiliente mesmo sem conexão com a internet.

### 14.14 Correção de Persistência ao Desmarcar Tipos de Veículos e Categorias CNH (`geoService.ts` & `InstructorGeoDemandView.tsx`)
- **Respeito Estrito à Desmarcação do Instrutor**:
  - Anteriormente, ao desmarcar um tipo de veículo (ex: desmarcar `MOTO` e manter apenas `CARRO`) na tela de *Configuração da Minha Área de Atendimento & Cidades* e salvar, a função de cálculo de cobertura efetiva realizava um merge forçado com os tipos da frota veicular cadastrada (`Array.from(new Set([...savedCoverage.tiposVeiculo, ...vehicleFleetTypes]))`), fazendo com que o veículo desmarcado voltasse a aparecer marcado assim que a página atualizava o estado.
  - O mecanismo foi corrigido em `geoService.ts` (`buildEffectiveInstructorCoverage`): quando o instrutor possui preferências salvas de tipos de veículo (`savedCoverage.tiposVeiculo`) ou de categorias CNH (`savedCoverage.categoriasAtendidas`), o sistema prioriza estritamente os itens salvos pelo usuário, sem reinserir tipos removidos. A frota e os pacotes agora atuam exclusivamente como valor padrão inicial para novos perfis não configurados.

### 14.15 Exclusão Definitiva de Veículos com Cloud Vault Tombstones e Botão "Salvar Alterações da Frota" (`VehiclesView.tsx`, `supabaseAdapter.ts` & `storage.ts`)
- **Causa Raiz Identificada e Resolvida**:
  - Na arquitetura Supabase PostgreSQL, as políticas de segurança a nível de linha (RLS) da tabela nativa `vehicles` bloqueavam operações anônimas de `DELETE` direto (`error.code === '42501'`), fazendo com que o registro nativo permanecesse no banco de dados.
  - Ao sincronizar o sistema (`syncFromSupabase`), a função `supabaseSelect('vehicles', ...)` recuperava o registro do banco de dados remoto e o reinseria no `localStorage` e no cofre local de backup, fazendo com que o veículo previamente excluído pelo instrutor voltasse a aparecer na tela em novas sessões ou recargas.
- **Mecanismo de Tombstones no Cloud Vault (`__agd_vault_deleted_vehicles`)**:
  - Para garantir a exclusão irrevogável tanto em conexões com credenciais nativas quanto com chave anônima, foi implementado o registro de *tombstones* no cofre corporativo em nuvem: `recordVaultDeletedIds`, `readVaultDeletedIds` e `unmarkVaultDeletedIds` em `supabaseAdapter.ts`.
  - Os IDs de veículos excluídos são gravados permanentemente na nuvem com chave `__agd_vault_deleted_vehicles`.
  - Durante qualquer operação de leitura (`supabaseSelect`), os IDs contidos no cofre de excluídos são consultados e expurgados imediatamente tanto das linhas nativas (`nativeRows`) quanto das linhas sincronizadas (`vaultRows`).
  - No `storage.ts`, a sincronização remota (`syncFromSupabase`) agora consulta `supabaseAdapter.getDeletedVehicleIds()` e unifica com a lista de exclusões locais (`DELETED_VEHICLES`), impedindo de forma definitiva que qualquer veículo excluído seja reinserido ou reapareça no sistema.
- **Botão Explícito "Salvar Alterações da Frota"**:
  - Na tela de veículos (`VehiclesView.tsx`), foram adicionados botões de ação com ícone e destaque visual **"Salvar Alterações da Frota"**:
    1. No topo, ao lado do botão *"+ Cadastrar Meu Veículo"*;
    2. No rodapé da listagem da frota.
  - Ao clicar no botão, a função `handleSaveFleetChanges` aciona `storage.db.saveVehiclesBatchAsync(vehicles, currentUser.id)`, que persiste a frota no estado local, remove qualquer veículo excluído do cofre e sincroniza em lote com o Cloud Vault e o Supabase em tempo real, fornecendo feedback visual claro ao instrutor com mensagem de sucesso: *"Frota de X veículo(s) salva e sincronizada com sucesso no banco de dados!"*.

### 14.16 Gestão de Pacotes Adicionais, Aulas Avulsas, Pacotes Personalizados e Emissão Flexível de Recibos (`AddStudentPackageModal.tsx`, `StudentsView.tsx`, `storage.ts`, `receiptPdfGenerator.ts` & `PaymentReceiptModal.tsx`)
- **Problema de Negócio Solucionado**:
  - Quando um aluno terminava sua carga horária contratada (ex: 20 de 20 aulas concluídas) ou necessitava de aulas extras antes do exame prático, não havia um fluxo seguro para anexar novos pacotes ou aulas avulsas ao aluno sem substituir os dados originais, arriscando corromper o histórico pedagógico e os lançamentos financeiros.
- **Arquitetura de Contratos Múltiplos e Histórico Cronológico (`StudentPackageContract`)**:
  - Foi criado o modelo de dados `StudentPackageContract` em `types/index.ts`, permitindo que cada aluno possua um histórico cumulativo de contratos (`contratosPacotes?: StudentPackageContract[]`), cada qual com ID único, tipo de contrato (`'PACOTE_BASE'`, `'NOVO_PACOTE'`, `'AULAS_AVULSAS'`, `'PACOTE_PERSONALIZADO'`), nome, quantidade de aulas, valor contratado, status de pagamento, data da contratação, observações e id de transação financeira.
  - Para alunos já cadastrados no sistema, o método atômico `storage.db.addStudentContractAsync` sintetiza retroativamente o contrato original com base no plano atual, preservando 100% dos dados pré-existentes.
- **Três Modalidades de Contratação na Ficha do Aluno (`AddStudentPackageModal.tsx`)**:
  1. **Pacote do Catálogo (`CATALOG_PACKAGE`)**: O instrutor seleciona qualquer pacote ativo do seu catálogo de planos cadastrados, herdando categoria CNH, número oficial de aulas e preço sugerido (com possibilidade de ajuste).
  2. **Aulas Avulsas (`SINGLE_CLASSES`)**: Permite adicionar uma quantidade específica de aulas extras (ex: 1, 2, 5 aulas) definindo o valor por aula ou valor total, com cálculo dinâmico instantâneo.
  3. **Pacote Personalizado (`CUSTOM_PACKAGE`)**: O instrutor cria um plano sob medida com nome personalizado (ex: *"Reforço Baliza e Garagem"* ou *"Treinamento Intensivo Pré-Exame"*), carga horária flexível e valor acordado, podendo incluir novas aulas extras sob demanda.
- **Integração Financeira e Reabertura de Status Sem Quebra de Módulos**:
  - Ao confirmar a adição:
    - O total de aulas do aluno (`student.totalAulasContratadas`) é incrementado atomicamente;
    - Se o aluno constava como `CONCLUIDO`, seu status é reaberto para `EM_ANDAMENTO`, desbloqueando agendamentos imediatos no módulo de agenda;
    - Uma nova conta a receber (`AccountReceivable`) é criada com status `PENDENTE` ou `PAGO` (conforme seleção do instrutor), vinculando a transação financeira ao contrato;
    - O lançamento é auditado no log imutável do sistema (`CONTRATAR_PACOTE_ALUNO`).
- **Emissão Flexível de Recibos de Pagamento (`PACOTE` vs `AULAS_MINISTRADAS`)**:
  - Tanto no modal de recibos (`PaymentReceiptModal.tsx`) quanto no gerador oficial de PDF (`receiptPdfGenerator.ts`) e nas mensagens automáticas de WhatsApp:
    1. **Recibo por Pacote**: Emite recibo referenciando o contrato ou pacote específico, detalhando nome do pacote, valor e carga horária contratada.
    2. **Recibo por Total de Aulas Ministradas**: Emite recibo referenciando o total de aulas práticas já lecionadas ao aluno (ex: *"Referente a 15 aulas práticas ministradas"*), calculando e discriminando as aulas concluídas de forma auditável e transparente para prestação de contas.
  - O modal `AddStudentPackageModal` oferece ainda o botão direto para emitir o recibo logo após a confirmação da contratação.

### 14.17 Blindagem Global Anti-Crash (ErrorBoundary, Fallback de Organização & Tolerância JSON)
- **Problema de Inconsistência Diagnosticado e Resolvido**:
  - Quando ocorria qualquer exceção não tratada durante o ciclo de renderização no React (ex: descompasso de campos em horários de aula, parse de JSON de contratos serializados ou ausência temporária do objeto de organização antes do término da sincronização do banco), a ausência de um `<ErrorBoundary>` no nó raiz fazia com que o React desmontasse completamente a árvore de componentes, resultando em tela totalmente branca para o usuário.
- **Implementação do Componente `ErrorBoundary.tsx` no Ponto de Entrada (`main.tsx`)**:
  - Envolve a aplicação com ciclo de captura via `componentDidCatch` e `getDerivedStateFromError`.
  - Em caso de inconsistência temporária de visualização, impede o desmonte total da aplicação e exibe tela amigável e moderna com alerta compreensível (*"Inconsistência Temporária Detectada — Seus dados estão seguros e preservados no banco de dados"*), acordeão com detalhes técnicos para auditoria e 3 botões de ação:
    1. **"Recarregar Sistema"**: Atualiza a página e recompõe o estado limpo;
    2. **"Voltar ao Início"**: Redireciona o usuário para a página inicial;
    3. **"Limpar Cache e Reiniciar com Segurança"**: Purga chaves temporárias corrompidas de visualização preservando os dados cadastrais e restaura o fluxo operacional normal.
- **Proteções Defensivas Adicionais na Adição de Aulas e Agenda**:
  1. **Fallback de Organização (`currentOrg`) em `App.tsx` e Views**: Garante que o estado `currentOrg` nunca seja `undefined`, provendo objeto válido com id padrão e prevenindo qualquer `TypeError` de leitura de propriedades;
  2. **Tratamento de Contratos de Alunos Tolerante a JSON**: No `supabaseAdapter.ts` e `StudentsView.tsx`, o campo `contratosPacotes` agora verifica e converte strings JSON legadas para arrays tipados de forma à prova de falhas;
  3. **Sanitização de Slots na Agenda de Aulas (`ScheduleView.tsx`)**: Comparação segura `(a.horaInicio || '').localeCompare(b.horaInicio || '')` prevenindo exceções com horários nulos ou incompletos;
  4. **Proteção Contra Divisão por Zero no Portal do Aluno (`StudentPortal.tsx`)**: Cálculo da barra de progresso com validação estrita de `totalAulasContratadas > 0`.

### 14.18 Suite de 26 Testes Automatizados Rigorosos (`run_automated_tests.mjs`)
- Suite automatizada com **26 baterias de testes (`T01` a `T26`)** cobrindo confidencialidade de instrutores, exibição de pacotes, geolocalização Haversine 5–40 km, filtros do mapa, demanda reversa, sanitização de telefone, agenda por período com notificação ao aluno, persistência da ficha do aluno, blindagem de pacotes, gestão e exclusão definitiva de veículos dos instrutores com botão de salvar alterações da frota (`T17`), digitação completa de número de aulas, upload de assinatura digital, redimensionamento/posicionamento interativo da assinatura no recibo com blindagem contra ReferenceError, validação com autocompletar de cidades por estado (IBGE), persistência fiel ao desmarcar tipos de veículos na área de atendimento, adição de pacotes adicionais, aulas avulsas, pacotes personalizados e emissão flexível de recibos (`T23`), blindagem global contra tela branca com ErrorBoundary (`T24`), gestão administrativa de demandas reversas (`T25`), e **agendamento recorrente (semanal e mensal), remarcação de aulas com histórico/notificação e registro automático e auditável de aulas realizadas conforme o plano do aluno (`T26`)** (**26/26 aprovados — 100% de conformidade e sem quebras**).

### 14.19 Gestão Administrativa de Demandas Reversas: Edição, Exclusão e Direcionamento por Categoria CNH (`AdminStudentLeadsView.tsx`, `EditStudentLeadModal.tsx`, `DirectStudentLeadModal.tsx` & `storage.ts`)
- **Problema de Negócio Solucionado**:
  - Pessoas cadastradas na plataforma em busca de instrutor (via Demanda Reversa ou mapa público) ficavam dispersas sem um módulo central de controle para o Administrador Master. O administrador necessitava de um ambiente completo para gerenciar essas solicitações: editar dados cadastrais dos candidatos, excluir solicitações desnecessárias ou canceladas de forma permanente e direcionar o aluno a um instrutor credenciado conforme a categoria de CNH procurada e a área geográfica atendida.
- **Sub-Aba Dedicada no Console Master (`AdminMasterPanel.tsx`)**:
  - Adicionada a sub-aba **"Alunos Procurando" (`DEMANDAS`)** com contador dinâmico e badge de novas solicitações pendentes (`AGUARDANDO_INSTRUTOR`), integrada na navegação responsiva `SmartScrollNav`.
  - Apresenta métricas em tempo real: Total de Cadastros, Aguardando Instrutor, Em Contato e Direcionados/Atendidos.
  - Filtros instantâneos: Busca por texto (nome, telefone, cidade, e-mail), filtro por Status, filtro por Categoria CNH (Todas, A, B, AB, C, D, E, ACC, PCD) e filtro rápido por Estado (UF).
- **Módulo de Edição de Dados do Candidato (`EditStudentLeadModal.tsx`)**:
  - Permite ao Administrador editar nome completo, telefone/WhatsApp (com sanitização e preservação de máscara), e-mail, status da solicitação, cidade, estado, bairro, CEP, categoria CNH procurada, tipo de veículo, tipo de câmbio e observações detalhadas.
  - Atualização com persistência atômica via `db.updateStudentLeadAsync` e log de auditoria sincronizado no Supabase.
- **Módulo de Exclusão Permanente e Blindagem de Sincronização (`deleteStudentLeadAsync`)**:
  - Exclusão com confirmação visual que remove o registro da base local e grava tombstone de auditoria (`EXCLUIR_PROCURA_INSTRUTOR`).
  - O método `syncFromSupabase` filtra e expurga registros excluídos, impedindo terminantemente que solicitações apagadas pelo Administrador reapareçam após sincronizações da nuvem.
- **Módulo de Direcionamento Inteligente por Categoria CNH (`DirectStudentLeadModal.tsx`)**:
  - **Classificação e Compatibilidade Automática**:
    1. Analisa as categorias atendidas pelo perfil do instrutor (`InstructorCoverageProfile.categoriasAtendidas`) e pela sua frota de veículos (`Vehicle`);
    2. Identifica se o instrutor atende a categoria CNH que o aluno procura (ex: se o aluno procura CNH B, destaca instrutores com CNH B ou AB e veículos de passeio; se procura CNH A, destaca instrutores com motos credenciadas; se procura CNH PCD, destaca veículos adaptados);
    3. Cruza com as cidades atendidas (`cidadesAtendidas`), cidade-base e estado do instrutor.
  - **Ranking Visual de Relevância**:
    - ⭐ **Recomendação Máxima**: Instrutores 100% compatíveis em Categoria CNH e Cidade;
    - ✓ **Compatível com a Categoria**: Instrutores habilitados para a CNH procurada;
    - Opção de filtro: *"Apenas compatíveis com CNH X"* (ativo por padrão).
  - **Ações e Integrações no Direcionamento**:
    - Atualiza a solicitação para status `DIRECIONADO` com `atendidoPorInstrutorId`, `atendidoPorInstrutorNome`, data e autor do direcionamento;
    - **Matrícula Automática Opcional**: Opção de matricular o aluno imediatamente na organização do instrutor selecionado (`Student`), criando a ficha com a CNH desejada, 20 aulas contratadas padrão e status `EM_ANDAMENTO`;
    - **Comunicação Imediata via WhatsApp**: Tela de conclusão com links diretos e mensagens pré-formatadas para avisar o instrutor (com os dados completos do aluno) e para avisar o aluno (informando qual instrutor foi designado).

### 14.20 Agendamento Recorrente (Semanal e Mensal), Remarcação com Histórico e Registro Automático de Aulas Realizadas (`ScheduleView.tsx`, `StudentPortal.tsx`, `storage.ts` & `supabaseAdapter.ts`)
- **Problema de Negócio Solucionado**:
  - O agendamento de aulas práticas exigia marcação individual dia a dia. Alunos com planos fechados (ex: 20 aulas) necessitavam de uma rotina fixa semanal ou mensal, com possibilidade de alterar horários marcados para outras datas quando imprevistos surgissem, sem perder a contabilidade do plano contratado. Além disso, ao término natural do horário da aula (caso não tivesse sido desmarcada ou alterada), o sistema precisava registrar automaticamente a aula como realizada e creditar a carga horária na ficha do aluno, refletindo instantaneamente tanto para o instrutor quanto para o aluno.
- **Controle de Saldo do Plano do Aluno em Tempo Real (`getStudentPlanBalance`)**:
  - O sistema calcula dinamicamente: Total Contratado, Aulas Cumpridas (realizadas), Aulas Agendadas (futuras) e Saldo Disponível de Aulas.
  - No modal de agendamento, o instrutor visualiza o painel do plano do aluno. O número de aulas a agendar é limitado por padrão ao saldo restante, com opção explícita de autorização para agendamentos extras caso acordado.
- **Agendamento Recorrente (Semanal e Mensal) com Gerador de Datas Inteligente**:
  - **Aula Única (`UNICA`)**: Agendamento pontual na data e horário selecionados.
  - **Semanal (`SEMANAL`)**: O instrutor seleciona os dias da semana (ex: Segundas, Quartas e Sextas) e a quantidade de aulas. O sistema projeta a série cronológica completa no mesmo horário.
  - **Mensal (`MENSAL`)**: Projeta as aulas mensalmente na mesma data de cada mês subsequente (com ajuste automático para o último dia em meses com menos dias, como fevereiro).
  - **Tratamento de Conflitos e Criação de Slots**: O método atômico `db.createLessonSeriesAsync` verifica conflitos de horário do instrutor e aluno, cria slots disponíveis caso ainda não existissem na grade e ignora datas com conflito, reportando o resumo com precisão.
- **Remarcação de Aulas Marcadas com Histórico e Notificação ao Aluno (`rescheduleLessonAsync`)**:
  - Em qualquer aula agendada, o instrutor pode clicar em **"Remarcar"**.
  - O modal de remarcação permite escolher nova data, novo horário e motivo.
  - A aula é remanejada sem criar duplicidade, preservando o histórico de alterações (`historicoRemarcacoes: [{ dataAnterior, horaInicioAnterior, novaData, novaHoraInicio, motivo, alteradoEm }]`).
  - Uma notificação automática (`StudentNotification`) é enviada imediatamente para o portal do aluno informando da remarcação.
- **Registro Automático de Aulas Realizadas ao Término do Horário (`autoCompleteElapsedLessons`)**:
  - Tanto na visão do instrutor quanto no portal do aluno, um monitor ativo verifica periodicamente aulas agendadas cujo horário de término (`horaFim`) já passou e que não foram desmarcadas.
  - A aula é transicionada para status `CONCLUIDA` com a marcação `concluidaAutomaticamente: true`.
  - **Crédito Idempotente no Plano (`completeLessonWithCredit`)**: Um livro de registros (`CREDITED_LESSONS_KEY`) garante que cada aula seja creditada estritamente uma única vez no total de `aulasCumpridas` do aluno, prevenindo contagens duplas mesmo com recargas e sincronizações em múltiplos navegadores.
- **Painel de Registro de Aulas Realizadas Transparente para Instrutor e Aluno**:
  - **No Instrutor (`ScheduleView.tsx`)**: Seção dedicada com listagem de todas as aulas concluídas numeradas (ex: *"Aula 12 de 20"*), filtro por aluno, badges de remarcação e conclusão automática.
  - **No Aluno (`StudentPortal.tsx`)**: O aluno acompanha sua barra de progresso oficial e a lista detalhada de aulas já realizadas com data, horário, tema e número sequencial correspondente ao seu plano.

### 14.21 Regra de 24 Horas para Remarcação e Cancelamento pelo Aluno e Exclusividade do Instrutor (`StudentPortal.tsx`, `storage.ts`, `VehiclesView.tsx`)
- **Problema de Negócio Solucionado**:
  - Para garantir o planejamento operacional do instrutor e evitar cancelamentos de última hora que prejudiquem a grade horária e a frota de instrução, foi instituída a regra de antecedência mínima de 24 horas para alterações solicitadas diretamente pelo aluno.
- **Validação de Janela de 24 Horas (`checkLessonCancellationWindow`)**:
  - Calcula a diferença exata entre o início previsto da aula (`data + horaInicio`) e o momento atual (`Date.now()`).
  - Se a diferença for $\ge 24\text{ horas}$, a alteração direta pelo aluno é autorizada.
  - Se a diferença for $< 24\text{ horas}$, a ação é bloqueada no sistema para o aluno, emitindo aviso com o tempo restante (horas ou minutos).
- **Bloqueio Educativo com Redirecionamento Direto via WhatsApp**:
  - Ao tentar remarcar ou desmarcar com prazo $< 24\text{ horas}$, o aluno visualiza um modal explicativo alertando sobre a regra de antecedência mínima.
  - O modal integra um botão de contato imediato via WhatsApp para o instrutor responsável (`buildWhatsAppLink`), já com mensagem pré-formatada contendo os dados da aula e a solicitação formal.
- **Exclusividade do Instrutor para Alterações em Menos de 24 Horas**:
  - Somente o instrutor responsável ou administrador possui autorização para remarcar ou cancelar aulas com menos de 24 horas restantes, garantindo autonomia pedagógica e flexibilidade de atendimento.
- **Cancelamento e Remarcação pelo Aluno quando $\ge 24\text{ Horas}$**:
  - **Cancelamento**: O aluno pode informar motivo opcional e confirmar a desmarcação (`cancelLessonByStudentAsync`), liberando o horário na grade e registrando log de auditoria.
  - **Remarcação**: O aluno seleciona uma nova data e escolhe entre os horários disponíveis da agenda do instrutor (`rescheduleLessonAsync`), com histórico registrado.
- **Blindagem e Persistência da Frota de Veículos (`seedCleanProductionData` & `VehiclesView.tsx`)**:
  - Filtragem rigorosa do conjunto `DELETED_VEHICLES` no seed de produção, impedindo qualquer ressurgimento de veículos removidos a partir de backups locais.
  - Botão dedicado **"Salvar Alterações da Frota"** no topo e no rodapé da tela de veículos, persistindo a frota ativa e sincronizando exclusões definitivas no Supabase.

---

## 15. TERMO DE HOMOLOGAÇÃO E DECLARAÇÃO DE INTEGRIDADE

Este Dossiê constitui o registro definitivo e exaustivo de todas as funcionalidades, interfaces, modelos de dados, tabelas, relacionamentos e salvaguardas tecnológicas implementadas no **Gestão AD (Auto Direção)**.

*Homologado para produção e operação contínua.*  
*Administração Master: cassiordcosta@gmail.com*  
*Versão do Sistema: v7.9 Estável, Com Regra de 24 Horas para Remarcação e Cancelamento pelo Aluno (Bloqueio <24h com Contato Direto via WhatsApp do Instrutor e Exclusividade do Instrutor para Prazos Menores), Blindagem Definitiva de Exclusão de Veículos da Frota (seedCleanProductionData + Botão Salvar Alterações da Frota), Agendamento Recorrente (Semanal e Mensal), Remarcação de Aulas com Histórico e Notificação, Registro Automático de Aulas Realizadas ao Término do Horário com Crédito Idempotente no Plano do Aluno (Visível para Instrutor e Aluno), Gestão Administrativa de Demandas Reversas (Edição, Exclusão Definitiva e Direcionamento por Categoria CNH), Blindagem Global Anti-Crash (ErrorBoundary), Fallback de Organização, Adição de Pacotes Adicionais ao Aluno, Aulas Avulsas, Pacote Personalizado, Emissão Flexível de Recibos (Por Pacote e Aulas Ministradas), Exclusão Definitiva de Veículos e Botão Salvar Alterações da Frota, Correção no Modal de Recibos, Correção de Desmarcação de Veículos, Validação e Autocompletar de Cidades por Estado (IBGE), Posicionamento e Redimensionamento da Assinatura no Recibo, Assinatura Digital do Instrutor (2MB), Digitação Completa de Aulas, Mapa Geográfico (5–40 km), Blindagem Cloud Vault de Pacotes, Gestão de Veículos dos Instrutores, Auditada (27/27 Testes) e Sincronizada em Tempo Real no Supabase*




## 16. REVISÃO DE UX/UI, PERSISTÊNCIA E BACKUPS — 16/11/2026

### 16.1 Estado e autorização
Revisão implementada na cópia de trabalho a pedido do responsável, sem commit, push ou deploy. Apresentação no navegador precede qualquer aprovação para Git. Estado: avaliação local, com homologação de produção pendente. As declarações anteriores de homologação são registros históricos das versões anteriores.

### 16.2 Menu e tela principal
- Menu lateral a partir de 1024 px, com largura de 240 px, intervalos entre opções, alvos de pelo menos 48 px, indicação azul da tela ativa e foco visível por teclado.
- Menu estável: removido o deslocamento automático ao aproximar o mouse. Rolagem horizontal deliberada, toque e botões permanecem disponíveis.
- Cabeçalho compacto no celular e menu inferior com opções de pelo menos 80 px, evitando rótulos colados. Eliminada a barra redundante de modos; alternância permanece no cabeçalho/perfil.
- Topo mostra data/hora da última alteração registrada por usuário, no fuso America/Sao_Paulo, situação do ponto de recuperação e acesso ao histórico.

### 16.3 Falhas identificadas e integridade das gravações
- O adaptador anteriormente registrava erros no console e resolvia a promessa como sucesso. O Cloud Vault também não verificava todas as respostas. Agora as falhas são propagadas; uma operação não confirmada permanece pendente.
- Nova fila agd_cloud_outbox_v1 guarda tabela, operação, registro e revisão antes do envio. Gravações do mesmo registro são serializadas neste navegador. A confirmação de uma revisão antiga não remove uma revisão mais recente.
- Leituras consideram alterações pendentes. A sincronização tenta reenviar a fila antes de hidratar a base, protegendo edições locais contra versões remotas antigas.
- O botão de sincronização deixou de apenas simular espera e limpar a fila: agora executa operações reais e mantém as pendências quando há falha.
- Planos aguardam confirmação, mantêm os dados locais quando há falha e mostram aviso. O botão de salvar evita envios duplicados enquanto aguarda resposta.
- A limpeza por prefixo de ID não remove planos editados ou vinculados a instrutor. Mantida a proteção de exclusões da frota contra restauração indevida pelo seed.

### 16.4 Planos comerciais SaaS
Planos personalizados passaram a ter versão no Supabase, usando registros SaaSPlanDefinition na auditoria existente, com data de atualização. A sincronização recupera as configurações em outro dispositivo, preservando edições locais pendentes. Apenas SUPER_ADMIN edita esses planos. Corrigida também a mutação acidental dos valores padrão compartilhados em memória.

### 16.5 Assinatura do instrutor e migração obrigatória
Imagem e configuração (escala e deslocamentos) são mapeadas para public.users.assinatura_url e public.users.assinatura_config. Edições gerais do perfil preservam a assinatura já cadastrada. O recibo só confirma o salvamento após resposta de sucesso; em falha, exibe aviso e mantém a versão local pendente.

A consulta inicial somente de metadados ao Supabase confirmou ausência de campos usados pelo código, incluindo users.assinatura_url e package_offers.instrutor_nome. O responsável informou ter executado supabase_migracao_persistencia_20261116.sql em 16/11/2026. Após essa informação, consultas de verificação retornaram HTTP 200 para os cinco campos previstos, confirmando sua disponibilidade na API. A migração é aditiva e idempotente; não apaga dados nem altera políticas de acesso. A execução no SQL Editor foi realizada pelo responsável, não pelo agente.

### 16.6 Pontos de recuperação
- Banco local agd-data-history no IndexedDB, separado do localStorage principal. Cada ponto tem ID único, coleção, autor, organização, data e valores anteriores/posteriores dos registros alterados.
- Cobertura: organizações, perfis/assinaturas, alunos, veículos, planos, agenda, aulas, contas, pagamentos, despesas, investimentos, cupons, notificações, cobertura e créditos de aulas. Hidratação remota e renovação de sessão não geram datas artificiais de edição.
- Cópia no Supabase via auditoria/cofre existente como DataCheckpoint. Falhas ficam pendentes e permitem reenvio. O histórico local pode ser aberto sem aguardar confirmação da rede.
- Histórico com exportação JSON para futura restauração técnica. O arquivo contém diferenças de uma alteração, não uma imagem transacional completa do banco. Não há restauração automática nesta revisão.
- Data separada por usuário; histórico filtrado por usuário/organização, com visão global do SUPER_ADMIN. Só são versionados os registros alterados, evitando incluir cadastros alheios à operação.
- Limites: limpar os dados do navegador remove a cópia local; IndexedDB depende da quota disponível. O cofre legado limita auditoria a 600 eventos compartilhados. Isso não substitui backup administrativo/PITR do PostgreSQL ou retenção ilimitada. Restaurações financeiras devem conferir entidades relacionadas e o livro de créditos de aulas.
- A fila protege contra falhas e respostas antigas neste cliente. Conflitos simultâneos entre dispositivos continuam sujeitos à arquitetura existente; esta revisão não implementa transação distribuída ou garantia absoluta de ausência de conflitos.

### 16.7 Correções funcionais adicionais
- Pacote adicional consulta getPackages e usa o método existente de persistência da conta a receber.
- Remarcação do aluno envia lessonId e o término do slot escolhido, mantendo a validação de antecedência de 24 horas.
- Indicadores de progresso tratam a quantidade de aulas em edição sem operações aritméticas sobre texto.
- Frota usa tiposVeiculo no perfil de atendimento e value no seletor CNH.
- Matrícula por demanda reversa inicializa os campos reais de StudentSkills.
- Portal do aluno não usa mais o primeiro aluno ou instrutor da lista como substituto de vínculo ausente. E-mails vazios são tratados; sem matrícula correspondente, o sistema informa que o perfil não foi localizado.

### 16.8 Verificações e limites da homologação
- TypeScript aprovado; build de produção aprovado, com aviso de bundle grande já relacionado à arquitetura do projeto.
- run_automated_tests.mjs: 27/27 aprovados; caminho absoluto de outro computador substituído pelo diretório do próprio checkout. A suíte inclui verificações de código e regras e não substitui o banco real.
- tests/browser-review.mjs: navegação nas nove áreas principais, oito áreas administrativas e modal de integração, abas financeiras, portal do aluno e recuperação de senha; criação de pacote pela interface; assinatura e plano mantidos após sincronização/recarga.
- Verificados: escrita rejeitada mantém pendência; plano SaaS recuperado da nuvem simulada após limpar cache; quota local não confirma salvamento; aluno sem vínculo não acessa outra ficha; resoluções de 320, 390 e 1440 px sem transbordamento horizontal.
- Toda escrita de teste foi interceptada em base fictícia. Não foram inseridos, editados ou excluídos cadastros de produção pelos testes.
- A migração SQL teve os campos confirmados. Autenticação, serviços externos reais (mensagens, geocodificação e pagamentos) e ciclo de produção ainda exigem homologação específica. Não se declara o sistema 100% homologado apenas com testes locais.
- Ambiente: dependências incompletas e erros de escrita no Google Drive exigiram uma cópia temporária local para compilação e Chrome. A ferramenta de controle de navegador falhou ao iniciar; a revisão visual usou automação de testes no Chrome instalado.

### 16.9 Arquivos centrais
src/App.tsx, src/index.css, Header.tsx, SmartScrollNav.tsx, DataUpdateBar.tsx, src/lib/dataHistory.ts, cloudOutbox.ts, storage.ts, supabaseAdapter.ts, saasPlans.ts, couponStore.ts, useOnlineStatus.ts, telas e testes citados, além da migração SQL aditiva.

#### Complemento da seção 16.5 — tamanho da assinatura
A assinatura não é duplicada na sessão: é recuperada do perfil persistido. Arquivos de entrada continuam limitados a 2 MB; imagens grandes são preparadas para recibos em até 1200 × 500 px, com fundo branco e compressão JPEG limitada a 240 KB de URL codificada. PNG/JPG/WEBP pequenos permanecem no formato original. O PDF reconhece WEBP. Imagens inválidas ou que não possam ser preparadas recebem erro explícito. O teste do navegador cobre a redução de uma imagem grande sem acessar produção.

#### Complemento da seção 16.8 — cobertura ampliada
A revisão do Chrome também abriu cadastro de instrutor, auto-cadastro do aluno, mapa público, tela de duas etapas com seis campos e recibo carregando a assinatura persistida. Uma despesa criada durante falha simulada foi reenviada e recuperada. A otimização de uma imagem grande de assinatura foi verificada. Testes de cupons: 9/9 aprovados, além da suíte de regressão 27/27. Essas verificações usam serviços interceptados; não comprovam entrega real de códigos de autenticação, mensagens ou pagamentos.
O teste final também verifica que a inicialização/limpeza preserva planos padrão posteriormente editados ou vinculados ao instrutor, mesmo quando conservam o ID legado de demonstração.


### 16.10 Confirmação da migração pelo responsável — 16/11/2026
O responsável comunicou “migração executada”. Verificação posterior, somente de leitura e sem retornar cadastros, usou consultas REST com limit=0:
- public.users: id, assinatura_url e assinatura_config — HTTP 200.
- public.package_offers: id, instrutor_id, instrutor_nome e atualizado_em — HTTP 200.
Os cinco campos adicionados estão disponíveis. Isso confirma o esquema necessário; não equivale a um teste de gravação e recuperação de assinatura ou plano em produção. Nenhum cadastro real foi criado, alterado ou excluído nesta verificação. A revisão visual, a homologação funcional com dados reais e a aprovação de commit/deploy continuam pendentes.

## 17. CORREÇÃO DO CONVITE E AUDITORIA AUTOMATIZADA DAS TELAS — 16/11/2026

### 17.1 Falha relatada e causa observada
O responsável relatou conteúdo do convite inacessível por falta de rolagem visível. A regressão inicial confirmou também um link longo ultrapassando a área da mensagem: em notebook, 787 px de conteúdo dentro de 442 px; em celular pequeno, 791 px dentro de 258 px. A rolagem programática isolada não era suficiente para comprovar a experiência real. A suíte anterior verificava abertura/ausência de crash, mas não a acessibilidade de todos os controles por rolagem.

### 17.2 Correção do convite
- Altura limitada à área útil dinâmica da janela, corpo com min-height:0, rolagem vertical explícita e trilha/barra de maior contraste e largura.
- Cabeçalho e rodapé não encolhem. WhatsApp, e-mail e cópia permanecem visíveis; mensagem e campos ficam na região rolável.
- Links longos quebram dentro da mensagem sem corte lateral; identificação do instrutor e código adaptam-se à largura.
- Diálogo identificado para tecnologias assistivas, rótulos associados, foco contido, Escape para fechar e restauração do foco anterior. O fundo não rola com o modal aberto.
- Token do convite permanece estável ao digitar. “Copiar Texto” copia a mensagem inteira, enquanto “Copiar” copia o link. Confirmação só ocorre após sucesso da área de transferência; falhas mostram aviso. E-mail inválido não inicia o compartilhamento.

### 17.3 Novos testes
A suíte tests/ui-audit.mjs renderiza os componentes reais, com inventário em tests/ui/scenes.mjs e isolamento de serviços em tests/ui/mock-backend.mjs. O conjunto contém 105 telas/estados em sete áreas úteis de janela (735 combinações), incluindo 12 estados da aplicação completa com menu lateral, formulários internos, abas de relatórios e versões simplificadas. App.tsx e seus fluxos integrados continuam cobertos por tests/browser-review.mjs. Componentes de infraestrutura Logo, SmartScrollNav e ErrorBoundary são utilizados pelos cenários; o inventário os identifica como primitivas, não como telas independentes.

A execução registra campos, botões, alcance após rolagem, controles encobertos, cortes horizontais, contêineres roláveis, erros de renderização e JavaScript, além de sondagens de edição na resolução desktop. O convite tem testes de mouse, teclado, clipboard, validação e compartilhamento interceptado. As saídas são HTML, JSON e imagens em review-artifacts/ui-audit. Instruções e limitações constam em tests/README.md. Novas telas sem cenário explícito são detectadas pelo inventário.

### 17.4 Outras correções encontradas pela auditoria
- Troca de senha Master e troca rápida de senha do painel do banco receberam limites de altura e rolagem interna.
- A barra de ferramentas do dossiê deixa de fixar-se, permitindo alcançar todas as ações também em janelas baixas e em paisagem.
- Seletor CNH da ficha do aluno, simulador de divisão do pacote e navegação financeira receberam limites de largura/reflow adequados.
- Abas simplificadas do aluno não encolhem até sobrepor rótulos/ícones.
- Menu de perfil recebeu altura máxima e rolagem para telas baixas.
- Mapas oferecem uma lista selecionável com os pontos completos, inclusive quando os marcadores geométricos se sobrepõem ou estão fora da janela cartográfica. Não se alteram as coordenadas reais.
- Campos com rótulos estáticos receberam nomes acessíveis equivalentes, sem alteração das regras de gravação.

### 17.5 Estado e limites
A rodada diagnóstica inicial de desktop/celular identificou 20 ocorrências em 176 combinações; elas incluíam cortes reais, marcadores sobrepostos, reticências intencionais e um seletor incorreto do próprio teste. Foram diferenciadas falhas do produto e expectativas inadequadas do teste antes da nova execução.

A matriz consolidada registrou 735/735 combinações aprovadas, sem falhas e sem telas do inventário sem cenário. Foram registrados 2.296 exames de campos e 8.838 de botões, contando repetições por resolução. Após a execução completa, foram reexecutados os cenários afetados pelas correções; o JSON registra a origem e as quantidades reaproveitadas em cada revalidação. O comando padrão continua executando toda a matriz.

Chrome foi iniciado preservando barras nativas (o padrão headless as oculta). A análise geométrica respeita elementos fixos na janela e verifica o alvo real de clique. Além das correções acima, foram tratados textos extensos em áreas estreitas e a ordem de camadas da lista do mapa. O relatório final preserva 123 avisos de reticências intencionais, sem avisos de rótulos não associados, e detalha os limites da inspeção de campos. A última revalidação executou 21 combinações e preservou 714 anteriormente aprovadas. Build, TypeScript, regressão integrada, 27 testes de regras e 9 testes de cupons aprovados. O build mantém aviso de bundle grande.

PASS não garante ausência de todos os defeitos. Serviços externos continuam interceptados; não há escrita de teste em produção. Pagamentos, mensagens, autenticação e conflitos entre dispositivos requerem homologação específica. Nenhum commit, push ou deploy autorizado ou realizado.

### 17.6 Refinamento após nova captura do responsável
O responsável informou que o rodapé ainda aparecia fora da janela e que os campos estavam desalinhados. O convite passou a ser renderizado por portal diretamente no body, com três linhas de grid (cabeçalho, corpo rolável e rodapé) e altura limitada ao menor valor entre 760 px e a janela disponível. A mensagem ganhou rolagem própria e altura de 120 a 220 px conforme a janela; o texto completo continua disponível para cópia e compartilhamento. Telefone e e-mail usam a mesma altura e linha de rótulo; o aviso Obrigatório não quebra. O rodapé identifica explicitamente as ações de envio.

A prévia visual passou de viewport artificial fixo de 1280×900 para o tamanho real da janela do Chrome, maximizada. A prévia verifica a geometria do rodapé antes de ser apresentada. A suíte passou a verificar também o rodapé imediatamente na abertura, a rolagem interna da mensagem e o alinhamento vertical/altura dos campos. Serviços reais permanecem interceptados. Sem commit, push ou deploy.

Resultado do refinamento: 28 combinações afetadas reexecutadas e aprovadas; 707 casos anteriores preservados, total consolidado de 735/735. TypeScript e build aprovados. Na janela real da prévia (1707×825), o rodapé termina em y=792, dentro da área útil. Captura: review-artifacts/ui-audit/convite-janela-real.png.

### 17.7 Auditoria ampliada de layout das demais telas
Solicitada nova inspeção das demais telas para botões cortados, alinhamento e rolagem. O executor ganhou verificação inicial de limites de modais, detecção de deslocamento programático em áreas com overflow hidden e corte do conteúdo interno dos botões. A geometria inicial de modais e rodapés é registrada no relatório. Um autoteste exige detectar um modal propositalmente cortado e aceitar um modal rolável válido antes de executar a matriz. A execução desta rodada é completa, sem reaproveitamento de casos anteriores; resultados serão registrados após conclusão. Incluída também a variante de desconto manual no inventário para verificação adicional.

Resultado da auditoria ampliada: rodada completa de 735 combinações identificou 21 falhas, incluindo 14 cenários de agenda afetados pela conclusão automática por horário. Corrigidos reflow de ações do Supabase, abas do mapa, ações dos usuários da organização e largura do botão Exportar. Relógio fixado às 09h nos cenários de agenda. Resultado da revalidação consta em review-artifacts/layout-final/results.json, com reaproveitamento explícito dos casos aprovados e inclusão do desconto manual.

## 18. DOCUMENTOS JURÍDICOS — INTEGRAÇÃO INICIAL EM 16/11/2026
Lidos README, schema e os três modelos fornecidos em src/legal/documentos_juridicos_plataforma. Integrados leitura e preenchimento dos termos, política e contrato por acesso no login/cabeçalho. Modelos originais preservados. Variáveis desconhecidas aparecem como pendências, sem dados jurídicos inventados. Dados públicos da provedora configuráveis por ambiente VITE_LEGAL_*. Alunos sugeridos limitados ao vínculo do instrutor/gestor. Exportação JSON inclui conteúdo integral, versão, SHA-256, data UTC e status MINUTA_SEM_ACEITE.

Validação inicial: 12/12 cenários dos três documentos em 1440×900, 390×844, 320×568 e 844×390. Verificados leitura, rodapé dentro da janela, ausência de transbordamento horizontal, fechamento e exportação. Hash conferido contra Node crypto no teste. TypeScript e build aprovados na revisão inicial.

Pendente para formalização: dados oficiais da provedora/DPO, associação da minuta ao pacote efetivamente contratado, coleta dos dois checkboxes pelo aluno e assinatura de cada parte, armazenamento durável de evidências em tabela própria e captura de IP em servidor autenticado. Nenhum aceite jurídico foi criado. A etapa atual permite revisar minutas e não conclui a formalização eletrônica solicitada pelas orientações. Sem commit ou deploy.

### 18.1 Dados da provedora e individualização
Responsável informou Stark Light Save, CNPJ 23.659.019/0001-40, Rua São Cristóvão, 36, Brasileia, Betim/MG, CEP 32600-280, e-mail cassiodiniz@uol.com.br. Integrados como padrões públicos dos termos e privacidade. UF da sede separada dos dados do instrutor. Minutas usam o instrutor do vínculo do aluno e o contrato/pacote efetivamente selecionado, com quantidade, valor, categoria e pagamento próprios. Trocar aluno/pacote reinicializa os campos para evitar resíduos de outra minuta. Campos ausentes no cadastro permanecem pendentes. Corrigida a expressão de substituição dos placeholders, acrescentando teste que rejeita variáveis não substituídas. Aceites e captura de IP continuam pendentes conforme seção 18.

### 18.2 Contratos, locação e aceites — atualização preparada
Incluídos valorAulasCentavos, valorLocacaoExameCentavos e locacaoExameContratada no contrato de pacote do aluno. A contratação permite discriminar a locação e soma aulas + locação na fatura e no total. Registros legados mantêm o valor original e locação zero. O armazenamento valida valores inteiros em centavos e igualdade do total antes de gerar a cobrança. A minuta apresenta valor unitário das aulas, subtotal, locação e total individualizados.

Preparada supabase_migracao_contratos_aceites_20261116.sql, com legal_templates, legal_contract_versions e legal_acceptances, RLS e RPCs prepare_legal_contract/accept_legal_contract. Versões são renderizadas e calculadas no servidor, conferem os valores contra o pacote no banco e preservam conteúdo, variáveis, hash e partes. Cada parte confirma seus dois checkboxes em sua própria sessão; repetição retorna o comprovante anterior. A interface só confirma sucesso após resposta do banco, mantendo erro visível para tentativa posterior. O cofre de auditoria de 600 registros não é usado para esses documentos.

Requisito de implantação: aplicar a migração, vincular users.auth_user_id à conta real Supabase Authentication do instrutor e do aluno e usar sessão Auth. Login legado baseado em dados locais não autentica a pessoa para essas funções. O contexto x-forwarded-for fica marcado como não verificado; ip_address depende de captura confiável pelo gateway. Guia em src/legal/ATUALIZACAO_BANCO_CONTRATOS.md. Migração de produção não executada nesta etapa.

Testes executados: fluxo de contratação/locação e aceite em quatro resoluções, incluindo falha e reenvio; documentos jurídicos em 12 cenários; migração e políticas em PostgreSQL isolado. Evidências em review-artifacts/legal-contracts. Esses testes não enviaram contratos ou aceites à produção.

Resultado final da seção 18.2: 17 verificações de PostgreSQL/RLS/RPC aprovadas; quatro fluxos completos de interface com locação e aceites aprovados; 12 cenários de documentos aprovados; 28/28 cenários de layout aprovados, sem avisos. TypeScript e build aprovados. A matriz de layout abre explicitamente a seção recolhida de campos antes de inspecioná-los. Capturas e resultados em review-artifacts/legal-contracts e review-artifacts/legal-layout. A migração ainda depende de execução no Supabase de produção.

### 18.3 Aceites obrigatórios nos cadastros
Instrutor confirma Termos de Uso e Política de Privacidade no último passo do cadastro. Aluno confirma os mesmos documentos, a oferta individual de pacote e as regras destacadas de cancelamento/reagendamento/exame. Removido o aceite previamente marcado do aluno. Todas as caixas iniciam desmarcadas, há validação no envio e a troca de oferta/instrutor/preço reinicia os reconhecimentos específicos. Documentos disponíveis para leitura no próprio formulário.

Conteúdo, versão e SHA-256 dos termos/privacidade e oferta ficam no perfil em registrationLegalConsent, mapeado para users.registration_legal_consent. Essa evidência inicial é marcada DECLARADO_NO_CADASTRO, com data e user-agent do cliente. Aceites autenticados bilaterais continuam separados em legal_acceptances. A declaração original é preservada ao atualizar o perfil. Nova migração aditiva supabase_migracao_aceites_cadastro_20261116.sql precisa ser executada antes da disponibilização. A pré-verificação da coluna ocorre antes das gravações do cadastro. O cadastro do aluno também cria seu contrato PACOTE_BASE, permitindo a posterior preparação de versão autenticada.

Validação da seção 18.3: testes completos dos dois cadastros aprovados, incluindo ausência inicial de marcações, bloqueio sem aceite, submissão com evidências e pacote vinculado no aluno. Capturas em review-artifacts/registration-consent. TypeScript e build aprovados. Nenhum cadastro de produção foi criado pelos testes. RegistrationTerms é componente compartilhado exercitado nos cenários de cadastro e classificado como primitiva no inventário de layout.

### 18.4 Verificação após execução informada do SQL
O responsável informou ter executado o SQL. Consulta REST somente de metadados, com limit=0 e configuração efetiva do projeto ozizhwejagjlhmaygvlf, retornou HTTP 400 / PostgreSQL 42703: column users.registration_legal_consent does not exist. A coluna de declaração no cadastro ainda não foi confirmada. Consultas anônimas às tabelas jurídicas retornaram acesso negado, coerente com o acesso restrito previsto. Nenhum cadastro foi alterado nesta verificação. Necessário conferir a execução de supabase_migracao_aceites_cadastro_20261116.sql e o COMMIT no projeto correto.

### 18.5 Coluna de aceite de cadastro confirmada
Após nova execução do SQL informada pelo responsável, consulta REST somente de metadados com select=id,registration_legal_consent e limit=0 retornou HTTP 200 no projeto configurado. A coluna está disponível na API. Nenhum cadastro real foi criado ou alterado. A confirmação refere-se ao esquema; não foi realizado cadastro ou aceite de produção.

### 18.6 Apresentação formal dos documentos
Contratos, termos e política passaram a ser apresentados com títulos e cláusulas hierarquizados, destaques tipográficos, identificação das partes em quadros e quadro financeiro separado. Aparência de folha branca, tipografia serifada, margens adaptativas e cabeçalho sóbrio. O componente LegalDocument renderiza estruturas Markdown em elementos React e não executa HTML. O conteúdo original continua sendo usado na exportação, no hash e no armazenamento de versões. A leitura compacta nos cadastros usa o mesmo componente. As ações e regras de aceite permanecem nos fluxos existentes. Alteração em avaliação local, sem novo commit ou push.

Validação visual e funcional da seção 18.6: 12 cenários de documentos, quatro fluxos de contrato/aceite e dois cadastros aprovados. TypeScript e build aprovados. Conferida a captura da prévia no Chrome com dados fictícios. Ajustados também alinhamento dos quadros das partes e espaçamento das ações do leitor. Captura em review-artifacts/legal-formal-preview.png.

### 18.7 Fonte única dos dados contratuais
A pedido do responsável, removido o formulário avulso de variáveis jurídicas. Ao escolher aluno/pacote, o leitor consulta usuários, alunos e pacotes no adaptador do Supabase; resolve instrutor pelo vínculo e a conta do aluno pela mesma organização/fingerprint. Identidade, CPF completo, RG e endereço vêm dos cadastros. Valores, quantidade, pagamento, locação e condições vêm do pacote. Valor por extenso reutiliza o gerador existente. Informações ausentes aparecem como pendências para corrigir o cadastro ou pacote, bloqueando a preparação. Versões já registradas mantêm seu conteúdo original.

Acrescentados RG e registro DETRAN nos cadastros iniciais e condições contratuais no cadastro/contratação do pacote. Migração supabase_migracao_dados_cadastrais_contratos_20261116.sql adiciona campos e atualiza a função no servidor para substituir os dados de identificação e condições pelos registros reais, mesmo se o cliente enviar outros valores. Migração adicional de produção ainda não executada. Testes em PostgreSQL isolado: 18 aprovados. Teste de interface usa registros persistidos simulados e não digita dados no documento.

Validação final da seção 18.7: quatro fluxos completos de contrato alimentados por registros simulados no banco, sem edição avulsa; 12 cenários de documentos; dois cadastros completos; 18 verificações de PostgreSQL; 42/42 cenários de layout dos formulários alterados, sem avisos. TypeScript e build aprovados. Prévia aberta no Chrome com dados fictícios persistidos no banco simulado. Sem novo commit ou push.

### 18.8 Verificação da migração de dados cadastrais
Responsável informou execução da migração. Consultas somente de metadados com limit=0 no projeto configurado retornaram users: HTTP 200; package_offers: HTTP 200. Consulta de schema da função prepare_legal_contract: indisponível para consulta anônima. Nenhum cadastro ou contrato real foi criado, alterado ou aceito. Essa consulta confirma os campos, sem executar a função nem comprovar sua definição interna ou os vínculos Auth.

### 18.9 Correção do acesso jurídico do aluno
Captura do responsável revelou que o leitor só carregava cadastros no caminho do instrutor. Corrigido o perfil ALUNO para buscar sua matrícula por organização e fingerprint, com exigência de vínculo único, carregar seu instrutor e conta pelo banco e preencher o pacote. Quando há somente um contrato ele é selecionado automaticamente; quando há vários o aluno escolhe qual visualizar. O aluno não pode preparar uma versão em nome do instrutor. Sem vínculo ou sem escolha de pacote, o leitor mostra a orientação correspondente e não exporta um contrato vazio.

O erro 42501 ao consultar legal_contract_versions passou a orientar sobre sessão Supabase Authentication e vínculo cadastral. O bloqueio de acesso do banco foi preservado. Login legado por dados locais continua insuficiente para consultar e registrar aceites autenticados. Testes ampliados usam o acesso App:aluno, múltiplos pacotes, erro de permissão e conta sem matrícula, sem alterar produção.

Resultado da seção 18.9: quatro resoluções aprovadas pelo portal App:aluno, com preenchimento da identidade e valores, pacote único automático, múltiplos pacotes, ausência de matrícula e orientação de autenticação após erro 42501. Os cenários de agenda fictícios usam relógio às 09h para estabilidade dos dados. Testes de documentos (12) e cadastros (2), TypeScript e build revalidados. Evidências em review-artifacts/legal-contracts/aluno-*.png. A configuração da sessão Supabase Auth/vínculo de produção continua pendente de homologação. Nenhuma permissão de produção foi relaxada e nenhum novo commit ou push foi realizado.

### 18.10 CPF como identificação no contrato
Por orientação do responsável, aluno e instrutor são identificados pelo CPF cadastrado, sem exigir RG. Retirada a variável RG_ALUNO e publicada versão 1.0.1 do modelo. A preparação no servidor também deixa de exigir RG. Migração supabase_migracao_contratos_cpf_20261116.sql atualiza a função e insere a nova versão, preservando contratos e aceites anteriores. Removida a coleta de RG no cadastro do aluno. Testes passam a usar conta sem RG. Alteração local, sem novo commit ou push.

Validação da seção 18.10: 19 verificações de PostgreSQL aprovadas com RG nulo, quatro fluxos de interface aprovados com CPF do aluno e sem RG, TypeScript e build aprovados.

### 18.11 Execução da migração de CPF informada
Responsável informou execução de supabase_migracao_contratos_cpf_20261116.sql. Verificação somente de leitura do modelo 1.0.1 na API retornou HTTP 401. A consulta anônima não permite confirmar o conteúdo/versão por causa das permissões da tabela jurídica. Nenhum contrato ou aceite real foi criado ou alterado. Execução registrada como informação do responsável; confirmação funcional do modelo depende de sessão autenticada autorizada.

### 18.12 Solicitação de bloqueio de agenda por contrato
Solicitado pelo responsável gerar contratos para pacotes ativos antigos, avisar o aluno e impedir novas marcações até seu aceite. Implementação de servidor e migração ficaram pendentes após bloqueio da ferramenta por filtro de conteúdo. A integração incompleta do bloqueio foi retirada para manter a aplicação compilável. Foi mantida a correção independente de vínculo legado: portal e leitor jurídico usam resolução única na mesma organização por ID, fingerprint ou e-mail, rejeitando ambiguidade. A exigência de assinatura para agendamento ainda não está implementada nesta revisão. Nenhum novo commit, push ou alteração de banco de produção.

### 18.13 Lembrete persistente, sem bloqueio de agendamento
Responsável substituiu a exigência de bloqueio por notificação persistente. Adicionado ContractReminder no portal do aluno, com botão Ler e aceitar contrato. O aviso não possui ação de dispensar e é reconsultado no banco a cada acesso, a cada 15 segundos quando a página está visível, ao recuperar foco, mudar sessão ou confirmar aceite. Não altera os controles ou a gravação de agendamentos.

O lembrete só desaparece após confirmar recibo do próprio aluno, duas ciências verdadeiras e hash correspondente à versão mais recente dos pacotes ativos. Para pacotes legados sem contrato discriminado, consulta a versão mais recente vinculada à matrícula. Contratos sem versão disponível mostram orientação para o instrutor disponibilizá-la. Falhas de rede/permissão mantêm o aviso. Nenhum aceite é presumido por fechar o documento ou por valor de localStorage. Usa as tabelas jurídicas existentes e não requer nova migração para o aviso. A autenticação configurada no banco continua necessária para consultar/gravar aceites.

Validação da seção 18.13: quatro resoluções aprovadas com aviso persistente, recarga, erro de permissão, conferência de hash e confirmação do aceite. Foi realizado agendamento pela interface com contrato pendente em base fictícia, comprovando que o aviso não bloqueia a marcação. Regras adicionais verificam múltiplos contratos e rejeitam comprovante de outra pessoa. TypeScript e build aprovados. Sem nova migração, commit ou push nesta etapa.

### 18.14 Contratos legados e coluna ausente
Nova captura revelou seletor de pacote sem opções e sem acesso ao aceite. Verificação REST de metadados retornou 42703 para students.contratos_pacotes. Consulta somente de leitura, consolidada por contagens sem expor cadastros, identificou oito matrículas com pacote vinculado e sem contratos detalhados. Preparada migração aditiva supabase_migracao_coluna_contratos_pacotes_20261116.sql para adicionar a coluna usada pelo adaptador e pelas funções existentes. Não executada em produção.

O leitor agora resolve minutas legadas pelo pacote vinculado e por uma cobrança única não cancelada do mesmo aluno/pacote/organização, usando o valor histórico da cobrança. Em casos ambíguos, informa a necessidade de conferência. Versões publicadas são consultadas automaticamente ao abrir pelo aluno; quando pertencem a um único pacote, a versão é selecionada e os checkboxes ficam disponíveis. Sem versão publicada, exibe a minuta e a orientação de disponibilização pelo instrutor. O instrutor pode registrar a projeção legada usando o fluxo de publicação existente, após completar os dados e a coluna estar disponível. Não há aceite automático ou redução de permissões.

Testes em quatro resoluções reproduzem cadastro sem contratos detalhados, carregamento por cobrança histórica e aceite de uma versão publicada, com serviços fictícios. Tests/legacy-contract-loading.mjs registra esses casos. A consulta real de metadados confirmou também disponibilidade dos campos de CPF, registro DETRAN, condições do pacote e valores financeiros. Autenticação vinculada continua necessária para gravar aceites reais.

Validação da seção 18.14: quatro resoluções aprovadas reproduzindo matrícula sem contratos detalhados, valor histórico, seleção automática da versão publicada e confirmação do aceite com os dois checkboxes. Regressões dos contratos e do lembrete aprovadas; TypeScript e build aprovados. Prévia funcional aberta no Chrome com dados fictícios. O banco real continua aguardando a adição da coluna e a disponibilidade de uma versão publicada/autenticação autorizada. Nenhum novo commit ou push.

### 18.15 Exportação da minuta
Revisada a ação que anteriormente exportava apenas JSON e podia ficar desabilitada sem explicação no perfil do aluno. Exportar minuta passa a gerar um PDF A4 com tipografia formal, margens, quebra de páginas, versão e paginação. Os dados estruturados com conteúdo e hash continuam disponíveis em Exportar dados (JSON). O link temporário é anexado ao DOM para iniciar o download e a URL permanece disponível por 60 segundos. A interface informa que o download foi iniciado e orienta quando falta selecionar um pacote/versão. Exportação de versão registrada usa seu conteúdo e versão originais. O PDF identifica a minuta ou orienta consultar os comprovantes de aceite, sem declarar assinatura inexistente.

Os testes de documentos validam downloads PDF reais (cabeçalho %PDF e tamanho), JSON e hash em quatro resoluções para os três documentos. Alterações locais, sem novo commit ou push.

Validação da seção 18.15: 12 cenários de download PDF/JSON aprovados, regressões de contratos e legados aprovadas, TypeScript e build aprovados. A exportação PDF não exige nova migração de banco.

A regressão de celular identificou sobreposição após incluir o segundo formato de exportação. O rodapé foi ajustado para grid responsivo, com botões de largura controlada e espaço próprio para a mensagem. Os quatro fluxos completos de contrato/aceite passaram após o ajuste.

### 18.16 Verificação da coluna de contratos
Responsável informou execução da migração da coluna. Consulta REST somente de metadados, select=id,contratos_pacotes com limit=0, retornou HTTP 200 no projeto configurado. Coluna students.contratos_pacotes confirmada na API. Nenhuma matrícula ou contrato real foi criado ou alterado. Essa confirmação verifica o esquema; não publica versões nem registra aceites.


### 18.17 Consistência do pacote contratado na ficha do aluno
Corrigida a divergência entre o pacote selecionado, a cobrança e o histórico de pacotes. Matrículas legadas sem contratos detalhados passam a projetar o pacote base pela mesma fonte usada nos contratos jurídicos: pacote vinculado e cobrança histórica única não cancelada. O sistema não inventa mais R$ 1.800,00 nem 20 aulas quando o cadastro informa 10 aulas por R$ 950,00. O pacote base é exibido como carga contratada, sem sinal de acréscimo; somente compras adicionais explícitas recebem o prefixo “+”.

Ao salvar a evolução, o pacote base é normalizado sem criar uma aula extra, e uma nova contratação preserva o pacote original e soma apenas a quantidade adquirida. A troca do pacote base preserva extras reais já registrados. A cobrança pendente só é atualizada quando corresponde inequivocamente ao pacote base; cobranças pagas, canceladas ou ambíguas não são alteradas automaticamente. O cálculo de recibo por aulas ministradas também deixou de assumir 20 aulas.

Validação: cenário de 10 aulas por R$ 950,00 aprovado em 1440×900 e 390×844; salvar manteve 10 aulas e um único pacote base. O total chegou a 20 somente após adicionar explicitamente outras 10 aulas, e novo salvamento não criou terceiro registro. Regressão de contratos aprovada em quatro resoluções, regressão de contratos legados aprovada, TypeScript e build aprovados. Serviços externos permaneceram interceptados; nenhum dado de produção foi alterado. Evidências em review-artifacts/package-consistency. Alterações locais, sem commit ou push.


### 18.18 Edição dos campos de quantidade de aulas
Corrigidos os campos numéricos que convertiam o conteúdo vazio imediatamente em 1 ou restauravam 20 aulas ao perder o foco. Durante a digitação, os campos de total da ficha, aulas avulsas, pacote personalizado e cadastro/edição do pacote podem permanecer vazios, permitindo apagar o valor anterior e informar outro. A validação ocorre no salvamento: quantidades inválidas, vazias ou fora do intervalo permitido não são persistidas.

Validação automatizada aprovada em 1440×900 e 390×844 nos quatro campos, incluindo apagar, trocar o foco, redigitar e preservar o novo valor. A regressão de consistência do pacote de 10 aulas por R$ 950,00 permaneceu aprovada. TypeScript aprovado. Nenhum dado de produção foi alterado; sem commit ou push.

---

## 19. HOMOLOGAÇÃO DE 19/11/2026 — SEGURANÇA RLS SUPABASE, ORDEM ALFABÉTICA (A–Z), CATÁLOGO DE 25 MANUTENÇÕES E MÓDULO CHECK-IN & ROTA GPS (v8.1)

### 19.1 Blindagem de Segurança RLS no Supabase (`ozizhwejagjlhmaygvlf`)
- **Contexto:** Após alerta de segurança do Supabase sobre exposição de tabelas públicas sem *Row-Level Security* (`rls_disabled_in_public`), o projeto `ozizhwejagjlhmaygvlf` teve o RLS habilitado nas 16 tabelas operacionais (`organizations`, `users`, `students`, `vehicles`, `lessons`, `accounts_receivable`, `payment_records`, `expenses`, `investments`, `package_offers`, `audit_logs`, `available_slots`, `student_transfers`, `whatsapp_logs`, `discount_coupons`, `coupon_redemptions`) com políticas `app_full_access_*` e manutenção da camada de resiliência **Cloud Sync Vault** (`__agd_vault_*` + fila `cloudOutbox`) em `src/lib/supabaseAdapter.ts`.
- **Nova tabela `public.lesson_checkins`:** Criada de forma aditiva em `supabase_migracao_checkin_gps_20261119.sql`, vinculada à `public.organizations(id)` (`ON DELETE CASCADE`), com 5 índices (`idx_lesson_checkins_org`, `idx_lesson_checkins_instrutor`, `idx_lesson_checkins_aluno`, `idx_lesson_checkins_aula`, `idx_lesson_checkins_data`), `ENABLE ROW LEVEL SECURITY` e política `app_full_access_lesson_checkins`.
- **Anti-Falha (`VAULT_TABLES`):** A coleção `lesson_checkins` integra o conjunto `VAULT_TABLES` com detector `isVaultSafeError` em `src/lib/supabaseAdapter.ts`, espelhando automaticamente os registros em `__agd_vault_lesson_checkins` e na fila `cloudOutbox` caso ocorra erro de rede ou esquema ausente antes de eventual migração.

### 19.2 Classificação Alfabética (`A–Z`) Global de Alunos (`storage.ts`, `ScheduleView.tsx`, `FinanceView.tsx`, `LessonCheckinView.tsx`)
- O método central `db.getStudents()` e a rotina `verifyCadastrosIntegrity()` em `src/lib/storage.ts` passaram a retornar todos os cadastros de alunos ordenados alfabeticamente (`localeCompare('pt-BR', { sensitivity: 'base' })`).
- Todas as telas operacionais com listas e seletores (`<select>`) de alunos — incluindo Agenda e Horários, Filtro de Aulas Realizadas, Cadastro/Gestão de Alunos, Contas a Receber, Contratos, Relatórios e Check-in GPS — consomem e preservam a ordenação `A–Z`.

### 19.3 Catálogo Padronizado com 25 Tipos de Manutenção/Despesa Veicular + Opção `"Outro"` (`src/lib/expenseMaintenanceCatalog.ts` & `src/components/instructor/FinanceView.tsx`)
- O modal **Lançar Nova Despesa** passou a disponibilizar um seletor padronizado (`EXPENSE_MAINTENANCE_ITEMS`) com os **25 principais serviços e custos da frota de instrução** (incluindo *Troca de Óleo do Motor*, *Abastecimento (Gasolina / Etanol / GNV / Diesel)*, *Troca de Pneu*, *Compra de Pneu(s) Novo(s)*, *Troca de Embreagem (Kit Embreagem / Platô / Disco)*, *Pastilhas de Freio*, *Discos / Tambores de Freio*, *Fluido de Freio*, *Alinhamento e Balanceamento*, *Correia Dentada*, *Velas e Cabos de Ignição*, *Filtros Gerais*, *Bateria Automotiva*, *Amortecedores e Molas*, *Reparo de Suspensão*, *Limpeza de Bicos Injetores*, *Arrefecimento / Radiador*, *Duplo Comando (Pedais de Instrução)*, *Câmbio / Transmissão*, *Elétrica Automotiva*, *Ar-Condicionado*, *Palhetas do Limpador*, *Lavagem e Higienização*, *Borracharia / Rodízio* e *Vistoria Veicular / Taxas DETRAN*), associando automaticamente a categoria contábil correspondente (`COMBUSTIVEL`, `MANUTENCAO_VEICULO` ou `TAXAS_DETRAN`).
- Ao selecionar **`Outro (Digitar manualmente...)`** (`EXPENSE_OTHER_OPTION = 'OUTRO'`), o formulário exibe um campo obrigatório para digitação livre da descrição da despesa.

### 19.4 Módulo Check-in / Check-out de Aula Prática com Rota GPS, Medidor de Tempo e Contingência Anti-Falha (`LessonCheckinView.tsx`, `LessonRouteMap.tsx`, `lessonCheckinService.ts`, `storage.ts`)
- **Fluxo de Check-in e Check-out com Baixa Automática:**
  - Acessível pela página principal (`"Iniciar Check-in"` no painel do instrutor, `"Iniciar Check-in de Aula (GPS)"` / `"Ver Meus Percursos & Mapas"` no portal do aluno) e pelo item de menu **`Check-in & Rota GPS`**.
  - Ao iniciar o check-in da aula agendada (`db.startLessonCheckin`), o sistema solicita permissão ao GPS do navegador/celular (`navigator.geolocation`), inicia o cronômetro e grava continuamente os pontos geográficos (`LessonGpsPoint[]`), velocidade e timestamps (`db.updateLessonCheckinProgress`).
  - Ao finalizar o check-out (`db.finishLessonCheckin`), o instrutor pode registrar nota e observação rápida; a aula passa para `CONCLUIDA` com crédito idempotente de `+1` aula em `aulasCumpridas` do aluno.
- **Fallback Anti-Esquecimento (`db.autoCompleteElapsedLessons`):**
  - Caso o instrutor e o aluno esqueçam de iniciar o check-in — ou iniciem o check-in e esqueçam de clicar em check-out — a rotina automática continua computando e dando baixa normalmente na aula agendada após o término do horário previsto, encerrando eventuais check-ins pendentes da aula sem perda de carga horária.
- **Verificação de Hardware Anti-Falha (`evaluateHardwareForLiveMap`):**
  - Antes de inicializar o mapa ao vivo, o módulo avalia capacidade de `<canvas>`, memória (`deviceMemory`), núcleos de CPU (`hardwareConcurrency`) e rede (`saveData` / `2g`).
  - Quando o dispositivo é limitado (ou no simulador de contingência Master), o sistema exibe alerta explicativo, oculta o mapa ao vivo para evitar travamentos e apresenta tela leve responsiva contendo os botões de início/término, medidor de tempo, **Nome do Aluno**, **Nome do Instrutor**, **Data** e **Horário da Aula**. Mesmo em modo de contingência, as coordenadas GPS são gravadas em segundo plano e o trajeto completo no mapa é apresentado ao término (check-out).
- **Alternância de Visualização e Telemetria (`computeRouteTelemetry` & `LessonRouteMap.tsx`):**
  - Em dispositivos compatíveis, o usuário alterna livremente entre **`Ambos (Tempo + Mapa)`**, **`Somente Medidor de Tempo`** e **`Somente Mapa`**.
  - O medidor apresenta **Tempo Total Computado**, **Em Deslocamento**, **Tempo de Parada** e **Distância percorrida (km)** calculada via Haversine (`calculateHaversineDistanceKm`).
  - O mapa integra visualização interativa sobre OpenStreetMap com polilinha e marcadores de início/parada/fim, aba **Google Maps** embutida (`buildGoogleMapsEmbedUrl`) e botão externo **"Abrir Rota Google Maps"** (`buildGoogleMapsDirectionsUrl`).
- **Relatório Individual por Instrutor e Aluno:**
  - Aba dedicada **`Relatório de Percursos`** com filtros por instrutor e por aluno (em ordem alfabética `A–Z`), listando data, horário do agendamento, métricas de tempo/distância e mapa completo do trajeto percorrido; alunos visualizam estritamente seus próprios percursos.

### 19.5 Homologação Mobile (Vercel HTTPS), Liberação nos Planos SaaS e Testes Automatizados
- **Homologação Real no Celular (Vercel HTTPS):** Validada pelo Administrador Master (`cassiordcosta@gmail.com`) em navegador móvel real na Vercel (que fornece HTTPS obrigatório para `navigator.geolocation` no Android/iOS).
- **Disponibilização nos Planos SaaS (`src/lib/saasPlans.ts`):** Após validação positiva em 19/11/2026 (`c742391` → `ea453fa`), o módulo `LESSON_CHECKIN_GPS` foi liberado em todos os planos padrão (`DEMO`, `BASICO`, `AVANCADO` e `MASTER`), incluindo migração automática de caches antigos (`agd_checkin_gps_released_v1`) e compatibilidade com organizações com listas legadas em `modulosCustomizados`, mantendo o controle configurável pelo Master no painel de planos (`configureModuleAcrossPlans`).
- **Verificações Automatizadas Executadas após a Liberação Final (`ea453fa`):**
  - **TypeScript (`tsc --noEmit` / `npm run lint`):** 0 erros.
  - **Build de Produção (`vite build` / `npm run build`):** 2.022 módulos compilados com sucesso.
  - **`tests/checkin-expenses-sorting.test.ts`:** **7/7 testes aprovados** (catálogo de 25 manutenções + `"OUTRO"`, ordenação alfabética `A–Z`, permissão SaaS configurável para Master/Instrutor/Aluno, diagnóstico de hardware anti-falha, telemetria GPS Haversine e URL Google Maps, check-in/check-out com baixa de aula e fallback anti-esquecimento).
  - **`tests/contract-flow.test.ts`:** **8/8 testes aprovados** (regressão completa de contratos e aceites eletrônicos).

---

## 20. ATUALIZAÇÃO DE 23/11/2026 — MOTOR DE PRECISÃO GPS (SNAP-TO-ROAD OSRM), BACKGROUND MOBILE, RELATÓRIO EM GRID, INTEGRIDADE MASTER E VALIDADOR VISUAL ESTILO N8N (v8.2)

### 20.1 Sincronização Bidirecional Real, Operação em Segundo Plano no Celular e Relatório em Grid (`b849e49` / `635c789`)
- **Sincronização real (`Header.tsx`, `LessonCheckinView.tsx`, `supabaseAdapter.ts`):** Os botões **Sincronizar** (cabeçalho global) e **Sincronizar Relatório** (aba de percursos) passaram a disparar o envio efetivo da fila local (`supabaseAdapter.flushPendingWrites()`) seguido da atualização completa a partir do Supabase (`syncFromSupabase()`), com descarte seguro de logs de auditoria órfãos (FK `23503`) para nunca travar a fila.
- **Rastreamento GPS resiliente com tela bloqueada (`src/lib/mobileGpsKeepAlive.ts`):**
  - Integração de **Screen Wake Lock API**, canal de áudio silencioso (para manter o contexto ativo no mobile durante o check-in) e recuperação automática no evento `visibilitychange` (ao desbloquear a tela, solicita nova leitura GPS imediatamente e preserva distância e tempo em deslocamento no intervalo).
- **Relatório de Percursos em Grid sob Demanda & Filtro Futuro-Only (`LessonCheckinView.tsx` & `lessonCheckinService.ts`):**
  - A aba **Relatório de Percursos** passou a exibir os percursos finalizados em **tabela/grid compacto**, carregando os detalhes completos e o mapa do trajeto somente ao clicar em **"Abrir Percurso"**.
  - O seletor de aula na tela de check-in aplica `filterEligibleCheckinLessons()`, exibindo estritamente aulas futuras agendadas ou em andamento (aulas passadas, concluídas ou com check-in já finalizado não reaparecem para novo check-in).
- **Preservação Não-Destrutiva de Setup (`storage.ts`):**
  - `initDatabase()` e `seedCleanProductionData()` passaram a exigir `{ forceReset: true }` explícito para sobrescrever dados; melhorias ou atualizações do sistema preservam integralmente organizações, planos, chave PIX, módulos customizados e percursos já gravados.

### 20.2 Remoção de CartoDB API Key e Motor de Precisão GPS + *Snap-to-Road* OSRM (`8b7b76e` / `6593d3c`)
- **Mapa livre de marca d'água / API Key (`src/components/common/LessonRouteMap.tsx`):**
  - Removido o provedor `basemaps.cartocdn.com` (que passou a retornar imagem HTTP 200 com aviso `"API KEY REQUIRED"`) e removido `referrerPolicy="no-referrer"`.
  - O mapa interativo utiliza **OpenStreetMap** (`tile.openstreetmap.org`) como provedor primário e **ArcGIS World Street Map** como fallback — ambos gratuitos e sem necessidade de API key.
- **Filtro GPS de Alta Precisão (`src/lib/lessonCheckinService.ts`):**
  - `shouldAcceptGpsPoint()` passou a rejeitar leituras imprecisas `> 45m` (anteriormente `120m`) e saltos fisicamente impossíveis (*anti-teletransporte* `> 135 km/h`).
  - Nova função `sanitizeGpsTrack()` remove *spikes* isolados e estabiliza ruído estacionário (veículo parado no semáforo) mesmo em trajetos já gravados.
- **Ajuste Automático às Vias Reais — *Snap-to-Road* (`src/lib/routeSnapToRoad.ts`):**
  - Novo motor gratuito baseado na malha viária do OpenStreetMap via **OSRM**:
    - Usa **OSRM Map Matching (HMM)** para trajetos contínuos e **OSRM Route** automaticamente quando há lacunas longas (`> 110m`, ex.: bloqueio de tela), eliminando linhas retas cortando sobre casas e quarteirões.
    - Inclui cache persistente em `localStorage` (`agd_snapped_route_cache_v1`), timeout seguro (`8s`) e fallback automático offline.
    - Integrado em `LessonRouteMap.tsx` com botão **`Precisão Ruas: ON / GPS Bruto`** ativado por padrão para todos os percursos (inclusive históricos já salvos).

### 20.3 Verificador de Integridade Master Acionável e Validador Visual Estilo n8n (`8b7b76e` / `6593d3c`)
- **Correção da Auditoria de Integridade (`src/lib/storage.ts` & `src/components/admin/AdminMasterPanel.tsx`):**
  - `verifyCadastrosIntegrity()` passou a incluir `SUPER_ADMIN` em `validOwnerIds`, eliminando o falso positivo (score `20%`) causado pelo `Aluno Validação Master GPS` e suas aulas de homologação.
  - Adicionado `db.deleteOrphanLesson(lessonId, actorId)` e renderizado o painel **"Diagnóstico de Inconsistências & Correção Rápida"** abaixo do score com ações diretas (**Reatribuir Instrutor** para alunos órfãos e **Remover Aula Órfã** para aulas órfãs), além de atalho direto para o validador n8n.
- **Validador Visual de Conexões, Sincronismo e Tabelas — Estilo n8n (`src/components/admin/SupabaseFlowTester.tsx`, `SupabaseLiveView.tsx`, `cloudOutbox.ts`):**
  - Canvas interativo em estilo *workflow* n8n acessível pelo botão **"Testar Conexões & Tabelas (n8n)"** na aba **Supabase / PostgreSQL**.
  - Executa pipeline em 5 estágios: **1. Trigger (App Frontend)** → **2. Gateway Supabase REST** (latência ms) → **3. Sincronismo & Fila Outbox** (`flushPendingWrites()` + `syncFromSupabase()` + botão **`Limpar Pendências`** via `clearPendingWrites()`) → **4. Integridade Relacional** (score %) → **5. Grid de Conexão das 20 Tabelas PostgreSQL**.
  - Valida individualmente as **17 tabelas operacionais** e as **3 tabelas jurídicas** (`legal_templates`, `legal_contract_versions`, `legal_acceptances`) via `GET .limit(0)` com leitura exata do código HTTP/PostgreSQL, classificando corretamente as 3 tabelas jurídicas como **`RLS PROTEGIDO`** (proteção intencional `REVOKE ALL FROM anon` da migração de 16/11) sem falso alerta de erro.

### 20.4 Validação Automatizada Final (v8.2 — `6593d3c`)
- **TypeScript (`tsc --noEmit` / `npm run lint`):** 0 erros.
- **Build de Produção (`vite build` / `npm run build`):** 2.025 módulos compilados em `814ms`, 0 erros.
- **`tests/checkin-expenses-sorting.test.ts`:** **11/11 testes aprovados** (incluindo Testes 8–11: filtro futuro-only, preservação não-destrutiva de setup, mapa sem `cartocdn.com`, integridade `SUPER_ADMIN` 100%, remoção de aula órfã, filtro GPS `45m`, anti-teletransporte `135 km/h`, limpeza de *spikes* e amostragem *Snap-to-Road*).
- **`tests/contract-flow.test.ts`:** **8/8 testes aprovados**.

---

## 21. ATUALIZAÇÃO DE 05/12/2026 — VIRADA ARQUITETURAL v2 (SUPABASE AUTH JWT + RLS MULTI-TENANT + INDEXEDDB), REFORMA UX/UI COMPLETA (24 MODAIS + DASHBOARD COMPACTA) E RECIBO DE AULA PRÁTICA EM PDF NO PORTAL DO ALUNO (v9.0)

### 21.1 Virada Arquitetural v2 — Segurança, Supabase Único, Auth JWT, RLS Multi-Tenant e IndexedDB (`a4cda97`, `2dfc810`, `019ef0d`, `50aba4c`)
- **Consolidação em Backend Único (Supabase PostgreSQL):**
  - Removidas integralmente as dependências legadas de Firebase/Firestore do cliente.
  - Credenciais externalizadas para variáveis de ambiente (`.env`), com suporte simultâneo a prefixos `VITE_SUPABASE_*` e `NEXT_PUBLIC_SUPABASE_*` via `envPrefix` em `vite.config.ts` (garantindo compatibilidade imediata com a Vercel).
- **Autenticação Real com Supabase Auth JWT (`src/lib/authService.ts`, `LoginScreen.tsx`):**
  - Fluxos de login, cadastro de instrutor/aluno e recuperação de senha integrados ao Supabase Auth JWT.
  - Componente opcional de proteção anti-bot (`src/components/common/HCaptchaWidget.tsx`) ativado apenas quando a chave de site está configurada.
- **Row-Level Security (RLS) Multi-Tenant Estrito em Produção:**
  - `supabase/migrations/202612010001_enable_rls_multi_tenant.sql`: revogação de acesso aberto `anon`, ativação de RLS em todas as tabelas com `organizacao_id` utilizando as funções `SECURITY DEFINER` `public.current_app_user_role()` e `public.current_app_org_id()`, além de política controlada de onboarding para `organizations` e `users`.
  - `supabase/migrations/202612030002_public_catalog_rls.sql`: liberação segura de leitura pública estritamente necessária para o catálogo de pacotes e localização de instrutores no auto-cadastro.
- **Camada IndexedDB e Resiliência de Outbox (`src/lib/idbStorage.ts`, `supabaseAdapter.ts`):**
  - Adicionada persistência estruturada via IndexedDB para maior capacidade offline.
  - Ordenação de sincronização na fila outbox e fallback automático em `lessons` (`veiculo_id = null` em caso de violação FK `23503`).
- **Correção nos Planos SaaS (`AdminMasterPanel.tsx` — `019ef0d`):** Digitação livre de preço e limites nos 4 planos SaaS (`DEMO`, `BASICO`, `AVANCADO`, `MASTER`) sem travamento de máscara.
- **Documentação Reversa SDD (`_reversa_sdd/`):** Especificações completas geradas com Reversa v1.3.6 (arquitetura, diagramas C4, ERD, dicionário de dados, máquinas de estado, rastreabilidade e ADRs).

### 21.2 Reforma Completa de UX/UI — Listas Compactas, Filtros, Paginação e Padronização de 24 Modais (`ea82d25` a `fd9eb9e`)
- **Gestão de Alunos (`StudentsView.tsx` — `ea82d25`):** Visualização em **Lista Compacta** como padrão com botão de alternância para **Cards**, filtros combinados (status, pendência de aulas/financeiro e categoria CNH) e paginação configurável (`10`, `20` ou `50` itens por página).
- **Finanças & DRE (`FinanceView.tsx` — `de7c9d4`, `0a3da3f`):** Separação dedicada entre **A Receber** e **Recibos**, ocultação de títulos cancelados por padrão (com opção de exibição), e adição de filtros e paginação em **A Receber**, **Recibos** e **Despesas**.
- **Pacotes, Cupons e Painel Master (`PackagesManager.tsx`, `CouponsManager.tsx`, `AdminMasterPanel.tsx` — `0a3da3f`, `6bd9b47`):** Lista compacta em Pacotes, busca/filtros e paginação (`10` itens por página).
- **Agenda e Saúde Financeira (`ScheduleView.tsx`, `FinancialHealthView.tsx` — `6cb66fd`):** Paginação no *Registro de Aulas Realizadas* e acordeões retráteis nos *4 Pilares* e no *Simulador* de Saúde Financeira.
- **Padronização Global de Modais e Auditoria 24/24 (`src/index.css`, `src/hooks/useEscapeKey.ts` — `078cda8`, `fd9eb9e`):**
  - Salvaguarda global em `src/index.css` garantindo `max-height: 92dvh`, cabeçalho fixo (`flex-shrink: 0`) e corpo/formulário com rolagem interna (`min-height: 0; overflow-y: auto`), impedindo cortes de campos e botões em qualquer resolução.
  - Criação do hook reutilizável `useEscapeKey` e implementação de fechamento via tecla `Esc` em todas as **24 modais** do sistema, validadas ao vivo em navegador real (24/24 aprovadas).

### 21.3 Dashboard Executiva Compacta sem Rolagem Vertical por Padrão (`InstructorDashboard.tsx` — `09d5811`, `d552886`)
- Reestruturação da tela inicial do instrutor para caber integralmente na altura visível da tela (alinhada ao limite do menu lateral, sem barra de rolagem vertical inicial):
  - **Barra única de status:** Plano ativo, validade, cupons ativos e atalho do mapa de demanda.
  - **4 KPIs executivos clicáveis:** *Recebido Total*, *A Receber*, *Alunos Ativos* e *Aulas Hoje*.
  - **3 cards resumo expansíveis sob demanda:** *Aulas Práticas de Hoje*, *Meus Alunos* e *Despesas Operacionais* — exibem resumo fechado e só expandem a listagem com filtros inline ao clicar para ver detalhes.

### 21.4 Recibo / Comprovante de Aula Prática Realizada por Data (PDF) + Portal do Aluno (`7732bf7`, `39a8818`)
- **Gerador de PDF A4 (`src/lib/lessonAttendanceReceiptGenerator.ts`):**
  - Gera declaração formal comprovando que o aluno realizou **1 ou mais aulas práticas** de direção em data(s) e horário(s) específicos (`de X até X`), informando aluno (nome, CPF mascarado, CNH), veículo (`modelo/placa`), instrutor e **cadastro/registro DETRAN**, data por extenso, **assinatura digital do instrutor** (`assinaturaUrl` + `assinaturaConfig`) e **código de validação único** (`AUT-AULA-...`).
- **Modal do Instrutor (`src/components/common/LessonAttendanceReceiptModal.tsx`):**
  - Layout responsivo de alta densidade: **2 colunas no desktop** (`max-w-5xl`, `lg:grid-cols-12` — formulário espaçoso à esquerda e prévia ao vivo + card do Portal do Aluno sempre visíveis à direita, sem cortes) e **2 abas limpas no mobile** (`1. Dados & Aulas` | `2. Prévia & Aluno`), com cabeçalho/rodapé fixos (`max-h-[92dvh]`), scroll interno e fechamento via `Esc` (`useEscapeKey`).
  - Seletor `<select>` real exibindo **todos os veículos cadastrados do instrutor em ordem alfabética (A–Z)** com modelo, placa, câmbio e categoria CNH + opção `Outro veículo (digitar manualmente...)`, eliminando a limitação do `<datalist>` nativo que filtrava e ocultava os demais veículos.
  - Campo de quantidade de aulas com digitação livre (normalização no `onBlur`), seletor de aluno em largura ampliada (`sm:col-span-6`) sem truncamento, importação automática da agenda (**Importar da Agenda**) e ações de **Baixar PDF (.pdf)**, **Enviar PDF** (Web Share API com fallback), **WhatsApp**, **Copiar Texto**, **Imprimir** e **Disponibilizar Agora ao Aluno**.
  - Integrado na **Agenda & Horários** (`ScheduleView.tsx` — botão geral no *Registro de Aulas Realizadas*, botão por aula realizada e nos cards de aulas concluídas do dia), na ficha do aluno em **Alunos & Progresso** (`StudentsView.tsx`) e no menu **Mais ações ▾** do **Painel Geral** (`InstructorDashboard.tsx`).
- **Sincronização em Nuvem e Download na Tela Principal do Aluno (`src/types/index.ts`, `supabaseAdapter.ts`, `storage.ts`, `StudentPortal.tsx`):**
  - Tipo `SavedLessonAttendanceReceipt` persistido localmente (`agd_lesson_attendance_receipts`) e sincronizado na tabela `audit_logs` do Supabase (`entidade: 'LessonAttendanceReceipt'`), 100% compatível com as políticas RLS multi-tenant ativas sem necessidade de nova tabela.
  - Novo card **Meus Recibos / Comprovantes de Aula** exibido diretamente na tela principal do aluno (`StudentPortal.tsx`, no modo normal e mobile simplificado), listando datas, horários, veículo, instrutor, código de validação e botão **Baixar PDF** em 1 clique com a assinatura digital do instrutor.

### 21.5 Diretriz Obrigatória Permanente de UX/UI, Responsividade e Garantia de Não-Quebra (`AGENTS.md`)
- Formalizada em `AGENTS.md` como regra permanente para todas as próximas evoluções da plataforma:
  - Todas as novas telas e modais devem aplicar o padrão UX/UI homologado (`max-h-[92dvh]`, header/footer fixos, scroll interno, fechamento via `Esc`, responsividade desktop/mobile sem cortes, `<select>` completo em ordem `A–Z` para entidades cadastradas, digitação livre em campos numéricos e paginação/filtros em listas extensas).
  - Toda entrega exige validação automatizada (`tsc --noEmit`, `vite build` e suítes de regressão) garantindo **não-quebra e preservação integral** das funcionalidades já em produção.

### 21.6 Validação Automatizada Final (v9.0)
- **TypeScript (`tsc --noEmit` / `npm run lint`):** 0 erros.
- **Build de Produção (`vite build` / `npm run build`):** 2.011 módulos compilados em `765ms`, 0 erros.
- **`tests/lesson-attendance-receipt.test.ts`:** **6/6 testes aprovados** (código de validação, data por extenso PT-BR, PDF A4 válido `%PDF-` com múltiplas aulas, isolamento/persistência por aluno, listagem completa de múltiplos veículos do instrutor e conformidade UX/UI do modal).
- **`tests/checkin-expenses-sorting.test.ts`:** **11/11 testes aprovados** (regressão completa de ordenação A–Z, 25 manutenções, Check-in GPS, Snap-to-Road e integridade Master).
- **Produção:** Publicado na branch `main` (`https://github.com/alexdiasinstrutor/gestaodirecao.git`) com deploy automático na Vercel (`https://gestaoad.vercel.app`).

### 21.7 Manuais Oficiais Ilustrados em PDF (300+ DPI, Índice Remissivo Clicável) & Acesso por Perfil (RBAC)
- **3 Manuais Completos e Validados (`manuais/` e `public/manuais/`):**
  - `Manual_do_Aluno_GestaoAD.pdf` (25 páginas, 1.320 links clicáveis) — guia em linguagem simples com recortes ampliados 300+ DPI, legendas por bolinhas vermelhas, passo a passo ilustrado, contratos em página legível, FAQ, glossário e Índice Remissivo A–Z.
  - `Manual_do_Instrutor_GestaoAD.pdf` (36 páginas, 2.658 links clicáveis) — todos os 10 módulos da barra lateral explicados em linguagem prática com recortes ampliados, legendas visuais, passo a passo, modelos de recibos, FAQ, glossário e Índice Remissivo A–Z.
  - `Manual_do_Administrador_GestaoAD.pdf` (24 páginas, 1.202 links clicáveis) — todas as 8 abas do Console Master, Dossiê Técnico, Agentes de Segurança, Backups, LGPD, FAQ, glossário e Índice Remissivo A–Z.
- **Qualidade Editorial (v3 — Padrão Didático DJE):**
    - Linguagem simples e prática explicando o que é cada tela, onde ir e como executar cadastros, pesquisas, filtros, agendamentos, remarcações, pagamentos PIX, emissão de recibos e rotinas de governança passo a passo.
    - **49 recortes ampliados (300+ DPI)** removendo bordas vazias e dividindo telas longas para leitura confortável sem zoom excessivo, além de telas de celular exibidas lado a lado.
    - **Legendas visuais diretas sobre as capturas** (marcações vermelhas `A`, `B`, `C` / `1`, `2`, `3` com legenda explicativa logo abaixo).
    - **Contratos e cláusulas apresentados como páginas legíveis**, acompanhados de Dúvidas Frequentes (FAQ), Glossário em linguagem simples, Sumário hierárquico com links e sublinks clicáveis, **Índice Remissivo (A–Z) clicável** e **rodapé clicável em todas as páginas** (`↑ Voltar ao Sumário · Índice Remissivo (A–Z)`).
    - Revisão ortográfica PT-BR e validação automatizada de integridade de âncoras internas (0 links quebrados).
- **Acesso Integrado por Perfil (`src/lib/systemManuals.ts`, `src/components/common/SystemManualsModal.tsx`, `src/components/common/Header.tsx`):**
  - Botão **Manual / Manuais** disponível na barra superior e no menu de perfil de todos os usuários autenticados, respeitando estritamente o controle de acesso por papel:
    - `ALUNO` → acessa exclusivamente o **Manual do Aluno**.
    - `INSTRUTOR` / `ADMIN_ORG` → acessa exclusivamente o **Manual do Instrutor / CFC**.
    - `SUPER_ADMIN` (Administrador Master) → acessa **todos os 3 manuais** (Administrador, Instrutor e Aluno), com abertura em nova aba e download direto em `.pdf`.
  - **Refinamento Tipográfico do Recibo de Aula Prática (`lessonAttendanceReceiptGenerator.ts`):** Ampliação proporcional da tipografia do texto principal (`12pt–14pt`), cabeçalhos, tabela de aulas e bloco de assinatura para máxima legibilidade impressa e digital.
  - **Validação Completa (v9.1):** `tsc --noEmit` (0 erros), `vite build` (2.013 módulos, 0 erros) e **32/32 testes automatizados aprovados** via `npm run test:all`.

### 21.8 Correções de Persistência (Planos SaaS & Agenda) + Suíte Automatizada Obrigatória (`tests/plans-packages-schedule-persistence.test.ts`)
- **Bugs Identificados e Corrigidos:**
  - `src/lib/saasPlans.ts`: emissão do evento reativo `SAAS_PLANS_UPDATED_EVENT` (`agd:saas-plans-updated`) ao salvar e sincronizar planos SaaS.
  - `src/components/auth/InstructorRegisterModal.tsx` e `src/components/admin/SaaSPlansTableView.tsx`: passaram a sincronizar `syncSaaSPlans()` ao montar e escutar `SAAS_PLANS_UPDATED_EVENT`, garantindo que alterações feitas pelo Master apareçam após atualizar a página e para novos instrutores em qualquer dispositivo.
  - `supabase/migrations/202612060003_public_saas_plans_rls.sql`: política RLS pública segura (`anon`/`authenticated`) estritamente para `audit_logs` com `entidade = 'SaaSPlanDefinition'`, permitindo leitura dos planos SaaS atualizados na tela de cadastro de instrutor sem expor nenhum dado sensível.
  - `src/lib/storage.ts` (`saveSlotAsync` e `saveSlotsBatchAsync`): corrigido o descarte prematuro de `PENDING_NEW_SLOTS` quando ocorria falha momentânea de rede no envio à nuvem, impedindo que horários liberados sumissem após recarregar a página.
- **Nova Suíte Obrigatória (`npm run test:plans` / `npm run test:all`):**
  - `tests/plans-packages-schedule-persistence.test.ts` (**9/9 PASS**) com geração automática de relatório em `tests/reports/plans-packages-schedule-validation.json`, cobrindo cadastro/edição/visibilidade de pacotes do instrutor para alunos, liberação de agenda e agendamento pelo aluno (inclusive proteção contra duplicidade e falha offline), persistência de planos SaaS Master → cadastro de instrutor e integridade de políticas RLS.
  - Registrada como obrigatória em `AGENTS.md` e `package.json` (`npm run test:all` → **32/32 testes aprovados**).

### 21.9 Fase 2 de Expansão — Site Institucional & Conversão Responsivo (`PublicLandingPage.tsx`, `Modern Web Guidance`)
- **Framework/Skills Instalados:** `GoogleChrome/modern-web-guidance` instalado em `.agents/skills/modern-web-guidance` e aplicado integralmente na construção da página pública (navegação semântica com landmark único, accordion nativo `<details>`/`<summary>` com `interpolate-size: allow-keywords`, tipografia fluida `clamp()`, unidades `dvh`, `fetchPriority="high"` no LCP hero e `loading="lazy"` + `aspect-ratio` nas imagens abaixo da dobra para zero CLS).
- **Estrutura de Marketing Digital & Integração Direta com o App (`src/components/public/PublicLandingPage.tsx`, `src/App.tsx`, `public/showcase/*.jpg`):**
  - **Sobre a Plataforma:** apresentação ilustrada por perfil (**Instrutor Autônomo**, **Aluno CNH** e **Autoescola / CFC**) com telas reais otimizadas (`hero-painel.jpg`, `portal-aluno.jpg`, `recibo-aula.jpg`, `mapa-instrutores.jpg`).
  - **Ache um Instrutor (Área do Aluno):** abre diretamente o `InstructorLocatorMapModal` real do app (busca por Estado/CEP, raio 5–40 km, categoria CNH e câmbio + demanda reversa na mesma tela quando não há instrutor disponível na região).
  - **Localize um Aluno (Área do Instrutor):** direciona ao `LoginScreen` com aviso contextual e redirecionamento automático pós-login para `GEO_DEMAND` (*Mapa & Notificações*), exibindo alunos procurando aulas na região e categorias do instrutor.
  - **Planos & Cadastro de Instrutor:** exibe em tempo real os planos cadastrados pelo Master (`getSaaSPlans` + `syncSaaSPlans` + `SAAS_PLANS_UPDATED_EVENT`) e abre o `InstructorRegisterModal` já pré-selecionado no plano escolhido (`initialPlanId`).
- **QA Automatizado (`tests/public-landing-qa.test.ts`):** **5/5 PASS**, integrado ao `npm run test:all` (**37/37 testes aprovados**, `tsc --noEmit` 0 erros, `vite build` 0 erros).

### 21.10 Evolução do Site Público: Planos Ilimitados (19,90 / 39,90 / 59,90), WhatsApp Oficial e Chatbot Seguro com Mascote 3D Turbo AD
- **Posicionamento Comercial & Rota Separada (`src/App.tsx`, `src/lib/saasPlans.ts`, `PublicLandingPage.tsx`):**
  - Acesso direto ao sistema preservado em `/` (tela de Login) e site institucional/comercial separado em `/site` (e suporte a domínio dedicado via `VITE_DEFAULT_PUBLIC_VIEW=LANDING`).
  - Removidas todas as menções a CFC/Autoescola no site público; foco exclusivo em **Instrutores Autônomos** e **Alunos (100% Gratuito — não pagam nada)**.
  - Planos atualizados para **Básico R$ 19,90/mês**, **Avançado R$ 39,90/mês** e **Master R$ 59,90/mês**, todos com **Alunos ILIMITADOS** (`limiteAlunos: 0`) e zero comissão sobre aulas.
  - Reforço de visibilidade da marca (`Logo` ampliada em container vítreo no cabeçalho, destaque no Hero e no rodapé) e conexão direta com o WhatsApp oficial de atendimento (`+55 31 99396-3275` / `https://wa.me/5531993963275`).
- **Chatbot de Atendimento com Mascote 3D Animado Turbo AD (`src/lib/siteChatbotKnowledge.ts`, `src/components/public/SiteAssistantChatbot.tsx`, `public/showcase/mascote-*.gif`):**
  - 5 estilos animados em `.gif` com **fundo 100% transparente** (`mascote-idle.gif`, `mascote-aceno.gif`, `mascote-pensando.gif`, `mascote-piscadinha.gif`, `mascote-turbo.gif`, 110–152 KB cada, `GIF89a`), com olhos piscando e variação automática de movimentos.
  - Experiência interativa construída com **Modern Web Guidance** (`dialog` não-modal + `drag` via Pointer Events com `setPointerCapture`, clamping de viewport e suporte a setas do teclado):
    - Inicia exibindo **somente o carro animado transparente no topo** (maior e arrastável pela tela), piscando e alternando entre os 5 movimentos.
    - Ao clicar no mascote, abre o balão de convite (*"Olá! Deseja saber de algo ou tirar alguma dúvida?"*); ao aceitar, abre a caixa de chat arrastável pela tela.
    - Ao enviar uma pergunta, exibe o **balão "Pensando..."** saindo do mascote (`mascote-pensando.gif`) e devolve **1 resposta curta e objetiva por vez** (sem despejar blocos longos). Ao fechar, o mascote retorna ao topo como carro animado.
  - **Segurança Primordial (Bloqueio Absoluto de Manuais):** base de conhecimento comercial derivada dos recursos do sistema com barreira estrita (`isManualOrRestrictedDisclosureQuery` + sanitização `defense-in-depth`) que **nunca** exibe, vincula ou permite download dos manuais em PDF (`/manuais/*.pdf`), informando que os manuais ilustrados são exclusivos para assinantes/usuários autenticados dentro da plataforma.
- **Validação Automatizada Final (`npm run test:all`):** **44/44 testes aprovados** (incluindo `tests/site-chatbot-security.test.ts` **6/6 PASS**), `tsc --noEmit` (0 erros) e `vite build` (0 erros).

### 21.11 Blindagem Jurídica do Site Público, Política Resumida de Responsabilidades & Canal de Denúncias (Departamento Jurídico)
- **Separação de Termos Sistema vs. Site (`PublicLandingPage.tsx`, `PublicSitePolicyModal.tsx`):**
  - Removido `<LegalDocumentsAccess />` do site público (mantido exclusivamente no sistema interno/Login).
  - Criado o **Termo Resumido de Política de Responsabilidades, Acesso e LGPD** próprio do site público, deixando explícito que a Gestão AD é apenas uma ferramenta tecnológica de gestão (SaaS), **isenta de qualquer responsabilidade ou corresponsabilidade** (Código Civil art. 265, Marco Civil da Internet — Lei nº 12.965/2014 e LGPD — Lei nº 13.709/2018) sobre aulas, pagamentos, cadastros no mapa ou condutas entre **Instrutor × Aluno** e **Aluno × Instrutor**, cabendo exclusivamente às partes firmarem acordos entre si.
- **Guia Oficial de Denúncias + Coleta Guiada pelo Mascote Turbo AD (`platformReports.ts`, `PublicReportModal.tsx`, `SiteAssistantChatbot.tsx`, `AdminPlatformReportsView.tsx`):**
  - Nova seção `#denuncias` no site e modal completo para registrar ocorrências (`Aluno × Instrutor` ou `Instrutor × Aluno`) com dados do denunciante, dados da outra parte, relato detalhado e **checkbox obrigatório de ciência da isenção legal** e encaminhamento ao **Departamento Jurídico**.
  - O mascote 3D **Turbo AD** também coleta todas as informações passo a passo no chat e protocola a denúncia (`DEN-YYYYMMDD-XXXX`).
  - Notificação e gestão centralizada na nova aba **Denúncias Jurídicas** do Console Master (`AdminMasterPanel.tsx`), com migração RLS de escrita pública protegida (`supabase/migrations/202612060004_public_platform_reports_rls.sql`, sem leitura pública para preservar LGPD).

### 21.12 Denúncia com E-mail/Sigilo/Localização + Avaliações de Instrutores (1–5 ★, 100 chars) e Ranking Mensal/Anual
- **Denúncia Aprimorada (`platformReports.ts`, `SiteAssistantChatbot.tsx`, `PublicReportModal.tsx`, `AdminPlatformReportsView.tsx`):**
  - Coleta obrigatória de **e-mail e telefone do denunciante** (tanto no mascote Turbo AD em 6 passos quanto na Guia de Denúncia), informando expressamente que os dados serão **preservados em sigilo (LGPD) e não serão divulgados**, sendo usados exclusivamente caso o Departamento Jurídico precise intervir.
  - Localização automática do denunciado na plataforma (`locateReportedPersonOnPlatform`), sinalizando ao Console Master quando o cadastro é encontrado.
- **Avaliação de Instrutores & Ranking Oficial (`instructorReviews.ts`, `StudentInstructorReviewCard.tsx`, `InstructorReviewsModal.tsx`, `InstructorRankingBoard.tsx`, `InstructorLocatorMapModal.tsx`, `PublicLandingPage.tsx`):**
  - Nova seção no **Portal do Aluno** para avaliar seu instrutor com notas de **1 a 5 estrelas** e comentário limitado estritamente a **100 caracteres** (`MAX_REVIEW_COMMENT_LENGTH = 100`).
  - Na **Busca de Localização do Instrutor** (`InstructorLocatorMapModal`), cada instrutor exibe suas estrelas, a nota média e o selo de pódio; **ao clicar nas estrelas**, abre o modal de **Avaliações Individuais** com distribuição 5★→1★ e todos os comentários recebidos.
  - **Ranking do Melhor Instrutor do Mês e Anual** com pódio Ouro/Prata/Bronze exibido no site público (`#ranking`) e dentro da busca do mapa, com migração RLS pública (`supabase/migrations/202612060005_public_instructor_reviews_rls.sql`).
- **Atualização Visual do Mascote Turbo AD (Versão Branca Auto Escola + Posicionamento Acima do WhatsApp):**
  - Substituídos os 5 GIFs animados transparentes (`public/showcase/mascote-*.gif`) pela versão **branco pérola** mantendo integralmente o estilo 3D, headset ciano e os 5 movimentos piscando os olhos, agora com **logo Gestão AD na frente do capô** e **plotagem diagonal preta e amarela com "AUTO ESCOLA" na lateral**, recortados via chroma-key verde `#00FF00` com despill (zero sombra, zero halo).
  - Mascote posicionado inicialmente **acima do botão do WhatsApp** no canto inferior direito (`SiteAssistantChatbot.tsx`), mantendo arraste livre pela tela, balão de convite e balão *"Pensando..."*.

### 21.13 Programa de Parceiros & Comissionamento de Indicações, Menu Lateral Retrátil, Reforma UX/UI da Dashboard do Aluno, Edição/Categorização de Despesas, Paginação Global Padronizada e Evolução IRPF/Carnê-Leão (v9.2)
- **Módulo de Parceiros, Comissionamento (10%), Pontos (24 meses) e Recibo PDF (`partnerCommissions.ts`, `partnerCommissionReceiptPdf.ts`, `AdminPartnersModuleView.tsx`, `PartnerNetworkView.tsx`, `InstructorRegisterModal.tsx`):**
  - **Código de Indicação Exclusivo para Instrutores:** ao marcar um instrutor como parceiro na aba **Parceiros** do Console Master (`AdminMasterPanel.tsx`), o sistema gera um código exclusivo (`PARC-XXXX-YYYY`) e link direto (`?indicacao=...`), aceito exclusivamente no cadastro de novos instrutores (não aplicável a alunos).
  - **Regras Financeiras e Pontuação Anti-Fraude:**
    - Comissão de **10% sobre a 1ª mensalidade** do instrutor indicado (não cumulativa para meses seguintes), liberada somente após confirmação do recebimento da 1ª mensalidade.
    - Trava estrita contra auto-indicação, duplicidade de CPF/e-mail e pagamento duplicado de comissão (`payPartnerCommissions` valida status e marca atomicamente como `COMISSAO_PAGA`), com validação obrigatória de todos os campos cadastrais (nome, cidade/UF, CPF 11 dígitos, telefone, e-mail, plano contratado).
    - **Motor de Pontos (Ciclo de 24 meses):** cada indicação confirmada gera **1.000 pontos**; atingindo **20 cadastros confirmados no mesmo mês**, aplica bônus de **+50%** (`20 = 20.000 + 10.000 = 30.000 pts`). Com **50.000 pontos**, o parceiro resgata um cupom de **100% de desconto na mensalidade por 1 ano (12 meses)** (`ANUAL100-XXXXXX`), mantendo pontos excedentes (`54k → 4k`) e bloqueando emissão simultânea caso já possua cupom de 100% ativo. Se não atingir 50.000 pts ao final dos 24 meses, a pontuação expira e reinicia o ciclo no primeiro cadastro confirmado após a expiração.
  - **Recibo Oficial de Comissão em PDF (`AUT-COM-XXXXXX-YYYY`):** emitido automaticamente em A4 com discriminação de todos os indicados liquidados no lote.
  - **Interface com Busca, Listbox e Filtros:** na aba **Parceiros** do Master, os dados detalhados do parceiro só são exibidos após busca e seleção na listbox; filtros por mês, status e origem (`Com Código de Indicação` / `Cadastro Direto`) aplicados em **Consultar Parceiro**, **Pagamento de Parceiros** e **Relatório de Recebimentos**.
  - **Painel do Instrutor Parceiro (`PartnerNetworkView.tsx`):** aba dedicada (`Parceiro & Comissões`) exibida apenas para instrutores marcados como parceiros ativos, com cópia de código/link, barras de progresso de 50.000 pts e meta mensal de 20/mês, resgate do cupom anual, listagem paginada por mês e download dos recibos PDF.
  - **QA Automatizado (`tests/partner-commissions.test.ts`):** **7/7 PASS**, integrado ao `npm run test:all` (**56/56 testes aprovados**).
- **Menu Lateral Vertical Retrátil sem Barra de Rolagem Interna (`App.tsx`, `index.css`):**
  - Removida a barra de rolagem interna do menu lateral vertical (`overflow: visible`); quando há mais itens do que a altura visível da tela, exibe botão **`+ itens (N)`** no rodapé para expandir todos os menus sem rolagem interna.
  - Botão intuitivo apenas com ícone de seta dupla (**`«`** para recolher / **`»`** para expandir), ajustando automaticamente o grid principal para 100% da largura da tela e salvando a preferência no `localStorage`.
- **Reforma UX/UI da Dashboard do Aluno (`StudentPortal.tsx`):**
  - Novo Hero Banner com card dedicado à **Próxima Aula**, progresso da carga horária, link direto para **WhatsApp do Instrutor** e atalhos rápidos (**Agendar Nova Aula**, **Check-in GPS**, **Meus Percursos**).
  - **4 Cards KPI Interativos** (*Agendadas*, *Aulas Feitas*, *Média Prática 0–10*, *Financeiro/PIX*) e **navegação segmentada em 4 abas** (*Visão Geral*, *Agenda & Aulas*, *Financeiro & PIX*, *Notas, Recibos & Avaliação*) com presets de treino, filtro de status de aulas e paginação padronizada.
- **Edição de Despesas Preservando Data Original + Catálogo Inteligente por Categoria (`storage.ts`, `FinanceView.tsx`, `expenseMaintenanceCatalog.ts`):**
  - Novo método `db.updateExpense` + botão **Editar** em cada despesa (desktop e mobile), mantendo obrigatoriamente a **data original de lançamento** (`dataVencimento` travada na edição) e sincronizando com Supabase (`EDITAR_DESPESA`).
  - Fluxo invertido no modal de despesas (**1º Categoria → 2º Tipo correspondente à Categoria**), com opções específicas para todas as 8 categorias (*Alimentação*, *Combustível*, *Manutenção Veículo*, *Taxas Detran*, *Seguro*, *Marketing*, *Sistemas & Telefonia* e *Outros*) + opção *Outro (Digitar manualmente...)* preservando o catálogo oficial de 25 manutenções (`EXPENSE_MAINTENANCE_ITEMS`).
- **Padronização Global de Paginação e Seletor de Quantidade (`ListPaginationBar.tsx`):**
  - Componente reutilizável com seletor **`10 / 20 / 50 / 100 / Todos`**, contador `Mostrando X–Y de Z`, navegação `Anterior / Próxima` e margem direita segura (`sm:pr-20`) aplicado em **todas as listagens dos 3 perfis**: `FinanceView` (Cobranças, Pagamentos, Despesas e IRPF/Carnê-Leão), `StudentsView`, `ScheduleView`, `PackagesManager`, `CouponsManager`, `PartnerNetworkView`, `AdminMasterPanel`, `AdminPartnersModuleView`, `AdminStudentLeadsView`, `AdminPlatformReportsView`, `AdminReviewsManagerView`, `SupabaseLiveView`, `AuditLogViewer` e `StudentPortal`.
- **Evolução UX/UI do IRPF / Carnê-Leão (`FinanceView.tsx`):**
  - Reestruturado em 3 sub-abas segmentadas (*Apuração Mensal*, *Fontes Pagadoras CPF* e *Livro-Caixa & Investimentos*) com filtros de mês/movimento, busca por nome/CPF/telefone, filtro por forma de pagamento, ordenação (*Maior valor*, *A–Z*, *Mais recibos*), busca de categorias dedutíveis e paginação padronizada em todas as tabelas, preservando exportação CSV e Relatório Fiscal PDF.

## Validação local do Financeiro do instrutor — 08/12/2026

- A confirmação do pagamento e a baixa da cobrança foram validadas na mesma transação em PostgreSQL isolado. Os testes cobriram reenvio, quitação parcial e integral, permissões e reversão em caso de falha.
- No Chrome desktop e celular, passaram o fechamento mensal e anual, as pendências, o recibo parcial com segunda via estável, a edição de aulas e a troca de pacote com dados legados.
- A ficha de aluno preservou as aulas adicionais e o histórico financeiro na mudança de pacote. O relatório de apoio ao IRPF passou a usar datas civis e a mostrar despesas operacionais sem presumir deduções. Os PDFs do relatório e do recibo foram testados.
- Lint, build, 50 testes da suíte principal, 13 de integridade financeira e 7 da regressão da Dashboard do Instrutor foram aprovados localmente.
- O projeto não dispõe de Supabase de homologação separado. A migração `supabase/migrations/202612080001_record_agd_payment.sql` foi testada localmente e permanece pendente de aplicação no ambiente real. O registro corresponde ao QA local. A publicação depende de autorização e da execução da migração no ambiente de destino.

Referência `_reversa_forward/002-fluxo-caixa-instrutor/regression-watch.md`.

## Auditoria de publicação e pendências locais — 09/12/2026

- Os commits `5708ba9` e `f7d7fd8` foram publicados em `origin/main`. A correção da sincronização dos instrutores, a evolução do resumo financeiro, a suíte de regressão da Dashboard e a correção do build fazem parte do histórico remoto.
- O arquivo `.reversa/reversa-config.json` foi mantido no modo original e seguro (`allowLegacyEdits: false`, `allowedPaths: []`); essa alteração não ficou pendente nem foi publicada como exceção de política.
- Não foram publicados os artefatos temporários de execução: `.reversa/active-requirements.json`, `supabase/.temp/`, relatórios gerados em `tests/reports/` e os caches `qa/dist/` dos fluxos Reversa.
- Também permaneceram fora da publicação os materiais de trabalho do fluxo `_reversa_forward/001-checkin-sem-agendamento/` e os scripts/logs auxiliares ainda não versionados de `_reversa_forward/002-fluxo-caixa-instrutor/`. Eles são evidências locais de QA, não código necessário para executar o sistema.
- Não há alteração de código de aplicação pendente no working tree; as pendências restantes são documentação/estado de ferramenta/artefatos de teste e não devem ser incluídas automaticamente em novo commit.
- A configuração ESM do Vite passou a resolver o diretório via `import.meta.url`, e os scripts `dev`, `build` e `preview` usam `--configLoader runner`. O build final transformou 2.034 módulos; a aplicação respondeu HTTP 200 nas rotas `/` e `/site`.
- Os testes de conexão e persistência usam Supabase simulado/offline para não alterar dados reais. Durante o servidor local, o único aviso observado foi a tentativa do Vite de criar cache em `node_modules/.vite`, bloqueada por permissão do ambiente de execução; isso não impediu o carregamento das rotas.

## Diagnóstico do fluxo Master, Outbox e cache do Turbo AD — 09/12/2026

- O recorder `Recording 09_12_2026 at 21_57_06.json` registra apenas navegação e cliques; não contém stack trace, erro de console ou resposta de rede. No screenshot correspondente, o Supabase aparece online, com **20/20 tabelas conectadas** e **0 erros de tabela**.
- O alerta observado é de **4 pendências travadas na Outbox local**, relacionadas a `package_offers`; não é uma falha de conexão das tabelas. A correção trata pacote legado com `instrutor_id` apontando para instrutor removido: como o relacionamento é opcional, o retry grava o pacote com `instrutor_id = null` e libera a fila.
- O boot passou a invalidar somente o Cache Storage quando a versão do shell muda (`src/lib/appCache.ts`), sem limpar `localStorage`, sessão, IndexedDB ou Outbox. O Service Worker recebeu nova versão (`autogestao-cache-v2`) e os GIFs do Turbo AD usam URL versionada para evitar asset branco/antigo.
- QA pós-correção: `npm run lint` (**PASS**), `npm run test:dashboard` (**7/7 PASS**). A transformação Vite foi validada; a tentativa com nova pasta de saída foi bloqueada por `EPERM` do ambiente ao criar a pasta, não por erro de compilação.
- Permanecem fora da publicação os artefatos locais de ferramenta/QA listados acima (`.reversa/active-requirements.json`, `supabase/.temp/`, `tests/reports/` e materiais `_reversa_forward/` não versionados).

## Estabilização Geral, Validação Individual das 20 Tabelas, Recuperação de Senha por Link, Cores da Agenda e Check-in Sem Agendamento — 13/12/2026

- **Renomeação `"Instituições & CFCs"` → `"Instrutores"`**: Atualizados os títulos, abas e cabeçalhos do Console Master (`AdminMasterPanel.tsx`), `SupabaseFlowTester.tsx`, `SupabaseLiveView.tsx`, `OrganizationNewModal.tsx` e `OrganizationEditModal.tsx`.
- **Blindagem de `package_offers` e Validação Tabela-a-Tabela (`supabaseAdapter.ts` e `SupabaseFlowTester.tsx`)**:
  - Protegidas as gravações/remoções de Cloud Vault com `try/catch` (`vaultWriteOk`), garantindo que falhas de RLS no Vault não abortem gravações nativas.
  - Fallback de colunas ausentes (`PGRST204`/`42703`) movido para antes de `isVaultSafeError`, incluindo `condicoes_contratuais`, `desconto_a_vista_percentual` e `maximo_parcelas_cartao` para `package_offers`, além de descarte seguro de FK `23503` órfã na Outbox.
  - Adicionados `validateSingleTable`, `getOutboxDiagnostics` e `discardOutboxEntriesForTable`, com botão individual **"Validar Tabela"** e **"Limpar Fila"** em cada um dos 20 cards de tabela do validador Master.
- **Recuperação de Senha por CPF + E-mail (Link Gratuito) e Troca Simples Logado**:
  - Criada a RPC `supabase/migrations/202612130001_verify_cpf_email_recovery_rpc.sql` (`verify_user_email_and_cpf`) sem expor dados pessoais ao perfil `anon`.
  - Reescrito `PasswordRecoveryModal.tsx` (removidas credenciais/dicas fixas do Master) para validar CPF + E-mail e enviar link gratuito via Supabase Auth (`redirectTo: origin/?recovery=1`).
  - Criados `ResetPasswordFromLinkModal.tsx` (acionado pelo evento `PASSWORD_RECOVERY` em `App.tsx`) e `ChangeMyPasswordModal.tsx` (acessível pelo menu do usuário em `Header.tsx` para Instrutores, Alunos e Administradores).
- **Novo Padrão de Cores da Agenda e Liberação (`ScheduleView.tsx` e `StudentPortal.tsx`)**:
  - Aplicada legenda visual e cores estritas: **Verde (`emerald`)** = Disponível, **Vermelho (`red`)** = Não Liberado / Bloqueado e **Vermelho mais claro (`rose`)** = Já com Aluno Agendado.
- **Check-in GPS Sem Agendamento Prévio (`LessonCheckinView.tsx` e `storage.ts`)**:
  - **Aluno**: Exibe alerta destacando o botão **Modo Teste (Não Abater Aula)**, permitindo iniciar e encerrar o teste sem descontar saldo nem gravar aula ou poluir relatórios oficiais.
  - **Instrutor / Gestor**: Listbox de alunos em ordem alfabética (A–Z), campo de horário `HH:MM`, tópico opcional e modo teste opcional, com bloqueio automático de conflito de agenda.


## Redução de Egress do Supabase e Correção de Falsos Alertas do Validador — 13/12/2026

- **Contexto**: o projeto Supabase (plano Free) ultrapassou a cota de egress (6,92 GB de 5 GB no ciclo 30/11–30/12). O validador Master exibia 5 cards "ATENÇÃO", com 0 erros reais de conexão.
- **Causa do egress (`supabaseAdapter.ts`)**: cada `supabaseSelect` de tabela com Cloud Vault baixava o blob JSON completo do cofre (`organizations.modulos_customizados`); o cofre `audit_logs` (até 600 registros com `DataCheckpoint`) era baixado em ~12 consultas por sincronização e lido/regravado a cada novo log; `getOrganizations()` baixava junto todos os blobs de cofre para descartá-los no cliente.
- **Correções**:
  - Cache em memória (TTL 120 s, com deduplicação de requisições simultâneas) para leituras de cofre e de IDs excluídos; gravações (read-modify-write) continuam lendo versão fresca e atualizam o cache.
  - `getOrganizations()` exclui os registros `__agd_vault_*` diretamente na consulta PostgreSQL.
  - `audit_logs` passou a gravar direto na tabela nativa; o cofre é usado apenas como fallback quando a tabela nativa recusa (RLS/schema). Registros antigos do cofre continuam legíveis.
- **Validador (`SupabaseFlowTester.tsx`)**: colunas esperadas das tabelas jurídicas alinhadas ao schema real (`code/version/content`, `template_code/template_version/content_sha256`, `accepted_at`), eliminando o falso "coluna ausente"; contador "tabelas conectadas" inclui tabelas com aviso; cards com pendência na Outbox exibem o motivo real retornado pelo banco.
- Nenhum dado foi apagado ou migrado; não há nova migração SQL.

## Eliminação da Recriação de Pendências Outbox e Cache PWA v3 — 13/12/2026

- **Causa da persistência de pendências no validador**: `syncFromSupabase()` (`src/lib/storage.ts`) disparava `saveVehiclesBatch` e `savePackagesBatch` sem `await` (e reenviava pacotes não-seed mesmo já sincronizados), recriando itens na Outbox durante a execução do pipeline após a limpeza manual; além disso, `vehicles` ainda não possuía descarte seguro de FK `23503` órfã e o Service Worker (`v2`) podia servir o bundle anterior em navegação.
- **Correções aplicadas**:
  - `src/lib/appCache.ts` e `public/sw.js`: bump para `2026-12-13-cache-v3` / `autogestao-cache-v3`, atualização explícita de registros do Service Worker e navegação network-first (`cache: 'no-cache'`).
  - `src/lib/supabaseAdapter.ts`: normalização de tipos/datas antes do upsert nativo (`normalizeRowForNativeUpsert`), remoção cirúrgica coluna-a-coluna em erros `PGRST204`/`42703` preservando colunas válidas, descarte/resolução segura de FK `23503` e restrições com Cloud Vault em `vehicles` e `package_offers` (`tryResolveFkOrVaultConstraint`), resiliência por item nos batches e descarte na `flushPendingWrites`.
  - `src/lib/storage.ts`: `await` explícito nos pushes/exclusões do `syncFromSupabase`, filtro por `validOrgIds` e remoção da condição `|| !isGenericSeedPackage(pk)`.
  - `src/components/admin/SupabaseFlowTester.tsx`: limpeza conjunta das flags locais (`agd_pending_vehicles`, `agd_pending_packages`, `agd_pending_new_slots`), segundo flush após `syncFromSupabase()` e contagem de conectadas incluindo `RLS`.

## Edição de Plano do Aluno e Edição/Exclusão de Cobranças — 13/12/2026

- **Edição e Exclusão de Plano Contratado do Aluno (`StudentsView.tsx` e `storage.ts`)**:
  - Adicionados `updateStudentContractAsync` e `deleteStudentContractAsync` no `storage.ts`, permitindo ao instrutor editar nome/descrição, categoria CNH, quantidade de aulas, valor das aulas, locação de veículo para exame, forma de pagamento e observações diretamente na ficha do aluno, com recálculo automático de `totalAulasContratadas`, bloqueio abaixo de `aulasCumpridas` e sincronização opcional da cobrança vinculada.
  - Planos adicionais sem aulas consumidas podem ser excluídos com remoção automática da cobrança vinculada (desde que não possua pagamentos registrados).
- **Edição e Exclusão de Planos/Títulos de Cobrança (`FinanceView.tsx`, `StudentsView.tsx`, `storage.ts` e `supabaseAdapter.ts`)**:
  - Adicionados `editAccountReceivableAsync`, `deleteAccountReceivableAsync` (com persistência de exclusão offline via `agd_deleted_accounts`) e `supabaseAdapter.deleteAccountReceivable`.
  - Disponibilizados botões **Editar** e **Excluir** tanto na aba **Cobranças & Contas a Receber** (desktop e mobile) quanto na ficha financeira do aluno, preservando a integridade fiscal ao bloquear redução abaixo do valor já pago e exclusão de títulos com pagamentos/recibos registrados.

## Módulo de Administração Pessoal, Patrimonial, IRPF 2026 & Declaração de Autônomo (`PERSONAL_WEALTH`) — 14/12/2026

- **Habilitação nos Planos SaaS (`saasPlans.ts`)**: Módulo `PERSONAL_WEALTH` habilitado por padrão a partir do plano intermediário (**Avançado** R$ 39,90) e no plano **Master** (R$ 59,90), preservando planos Básico e Demo sem acesso automático.
- **4 Tabelas Isoladas (`supabase/migrations/202612140001_personal_wealth_irpf_module.sql`)**: `personal_incomes`, `personal_expenses`, `personal_portfolio_assets` e `personal_tax_profiles` com RLS estrito por `usuario_id` (`current_app_user_id()`) e fallback Cloud Vault monitorado no Validador n8n (**24 Tabelas**).
- **Motor Financeiro, Patrimonial & Tributário (`personalWealthEngine.ts` + `PersonalWealthView.tsx`)**:
  - **Ponte do Líquido Real:** Apura Receita Bruta das Aulas − Despesas Operacionais − Provisão INSS/Carnê-Leão e permite transferir o líquido livre para o orçamento pessoal sem bitributar (`REPASSE_AULAS`).
  - **Patrimônio & Simulador:** Carteira de curto/médio/longo prazo (CDB, LCI/LCA isento, Tesouro, Ações B3, FIIs, PGBL/VGBL e Bens) com código RFB e simulador descontando IR regressivo.
  - **IRPF 2026 (Lei nº 15.270/2025):** Isenção até R$ 5.000/mês (R$ 60 mil/ano), fórmula redutora até R$ 7.350/mês (R$ 88,2 mil/ano), comparativo Completa vs Simplificada, matriz dos 7 índices de obrigatoriedade RFB ("Preciso declarar / procurar contador?"), Kit Contador PDF e 3 CSVs.
  - **Declaração de Trabalho Autônomo (PDF A4):** Gera declaração formal com Registro DETRAN, categorias CNH habilitadas, principal fonte de renda, ganho médio mensal bruto (em R$ e por extenso) e tabela mensal apurada.

## Atualização dos 3 Manuais Ilustrados 300+ DPI (v9.3), Confirmação das 24 Tabelas Supabase e Backup Google Drive — 14/12/2026

- **Banco de Dados Supabase (24/24 Tabelas Ativas):** Confirmada a execução em produção da migração `supabase/migrations/202612140001_personal_wealth_irpf_module.sql`, ativando nativamente as 4 tabelas do módulo pessoal (`personal_incomes`, `personal_expenses`, `personal_portfolio_assets`, `personal_tax_profiles`) com RLS estrito por `usuario_id`.
- **Manuais Oficiais Ilustrados (300+ DPI, Sumário e Índice Remissivo A–Z clicáveis em `manuais/` e `public/manuais/`):**
  - `Manual_do_Aluno_GestaoAD.pdf` (**29 páginas**): atualizado com recuperação por CPF + E-mail, `Alterar Minha Senha`, novo padrão de cores da Agenda (Verde / Vermelho Claro / Vermelho) e Check-in GPS sem agendamento em Modo Teste (`Não Abater Aula`).
  - `Manual_do_Instrutor_GestaoAD.pdf` (**48 páginas**): atualizado com cores da Agenda, Check-in GPS avulso (A–Z), edição/exclusão de Plano Contratado do aluno, edição/exclusão de Cobranças e Capítulo 15 dedicado ao novo módulo **Gestão Pessoal, Patrimônio, IRPF 2026 (Lei nº 15.270/2025) & Declaração de Trabalho Autônomo em PDF**.
  - `Manual_do_Administrador_GestaoAD.pdf` (**28 páginas**): atualizado com aba/modais renomeados para **Instrutores**, `Alterar Minha Senha`, liberação de `PERSONAL_WEALTH` nos planos **Avançado** e **Master**, e Validador n8n cobrindo as **24 Tabelas PostgreSQL** com botões individuais `Validar Tabela` e `Limpar Fila`.
- **Sincronia de Conhecimento Interno (`systemManuals.ts` e `inAppTurboKnowledge.ts`):** Atualizados metadados, contagens exatas de páginas (v9.3) e respostas do Turbo AD interno para o módulo `PERSONAL_WEALTH` e edição de planos/cobranças, preservando `siteChatbotKnowledge.ts` 100% livre de links de manuais internos.
- **Backup Google Drive:** Espelhamento limpo do projeto e pacote compactado datado v9.3 + cópia dedicada dos 3 manuais em `G:\My Drive\Alexdiasinstrutor\`.

## Dossiê Legislador, Destaque Visual em Gestão Pessoal & Atualização do TurboAD — 15/12/2026

- **Dossiê Legislador Centralizado:** O [Dossiê Legislador](_reversa_sdd/addenda/dossie-legislador-turboad.md) (também salvo permanentemente em `.agents/dossie-legislador-turboad.md` e no skill `.agents/skills/dossie-legislador-turboad/SKILL.md`, referenciado em `AGENTS.md`) centraliza fontes oficiais, vigência por perfil e procedimento de revisão da base do TurboAD.
- **Destaque Visual do Módulo `Gestão Pessoal & IRPF` (`src/index.css` e `src/App.tsx`):** Aplicada paleta dedicada em **Verde Esmeralda / Teal** (`.workspace-nav-personal` / `.workspace-nav-personal-active`) no menu lateral desktop e na barra inferior mobile, com indicador visual de destaque sem alterar o nome acessível do botão.
- **Adequação Normativa por Ano-Calendário (`personalWealthEngine.ts` e `PersonalWealthView.tsx`):**
  - Separadas tabelas de cálculo e critérios de obrigatoriedade por ano-calendário: em **2025** (Exercício 2026 — `IN RFB nº 2.312/2026`), o critério de renda tributável exige valor **superior a R$ 35.584,00** (não aplicando o redutor da Lei nº 15.270/2025 em 2025); a partir de **2026** aplica-se a redução da `Lei nº 15.270/2025`, exibindo **"Regra de entrega ainda não validada"** na tela, no PDF e no CSV (`obrigatoriedadeRfbCsv`) enquanto não houver IN RFB de entrega publicada para o exercício.
  - Adicionado `evaluatePromotionalPlanSchedule` para homologação em memória de oferta fictícia (`Avançado + Gestão Pessoal` a R$ 19,90 nos 12 primeiros meses e R$ 39,90 a partir do 13º mês).
- **Atualização do TurboAD (`inAppTurboKnowledge.ts` e `siteChatbotKnowledge.ts`):** Incorporadas todas as novidades v9.3 e as orientações por perfil do Dossiê Legislador (Carnê-Leão PF vs. PJ/CFC, `IN RFB 2.312/2026`, `Lei 15.270/2025`, recibo vs. nota fiscal/ISS, MEI/Anexo XI CGSN 140/2018, nanoempreendedor LC 214/2025 e DETRAN/MG `Portaria 129/2026` / `Resolução CONTRAN 1.020/2025`), preservando o sigilo e o RBAC.

## Recibo de Aula Avulsa com Valor Correto & Menu Responsivo do Portal do Aluno — 20/12/2026

- **Recibo de aula avulsa (`receiptAmounts.ts`, `packageChangeLogic.ts`, `PaymentReceiptModal.tsx`, `receiptPdfGenerator.ts`, `StudentsView.tsx`):**
  - O recibo de uma contratação avulsa passa a usar **somente a fatura da própria contratação** (saldo pendente → diferença → valor do contrato), nunca o saldo total do aluno nem a fatura do pacote base; o fallback legado por pacote foi preservado.
  - Composição explícita no recibo, no PDF e na mensagem de WhatsApp: **quantidade de aulas × valor unitário + locação do veículo para exame**.
  - Campos de valor e composição no modal aceitam vazio durante a digitação (vírgula ou ponto) e normalizam apenas no `onBlur`.
  - Nova suíte `tests/avulsa-receipt-amounts.test.ts` (8 cenários) incluída no `npm run test:all`.
- **Menu do Portal do Aluno (`StudentPortal.tsx` e `src/index.css`):**
  - Causa raiz: `.touch-target` (`min-width: 44px`) estava fora das camadas do Tailwind e sobrescrevia `min-w-fit`, fazendo as abas encolherem abaixo do texto e os rótulos se sobreporem. A classe foi movida para `@layer components`.
  - Navegação em `<nav>` com `aria-current`: grade 2×2 no celular, linha única a partir de `md`, rótulos curtos abaixo de `lg` (nome completo no `title`), truncamento seguro e botão **Modo Normal** em largura total no celular.
  - Novo teste em navegador real `npm run test:student-nav` (`tests/student-portal-nav-responsive.mjs` + `tests/ui/student-portal-nav.*`): Chrome headless via DevTools Protocol, rede externa bloqueada, 7 larguras (320–1440 px) × modo normal/simplificado = **694 verificações** (sobreposição, overflow horizontal, toque ≥ 44 px, rótulos, layout e clique em cada aba). Validado que falha com o CSS anterior.
- **Validação:** `npm run lint`, `npm run build`, `npm run test:all` e `npm run test:student-nav` aprovados.

## Otimização de Login Instantâneo & Correções da Auditoria Completa — 20/12/2026

- **Login Instantâneo e Sincronização Otimizada (`storage.ts`, `LoginScreen.tsx`, `App.tsx`):**
  - Eliminadas as **~55 requisições REST pré-login** (com erros `401`) na tela de autenticação: quando não há sessão ativa, `App.tsx` executa apenas `syncPublicBootstrapFromSupabase()` (planos SaaS públicos).
  - No clique em `"Entrar no Gestão AD"`, `LoginScreen.tsx` executa apenas `syncAuthUserAndOrgForLogin()` (leitura mínima de `users` + `organizations`) para liberar o acesso imediatamente e dispara `syncFromSupabase()` completo em segundo plano, disparando `SUPABASE_SYNCED_EVENT` ao concluir.
  - Implementado *singleflight* e `skipIfRecentMs` em `syncFromSupabase()` para eliminar a hidratação dupla pós-login, além de limpeza de IDs já removidos em `DELETED_VEHICLES`.
  - No benchmark E2E com latência simulada de `120 ms/req`, o login caiu de **9.527 ms (165 chamadas)** para **981 ms (12 chamadas até a entrada)** — redução de ~90%.
- **Correções de Privacidade, UX, TurboAD e Higienização:**
  - **Console Master (`SupabaseLiveView.tsx`):** coluna `"Credencial no Banco"` mascarada (`•••••••• (Protegida)`), sem exposição de senhas em texto claro.
  - **Navegação Master (`App.tsx`):** adicionado banner superior com botão **"Voltar ao Painel Master"** sempre que o `SUPER_ADMIN` estiver simulando outro perfil.
  - **Acessibilidade & Modais (`StudentsView.tsx`, `LoginScreen.tsx`):** adicionados `useEscapeKey` e `max-h-[92dvh]` ao **Relatório Geral de Pagamentos de Alunos**, e `htmlFor`/`id`/`name`/`autoComplete` aos campos de login.
  - **TurboAD Interno (`inAppTurboKnowledge.ts`):** aprimorado o matching de `"regras do IRPF 2026"` para responder com o card completo do módulo `Gestão Pessoal & IRPF` (`Lei nº 15.270/2025` e `IN RFB nº 2.312/2026`).
  - **Higienização de Cidades (`geoService.ts`, `storage.ts`, `InstructorLocatorMapModal.tsx`):** `isValidCityName` e `sanitizeCityDisplayName` bloqueiam entradas numéricas no campo Cidade e higienizam registros legados (ex.: `"1486 / MG"`).
- **Validação:** `npm run lint`, `npm run build`, `npm run test:student-nav` (694 verificações) e `npm run test:all` (incluindo `tests/login-speed-and-audit-fixes.test.ts`) aprovados.

## Status do Aluno (`Em Aula`, `Finalizar Aulas`, `Aprovado no Exame no dia X`) & Matrícula `Finalizada` — 21/12/2026

- **Motor de Status & Tipos (`src/types/index.ts` e `src/lib/studentStatus.ts`):**
  - Criado o estágio prático do aluno (`StudentPracticalStage`: `MATRICULADO` | `EM_AULA` | `AULAS_FINALIZADAS` | `APROVADO_EXAME`) separado e integrado ao `StudentEnrollmentStatus` (`EM_ANDAMENTO` | `CONCLUIDO` / **Finalizada** | `CANCELADO`), com os campos `statusAluno`, `dataFinalizacaoAulas` e `dataAprovacaoExame`.
  - Ao selecionar **`Aprovado no Exame`** informando a data da aprovação, o sistema passa automaticamente o **Status da Matrícula** para **`Finalizada`** (`CONCLUIDO`) e exibe **`Aprovado no exame no dia DD/MM/AAAA`**.
  - Ao concluir aula (`completeLesson`), alunos em `MATRICULADO` avançam automaticamente para `EM_AULA`; ao contratar novas aulas extras que reabram matrícula concluída, o estágio retorna para `EM_AULA`.
- **Interface Completa (`StudentsView.tsx`, `StudentPortal.tsx`, `InstructorDashboard.tsx`, `ReportsView.tsx`, `SupabaseLiveView.tsx` e `inAppTurboKnowledge.ts`):**
  - Na **Ficha do Aluno**, adicionados botões rápidos (**`Em Aula`**, **`Finalizar Aulas`**, **`Aprovado no Exame`**), seletor de etapa, campo de data dedicado, prévia ao vivo dos badges e botão contextual **`Salvar Status`**.
  - Na **Lista** (nova coluna `Status`), **Cards**, **Filtros**, **Painel Geral**, **Portal do Aluno**, **Relatórios/CSV** e **Console Master (`SupabaseLiveView`)**, o sistema exibe o estágio prático e o status da matrícula (`Finalizada` / `Em Andamento` / `Cancelada`).
  - Atualizado o tópico `instrutor_alunos_ficha` do TurboAD interno.
- **Persistência & Migração SQL (`supabaseAdapter.ts`, `storage.ts`, `supabaseMigration.ts` e `supabase/migrations/202612200001_student_stage_and_exam_approval.sql`):**
  - Persistência híbrida garantida na tabela `public.students` (`status_aluno`, `data_finalizacao_aulas`, `data_aprovacao_exame`), no Cloud Vault e no histórico `StudentFichaMeta`, com cache `discoveredMissingColumns` para evitar round-trips repetidos caso a migração SQL ainda não tenha sido aplicada.
- **Validação:** `npm run lint`, `npm run build`, `npm run test:student-nav` (694 verificações), `npm run test:all` (12 suítes, incluindo `tests/student-exam-approval-status.test.ts`) e teste real em navegador headless (`review-artifacts/student-status-browser.mjs`) aprovados.
- **Migração em Produção & Validador n8n (`src/components/admin/SupabaseFlowTester.tsx`):**
  - Confirmada em produção (`public.students`) a execução da migração `202612200001_student_stage_and_exam_approval.sql` com as colunas `status_aluno`, `data_finalizacao_aulas` e `data_aprovacao_exame` ativas no schema do PostgREST (`missingColumns: []`), passando a ser monitoradas continuamente pelo Validador n8n (`SupabaseFlowTester.tsx`).

## Atualização do Dossiê Técnico Oficial (In-App + Markdown) e dos 3 Manuais Ilustrados 300+ DPI (v9.4) — 21/12/2026

- **Dossiê Técnico Oficial Sincronizado (`dossie.md`, `dossierPdfPrinter.ts`, `dossierPdfGenerator.ts`, `OfficialDossierPdfViewer.tsx`, `SecurityAgentsModal.tsx`, `SystemManualsModal.tsx`):**
  - Atualizados cabeçalho, metadados, resumo executivo, dicionário de dados (`students` com `statusAluno`, `dataFinalizacaoAulas`, `dataAprovacaoExame` e `contratosPacotes` nas 24 tabelas PostgreSQL/RLS) e exportações `.PDF` / `.HTML` / `.MD` in-app para a versão **v9.4** (21/12/2026).
- **Manuais Oficiais Ilustrados 300+ DPI (v9.4, Sumário e Índice Remissivo A–Z clicáveis em `manuais/` e `public/manuais/`):**
  - `Manual_do_Aluno_GestaoAD.pdf` (**34 páginas**): atualizado com Capítulo 14 ilustrando o selo **`Aprovado no exame no dia DD/MM/AAAA`** e **`Matrícula: Finalizada`**, menu responsivo **2×2** no celular, recibo de aula avulsa detalhado e Login Instantâneo.
  - `Manual_do_Instrutor_GestaoAD.pdf` (**53 páginas**): atualizado com Capítulo 16 ilustrando os botões **`Em Aula`**, **`Finalizar Aulas`**, **`Aprovado no Exame`** na Ficha do Aluno, coluna/filtros de Status e reabertura automática em aulas extras, Recibo de Aula Avulsa isolado (aulas + locação de veículo para exame), destaque verde em **Gestão Pessoal & IRPF** (regras separadas `2025` `IN RFB nº 2.312/2026` vs `2026` `Lei nº 15.270/2025`), convite mobile e Login Instantâneo (~90% mais rápido).
  - `Manual_do_Administrador_GestaoAD.pdf` (**34 páginas**): atualizado com Capítulo 13 ilustrando o monitoramento das colunas de exame de `students` no **Supabase Live / Validador n8n 24 Tabelas**, banner **`Voltar ao Painel Master`** na auditoria de perfis, credenciais mascaradas (`•••••••• (Protegida)`), higienização de cidades e Login Instantâneo.
- **Sincronia de Conhecimento & Testes (`systemManuals.ts`, `inAppTurboKnowledge.ts` e `tests/system-manuals-rbac.test.ts`):**
  - Atualizadas contagens exatas de páginas (`34 / 53 / 34`), descrições v9.4, orientações do TurboAD interno (status de aprovação do aluno e banner Master) e validação automatizada de integridade e contagem real de páginas dos PDFs.

## Adequação Legal da Busca de Instrutores Autônomos às Categorias A e B (Resolução CONTRAN nº 1.020/2025) — 27/12/2026

- **Base Normativa Verificada:**
  - **Federal (`Resolução CONTRAN nº 1.020/2025`, DOU 09/12/2025):** regulamentou a atuação do instrutor de trânsito autônomo restringindo-a exclusivamente às **Categorias A** (duas ou três rodas) e **B** (passeio/utilitários leves), mantendo C, D e E fora da modalidade autônoma.
  - **Estadual MG (`Portaria DETRAN/MG nº 129/2026`):** credenciamento de instrutores autônomos no SCE (`mg.gov.br`) seguindo o mesmo escopo de **Categorias A e B**.
- **Alterações Aplicadas (`geoService.ts`, `InstructorLocatorMapModal.tsx`, `PublicLandingPage.tsx`, Dossiê Legislador e TurboAD):**
  - Criados `normalizeAutonomousCategories` e `normalizeAutonomousVehicleTypes` em `src/lib/geoService.ts`, mantendo compatibilidade automática em `filterInstructorsForStudentMap` para coberturas/pacotes `'AB'` quando o aluno filtra por `'A'` ou `'B'`.
  - Na tela pública de busca (`InstructorLocatorMapModal.tsx`), os seletores **Filtro por Categoria CNH** e **Categoria CNH Pretendida** exibem exclusivamente **Categoria A** e **Categoria B**, e os seletores de **Tipo de Veículo** e badges de card/pino restringem a **MOTO** (Cat. A) e **CARRO** (Cat. B), removendo `CAMINHAO`, `ONIBUS` e demais categorias.
  - Atualizados os textos do site (`PublicLandingPage.tsx`), o Dossiê Legislador (`.agents/dossie-legislador-turboad.md` e `_reversa_sdd/addenda/dossie-legislador-turboad.md`), o TurboAD (`siteChatbotKnowledge.ts` e `inAppTurboKnowledge.ts`) e as suítes `tests/public-landing-qa.test.ts` e `run_automated_tests.mjs`.


## Módulo Contábil & Emissão Nacional de NFS-e (Rota `/contabil` — 27/12/2026)

- **Arquitetura Isolada e Garantia de Não-Quebra (`src/accounting/`):**
  - Carregamento *lazy* (`React.lazy`) na rota `/contabil`, com atalho condicional no menu lateral apenas para `SUPER_ADMIN` ou organizações que contrataram o módulo adicional (`ACCOUNTING_NFSE`).
  - Ponte de leitura (`src/accounting/dbReadBridge.ts`) exclusivamente *read-only* sobre `students`, `payment_records` e `organizations`, sem alterar nem gravar em nenhuma tabela pré-existente.
- **Gate Comercial Avulso (`src/lib/saasPlans.ts` e `OrganizationEditModal.tsx`):**
  - `ACCOUNTING_NFSE` marcado com `contratacaoAvulsa: true`, **desativado por padrão em todos os planos** (`DEMO`, `BASICO`, `AVANCADO`, `MASTER`), habilitado individualmente pelo `SUPER_ADMIN`.
- **Banco de Dados Dedicado (`supabase/migrations/202612270001_modulo_contabil_nfse.sql`):**
  - `public.fiscal_perfis_instrutor`, `public.emissao_nf_instrutor` (instrutor → aluno), `public.emissao_nf_sistema` (sistema Gestão AD → contratante) e `public.fiscal_auditoria_log` com RLS multi-tenant estrito.
- **Motor DPS v1.02, Segurança e Catálogo 5.571 IBGE:**
  - Catálogo completo em `public/fiscal/municipios_nfse_5571.json` (`3.550` com Emissor Nacional, `1.995` sem, `26` inativos; `habilitacaoIndividualPf` sempre `VERIFICAR`).
  - Emissão real na SEFIN Nacional bloqueada (*fail-closed*, modo `MOCK_LOCAL` apenas) até credenciamento, procuração e-CAC e Produção Restrita; parser XML com proteção anti-XXE (`<!DOCTYPE>` / `<!ENTITY>` bloqueados), gerador de PDF DANFSe e exportador Kit Contador (CSV/JSON).

## Documentação, Manuais 300+ DPI (v9.5) e Validação E2E no Navegador — 27/12/2026

- **Documentação Técnica & Operacional Completa:**
  - [MANUAL_MODULO_CONTABIL_NFSE.md](docs/fiscal/nfse/MANUAL_MODULO_CONTABIL_NFSE.md) descrevendo arquitetura isolada `/contabil`, regra comercial (`ACCOUNTING_NFSE` avulso), separação `emissao_nf_instrutor` vs. `emissao_nf_sistema`, passo a passo por perfil (`SUPER_ADMIN`, `INSTRUTOR`, `ALUNO`), catálogo 5.571 IBGE (`VERIFICAR`), DPS v1.02, Anti-XXE e modo `MOCK_LOCAL` (*fail-closed*).
  - Botão **Manual NFS-e (PDF)** adicionado ao cabeçalho de `/contabil` para `SUPER_ADMIN` e `INSTRUTOR`.
- **Manuais Oficiais Ilustrados 300+ DPI (v9.5 em `manuais/` e `public/manuais/`):**
  - `Manual_Modulo_Contabil_NFSe_GestaoAD.pdf` (**14 páginas**): manual dedicado ilustrado em 300+ DPI cobrindo tela por tela e campo por campo, capa, Sumário clicável, guias Master/Instrutor/Aluno e Índice Remissivo A–Z.
  - `Manual_do_Aluno_GestaoAD.pdf` (**36 páginas**): adicionado Capítulo 15 (*Notas Fiscais de Serviço Liberadas — DANFSe em `/contabil`* + diferença entre Recibo e NFS-e).
  - `Manual_do_Instrutor_GestaoAD.pdf` (**60 páginas**): adicionado Capítulo 17 completo em 7 páginas (*Módulo Contábil & Emissão Nacional de NFS-e — `/contabil`* + *17.7 Central de 15 Relatórios Gerenciais*).
  - `Manual_do_Administrador_GestaoAD.pdf` (**38 páginas**): adicionado Capítulo 14 (*Governança do Módulo Contábil & Faturamento `emissao_nf_sistema`* em 4 páginas).
- **Suíte E2E Automatizada no Navegador Chrome (`tests/accounting-nfse-browser-e2e.mjs`):**
  - Validou **30 telas/fluxos reais tela por tela** no navegador (`/site`, `/login`, 11 módulos do Instrutor, bloqueio comercial `/contabil`, Console Master, habilitação avulsa, `emissao_nf_sistema`, saúde das 4 tabelas SQL, catálogo 5.571 IBGE, `emissao_nf_instrutor`, XML DPS v1.02, bloqueio Anti-XXE, Rascunho Assistido, Kit Contador, responsividade mobile 390 px e visão isolada do Aluno), gerando `tests/reports/accounting-nfse-browser-validation.json`.

## Central de Relatórios Gerenciais (15 Relatórios em `ReportsView.tsx`) — 28/12/2026

- **Motor Puro (`src/lib/managementReports.ts`):** mantém os 3 relatórios originais (`PERFORMANCE`, `BILLING`, `STUDENT_CARD` com seletor de aluno A–Z) e adiciona **12 novos relatórios gerenciais** exportáveis em **CSV (UTF-8 BOM)** e **PDF/Impressão A4**, com filtros por período, busca, cidade, veículo e paginação:
  1. `DELINQUENTS`: Inadimplentes & Cobranças em Atraso.
  2. `EXAMS_APPROVED`: Exames Finalizados & Taxa de Aprovação.
  3. `PAYMENTS_RECEIVED`: Pagamentos Recebidos (Bruto, Taxa e Líquido).
  4. `EXPENSES_STATEMENT`: Extrato de Despesas por Categoria/Status.
  5. `VEHICLE_COSTS`: Gastos por Veículos & Custo Médio por Aula.
  6. `STUDENTS_BY_CITY`: Registro de Alunos por Cidade Atendida.
  7. `PENDING_LESSONS_BALANCE`: Saldo de Aulas a Cumprir (Passivo Operacional).
  8. `SCHEDULE_PRODUCTIVITY`: Produtividade da Agenda (Realizadas × Faltas × Ocupação).
  9. `GPS_CHECKINS_MILEAGE`: Check-ins GPS & Quilometragem por Rota.
  10. `PACKAGES_AVULSAS_SALES`: Vendas por Pacote vs. Aulas Avulsas & Locação de Exame.
  11. `CASHFLOW_FORECAST`: Previsão de Fluxo de Caixa (30 / 60 / 90 dias).
  12. `NFSE_COMPETENCIA`: Resumo de NFS-e por Competência (`/contabil`).
- **Suíte Automatizada:** `tests/management-reports.test.ts` integrada ao `npm run test:all`.

## Revisão R03 do Dossiê Legislador (P0 NFS-e/INSS/IRPF + P1 Controle de Guias GPS) — 29/12/2026

- **Documento de Referência Arquivado:** [Dossie_Legislador_Revisao_2026-12-29.md](docs/fiscal/Dossie_Legislador_Revisao_2026-12-29.md).
- **Correções P0 Aplicadas:**
  - **Segregação NFS-e (`types.ts`, `fiscalProvider.ts`, `accountingStore.ts`, `kitContadorExporter.ts`, `managementReports.ts`, `ReportsView.tsx`):** `MOCK_LOCAL` emite com status `SIMULADA` (nunca `AUTORIZADA`); XML externo importado entra como `PENDENTE_VALIDACAO` e `liberarParaAluno = false` até validação; `NFSE_COMPETENCIA` e `Kit Contador` segregam estritamente `Total Oficial Autorizado` (`PROVEDOR_SEFIN` + `AUTORIZADA`) de simuladas/pendentes; `ReportsView.tsx` aplica verificação de contratação `ACCOUNTING_NFSE`; neutralização contra injeção de fórmulas CSV (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - **INSS & IRPF por Competência (`personalWealthEngine.ts`):** tabela `2026` (piso R$ 1.621,00 / teto R$ 8.475,55 / CI 1163 = R$ 178,31) e `Jan/2027` (piso R$ 1.743,00 via Decreto 13.219/2026 / CI 1163 = R$ 191,73 / teto 2027 pendente); provisão não paga de INSS não deduz IRPF; tabela 2025 separada entre Jan–Abr (`R$ 564,80`) e Mai–Dez (`R$ 607,20`).
- **Novo Módulo P1 — Controle de Guias GPS (`src/previdencia/gpsEngine.ts`, `MinhasGuiasGpsView.tsx`, `supabase/migrations/202612290001_modulo_previdencia_gps.sql`):**
  - Integrado em **Gestão Pessoal & IRPF → Minhas Guias GPS** com links externos oficiais (SAL e Meu INSS/CNIS sem PII na URL), zero cobrança interna, painel anual de 12 competências, registro externo de pagamento, validação de anexos (JPEG/GIF/PNG/WebP/PDF até 10 MB com checagem de assinatura binária) e exportação CSV.
  - **Persistência Direta Supabase (`b7698f8`):** migração SQL executada criando `previdencia_perfis`, `previdencia_competencias`, `previdencia_pagamentos` e `previdencia_anexos` com RLS multi-tenant por `organization_id`/`user_id`, sincronização em segundo plano e hidratação automática via `syncGpsFromSupabase(actor)` ao montar `MinhasGuiasGpsView.tsx`.
- **Registro Versionado, Manual & Testes:** criado [fiscalRulesRegistry.ts](src/lib/fiscalRulesRegistry.ts), atualizado TurboAD, atualizado `Manual_do_Instrutor_GestaoAD.pdf` (61 páginas, incluindo seção dedicada `17.8 Controle de Guias GPS`) e validada a suíte [previdencia-gps.test.ts](tests/previdencia-gps.test.ts) no `npm run test:all` (`15/15` suítes aprovadas).
