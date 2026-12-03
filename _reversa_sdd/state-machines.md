# Máquinas de Estado — site-alex

> Gerado pelo **Detective (Reversa v1.3.6)** em 2026-12-01 (`doc_level: detalhado`).

## 1. `Organization.status` (`OrganizationStatus`) 🟢

Estados: `TESTE`, `PENDENTE_APROVACAO`, `ATIVO`, `VENCIDO`, `BLOQUEADO`.

```mermaid
stateDiagram-v2
    [*] --> TESTE : Cadastro demo/trial
    [*] --> PENDENTE_APROVACAO : Auto-cadastro aguardando Master
    PENDENTE_APROVACAO --> ATIVO : Aprovação pelo SUPER_ADMIN
    TESTE --> ATIVO : Ativação / Contratação de plano
    TESTE --> VENCIDO : Fim do período de teste 🟡
    ATIVO --> VENCIDO : Vencimento da mensalidade 🟡
    VENCIDO --> ATIVO : Renovação confirmada
    ATIVO --> BLOQUEADO : Bloqueio administrativo (motivoBloqueio)
    VENCIDO --> BLOQUEADO : Inadimplência prolongada 🟡
    BLOQUEADO --> ATIVO : Desbloqueio pelo SUPER_ADMIN
```

## 2. `StudentPackageContract.status` (`StudentContractStatus`) 🟢

Estados: `ATIVO`, `ALTERADO`, `CANCELADO`.

```mermaid
stateDiagram-v2
    [*] --> ATIVO : Contratação de pacote/aula avulsa
    ATIVO --> ALTERADO : Troca de pacote com recálculo de diferença (commit 74d7a05)
    ATIVO --> CANCELADO : Cancelamento do contrato
    ALTERADO --> CANCELADO : Cancelamento posterior 🟡
```

## 3. `CodeGuardState` (`src/lib/agents/codeGuardAgent.ts`) 🟢

```mermaid
stateDiagram-v2
    [*] --> Protegido : travaAtiva = true (padrão)
    Protegido --> AutorizacaoPendente : Solicitação de alteração sensível 🟡
    AutorizacaoPendente --> Protegido : Autorização concluída / revogada 🟡
```
