# Template de Arquivo de Tarefa

Use esta estrutura para toda tarefa individual. O arquivo deve começar com YAML frontmatter parseável.

```markdown
---
id: task_01
status: pending
title: [Título da tarefa]
type: [frontend, backend, docs, test, infra, refactor, chore ou bugfix]
complexity: [low, medium, high, critical]
# Metadados opcionais: remova cada campo sem evidência no path, nos documentos ou na entrada do usuário.
initiative: [nome da iniciativa quando a feature for nested]
feature: [nome da feature quando aplicável]
workstream: [fluxo de trabalho conforme convenção local]
owner_team: [owner ou equipe conforme convenção local]
external_issue: [URL ou identificador externo opcional]
design_refs:
  - [URL HTTP(S) ou path relativo seguro dentro do workspace]
project: [nome-do-projeto quando aplicável]
repository: [../repositorio ou URL quando aplicável]
area: [frontend, backend, worker, database, api, infra ou equivalente]
dependencies:
  - task_01
  - task_02
capabilities: [CAP-001]
components: [CMP-001]
# Somente para item repetido em mais de uma task; remova quando não se aplicar.
footprint_justifications:
  "CMP-001|file|modify|src/shared.ext": "[motivo concreto do compartilhamento]"
---

# Tarefa N: [Título]

## Visão Geral
[2 a 3 frases: o que a tarefa entrega e por que importa no projeto.]

<critical>
- LEIA SEMPRE o PRD e a TechSpec antes de começar
- REFERENCIE A TECHSPEC para detalhes de implementação; não duplique aqui
- FOQUE NO "O QUE"; descreva o que precisa ser feito, não como
- MINIMIZE CÓDIGO; mostre código só para ilustrar estrutura atual ou problemas
- TESTES OBRIGATÓRIOS; toda tarefa deve incluir testes nos entregáveis
</critical>

<requirements>
- [Requisito 1: requisito técnico específico]
- [Requisito 2]
- [Requisito 3]
</requirements>

## Contexto Operacional
- Projeto responsável: [nome-do-projeto ou "default" em single-project]
- Repositório: [caminho relativo, absoluto ou URL]
- Área técnica: [frontend/backend/api/worker/database/etc.]

## Subtarefas
- [ ] N.1 [Descrição da subtarefa: O QUE realizar]
- [ ] N.2 [Descrição da subtarefa]
- [ ] N.3 [Descrição da subtarefa]

## Detalhes de Implementação
[Caminhos de arquivos a criar ou modificar, pontos de integração e dependências.
Referencie a seção de implementação da TechSpec para padrões e interfaces.]

### Arquivos Relevantes
- `caminho/para/arquivo`: [motivo breve]

### Arquivos Dependentes
- `caminho/para/dependencia`: [por que será afetado]

### ADRs Relacionados
- [ADR-NNN: Título](../adrs/adr-NNN.md): relevância para esta tarefa

### Rastreabilidade de Planejamento
- Capacidades: `CAP-001`
- Componentes: `CMP-001`

### Footprint Autorizado

| Componente | Categoria | Ação | Identificador nominal |
|---|---|---|---|
| CMP-001 | file | modify | src/caminho.ext |
| CMP-001 | abstraction | create | src/caminho.ext#NomeDaAbstracao |
| CMP-001 | composition | modify | src/composicao.ext#registro |

## Entregáveis
- [Saída concreta 1]
- [Saída concreta 2]
- Testes unitários com cobertura adequada ao risco **(OBRIGATÓRIO)**
- Testes de integração para [funcionalidade] **(OBRIGATÓRIO quando houver integração)**

## Testes
- Testes unitários:
  - [ ] [Caso 1: caminho feliz]
  - [ ] [Caso 2: caminho de erro]
  - [ ] [Bordas e limites]
- Testes de integração:
  - [ ] [Fluxo de ponta a ponta]
- Validação operacional:
  - [ ] [Logs, métricas, eventos, rollback ou verificação pós-deploy quando aplicável]
- Todos os testes planejados devem passar

## Critérios de Sucesso
- Todos os testes aplicáveis passando
- Tracking da tarefa atualizado
- [Resultado mensurável 1]
- [Resultado mensurável 2]
```

## Diretrizes

- `initiative`, `feature`, `workstream`, `owner_team`, `external_issue` e `design_refs` são opcionais; omita individualmente qualquer campo sem evidência.
- Quando presentes, `initiative` e `feature` devem corresponder ao diretório resolvido. `external_issue` não exige fornecedor e `design_refs` aceita apenas URLs HTTP(S) ou paths relativos seguros dentro do workspace.
- Em `workspace.mode: single`, `project`, `repository` e `area` são opcionais.
- Em `workspace.mode: multi-project`, tarefas executáveis devem informar `project`; `repository` e `area` são fortemente recomendados.
- `capabilities`, `components` e a seção `Footprint Autorizado` são opcionais no fluxo básico. Quando a TechSpec declarar `CAP-###`, `CMP-###` e footprint nominal ou quando o gate `planning-ready` for usado, eles passam a ser obrigatórios e devem conter somente referências conhecidas.
- A task recebe apenas seu subconjunto autorizado. A união das tuplas `Componente, Categoria, Ação, Identificador nominal` de todas as tasks deve ser exatamente igual ao footprint da TechSpec.
- Arquivos de teste também são itens `file` e devem aparecer no footprint quando forem criados, alterados ou removidos.
- Cada tarefa deve ser implementável de forma independente quando dependências estiverem concluídas.
- Toda tarefa deve incluir seção de Testes e itens de teste em Entregáveis.
- Nunca crie tarefas separadas apenas para teste.
- Subtarefas descrevem O QUE, não COMO.
- Evite código; referencie a TechSpec para padrões.
