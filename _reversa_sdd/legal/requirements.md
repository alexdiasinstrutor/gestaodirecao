# Módulo `legal` — Requisitos

## Visão Geral
Gestão jurídica completa da plataforma: geração de contratos de prestação de serviços, termos de uso, política de privacidade LGPD, versionamento com SHA-256 e registro de aceites eletrônicos.

## Regras de Negócio
- Contratos possuem hash `content_sha256` gerado por `legalHash` (`src/legal/contractStore.ts`). 🟢
- Aceite é **não-bloqueante** (commit `31839ce`), com registro separado de `accepted_general` e `accepted_clauses_4_5`. 🟢
- Modelos jurídicos em Markdown carregados via `import.meta.glob` (commit `c419574`). 🟢

## Requisitos Funcionais
| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Carregar e mesclar versões locais e remotas (`legal_contract_versions`) | Must | `loadLegalContracts()` retorna lista deduplicada por `id` |
| RF-02 | Registrar aceite digital com timestamp, papel e hash SHA-256 | Must | `LegalAcceptanceRecord` salvo localmente e no Supabase |
| RF-03 | Exportar documentos jurídicos em PDF | Should | `documentExport.ts` gera documento legível |

## Critérios de Aceitação
```gherkin
Dado um contrato gerado para um aluno e pacote
Quando o aluno registra o aceite
Então LegalAcceptanceRecord grava accepted_general, accepted_clauses_4_5 e content_sha256
```
