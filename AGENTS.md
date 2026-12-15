# Reversa

> Framework de Engenharia Reversa instalado neste projeto.

## Como usar

Use o fluxo adequado no chat:

- `reversa` — descobrir e documentar um sistema existente
- `reversa-new` — criar PRD e specs para um projeto novo
- `reversa-forward` — implementar ou evoluir código a partir das specs
- `reversa-migrate` — planejar a migração de um sistema legado
- `reversa-docs` — gerar o mini-site visual da documentação
- `impeccable` — design de front-end: criticar, auditar e polir interfaces (Impeccable, Apache 2.0)
- `reversa-agents-help` — consultar o catálogo completo de agentes
- `dossie-legislador-turboad` — consultar obrigatoriamente `.agents/dossie-legislador-turboad.md` e `.agents/skills/dossie-legislador-turboad/SKILL.md` em toda alteração fiscal, tributária, de trânsito ou atualização do TurboAD

## Comportamento ao ativar

Quando o usuário digitar `reversa` sozinho em uma mensagem:

1. Ative o skill `reversa` disponível em `.agents/skills/reversa/SKILL.md`
2. Leia o SKILL.md na íntegra e siga exatamente as instruções do Reversa

## Regra não-negociável

Por padrão, nunca apague, modifique ou sobrescreva arquivos pré-existentes do projeto legado:
o Reversa escreve apenas em `.reversa/`, `_reversa_sdd/`, `_reversa_docs/`, `_reversa_forward/`, `_reversa_bugs/` e `_reversa_refactor/`.
A única exceção é a política configurável abaixo, controlada exclusivamente pelo usuário.

Antes de criar, modificar ou apagar qualquer arquivo fora das pastas próprias do Reversa, leia `.reversa/reversa-config.json` e obedeça ao resultado:

- Arquivo ausente, JSON inválido ou campo com tipo errado: trate como `allowLegacyEdits: false` (falha segura, nenhuma escrita fora das pastas do Reversa).
- `allowLegacyEdits: false`: recuse a escrita, informando o caminho recusado, o estado atual da config e o que o usuário deve editar para liberar.
- `allowLegacyEdits: true` com `allowedPaths` não vazio: escreva apenas em caminhos que casem com algum glob da lista (globs relativos à raiz do projeto, com `/`, suportando `*` e `**`).
- `allowLegacyEdits: true` com `allowedPaths` vazio ou ausente: projeto liberado; avise uma vez por sessão que a liberação é irrestrita.

Nunca crie nem edite `.reversa/reversa-config.json` por iniciativa própria: pedido na conversa não é liberação implícita, alterações nesse arquivo são ato exclusivo do usuário.

---

## Diretriz Obrigatória Permanente de UX/UI, Responsividade e Garantia de Não-Quebra (Gestão AD v9.0+)

Todas as novas telas, modais, formulários, relatórios e evoluções construídas nesta plataforma DEVEM obedecer obrigatoriamente aos seguintes critérios antes de qualquer entrega:

1. **Modais Padronizadas e Sem Cortes:**
   - Usar `max-h-[92dvh] flex flex-col overflow-hidden` com cabeçalho fixo (`shrink-0`), corpo com rolagem interna (`min-h-0 flex-1 overflow-y-auto`) e rodapé fixo (`shrink-0`).
   - Implementar fechamento via tecla `Esc` com o hook `useEscapeKey`.
   - Em modais com formulário + prévia ou múltiplos blocos, usar layout responsivo em 2 colunas no desktop (`lg:grid-cols-12`) e abas/acordeões limpos no mobile (`< lg`), evitando corte de botões ou blocos no rodapé.
2. **Seletores, Campos Numéricos e Listagens:**
   - Para seleção de entidades cadastradas (alunos, veículos, pacotes), usar `<select>` real ordenado em ordem alfabética `A–Z` (nunca `<datalist>` em campo pré-preenchido que filtre e oculte itens cadastrados), com opção manual explícita quando aplicável.
   - Campos numéricos (ex.: quantidade de aulas, preços, limites) devem aceitar estado vazio durante a digitação e normalizar apenas no `onBlur`/salvamento.
   - Listagens extensas devem priorizar visualização compacta, filtros combinados e paginação.
3. **Responsividade Desktop & Mobile:**
   - Validar layout sem overflow horizontal, sem truncamento crítico de nomes/botões e com áreas de toque adequadas no mobile.
4. **Testes de Validação e Garantia de Não-Quebra:**
   - Nunca alterar ou quebrar funcionalidades já homologadas e em produção.
   - Executar obrigatoriamente `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`) e todas as suítes automatizadas (`tests/plans-packages-schedule-persistence.test.ts`, `tests/system-manuals-rbac.test.ts`, `tests/lesson-attendance-receipt.test.ts`, `tests/checkin-expenses-sorting.test.ts` — atalho `npm run test:all`) antes de concluir e fazer push, garantindo a persistência integral de planos SaaS, pacotes de instrutores, agenda de aulas e demais módulos homologados.
   - Manter `dossie.md` atualizado com as entregas homologadas.
