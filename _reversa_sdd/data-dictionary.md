# Dicionário de Dados — site-alex

> Gerado pelo **Archaeologist (Reversa v1.3.6)** em 2026-12-01 (`doc_level: detalhado`).
> Fonte primária: `src/types/index.ts`, `src/legal/contractStore.ts`, `src/lib/saasPlans.ts`, `src/lib/agents/codeGuardAgent.ts`.

## Entidades Principais

### `Organization` (`src/types/index.ts`) 🟢
| Campo | Tipo | Obrigatório | Observações |
|-------|------|-------------|-------------|
| `id` | `string` | Sim | Identificador da organização |
| `nome` | `string` | Sim | Razão social ou nome fantasia |
| `tipo` | `OrganizationType` | Sim | `INSTRUTOR_AUTONOMO` \| `AUTOESCOLA_CFC` |
| `cnpjCpf` | `string` | Sim | Documento fiscal |
| `telefone` | `string` | Sim | Telefone de contato |
| `email` | `string` | Sim | E-mail principal |
| `cidade` / `estado` | `string` | Sim | Localização |
| `status` | `OrganizationStatus` | Sim | `ATIVO` \| `BLOQUEADO` \| `PENDENTE_APROVACAO` \| `VENCIDO` \| `TESTE` |
| `plano` | `SaaSPlanType` | Sim | `DEMO` \| `BASICO` \| `AVANCADO` \| `MASTER` \| `PRO` \| `ENTERPRISE` |
| `criadoEm` | `string` | Sim | ISO timestamp |
| `dataVencimentoPlano` | `string` | Não | Vencimento da assinatura SaaS |
| `valorMensalidadeCentavos` | `number` | Não | Valor em centavos |
| `modulosCustomizados` | `string[]` | Não | Override de módulos liberados |
| `limiteAlunos` / `limiteInstrutores` | `number` | Não | Quotas do plano |
| `chavePix` / `tipoChavePix` / `beneficiarioPix` / `cidadePix` | `string` / `PixKeyType` | Não | Configuração PIX |

### `User` (`src/types/index.ts`) 🟢
| Campo | Tipo | Obrigatório | Observações |
|-------|------|-------------|-------------|
| `id` | `string` | Sim | ID do usuário |
| `organizacaoId` | `string` | Sim | FK para `Organization.id` |
| `nome` | `string` | Sim | Nome completo |
| `email` | `string` | Sim | E-mail de login |
| `papel` | `UserRole` | Sim | `SUPER_ADMIN` \| `ADMIN_ORG` \| `INSTRUTOR` \| `ALUNO` |
| `telefone` | `string` | Sim | Telefone |
| `cpfUltimos4` | `string` | Sim | Últimos 4 dígitos do CPF |
| `cpfFingerprint` | `string` | Sim | Hash/fingerprint do CPF |
| `twoFactorAtivo` | `boolean` | Sim | Indica 2FA habilitado |
| `registroDetran` | `string` | Não | Credencial DETRAN do instrutor |
| `assinaturaUrl` / `assinaturaConfig` | `string` / `SignatureConfig` | Não | Assinatura digital para recibos |

### `LegalContractVersion` (`src/legal/contractStore.ts`) 🟢
| Campo | Tipo | Obrigatório | Observações |
|-------|------|-------------|-------------|
| `id` | `string` | Sim | ID da versão do contrato |
| `student_id` | `string` | Sim | ID do aluno |
| `package_contract_id` | `string` | Sim | ID do contrato de pacote |
| `content` | `string` | Sim | Texto integral do contrato |
| `content_sha256` | `string` | Sim | Hash SHA-256 para integridade |
| `instructor_user_id` / `student_user_id` | `string` | Sim | Partes envolvidas |
| `created_at` | `string` | Sim | Data de criação |

### `LegalAcceptanceRecord` (`src/legal/contractStore.ts`) 🟢
| Campo | Tipo | Obrigatório | Observações |
|-------|------|-------------|-------------|
| `id` | `string` | Sim | ID do aceite |
| `contract_version_id` | `string` | Sim | FK para `LegalContractVersion.id` |
| `student_id` / `organization_id` | `string` | Sim | Vínculo aluno/organização |
| `signer_user_id` / `signer_role` | `string` / enum | Sim | `INSTRUTOR` \| `ALUNO` \| `ADMIN_ORG` \| `SUPER_ADMIN` |
| `accepted_general` | `boolean` | Sim | Aceite geral |
| `accepted_clauses_4_5` | `boolean` | Sim | Aceite específico de cláusulas 4 e 5 |
| `content_sha256` | `string` | Sim | Hash do conteúdo aceito |
| `accepted_at` | `string` | Sim | Timestamp do aceite |

### `CodeGuardState` (`src/lib/agents/codeGuardAgent.ts`) 🟢
| Campo | Tipo | Obrigatório | Observações |
|-------|------|-------------|-------------|
| `travaAtiva` | `boolean` | Sim | Padrão `true` (blindagem ativa) |
| `modoSomenteLeitura` | `boolean` | Sim | Bloqueio de escrita |
| `autorizacaoPendente` | `boolean` | Sim | Estado de autorização humana |
| `totalSnapshots` | `number` | Sim | Quantidade de snapshots salvos |

## Enums e Domínios
- `CnhCategory`: `'ACC' | 'A' | 'B' | 'AB' | 'C' | 'AC' | 'D' | 'AD' | 'E' | 'AE' | 'PCD' | 'OUTRA'`
- `StudentContractType`: `'PACOTE_BASE' | 'PACOTE_ADICIONAL' | 'AULA_AVULSA' | 'PACOTE_PERSONALIZADO'`
- `StudentContractStatus`: `'ATIVO' | 'ALTERADO' | 'CANCELADO'`
- `PixKeyType`: `'CPF' | 'CNPJ' | 'EMAIL' | 'TELEFONE' | 'ALEATORIA'`
