---
name: flow-tasks
description: Decompõe PRDs e TechSpecs em tarefas executáveis, distribuindo rastreabilidade e footprint nominal quando presentes. Use quando houver PRD ou TechSpec e for necessario gerar ou revisar tarefas. Nao use para criar PRD, criar TechSpec ou implementar codigo.
argument-hint: "[nome-da-funcionalidade] [arquivo-prd]"
---

# Criar Tarefas

Decomponha requisitos em tarefas acionáveis e informadas pelo código.

## Entradas

- Nome simples da funcionalidade, ID qualificado `initiative/feature` ou caminho explícito do diretório da feature.
- Pelo menos `_prd.md` ou `_techspec.md` nesse diretório.
- Opcional: `_baseline.md` e pedido de validação `planning-ready`.

## Resolução da Feature

1. Se a entrada for caminho explícito, aceite somente `tasks/<feature>/` ou `tasks/<initiative>/features/<feature>/` e fixe o diretório resolvido.
2. Se for ID qualificado `initiative/feature`, resolva `tasks/<initiative>/features/<feature>/`.
3. Se for nome simples, procure nos layouts flat e nested. Se houver mais de um resultado, liste os IDs qualificados e peça ID ou path; não escolha silenciosamente.
4. Para nested, leia todos os arquivos Markdown diretamente em `tasks/<initiative>/` antes do PRD, TechSpec e ADRs da feature.
5. Gere `_tasks.md`, `task_NN.md` e artefatos auxiliares somente no diretório resolvido. Nunca grave no pai nem em um flat homônimo.

## Fluxo

1. Defina o modo de workspace.
   - Leia `flow.config.yaml` quando existir.
   - Se `workspace.mode` não existir, assuma `single`.
   - Se `workspace.mode: multi-project`, carregue também `projects`.

2. Defina os tipos de tarefa.
   - Use somente os tipos default permitidos: `frontend`, `backend`, `docs`, `test`, `infra`, `refactor`, `chore`, `bugfix`.

3. Carregue contexto.
   - Aplique a resolução acima e registre o diretório resolvido, o nome da feature e a iniciativa, quando houver.
   - Leia `_prd.md`, `_baseline.md` e `_techspec.md` do diretório resolvido quando existirem.
   - Se `_prd.draft.md`, `_baseline.draft.md` ou `_techspec.draft.md` existir, trate a fase correspondente como pendente e não gere tasks a partir do draft.
   - Leia ADRs em `<diretório-resolvido>/adrs/`.
   - Em nested, use os Markdown do pai como contexto de objetivos, restrições, roadmap e design compartilhado sem duplicá-los nas tarefas.
   - Se `_techspec.md` estiver ausente, avise que as tarefas serão mais altas, derive tarefas do PRD e explicite lacunas de implementação em vez de inventar detalhes.
   - Se ambos estiverem ausentes, pare e peça que o usuário crie pelo menos um.
   - Explore o código para arquivos a criar/alterar, padrões de teste e convenções.
   - Em multi-project, mapeie quais tarefas pertencem a cada projeto configurado.

4. Quebre em tarefas.
   - Decomponha a TechSpec em tarefas granulares e independentes.
   - Cada tarefa deve ser implementável quando suas dependências declaradas estiverem concluídas.
   - Não permita dependências circulares.
   - Cada tarefa precisa de `id`, `title`, tipo default, complexidade e dependências.
   - Dependências em `dependencies` podem apontar somente para tasks do mesmo diretório resolvido; dependências entre features pertencem ao roadmap da iniciativa.
   - Os campos `initiative`, `feature`, `workstream`, `owner_team`, `external_issue` e `design_refs` são opcionais. Inclua cada um somente quando houver evidência no path, nos documentos lidos ou na entrada do usuário; nunca use placeholders para forçar preenchimento.
   - Quando presentes, `initiative` e `feature` devem corresponder ao path resolvido; em layout flat, não invente `initiative`.
   - `workstream` e `owner_team` são strings livres da convenção local, sem enum ou estrutura organizacional global.
   - `external_issue` pode ser URL ou identificador externo aceito localmente, sem exigir fornecedor nem consulta de rede.
   - `design_refs` deve ser uma lista de URLs HTTP(S) ou paths relativos seguros dentro do workspace; não inclua referência sem evidência.
   - Em multi-project:
     - toda tarefa executável deve ter `project`;
     - o valor de `project` deve existir em `flow.config.yaml`;
     - inclua `repository` quando a task atuar fora do repositório principal;
     - inclua `area` para explicitar a fronteira técnica.
   - Complexidade:
     - `low`: alteração em um arquivo, sem novas interfaces, lógica simples.
     - `medium`: 2 a 4 arquivos, interface/struct nova ou integração limitada.
     - `high`: 5+ arquivos, subsistema novo, refatoração relevante ou concorrência.
     - `critical`: mudança transversal, alto risco e coordenação ampla.
   - Inclua referência a ADRs relacionados.
   - Quando o PRD/TechSpec usar rastreabilidade semântica, associe cada task a `capabilities` (`CAP-###`) e `components` (`CMP-###`) conhecidos.
   - Distribua a cada task somente linhas completas da tabela `Footprint Arquitetural Nominal`, preservando exatamente componente, categoria, ação e identificador nominal.
   - A união das tasks deve ser exatamente igual ao footprint da TechSpec. Não omita nem acrescente itens; evite duplicatas, inclusive entre repositórios.
   - Se a exploração revelar arquivo, abstração, ponto de composição ou componente não previsto, retorne à TechSpec em vez de ampliar a task silenciosamente.
   - Embuta requisitos de teste em toda tarefa; não crie tarefas só para testes.
   - Item nominal compartilhado exige `footprint_justifications` em todas as tasks envolvidas, mapeando a tupla exata `CMP|categoria|ação|item` para um motivo não vazio; não gere esse campo para itens exclusivos.
   - Use `references/task-template.md` e `references/task-context-schema.md`.

5. Gere artefatos auxiliares quando aplicável.
   - Em multi-project com mais de um projeto impactado, crie `_impact-map.md` no diretório resolvido.
   - Se houver integração entre APIs, jobs ou serviços, crie `_contracts.md`.
   - Se a entrega exigir coordenação operacional entre projetos, crie `_release-plan.md`.
   - Se houver banco, migração ou integração crítica, crie `_rollback-plan.md`.
   - Esses arquivos devem refletir o PRD e a TechSpec; não invente sistemas não citados.

6. Apresente a decomposição para aprovação.
   - Mostre título, descrição, complexidade, projeto responsável e dependências.
   - Quando houver footprint nominal, mostre também a cobertura `CAP -> CMP -> task` e confirme a equivalência da união das tasks antes da aprovação.
   - Aguarde feedback.
   - Revise até aprovação explícita.

7. Gere arquivos.
   - Em single-project, escreva `_tasks.md` com esta tabela:
     ```markdown
     # [Nome da Feature] - Lista de Tarefas

     ## Tarefas

     | # | Título | Status | Complexidade | Dependências |
     |---|--------|--------|---------------|--------------|
     | 01 | [Título] | pending | [low/medium/high/critical] | [task_NN, ... ou -] |
     ```
   - Em multi-project, escreva `_tasks.md` com esta tabela:
     ```markdown
     # [Nome da Feature] - Lista de Tarefas

     ## Tarefas

     | ID | Projeto | Título | Status | Complexidade | Dependências |
     |---|---|---|---|---|---|
     | task_001 | [projeto] | [Título] | pending | [low/medium/high/critical] | [task_NNN, ... ou -] |
     ```
   - Escreva `task_01.md`, `task_02.md` etc.
   - Cada arquivo começa com YAML frontmatter contendo `id`, `status`, `title`, `type`, `complexity` e `dependencies`.
   - Em planejamento com rastreabilidade, inclua também as listas `capabilities` e `components` e a tabela corporal `## Footprint Autorizado` no formato do template.
   - Em multi-project, inclua também `project`; `repository` e `area` quando aplicável.
   - Inclua os seis metadados opcionais somente conforme a evidência definida acima; a ausência de qualquer um deles é válida.
   - Use `dependencies: []` quando não houver dependências.
   - Numeração deve ser sequencial e consistente.

8. Enriqueça cada tarefa.
   - Se `## Visão Geral`, `## Entregáveis` e `## Testes` já existirem, pule o arquivo.
   - Mapeie requisitos do PRD e orientação da TechSpec.
   - Explore arquivos relevantes, dependentes, pontos de integração e regras do projeto.
   - Preencha todas as seções do template. Omitir seção obrigatória é falha.
   - Reavalie complexidade após exploração e atualize se necessário.
   - Se uma tarefa falhar no enriquecimento, continue e reporte tudo ao final.

9. Valide.
   - Use a skill `flow-validate-tasks` para validar o diretório resolvido.
   - Se a validação falhar, corrija os problemas reportados e invoque `flow-validate-tasks` novamente.
   - Não conclua até a skill reportar `PASS`.
   - Se o usuário tiver solicitado o gate semântico, rode também `flow-sdd verify --project <workspace> --feature <id-ou-path> --gate planning-ready` e corrija o planejamento, não apenas a formatação.

## Anti-Padrões

- Mega-tarefas: mais de 7 arquivos ou 7 subtarefas exige divisão.
- Duplicar TechSpec: referencie seções em vez de copiar interfaces ou diagramas.
- Expandir footprint na task: toda tupla autorizada deve vir da TechSpec.
- Testes vagos: cada caso deve citar entrada, condição ou comportamento verificável.
- Em multi-project, omitir `project` em tarefa executável é falha.

## Tratamento de Erros

- Se `_prd.md` e `_techspec.md` faltarem, pare.
- Se o usuário rejeitar a decomposição, incorpore o feedback.
- Se a exploração revelar fronteiras incompatíveis com a TechSpec, peça decisão.
- Se a cobertura CAP/CMP ou o footprint não fechar nominalmente, retorne ao PRD, baseline, TechSpec ou decomposição responsável; não invente referências para obter `PASS`.
- Se o diretório alvo não existir, crie.
- Se uma tarefa já estiver totalmente enriquecida, pule.
- Se `workspace.mode: multi-project` estiver ativo e a tarefa apontar para projeto inexistente, corrija antes de concluir.

Todo texto gerado por esta skill deve seguir a prioridade: idioma pedido pelo usuário, depois idioma padrão do projeto, depois `pt-BR`, exceto valores técnicos parseáveis.
