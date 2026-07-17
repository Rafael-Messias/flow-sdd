# Esquema de Frontmatter de Tarefa

Metadados de tarefa são lidos diretamente do YAML frontmatter do arquivo `task_*.md`.

## Campos Obrigatórios

- `id`: identificador da tarefa, por exemplo `task_01` ou `task_001`.
- `status`: estado do ciclo de vida.
- `title`: título legível. Deve corresponder ao primeiro H1 do corpo.
- `type`: tipo permitido. Use somente um dos tipos default: `frontend`, `backend`, `docs`, `test`, `infra`, `refactor`, `chore`, `bugfix`.
- `complexity`: deve ser `low`, `medium`, `high` ou `critical`.
- `dependencies`: lista YAML de tarefas que precisam ser concluídas antes. Use `[]` quando não houver dependências.

## Campos Condicionais

- `project`: opcional em single-project; obrigatório para tarefas executáveis em multi-project.
- `repository`: opcional, porém recomendado em multi-project.
- `area`: opcional, porém recomendado em multi-project para indicar fronteira técnica.

## Metadados Opcionais

Os seis campos abaixo são aditivos e sempre opcionais. A ausência de qualquer um deles é válida:

- `initiative`: string não vazia. Em feature nested, quando presente, deve corresponder ao diretório `tasks/<initiative>/`.
- `feature`: string não vazia. Quando presente, deve corresponder ao nome do diretório resolvido da feature.
- `workstream`: string não vazia, sem enum global obrigatório.
- `owner_team`: string não vazia, sem impor estrutura organizacional ou lista global de times.
- `external_issue`: string não vazia; pode ser URL ou identificador aceito pela convenção local, sem exigir fornecedor ou consulta de rede.
- `design_refs`: lista YAML de strings não vazias. Cada item pode ser uma URL HTTP(S) ou um path relativo seguro dentro do workspace, sem formato ligado a ferramenta específica.

Valide somente campos presentes. URLs HTTP(S) em `design_refs` não exigem verificação de existência; paths locais devem ser relativos, permanecer dentro do workspace e existir. Não gere placeholders para campos sem evidência.

## Status

- `pending`: não iniciada.
- `in_progress`: em execução.
- `completed`: concluída e verificada.
- `blocked`: bloqueada explicitamente.
- `done`: tratado como concluída.
- `finished`: tratado como concluída.

## Nomes de Arquivo

Arquivos de tarefa devem seguir `task_\d+\.md` com zero à esquerda:

- `task_01.md`
- `task_02.md`
- `task_10.md`
- `task_099.md`

O prefixo `_` é reservado para metadocumentos:

- `_prd.md`: Documento de Requisitos de Produto
- `_techspec.md`: Especificação Técnica
- `_tasks.md`: lista mestre
- `_impact-map.md`: mapa de projetos impactados
- `_contracts.md`: contratos entre serviços
- `_release-plan.md`: ordem e estratégia de liberação
- `_rollback-plan.md`: estratégia de reversão e mitigação

## Compatibilidade

- O workflow lê arquivos que batem com `^task_\d+\.md$`.
- Em `workspace.mode: single`, tasks sem `project` são tratadas como pertencentes ao projeto implícito `default`.
- Em `workspace.mode: multi-project`, o valor de `project` deve existir em `projects` dentro de `flow.config.yaml`.
- O arquivo deve começar com YAML frontmatter.
