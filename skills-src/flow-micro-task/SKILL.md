---
name: flow-micro-task
description: Planeja uma mudanca pequena e limitada com artefatos SDD minimos, rastreabilidade e tarefas por repositorio. Use quando o pedido parece pontual e precisa de um plano executavel curto. Escale para flow-plan quando surgir uma feature independente, novo fluxo de UI, contrato cross-repo, migracao ou rollout coordenado.
---

# Planejar Micro Mudanca

Classifique a demanda antes de gerar um conjunto minimo de artefatos SDD compativeis com o fluxo completo.

## Limites

Use esta skill somente quando houver um resultado pequeno, uma fronteira tecnica conhecida e um footprint nominal que possa ser verificado. A quantidade de arquivos, sozinha, nao define uma micro mudanca.

Escale para `flow-plan` quando encontrar qualquer um destes sinais:

- capacidade de produto independente ou escopo ainda aberto;
- novo fluxo, tela ou comportamento de UI que exija decisoes de experiencia;
- contrato novo ou alterado entre repositorios, servicos ou consumidores;
- migracao, backfill, mudanca de dados persistidos ou compatibilidade entre versoes;
- rollout coordenado, feature flag, dark launch ou plano operacional proprio;
- arquitetura incerta, footprint que nao pode ser delimitado ou mais de uma abordagem relevante que exija TechSpec completa.

Nao fragmente uma feature maior para faze-la caber nesta rota. Se houver duvida material na classificacao, recomende `flow-plan` e aguarde a decisao do usuario.

## Entradas

- Nome ou descricao da mudanca.
- Opcional: caminho de uma feature flat ou nested ja existente.
- Opcional: repositorios, arquivos ou comportamento esperado informados pelo usuario.
- Opcional: pedido para validar com o gate `planning-ready`.

## Fluxo

1. Resolva o destino e explore o contexto.
   - Para path explicito, aceite somente `tasks/<feature>/` ou `tasks/<initiative>/features/<feature>/`.
   - Para ID qualificado `initiative/feature`, use o diretorio nested correspondente.
   - Para nome simples, procure nos dois layouts e elimine ambiguidades antes de escrever.
   - Leia `flow.config.yaml`, os documentos da feature e, em nested, os Markdown diretamente no diretorio da iniciativa.
   - Leia apenas os contextos opcionais configurados que forem aplicaveis; a ausencia de configuracao adicional e valida.
   - Explore codigo, testes e composicao suficientes para delimitar o footprint e registrar evidencias reais.

2. Classifique a demanda.
   - Liste o resultado esperado, limites, repositorios afetados e sinais de escalacao encontrados.
   - Se qualquer sinal de escalacao se aplicar, nao gere artefatos de micro mudanca; encaminhe para `flow-plan` com o motivo.
   - Caso contrario, apresente a classificacao e o footprint preliminar para aprovacao explicita.

3. Gere o conjunto minimo de planejamento.
   - Leia `references/micro-change-artifacts.md` e siga os contratos de identificadores e tabelas.
   - Crie uma capacidade `CAP-###` verificavel no PRD compacto.
   - Registre evidencias `EVD-###` e buscas de ausencia `ABS-###` reais no baseline compacto; nunca invente resultado de exploracao.
   - Defina componentes `CMP-###`, Deltas Tecnicos e o footprint nominal da TechSpec compacta.
   - Crie pelo menos uma task por repositorio afetado. Cada task referencia suas `capabilities`, `components` e somente o subconjunto autorizado do footprint.
   - A uniao nominal do footprint das tasks deve ser exatamente igual ao footprint da TechSpec, sem itens ausentes, extras ou duplicados sem justificativa.

4. Preserve canonicos durante a revisao.
   - Antes da aprovacao, trabalhe na conversa ou em `_prd.draft.md`, `_baseline.draft.md` e `_techspec.draft.md`.
   - Um canonico existente continua sendo a ultima versao aprovada; um draft coexistente e revisao pendente.
   - Depois da aprovacao explicita do conjunto atual, escreva cada canonico, releia e compare seu conteudo e remova somente o draft correspondente cuja promocao foi confirmada.
   - Falha de escrita, releitura, comparacao ou remocao mantem a fase incompleta e preserva os drafts ainda existentes.

5. Valide antes de concluir.
   - Use `flow-validate-tasks` no diretorio resolvido.
   - Confira unicidade e rastreabilidade de `CAP-###`, `EVD-###`, `ABS-###` e `CMP-###`.
   - Confira a equivalencia nominal entre o footprint da TechSpec e a uniao das tasks.
   - Quando o usuario tiver solicitado rigor semantico, rode tambem `flow-sdd verify --gate planning-ready` para a feature.
   - Nao implemente codigo nesta skill. Recomende `flow-run` ou `flow-run-task` depois de um plano valido.

## Resultado

Reporte a classificacao, o diretorio resolvido, os artefatos criados, as tasks por repositorio, a validacao executada e o proximo passo. Se houver escalacao, reporte somente o motivo e a entrada recomendada para `flow-plan`.
