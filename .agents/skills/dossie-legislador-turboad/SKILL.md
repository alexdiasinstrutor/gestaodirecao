---
name: dossie-legislador-turboad
description: Fonte normativa obrigatória (Legislador Gestão AD) para qualquer alteração ou resposta do TurboAD envolvendo IRPF, Carnê-Leão, INSS, MEI/Simples, Reforma Tributária (LC 214/2025 / nanoempreendedor), ISS municipal e autorização DETRAN/CONTRAN.
---

# Dossiê Legislador · Gestão AD (Consulta Obrigatória)

Antes de alterar regras fiscais, simuladores financeiros/patrimoniais, textos de obrigatoriedade ou as bases de conhecimento do TurboAD (`src/lib/inAppTurboKnowledge.ts` e `src/lib/siteChatbotKnowledge.ts`), leia integralmente:
1. [dossie-legislador-turboad.md](file:///c:/temp/gestaoad/site-alex-v2/.agents/dossie-legislador-turboad.md)
2. [_reversa_sdd/addenda/dossie-legislador-turboad.md](file:///c:/temp/gestaoad/site-alex-v2/_reversa_sdd/addenda/dossie-legislador-turboad.md)

## Regras Permanentes de Consulta e Governança
1. **Separar cálculo e obrigatoriedade por ano-calendário/exercício:**
   - Exercício 2026 (ano-calendário 2025 — `IN RFB nº 2.312/2026`, `FISCAL-BR-001`): obrigatoriedade por rendimentos tributáveis exige valor **superior a R$ 35.584,00** (não usar R$ 33.888,00 nem extrapolar para outros anos).
   - Redução de imposto da `Lei nº 15.270/2025` (`FISCAL-BR-002`): aplicar conforme vigência (a partir de 2026); a redução anual de 2026 (exercício 2027) não define sozinha obrigatoriedade de entrega.
   - Em ano sem IN RFB de entrega validada no produto (ex.: 2026/2027), exibir **"Regra de entrega ainda não validada"** na tela, no PDF e no CSV — nunca exibir "dispensado" ou "obrigatório" por extrapolação.
2. **Perfis e limites de orientação no TurboAD:**
   - Identificar o perfil antes de orientar (PF recebendo de aluno PF vs. PF recebendo de CNPJ/CFC vs. CLT concomitante vs. CNPJ/MEI vs. nanoempreendedor LC 214/2025).
   - Não pedir CPF, extratos ou documentos fiscais no chat; pedir apenas UF/município, período, tipo de atividade e se atua como PF ou CNPJ.
   - Citar sempre fonte oficial e vigência; encaminhar ao contador habilitado (CRC) ou órgão oficial (DETRAN/Prefeitura) quando houver lacuna.
3. **Atualização conjunta de release:**
   - Toda alteração visível ao usuário deve atualizar `dossie.md`, `src/lib/inAppTurboKnowledge.ts` e, quando apropriado para o público (sem expor `/manuais/*.pdf` nem funções restritas), `src/lib/siteChatbotKnowledge.ts`, mantendo os testes automatizados passando.
