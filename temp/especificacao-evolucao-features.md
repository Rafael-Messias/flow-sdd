# Guia de migração do core do `flow-sdd`

> Status: aprovado. Guia final para port do core genérico ao upstream público.
>
> Baseline: branch `main`, commit `297179f5687fdbe9d5658962ddd2740c359daa9`, pacote `flow-sdd` `0.2.2`.
>
> Fonte de referência do estado desejado: `C:\projetos\packages\flow-sdd`.
>
> Versão pública proposta: `0.3.0`.

Este guia descreve como portar para o projeto público `Rafael-Messias/flow-sdd`
somente as capacidades genéricas de core observadas na fonte local. A fonte
local é evidência de comportamento desejado, não um patch para copiar
literalmente: identidade de pacote, exemplos, fixtures, integrações externas e
dependências documentais específicas de uma organização devem ser
generalizados ou descartados.

## Sumário

1. [Objetivo, audiência e baseline](#sec-1)
2. [Estado atual e estado desejado](#sec-2)
3. [Compatibilidade e não objetivos](#sec-3)
4. [Arquitetura e fluxo](#sec-4)
5. [Matriz de arquivos](#sec-5)
6. [Hierarquia initiative-feature](#sec-6)
7. [CLI, `--initiative` e JSON](#sec-7)
8. [Metadados, `validateCodePaths` e referências](#sec-8)
9. [`flow-initiative` genérica e demais skills](#sec-9)
10. [Lifecycle de drafts](#sec-10)
11. [Testes e fixtures](#sec-11)
12. [Documentação](#sec-12)
13. [Ordem de implementação e dependências](#sec-13)
14. [Rollout e versionamento](#sec-14)
15. [Rollback](#sec-15)
16. [Checklist de validação e publicação](#sec-16)
17. [Apêndice: contratos, YAML, CLI e inventário](#sec-17)

<a id="sec-1"></a>

## 1. Objetivo, audiência e baseline

### 1.1 Objetivo

Entregar ao mantenedor do projeto público um roteiro implementável para:

- adicionar um nível opcional de iniciativa acima de features;
- manter o layout flat como contrato suportado, sem migração obrigatória;
- permitir descoberta, filtro e seleção inequívoca de features aninhadas;
- expor a hierarquia pela CLI e pelo JSON sem remover campos existentes;
- aceitar metadados genéricos e integrações externas opcionais;
- tornar a validação de referências de código configurável e segura;
- distribuir uma skill `flow-initiative` sem dependências organizacionais;
- formalizar o ciclo de vida de drafts de PRD e TechSpec;
- ampliar testes e documentação antes da publicação.

Este documento é um guia de implementação do pacote. Ele não é um guia para
migrar os artefatos de um consumidor específico.

### 1.2 Audiência

O leitor esperado é o mantenedor de `Rafael-Messias/flow-sdd`, com acesso de
escrita ao repositório, ao workflow de release e ao pacote público no npm.

### 1.3 Baseline verificável

Use como base exata:

```text
branch: main
commit: 297179f5687fdbe9d5658962ddd2740c359daa9
package: flow-sdd
version: 0.2.2
runtime: Node.js >= 20
```

Antes de implementar:

```bash
git fetch origin
git switch -c feat/initiative-hierarchy-core 297179f5687fdbe9d5658962ddd2740c359daa9
npm ci
npm run build
npm run lint
npm run test
npm pack --dry-run
```

Critério de entrada: os quatro scripts e o dry-run do pacote passam no commit
baseline. Se algum falhar, registre a falha como problema de baseline e não a
atribua ao port.

### 1.4 Fontes e precedência

Quando houver divergência, aplique esta precedência:

1. política de compatibilidade confirmada neste guia;
2. contratos públicos observáveis no commit baseline;
3. comportamento genérico útil da fonte local;
4. texto ou fixture local, somente depois de generalização.

Preserve no repositório público:

- o nome npm `flow-sdd`;
- o repositório `Rafael-Messias/flow-sdd`;
- `docs/`, `RELEASING.md`, workflow de release, licença e histórico existentes;
- os comandos, opções, configuração e campos JSON já públicos.

Não substitua a raiz pública pelo conteúdo de
`C:\projetos\packages\flow-sdd`; esse diretório não contém todos os arquivos
editoriais e de release do upstream.

<a id="sec-2"></a>

## 2. Estado atual e estado desejado

### 2.1 Estado atual em `0.2.2`

O baseline:

- descobre features em `tasks/<feature>/`;
- usa `name` como identidade visível da feature;
- aceita `--feature <name>` nos comandos de introspecção;
- possui modos single-project e multi-project;
- valida artefatos, tarefas, dependências, reviews e referências;
- distribui 14 skills canônicas, sem `flow-initiative`;
- publica PRD e TechSpec canônicos após aprovação, mas não formaliza de modo
  uniforme a preservação e promoção de arquivos `*.draft.md`;
- documenta somente o layout flat no README e nos guias públicos.

### 2.2 Estado desejado

O release deve acrescentar:

```text
tasks/
  <flat-feature>/
    _prd.md
    ...

  <initiative>/
    _initiative_prd.md
    _roadmap.md
    _design.md
    features/
      <feature>/
        _prd.md
        _techspec.md
        _tasks.md
        task_01.md
        ...
```

Os dois layouts coexistem. O pacote:

- descobre ambos na mesma execução;
- usa `initiative/feature` como ID qualificado somente para features aninhadas;
- preserva `name` como nome simples da feature;
- rejeita nome simples ambíguo e apresenta os IDs qualificados possíveis;
- aceita `--initiative <name>` como filtro aditivo;
- inclui campos hierárquicos adicionais no JSON;
- lê documentos Markdown do pai como contexto da feature aninhada;
- valida metadados opcionais quando presentes;
- permite optar por validação de caminhos reais de código;
- instala `flow-initiative` nos perfis `strict` e `workspace`;
- mantém drafts enquanto a aprovação estiver pendente, pausada ou rejeitada.

### 2.3 Deltas locais que não devem ser copiados literalmente

O port deve corrigir estes gaps observados na fonte local:

1. **Identidade do pacote:** preservar `flow-sdd` e publicar `0.3.0`; não copiar
   nome escopado ou versão privada/pré-release da fonte.
2. **Dependência documental:** `flow-initiative` não pode exigir um caminho
   documental fixo; orientação adicional deve ser opcional e configurável.
3. **Integrações externas:** tracker de trabalho e ferramenta de design são
   opcionais. `external_issue` e `design_refs` não podem exigir provedores
   específicos.
4. **Templates:** os templates locais de iniciativa tornam tracker, papéis e
   handoff específicos obrigatórios. O core público deve torná-los opcionais.
5. **Schema de task:** `task-context-schema.md` local ainda não documenta
   `initiative`, `feature`, `workstream`, `owner_team`, `external_issue` e
   `design_refs`.
6. **Template de task:** `task-template.md` local ainda não mostra esses campos.
7. **README:** a cópia local ainda não explica layout aninhado, IDs
   qualificados, `--initiative`, ambiguidade, `validateCodePaths`, metadados ou
   lifecycle de drafts.
8. **Compatibilidade do verifier:** a fonte local ativa
   `validateCodePaths` por padrão. Isso pode transformar um `verify` que passava
   em `0.2.2` em falha; o port público deve manter o default efetivo desativado.
9. **Segurança do seletor:** a resolução local de caminho direto usa
   `path.resolve` sem limitar o alvo a `tasks/`; o port deve bloquear traversal,
   caminhos externos e escapes por symlink.
10. **Fixtures:** os testes locais contêm nomes de sistemas e repositórios
    particulares. Substituí-los por fixtures neutras.
11. **Cobertura:** a fonte local não demonstra a matriz completa de
    `--initiative` nos seis comandos, compatibilidade de todas as formas JSON,
    nem todos os ataques de path.
12. **Arquivos upstream:** a fonte local não contém `docs/`,
    `RELEASING.md`, `.github/workflows/flow-sdd-release.yml` ou
    `package-lock.json` na mesma forma da raiz pública. Esses arquivos devem ser
    preservados e atualizados seletivamente.

<a id="sec-3"></a>

## 3. Compatibilidade e não objetivos

### 3.1 Invariantes de retrocompatibilidade

O release só é aceitável se:

- `tasks/<feature>/` continuar sendo descoberto sem configuração nova;
- comandos antigos continuarem aceitando as mesmas opções;
- `--feature <simple-name>` continuar funcionando quando o nome for único;
- `flow.config.yaml` antigo continuar parseável;
- ausência de `workspace.validateCodePaths` preservar o comportamento de
  `0.2.2`;
- tasks sem os novos metadados continuarem válidas;
- campos JSON existentes mantiverem nome, tipo e semântica;
- exit codes dos cenários antigos permanecerem iguais;
- perfis e aliases existentes continuarem instalando o mesmo conjunto anterior,
  acrescido de `flow-initiative` somente onde documentado;
- nenhum consumidor seja obrigado a mover ou reescrever artefatos;
- `update` não migre diretórios de usuário.

### 3.2 Mudanças aditivas permitidas

São aditivas:

- novo layout aninhado;
- nova skill canônica;
- nova opção `--initiative`;
- novos campos JSON `id`, `qualifiedId`, `initiative` e `parentDocuments`;
- novos metadados YAML opcionais;
- nova configuração booleana opcional;
- novas mensagens humanas para contexto de iniciativa;
- nova detecção de ambiguidade quando mais de uma feature aninhada compartilha
  o mesmo nome simples.

A rejeição de um nome simples ambíguo não quebra um contrato determinístico
anterior: em `0.2.2`, essas features aninhadas não eram descobertas. Ainda
assim, a mensagem deve indicar exatamente como desambiguar.

### 3.3 Não objetivos

Este port não deve:

- mover features flat para o layout aninhado;
- adicionar comando de migração de arquivos;
- impor uma metodologia organizacional, papéis ou gates próprios;
- exigir tracker externo, ferramenta de design ou preparação organizacional;
- adicionar integração de API com ferramentas externas;
- sincronizar status entre sistemas;
- alterar o formato de `_tasks.md` já aceito;
- permitir dependências de task entre features;
- alterar o significado de `project`;
- adicionar nova dependência npm;
- refatorar o parser inteiro ou criar framework de schema;
- alterar o workflow de publicação sem necessidade comprovada;
- remover ou substituir a documentação upstream existente.

### 3.4 Gate objetivo de compatibilidade

Antes de qualquer feature nova, congele testes de caracterização de `0.2.2`.
Para cada fixture flat, capture:

- exit code;
- `mode`;
- `feature.name`;
- `phase`;
- `nextStep`;
- blockers, warnings e contagens;
- campos de workspace e project;
- payloads dos seis comandos em `--json`.

Depois do port, todos esses valores devem permanecer iguais. Campos novos podem
aparecer, mas nenhum campo antigo pode desaparecer ou mudar de tipo.

<a id="sec-4"></a>

## 4. Arquitetura e fluxo

### 4.1 Fluxo de runtime

```text
argv
  -> src/cli.mjs
  -> comando em src/commands/*.mjs
  -> loadProjectConfig / normalizeProjectConfig
  -> collectWorkflowStatus
       -> resolveWorkspace
       -> discoverWorkflowRoots
       -> discover flat + nested features
       -> resolveFeature
       -> inspect tasks, reviews, validation and parent docs
       -> derive phase, blockers, warnings and next step
  -> command-specific payload
  -> human output or additive JSON

verify
  -> collectWorkflowVerification
  -> collectWorkflowStatus
  -> verify each selected feature
  -> optional code-path existence checks
```

### 4.2 Responsabilidades

- `src/cli.mjs`: parsear `--initiative` como opção com valor e documentá-la no
  help.
- `src/lib/config.mjs`: preservar a configuração opcional e não ativá-la quando
  ausente.
- `src/lib/workspace.mjs`: expor o default efetivo e as raízes de projeto
  autorizadas.
- `src/lib/workflow-status.mjs`: concentrar descoberta, resolução, identidade,
  parent context, metadados e análise da feature.
- `src/lib/workflow-verify.mjs`: aplicar validação de referências sem acessar
  caminhos fora das raízes permitidas.
- `src/commands/*.mjs`: propagar filtros e serializar os campos novos sem
  remover os antigos.
- `src/lib/manifest.mjs`: registrar a nova skill e perfis.
- `skills-src/`: ensinar resolução nested+flat e ciclo de aprovação.
- `scripts/test.mjs`: caracterizar contratos legados e capacidades novas.

### 4.3 Fluxo de planejamento

```text
demanda ampla
  -> flow-initiative
  -> _initiative_prd.md + _roadmap.md + _design.md
  -> seleção de uma feature
  -> flow-plan initiative/feature
  -> PRD -> TechSpec -> Tasks
  -> execução -> review -> fix -> validação
```

`flow-initiative` coordena contexto pai. Cada feature mantém seu fluxo completo
e seus artefatos no próprio diretório. Documentos do pai são fonte de contexto,
não substitutos de PRD ou TechSpec da feature.

### 4.4 Restrições arquiteturais

- Manter o código em módulos existentes; não criar camada de persistência.
- Fazer uma única varredura de `tasks/` por comando.
- Não seguir diretórios recursivamente além de
  `tasks/<initiative>/features/<feature>/`.
- Não tratar o diretório de iniciativa como feature, salvo se ele contiver
  artefatos flat reais; isso preserva layouts mistos.
- Ordenar por fase e depois por `qualifiedId`, para resultado determinístico.
- Não ler conteúdo externo ao workspace só porque o usuário forneceu um path.

<a id="sec-5"></a>

## 5. Matriz de arquivos

### 5.1 Raiz e publicação

- `package.json` — **alterar**
  - manter `"name": "flow-sdd"`;
  - definir `"version": "0.3.0"` somente na fase de release;
  - corrigir `repository`, `homepage` e `bugs` para
    `Rafael-Messias/flow-sdd`;
  - manter dependências e `files` existentes.
- `package-lock.json` — **alterar mecanicamente**
  - atualizar nome/versão de raiz com `npm install --package-lock-only`;
  - não alterar a versão de `yaml` sem uma demanda separada.
- `README.md` — **alterar**
  - documentar iniciativa, layout dual, CLI, JSON, metadados, configuração e
    drafts.
- `docs/ONBOARDING.md` — **alterar**
  - explicar quando usar `flow-initiative`, `flow-plan` e layout flat.
- `docs/TROUBLESHOOTING.md` — **alterar**
  - adicionar ambiguidade, path validation e recuperação de drafts.
- `docs/landing-page-flow-sdd.html` — **alterar somente o conteúdo funcional**
  - incluir `Initiative` na cadeia e preservar layout, estilos e conteúdo não
    relacionado.
- `RELEASING.md` — **preservar**
  - confirmar que seus comandos ainda correspondem ao pipeline; não substituir
    pelo conteúdo da fonte local.
- `.github/workflows/flow-sdd-release.yml` — **preservar**
  - a pipeline existente já executa `npm ci`, build, lint, test e pack.
- `LICENSE`, `.gitignore`, `bin/flow-sdd.js` — **preservar**
  - nenhuma mudança é necessária para esta capacidade.

### 5.2 Core da CLI

- `src/cli.mjs` — **alterar**
  - acrescentar `--initiative <name>` ao help de `status`, `next`, `verify`,
    `impact`, `projects` e `contracts`;
  - manter parser e opções anteriores.
- `src/lib/manifest.mjs` — **alterar**
  - registrar `flow-initiative` sem alias;
  - incluí-la em `strict` e `workspace`;
  - manter `quick` inalterado.
- `src/lib/config.mjs` — **alterar**
  - aceitar `workspace.validateCodePaths` somente quando booleano;
  - manter a chave ausente quando não configurada;
  - não rejeitar configurações antigas.
- `src/lib/workspace.mjs` — **alterar**
  - expor `validateCodePaths` com default efetivo `false`;
  - preservar resolução single/multi-project.
- `src/lib/workflow-status.mjs` — **alterar**
  - descobrir layouts flat e nested;
  - calcular `name`, `initiative`, `id` e `qualifiedId`;
  - resolver path, ID qualificado e nome simples;
  - detectar ambiguidade;
  - descobrir documentos pai;
  - parsear e validar metadados opcionais;
  - extrair referências de arquivo conservadoramente;
  - manter dependências locais à feature;
  - aplicar guardrails de path.
- `src/lib/workflow-verify.mjs` — **alterar**
  - receber o default efetivo;
  - validar referências somente quando habilitado;
  - sempre limitar resolução às raízes autorizadas;
  - validar `design_refs` locais sem aceitar traversal.

### 5.3 Comandos

Todos os arquivos abaixo devem propagar `options.initiative` para
`collectWorkflowStatus` e preservar campos JSON existentes:

- `src/commands/status.mjs` — mostrar ID qualificado e contexto pai.
- `src/commands/next.mjs` — usar ID qualificado em recomendações e opções.
- `src/commands/verify.mjs` — filtrar e serializar iniciativa.
- `src/commands/impact.mjs` — identificar a feature pelo ID qualificado.
- `src/commands/projects.mjs` — filtrar uma iniciativa e listar suas features.
- `src/commands/contracts.mjs` — identificar a feature pelo ID qualificado.

Não alterar `list`, `init`, `update` ou `doctor` além do efeito indireto do
manifest/config.

### 5.4 Nova skill

Adicionar:

- `skills-src/flow-initiative/SKILL.md`;
- `skills-src/flow-initiative/references/initiative-prd-template.md`;
- `skills-src/flow-initiative/references/roadmap-template.md`;
- `skills-src/flow-initiative/references/design-template.md`.

Não adicionar arquivo de integração com provedor se ele não for consumido pelo
build atual.

### 5.5 Skills existentes

Alterar estas 14 skills para resolver layout flat/nested, aceitar ID qualificado
e ler contexto pai quando aplicável:

- `skills-src/flow-doc-workshop/SKILL.md`;
- `skills-src/flow-explore/SKILL.md`;
- `skills-src/flow-fix-review/SKILL.md`;
- `skills-src/flow-memory/SKILL.md`;
- `skills-src/flow-plan/SKILL.md`;
- `skills-src/flow-prd/SKILL.md`;
- `skills-src/flow-review/SKILL.md`;
- `skills-src/flow-run-task/SKILL.md`;
- `skills-src/flow-run/SKILL.md`;
- `skills-src/flow-tasks/SKILL.md`;
- `skills-src/flow-techspec/SKILL.md`;
- `skills-src/flow-validate-tasks/SKILL.md`;
- `skills-src/flow-validation-plan/SKILL.md`;
- `skills-src/flow-verify/SKILL.md`.

Mudanças adicionais:

- `flow-prd`, `flow-techspec` e `flow-plan` recebem o lifecycle de drafts;
- `flow-tasks` gera metadados hierárquicos opcionais quando houver evidência;
- `flow-validate-tasks` valida os campos quando presentes;
- skills de execução/review/validação gravam sempre no diretório qualificado.

### 5.6 Schemas e templates existentes

- `skills-src/flow-tasks/references/task-context-schema.md` — **alterar**
  - documentar os seis campos novos e sua opcionalidade.
- `skills-src/flow-tasks/references/task-template.md` — **alterar**
  - mostrar os campos novos como opcionais;
  - não usar valores ligados a um fornecedor.

Os demais templates de PRD, TechSpec, review e validação permanecem válidos;
alterá-los somente se houver referência flat que impeça uma feature aninhada.

### 5.7 Testes

- `scripts/test.mjs` — **alterar**
  - manter todos os testes baseline;
  - adicionar caracterização flat, hierarquia, filtros, JSON, metadados, path
    safety, `validateCodePaths`, profiles, sync e drafts;
  - usar somente fixtures neutras.

### 5.8 Arquivos sem mudança esperada

Preservar:

- `src/lib/sync.mjs`: o manifest já faz a nova skill participar da sincronização;
- `src/lib/fs-utils.mjs`: helpers atuais bastam;
- `scripts/build.mjs`: já valida os artefatos principais;
- `scripts/lint.mjs`: já valida integridade do manifest;
- arquivos e referências de skills sem delta funcional.

<a id="sec-6"></a>

## 6. Hierarquia initiative-feature

### 6.1 Layouts aceitos

Flat, contrato legado:

```text
tasks/<feature>/
```

Nested, contrato novo:

```text
tasks/<initiative>/features/<feature>/
```

Uma feature é reconhecida somente se o diretório contiver pelo menos um
artefato conhecido, como `_prd.md`, `_techspec.md`, `_tasks.md`, task, review,
ADR, memória ou artefato de validação.

### 6.2 Identidade

Para feature flat:

```json
{
  "name": "search",
  "id": "search",
  "qualifiedId": "search",
  "initiative": null
}
```

Para feature nested:

```json
{
  "name": "search",
  "id": "catalog/search",
  "qualifiedId": "catalog/search",
  "initiative": "catalog"
}
```

`name` não pode ser removido nem assumir o ID qualificado. Consumidores antigos
podem continuar exibindo ou comparando o nome simples; consumidores novos devem
usar `qualifiedId` como chave estável em um workspace misto.

### 6.3 Descoberta

Algoritmo:

1. listar os diretórios filhos de `tasks/`;
2. para cada filho:
   - se ele parecer uma feature, inspecioná-lo como flat;
   - se contiver `features/`, listar apenas filhos diretos desse diretório;
   - inspecionar como nested cada filho que pareça uma feature;
3. ignorar arquivos e diretórios desconhecidos;
4. ordenar resultados por prioridade de fase e `qualifiedId`.

Pseudodiff essencial:

```diff
 for (const entry of await readdir(tasksRoot)) {
   const candidate = join(tasksRoot, entry.name)
   if (await looksLikeFeatureDirectory(candidate)) {
     features.push(await inspectFeatureDirectory(candidate, flatRoot, ...))
   }
+  const nestedRoot = join(candidate, "features")
+  if (await pathExists(nestedRoot)) {
+    for (const child of await readdir(nestedRoot)) {
+      const nestedFeature = join(nestedRoot, child.name)
+      if (await looksLikeFeatureDirectory(nestedFeature)) {
+        features.push(await inspectFeatureDirectory(nestedFeature, nestedRoot, ...))
+      }
+    }
+  }
 }
```

### 6.4 Resolução de `--feature`

Use esta precedência:

1. **caminho explícito seguro**, relativo a `projectRoot`, dentro de `tasks/`;
2. **ID qualificado**, normalizado de:
   - `initiative/feature`;
   - `tasks/initiative/features/feature`;
   - separadores `\` ou `/`;
3. **nome simples**, somente quando houver exatamente um match.

Casos:

- zero matches: erro `Feature '<value>' was not found under tasks/.`;
- um match: seleciona;
- mais de um match simples: erro com IDs qualificados ordenados;
- `--initiative` combinado: a feature selecionada deve pertencer ao filtro.

Exemplo de ambiguidade:

```text
Feature 'search' is ambiguous. Use a qualified id or path:
catalog/search, support/search.
```

### 6.5 Segurança de path

Não copie o resolvedor local sem hardening. O contrato seguro é:

- permitir caminho relativo ou absoluto somente se o alvo real estiver dentro
  do `realpath(projectRoot/tasks)`;
- rejeitar `..` que saia de `tasks/`;
- rejeitar path em outro drive no Windows;
- rejeitar arquivo quando o alvo precisa ser diretório;
- resolver symlinks com `fs.realpath` antes da comparação;
- comparar com `path.relative`, respeitando regras da plataforma;
- exigir que o alvo corresponda a um layout flat ou nested suportado;
- não usar existência de um path externo como atalho para seleção.

Pseudocódigo:

```js
const tasksRoot = await fs.realpath(path.join(projectRoot, "tasks"));
const candidate = await fs.realpath(path.resolve(projectRoot, input));
if (!isWithin(tasksRoot, candidate)) {
  throw new Error("Feature path must stay inside tasks/.");
}
if (!(await looksLikeFeatureDirectory(candidate))) {
  throw new Error("Feature path does not contain workflow artifacts.");
}
```

Se o path não existir, continue a resolução como ID; não revele se um path
externo existe.

### 6.6 Contexto pai

Para nested:

- `parentDocuments` lista arquivos Markdown diretamente em
  `tasks/<initiative>/`;
- `_initiative_prd.md` recebe `kind: "initiative-prd"`;
- os demais recebem `kind: "initiative-document"`;
- a lista é ordenada por path;
- `initiativePrdPresent` alimenta warning/verificação;
- skills devem ler o PRD pai e documentos relevantes antes do fluxo da feature.

O core não interpreta papéis ou gates no conteúdo desses documentos.

### 6.7 Dependências

`dependencies` em `task_NN.md` continuam resolvidas somente contra tasks da
mesma feature. Uma referência a task de outra feature resulta em dependência
ausente.

Dependências entre features pertencem a `_roadmap.md` da iniciativa e não devem
ser usadas pelo scheduler de tasks neste release.

<a id="sec-7"></a>

## 7. CLI, `--initiative` e JSON

### 7.1 Superfície CLI

Adicionar a opção aos comandos:

```text
flow-sdd status    [--feature <name-or-path>] [--initiative <name>] [--json]
flow-sdd next      [--feature <name-or-path>] [--initiative <name>] [--json]
flow-sdd verify    [--feature <name-or-path>] [--initiative <name>] [--json]
flow-sdd impact    [--feature <name-or-path>] [--initiative <name>] [--json]
flow-sdd projects  [--feature <name-or-path>] [--initiative <name>] [--json]
flow-sdd contracts [--feature <name-or-path>] [--initiative <name>] [--json]
```

Não adicionar `--initiative` a `list`, `init`, `update` ou `doctor`.

### 7.2 Semântica de filtro

- Sem filtros: descobrir flat e nested.
- Apenas `--initiative X`: manter features cujo `initiative === "X"`.
- Apenas `--feature Y`: resolver em todo o conjunto.
- Ambos: resolver a feature e exigir pertencimento a `X`.
- Iniciativa sem features: retornar `mode: "empty"` e exit code `0`, como
  workspace sem features.
- Iniciativa com uma feature: retornar `mode: "feature"`.
- Iniciativa com várias features: retornar `mode: "workspace"`.
- `impact` e `contracts` ainda exigem uma única feature; se o filtro resultar em
  várias, retornar seu modo de erro já existente e orientar `--feature`.

O filtro é por nome do diretório da iniciativa, case-sensitive como os nomes de
feature atuais.

### 7.3 Compatibilidade JSON

Regras:

- nunca renomear `name`;
- não remover propriedades existentes;
- não mudar array para objeto ou vice-versa;
- adicionar campos em todos os payloads que representam uma feature;
- usar `initiative: null` para flat;
- usar `id === qualifiedId`;
- manter `directory` e demais paths no formato atual da plataforma;
- preservar `mode`, `verdict`, `nextStep`, `findings`, `features` e `options`.

Exemplo aditivo:

```diff
 "feature": {
+  "id": "checkout/payments",
+  "qualifiedId": "checkout/payments",
   "name": "payments",
+  "initiative": "checkout",
+  "parentDocuments": [
+    {
+      "kind": "initiative-prd",
+      "path": "<absolute-project-path>/tasks/checkout/_initiative_prd.md"
+    }
+  ],
   "phase": "ready-to-run"
 }
```

Para uma feature flat, a única diferença observável deve ser a presença de
campos aditivos:

```json
{
  "id": "shopping-cart",
  "qualifiedId": "shopping-cart",
  "name": "shopping-cart",
  "initiative": null
}
```

### 7.4 Campo por comando

- `status`: feature completa recebe identidade e parent docs.
- `next`: `feature` e itens de `options` recebem identidade hierárquica.
- `verify`: relatório da feature recebe identidade e parent docs.
- `impact`: objeto `feature` recebe identidade.
- `projects`: cada item de `features` e o objeto `feature` recebem identidade.
- `contracts`: objeto `feature` recebe identidade.

### 7.5 Comandos recomendados de aceite

```bash
node ./bin/flow-sdd.js status --project <fixture-root> --feature flat-feature --json
node ./bin/flow-sdd.js status --project <fixture-root> --feature commerce/checkout --json
node ./bin/flow-sdd.js status --project <fixture-root> --initiative commerce --json
node ./bin/flow-sdd.js next --project <fixture-root> --initiative commerce --json
node ./bin/flow-sdd.js verify --project <fixture-root> --initiative commerce --json
node ./bin/flow-sdd.js projects --project <fixture-root> --initiative commerce --json
node ./bin/flow-sdd.js impact --project <fixture-root> --feature commerce/checkout --json
node ./bin/flow-sdd.js contracts --project <fixture-root> --feature commerce/checkout --json
```

Critério: todo stdout com `--json` deve ser parseável por `JSON.parse`, inclusive
em Windows.

<a id="sec-8"></a>

## 8. Metadados, `validateCodePaths` e referências

### 8.1 Contrato de metadados de task

Campos nativos preservados:

- `id`: obrigatório;
- `status`: obrigatório;
- `title`: obrigatório;
- `type`: obrigatório;
- `complexity`: obrigatório;
- `dependencies`: obrigatório;
- `project`: condicional em multi-project;
- `repository`: opcional;
- `area`: opcional.

Campos novos, todos opcionais:

- `initiative`: string não vazia; quando presente em nested, deve corresponder
  ao diretório pai;
- `feature`: string não vazia; quando presente, deve corresponder ao nome do
  diretório da feature;
- `workstream`: string não vazia, sem enum global;
- `owner_team`: string não vazia, sem impor estrutura de times;
- `external_issue`: string não vazia; pode ser URL ou identificador aceito pela
  convenção local, sem provedor obrigatório;
- `design_refs`: lista de strings não vazias; cada item pode ser URL HTTP(S) ou
  path relativo seguro dentro do workspace.

Ausência desses campos nunca é erro em `0.3.0`.

Exemplo genérico:

```yaml
---
id: task_02
status: pending
title: Add checkout confirmation
type: backend
complexity: medium
initiative: commerce
feature: checkout
workstream: api
owner_team: platform
external_issue: https://tracker.example/items/123
design_refs:
  - docs/design/checkout.md
project: checkout-api
repository: ../checkout-api
area: backend
dependencies:
  - task_01
---
```

Exemplo mínimo legado, ainda válido:

```yaml
---
id: task_01
status: pending
title: Implement cart calculation
type: backend
complexity: medium
dependencies: []
---
```

### 8.2 Validação de metadados

Validar somente campos presentes:

- strings devem ter conteúdo após `trim`;
- `design_refs` deve ser array de strings não vazias;
- `initiative` e `feature` devem ser coerentes com o path quando aplicáveis;
- URL HTTP(S) em `design_refs` não recebe verificação de existência;
- path local em `design_refs` deve ser relativo, ficar dentro de `projectRoot` e
  existir;
- `external_issue` não deve disparar rede nem validação específica de provedor;
- serialização pode oferecer aliases camelCase já usados internamente, mas deve
  manter os nomes snake_case se eles já forem expostos no JSON novo.

### 8.3 Configuração de `validateCodePaths`

Contrato público:

```yaml
workspace:
  mode: multi-project
  validateCodePaths: true
```

Regras:

- chave opcional;
- aceitar somente boolean;
- ausência significa `false` neste release;
- valor inválido não ativa a capacidade;
- `false` preserva o comportamento de `0.2.2`;
- `true` valida referências de código e arquivos de issue;
- a configuração aparece como boolean efetivo em `workspace` no JSON de
  status/verify;
- `update` não deve inserir a chave em config antiga que a omitia.

Pseudodiff de normalização:

```diff
 return {
-  mode
+  mode,
+  ...(typeof rawWorkspace.validateCodePaths === "boolean"
+    ? { validateCodePaths: rawWorkspace.validateCodePaths }
+    : {})
 }
```

Pseudodiff de default efetivo:

```diff
-const validateCodePaths = config?.workspace?.validateCodePaths !== false
+const validateCodePaths = config?.workspace?.validateCodePaths === true
```

Essa divergência intencional da fonte local é necessária para
retrocompatibilidade total. Um futuro default `true` exigiria avaliação de
breaking change.

### 8.4 Extração de referências

Para reduzir falsos positivos, considerar referência verificável apenas um item
em backticks encontrado em lista Markdown que:

- tenha separador de path ou extensão conhecida;
- não seja URL;
- não contenha glob ou metacaracteres;
- não contenha placeholder como `...`;
- não comece com placeholders de template;
- não seja somente símbolo, constante ou nome de projeto.

Validar referências de tasks somente quando:

- `validateCodePaths === true`; e
- a task estiver `completed`.

Validar o campo `file` de issues de review quando
`validateCodePaths === true`.

### 8.5 Raízes autorizadas

Uma referência pode existir:

- em `projectRoot`; ou
- na raiz do `project` atribuído à task; ou
- nas raízes de projetos impactados, para issue de review.

Para cada raiz:

- rejeitar path absoluto;
- resolver segmentos com `path.resolve`;
- exigir `isWithin(root, candidate)`;
- permitir variante repo-prefixed somente quando o primeiro segmento for igual
  ao basename da raiz;
- não abrir um arquivo fora da raiz;
- não imprimir conteúdo do arquivo durante verificação.

`projects.<name>.path` pode apontar para um repositório fora de `projectRoot`.
Isso é permitido porque a configuração o torna uma raiz explícita; a
referência, porém, precisa permanecer dentro dessa raiz.

### 8.6 Limites da flag

`validateCodePaths: false` desativa checks de existência de referências de
código e review. Não desativa:

- parsing YAML;
- coerência de IDs e dependências;
- segurança do seletor `--feature`;
- rejeição de `design_refs` locais absolutos ou fora do workspace;
- validações de project em modo multi-project.

<a id="sec-9"></a>

## 9. `flow-initiative` genérica e demais skills

### 9.1 Registro e perfis

Em `src/lib/manifest.mjs`:

```diff
 export const SKILLS = [
   { canonical: "flow-explore", aliases: ["explore"] },
   { canonical: "flow-doc-workshop", aliases: ["docs"] },
+  { canonical: "flow-initiative", aliases: [] },
   { canonical: "flow-plan", aliases: ["plan"] },
   ...
 ]
```

Perfis:

- `strict`: inclui `flow-initiative`;
- `workspace`: inclui `flow-initiative`;
- `quick`: permanece sem `flow-initiative`;
- nenhum alias novo.

### 9.2 Responsabilidade da skill

`flow-initiative` deve:

1. confirmar que a demanda é ampla o bastante para conter features;
2. resolver `tasks/<initiative>/`;
3. ler `flow.config.yaml` quando existir;
4. usar `context` e `rules` como contexto opcional;
5. ler documentação adicional somente quando o usuário ou a configuração
   fornecerem um path explícito e seguro;
6. explorar iniciativas irmãs para evitar sobreposição;
7. esclarecer problema, resultados, escopo, riscos e features candidatas;
8. propor fronteira e roadmap;
9. apresentar os três rascunhos para aprovação;
10. depois da aprovação, gravar:
    - `_initiative_prd.md`;
    - `_roadmap.md`;
    - `_design.md`;
    - diretório `features/`;
11. validar YAML e links relativos;
12. recomendar a primeira feature para `flow-plan`.

Ela não deve:

- exigir um arquivo documental fixo;
- exigir tracker ou ferramenta de design;
- criar PRD/TechSpec/tasks de feature;
- implementar código;
- impor owners, políticas organizacionais ou gates;
- acessar URLs externas sem solicitação e suporte do runtime.

### 9.3 Documentação opcional

Texto recomendado para a skill:

```text
Leia flow.config.yaml quando existir. Use context e rules como orientação local.
Leia documentação adicional somente quando o usuário fornecer um caminho ou
quando uma regra local referenciar explicitamente um documento existente.
A ausência de documentação adicional não bloqueia o intake.
```

Não codifique nomes de arquivos além dos artefatos próprios da iniciativa.

### 9.4 Templates genéricos

`initiative-prd-template.md` deve conter:

- `initiative`;
- `status`;
- visão geral;
- resultados e indicadores;
- escopo;
- não objetivos;
- sistemas ou capacidades potencialmente impactados;
- restrições, riscos e dependências;
- features candidatas;
- histórico e perguntas abertas.

Campos opcionais como `external_issue` e `owner` devem ser omitidos ou ficar
nulos quando não houver dado; não usar `pending` como URL fictícia.

`roadmap-template.md` deve conter:

- `initiative`;
- features candidatas;
- resultado observável de cada feature;
- status;
- sequência;
- dependências entre features;
- critérios genéricos para iniciar planning;
- histórico de mudanças.

Não exigir issue externa ou handoff de um fornecedor.

`design-template.md` deve conter:

- `initiative`;
- `handoff` opcional;
- `design_origin` genérico;
- `design_refs` opcional;
- visão da experiência;
- referências;
- jornadas e features;
- estados compartilhados;
- decisões e perguntas abertas.

Exemplos de `design_origin`: `repository`, `external-tool`, `legacy`, `n/a`.
Não codificar nome de ferramenta.

### 9.5 Contrato comum para skills existentes

Adicionar uma seção curta e específica em cada skill:

```text
- aceite caminho explícito, ID qualificado initiative/feature ou nome simples;
- procure em tasks/<feature>/ e tasks/<initiative>/features/<feature>/;
- em ambiguidade, peça ID qualificado ou path;
- para nested, leia documentos Markdown do pai;
- grave somente no diretório resolvido da feature.
```

Complementos:

- `flow-explore`: separar descobertas da iniciativa das da feature.
- `flow-doc-workshop`: usar pai apenas como fonte; manter o destino aprovado.
- `flow-plan`: encaminhar demanda ampla a `flow-initiative` e passar o path
  qualificado a cada worker.
- `flow-prd`: referenciar o PRD pai sem duplicá-lo.
- `flow-techspec`: tratar decisões do pai como restrições, não como desenho da
  feature.
- `flow-tasks`: preencher metadados novos somente quando aplicáveis.
- `flow-validate-tasks`: validar metadados presentes e dependências locais.
- `flow-run-task` e `flow-run`: atualizar tracking no diretório qualificado.
- `flow-review` e `flow-fix-review`: criar/ler `reviews-NNN/` na feature
  qualificada.
- `flow-validation-plan`: gravar cenários na feature qualificada.
- `flow-memory`: manter memória dentro da feature.
- `flow-verify`: incluir contexto pai e coerência hierárquica na auditoria.

### 9.6 Gaps de texto a remover durante o port

Ao adaptar a fonte local:

- trocar “issue de um fornecedor” por “referência externa opcional”;
- trocar “arquivo/nodes de uma ferramenta” por “referência de design opcional”;
- trocar papéis obrigatórios por stakeholders ou owners opcionais;
- remover referência fixa a documentação de plataforma;
- remover critérios de organização que não sejam necessários ao core;
- remover nomes de produtos, equipes, chaves e repositórios particulares.

<a id="sec-10"></a>

## 10. Lifecycle de drafts

### 10.1 Arquivos

PRD:

```text
_prd.draft.md   # revisão pendente
_prd.md         # última versão aprovada
```

TechSpec:

```text
_techspec.draft.md   # revisão pendente
_techspec.md         # última versão aprovada
```

### 10.2 Estados

- **sem draft, sem canônico:** fase ainda não iniciada;
- **draft presente, canônico ausente:** primeira versão em revisão;
- **draft e canônico presentes:** atualização em revisão; o canônico continua
  sendo a última versão aprovada;
- **canônico presente, draft ausente:** promoção concluída.

### 10.3 Regras de preservação

- trabalhar na conversa quando suficiente;
- usar o arquivo draft quando a revisão exigir artefato persistente;
- preservar o draft enquanto a revisão estiver pendente, pausada ou rejeitada;
- não considerar draft stale apenas porque o canônico existe;
- não sobrescrever o canônico antes de aprovação explícita;
- não remover draft rejeitado sem decisão explícita;
- não avançar `flow-plan` para a próxima fase enquanto o draft da fase atual
  permanecer.

### 10.4 Promoção

Sequência obrigatória:

1. obter aprovação explícita do conteúdo do draft;
2. escrever o conteúdo aprovado no canônico;
3. reler o canônico completo;
4. confirmar igualdade com a versão aprovada;
5. remover somente o draft correspondente;
6. confirmar que o canônico existe e o draft não existe;
7. avançar a fase.

Falha em escrita, releitura, comparação ou remoção mantém a fase aberta e o
draft preservado.

### 10.5 Pseudodiff de skill

```diff
+## Lifecycle do Rascunho
+
+- Use _prd.draft.md quando a revisão exigir arquivo.
+- Preserve o draft enquanto pendente, pausado ou rejeitado.
+- Após aprovação, grave _prd.md e releia o conteúdo completo.
+- Remova somente _prd.draft.md depois de confirmar a promoção.
+- Conclua quando _prd.md existir e _prd.draft.md não existir.
```

Aplicar o contrato equivalente à TechSpec.

### 10.6 Relação com a CLI

Os drafts não contam como artefatos canônicos em `status` ou `verify`.
`_prd.draft.md` não satisfaz `prdPresent`; `_techspec.draft.md` não satisfaz
`techspecPresent`.

Essa decisão evita que um artefato não aprovado avance a máquina de fases. O
bloqueio de promoção é responsabilidade das skills, especialmente
`flow-plan`.

<a id="sec-11"></a>

## 11. Testes e fixtures

### 11.1 Estratégia

Manter `scripts/test.mjs` sem nova dependência. Cada teste usa diretório
temporário, executa `runCli` e faz asserts de comportamento.

Organizar os acréscimos em grupos:

1. compatibilidade flat;
2. descoberta e resolução nested;
3. filtros e JSON;
4. metadados;
5. referências e segurança;
6. profiles e distribuição;
7. lifecycle de drafts.

### 11.2 Caracterização flat obrigatória

Cobrir:

- uma feature flat única;
- várias features flat;
- seleção por nome;
- seleção por path `tasks/<feature>`;
- status, next, verify, impact, projects e contracts;
- single-project sem `project`;
- multi-project existente;
- `name`, phase, blockers, warnings e next step iguais ao baseline;
- JSON antigo como subconjunto profundo do JSON novo.

Critério: zero mudança de exit code ou valor legado.

### 11.3 Hierarquia

Fixtures neutras:

```text
tasks/
  commerce/
    _initiative_prd.md
    _roadmap.md
    _design.md
    features/
      checkout/
      returns/
  catalog/
    features/
      search/
  support/
    features/
      search/
  flat-feature/
```

Testar:

- descoberta simultânea de flat e nested;
- `commerce/checkout`;
- `tasks/commerce/features/checkout`;
- path com separador da plataforma;
- nome simples único;
- nome simples duplicado;
- parent docs ordenados;
- warning de PRD pai ausente;
- diretório de iniciativa não classificado como feature;
- dependência de task não atravessa feature.

### 11.4 Matriz de `--initiative`

Executar o filtro em:

- `status`;
- `next`;
- `verify`;
- `impact`;
- `projects`;
- `contracts`.

Cobrir zero, uma e várias features. Para `impact` e `contracts`, confirmar erro
quando o filtro não reduz a uma feature.

Cobrir combinação:

```text
--initiative commerce --feature commerce/checkout  -> sucesso
--initiative catalog  --feature commerce/checkout  -> erro
```

### 11.5 JSON

Para cada comando:

- parsear stdout;
- confirmar propriedades antigas;
- confirmar `id`, `qualifiedId`, `name`, `initiative`;
- confirmar `initiative: null` em flat;
- confirmar IDs qualificados em `features` ou `options`;
- confirmar que recomendações usam `initiative/feature`;
- confirmar ausência de texto humano misturado ao JSON.

Não usar snapshot que aceite remoção acidental de campos. Faça assert explícito
dos campos legados e novos.

### 11.6 Metadados

Casos:

- todos os campos ausentes em task legada: válido;
- campos presentes e válidos: expostos no status;
- string vazia: erro;
- `design_refs` não array: erro;
- item vazio: erro;
- `initiative` divergente do path: erro;
- `feature` divergente do path: erro;
- URL em `design_refs`: aceita sem rede;
- path local existente: aceita;
- path local ausente: erro;
- path absoluto ou traversal em `design_refs`: erro;
- `external_issue` genérico: aceito sem semântica de fornecedor.

### 11.7 `validateCodePaths`

Casos:

- config antiga sem chave: valor efetivo `false` e resultado igual ao baseline;
- `false`: referência ausente não falha verify;
- `true`: referência ausente em task completed falha;
- `true`: referência de task pending não falha por existência;
- path repo-local existe;
- path com prefixo do repo existe;
- símbolo, constante, nome de repo, glob e placeholder não são extraídos;
- issue de review resolve dentro de projeto impactado;
- referência absoluta ou traversal nunca é aberta.

### 11.8 Segurança do seletor

Testar em plataformas suportadas:

- `../outside`;
- path absoluto fora do projeto;
- path absoluto dentro de `tasks/`;
- symlink em `tasks/` apontando para fora;
- arquivo regular passado como feature;
- diretório vazio;
- path em drive diferente no Windows;
- path nested válido.

Critério: nenhum caso externo é inspecionado; todos retornam erro não zero.

### 11.9 Manifest e sync

Confirmar:

- `list --json` contém `flow-initiative`;
- `strict` instala a skill e três templates;
- `workspace` instala a skill;
- `quick` não instala;
- `update` instala/remover conforme profile;
- `doctor --strict` passa;
- aliases existentes continuam idênticos;
- nenhum alias é criado para `flow-initiative`.

### 11.10 Drafts

Asserts de distribuição:

- `flow-prd` contém nomes draft/canônico e conceitos de aprovação, preservação,
  promoção, releitura e remoção;
- `flow-techspec` contém o mesmo contrato;
- prompts de workers de `flow-plan` passam paths exatos;
- `flow-plan` não encerra a fase se o draft permanecer;
- update mode preserva draft preexistente;
- status não considera draft como canônico.

### 11.11 Generalização de fixtures

Use nomes como:

- `catalog-api`;
- `checkout-api`;
- `web-store`;
- `orders-worker`;
- `database`;
- `src/Shipping/Handler.cs` somente se a linguagem da fixture exigir, sem
  namespace ou marca particular;
- `docs/design/checkout.md`;
- `https://tracker.example/items/123`.

Não incluir nomes, siglas, URLs, chaves ou domínios de empresa.

<a id="sec-12"></a>

## 12. Documentação

### 12.1 README

Atualizar sem remover as seções atuais.

Adicionar:

- `Initiative` na cadeia de artefatos;
- `flow-initiative` em “What It Adds”;
- layout flat como compatível;
- layout nested como opcional;
- exemplos `--initiative`;
- resolução por path, ID qualificado e nome simples;
- regra de ambiguidade;
- campos JSON aditivos;
- metadados opcionais de task;
- `validateCodePaths` com default `false`;
- lifecycle de `_prd.draft.md` e `_techspec.draft.md`;
- `flow-initiative` na lista de installed names e profiles corretos.

Corrigir links de repositório no `package.json`, sem alterar o nome público.

### 12.2 Onboarding

Adicionar decisão simples:

- use `flow-initiative` quando a demanda contiver várias features;
- use `flow-plan` diretamente para uma feature;
- projetos existentes podem continuar flat;
- novos projetos podem optar pelo nested;
- nenhuma migração de diretório é exigida.

Incluir comandos:

```bash
npx flow-sdd status --project . --initiative commerce
npx flow-sdd status --project . --feature commerce/checkout
npx flow-sdd verify --project . --feature commerce/checkout
```

### 12.3 Troubleshooting

Adicionar:

- “feature name is ambiguous”: usar `initiative/feature`;
- “initiative returns no features”: conferir nome e layout `features/`;
- “verify started checking missing files”: conferir se
  `validateCodePaths: true` foi habilitado;
- “draft and canonical both exist”: draft é atualização pendente; não apagar
  até aprovar/promover;
- “feature path rejected”: alvo precisa ficar dentro de `tasks/`;
- “parent initiative PRD missing”: criar `_initiative_prd.md` ou manter o
  warning consciente.

### 12.4 Landing page

Se a página listar cadeia ou skills:

- acrescentar `Initiative`;
- preservar marca pública `flow-sdd`;
- não inserir exemplos organizacionais;
- não reformatar CSS/HTML não relacionado.

### 12.5 Releasing

Preservar o documento. Validar que continue descrevendo:

```bash
npm ci
npm run build
npm run lint
npm run test
npm pack
```

O guia de release não precisa incorporar detalhes de hierarquia; ele deve
continuar genérico.

### 12.6 Qualidade dos links

- usar paths em backticks quando o draft estiver fora do repositório;
- usar links relativos somente dentro dos documentos upstream, calculados a
  partir do arquivo de destino;
- não criar links para features candidatas antes de o arquivo existir;
- verificar todas as âncoras adicionadas ao README;
- executar um link checker existente, se o repositório adotar um; não adicionar
  dependência apenas para este release.

<a id="sec-13"></a>

## 13. Ordem de implementação e dependências

### Fase 0 — Congelar baseline

Passos:

1. criar branch no commit indicado;
2. executar validação baseline;
3. adicionar testes de caracterização flat sem alterar produção.

Critério de saída:

- testes novos passam contra `0.2.2`;
- payload legado está explicitamente caracterizado;
- nenhuma mudança funcional.

### Fase 1 — Identidade e descoberta

Arquivos:

- `src/lib/workflow-status.mjs`;
- `scripts/test.mjs`.

Passos:

1. adicionar contexto flat/nested;
2. calcular `name`, `initiative`, `id`, `qualifiedId`;
3. descobrir parent docs;
4. implementar resolvedor seguro;
5. adicionar ambiguidade.

Dependência: Fase 0.

Critério de saída:

- flat continua verde;
- nested é descoberto;
- paths externos são rejeitados;
- nome duplicado exige ID qualificado.

### Fase 2 — CLI e JSON

Arquivos:

- `src/cli.mjs`;
- seis comandos;
- `scripts/test.mjs`.

Passos:

1. propagar `--initiative`;
2. serializar campos aditivos;
3. usar ID qualificado em mensagens e next step;
4. cobrir matriz de comandos.

Dependência: Fase 1.

Critério de saída:

- todos os comandos passam em flat e nested;
- JSON antigo permanece subconjunto;
- filtros zero/um/muitos têm comportamento definido.

### Fase 3 — Metadados e referências

Arquivos:

- `src/lib/config.mjs`;
- `src/lib/workspace.mjs`;
- `src/lib/workflow-status.mjs`;
- `src/lib/workflow-verify.mjs`;
- schemas/templates de task;
- `scripts/test.mjs`.

Passos:

1. adicionar campos opcionais;
2. validar coerência;
3. adicionar extração conservadora;
4. adicionar flag opt-in com default `false`;
5. endurecer raízes e traversal.

Dependência: Fase 1.

Critério de saída:

- config antiga não muda de comportamento;
- flag `true` encontra paths ausentes;
- metadados opcionais não bloqueiam legado;
- nenhum path externo é lido.

### Fase 4 — `flow-initiative`

Arquivos:

- `src/lib/manifest.mjs`;
- quatro arquivos novos da skill;
- `scripts/test.mjs`.

Passos:

1. escrever skill genérica;
2. escrever templates opcionais/extensíveis;
3. registrar profiles;
4. testar sync e doctor.

Dependência: identidade nested estável nas Fases 1 e 2.

Critério de saída:

- skill instalada nos dois profiles definidos;
- quick inalterado;
- templates sem dependência de fornecedor ou documento fixo;
- package lint passa.

### Fase 5 — Skills consumidoras e drafts

Arquivos:

- 14 `SKILL.md` existentes;
- `scripts/test.mjs`.

Passos:

1. aplicar resolução de feature;
2. ler contexto pai;
3. garantir destino qualificado;
4. formalizar drafts em PRD, TechSpec e Plan.

Dependência: Fases 1 e 4.

Critério de saída:

- todas as skills têm instrução coerente;
- nenhuma exige layout nested;
- drafts têm promoção segura;
- aliases recebem o texto por sync.

### Fase 6 — Documentação pública

Arquivos:

- `README.md`;
- `docs/ONBOARDING.md`;
- `docs/TROUBLESHOOTING.md`;
- landing page.

Dependência: contratos congelados nas Fases 1 a 5.

Critério de saída:

- exemplos correspondem à CLI real;
- links relativos resolvem;
- sem conteúdo específico de organização;
- README cobre os gaps identificados.

### Fase 7 — Package e release candidate local

Arquivos:

- `package.json`;
- `package-lock.json`.

Passos:

1. preservar nome público;
2. atualizar URLs do repositório;
3. definir `0.3.0`;
4. atualizar lock;
5. rodar pipeline e inspecionar tarball.

Dependência: todas as fases anteriores.

Critério de saída:

- pipeline local verde;
- tarball contém nova skill/templates;
- tarball não contém fixtures, drafts de desenvolvimento ou dados particulares.

<a id="sec-14"></a>

## 14. Rollout e versionamento

### 14.1 Semver

Versão recomendada: `0.3.0`.

Justificativa:

- novo layout e nova skill são capacidades;
- nova opção CLI é aditiva;
- novos campos JSON são aditivos;
- nenhuma migração é obrigatória;
- `validateCodePaths` é opt-in;
- nome, comandos, config e campos antigos são preservados.

Apesar de o pacote estar abaixo de `1.0.0`, uma versão minor comunica melhor uma
capacidade relevante e evita sugerir que `0.2.2` recebeu apenas correção.

Se algum campo JSON antigo precisar mudar ou se path validation for ativada por
padrão, este plano de `0.3.0` deixa de ser compatível; corrija o desenho antes
de publicar.

### 14.2 Rollout de consumidores

Não há migração automática.

- consumidores flat atualizam e continuam funcionando;
- consumidores podem criar iniciativas novas gradualmente;
- uma iniciativa pode coexistir com features flat;
- `flow-sdd update` apenas sincroniza skills/config conforme comportamento
  existente;
- metadados podem ser adicionados task a task;
- `validateCodePaths` deve ser habilitado conscientemente.

### 14.3 Validação do pacote

Na raiz pública:

```bash
npm install --package-lock-only
npm ci
npm run build
npm run lint
npm run test
npm pack --dry-run
npm pack
```

Critérios:

- todos retornam exit code `0`;
- `npm pack --dry-run` mostra `skills-src/flow-initiative/SKILL.md` e os três
  templates;
- `package.json` no tarball usa `flow-sdd` e `0.3.0`;
- docs upstream continuam no repositório, mesmo que não façam parte de `files`;
- não há segredos ou nomes particulares.

### 14.4 PR e publicação

1. abrir PR a partir da branch de implementação;
2. anexar resumo de compatibilidade e resultados dos comandos;
3. revisar diff completo, inclusive lock e docs;
4. mesclar somente com checks verdes;
5. criar tag:

```bash
git tag flow-sdd-v0.3.0
git push origin flow-sdd-v0.3.0
```

6. acompanhar `flow-sdd-release`;
7. confirmar publicação:

```bash
npm view flow-sdd@0.3.0 name version dist-tags
npx flow-sdd@0.3.0 list --json
```

Não publicar um RC com a pipeline atual usando `latest`. Se um prerelease for
necessário, primeiro altere o workflow em trabalho separado para publicar
versões prerelease com `--tag next`.

### 14.5 Critério de ampliar adoção

Adote nested em documentação principal somente depois de:

- pacote publicado;
- smoke do npm concluído;
- uma fixture flat instalada com sucesso;
- uma fixture nested instalada com sucesso;
- `doctor`, `status` e `verify` executados em ambas;
- nenhuma regressão aberta de JSON ou config.

<a id="sec-15"></a>

## 15. Rollback

### 15.1 Antes da publicação

- não criar a tag;
- corrigir ou reverter a branch por commit normal;
- manter o PR aberto se o problema for reparável;
- não remover testes de caracterização para “fazer passar”;
- não usar reset destrutivo em trabalho compartilhado.

### 15.2 Depois da tag, antes do npm

Se o workflow falhar:

- não mover a tag para outro commit;
- corrigir em novo commit;
- incrementar a versão conforme política de release;
- criar nova tag;
- preservar logs da falha.

### 15.3 Depois da publicação

Versões npm são imutáveis. Para regressão crítica:

```bash
npm deprecate flow-sdd@0.3.0 "Known regression; use 0.2.2 until 0.3.1."
npm dist-tag add flow-sdd@0.2.2 latest
```

Depois:

1. corrigir em `0.3.1`;
2. rodar pipeline completa;
3. publicar a nova tag;
4. mover `latest` para `0.3.1`;
5. remover ou atualizar a mensagem de depreciação quando apropriado.

Evitar `npm unpublish`, salvo incidente de segurança e dentro das regras do npm.

### 15.4 Efeito sobre artefatos de consumidores

Rollback do pacote não apaga nem achata:

```text
tasks/<initiative>/features/<feature>/
```

Ao voltar para `0.2.2`:

- features flat continuam normais;
- a CLI antiga não descobre nested;
- arquivos nested permanecem intactos;
- consumidores devem pausar novas iniciativas ou manter `0.3.0+`;
- não executar migração reversa automática.

### 15.5 Triggers de rollback

Reapontar `latest` para `0.2.2` se houver:

- quebra de comandos flat;
- remoção/mudança de campo JSON antigo;
- config antiga rejeitada;
- leitura de path fora das raízes autorizadas;
- tarball com identidade de pacote incorreta;
- falha generalizada de sync/doctor;
- dados particulares no pacote publicado.

Problemas somente na capacidade nested, sem impacto legado ou segurança, podem
ser corrigidos diretamente em `0.3.1`, desde que documentados.

<a id="sec-16"></a>

## 16. Checklist de validação e publicação

### Baseline

- [ ] Branch criada no commit exato.
- [ ] `npm ci` passou.
- [ ] `npm run build` passou.
- [ ] `npm run lint` passou.
- [ ] `npm run test` passou.
- [ ] `npm pack --dry-run` passou.
- [ ] Contratos flat foram caracterizados.

### Core

- [ ] Layout flat continua descoberto.
- [ ] Layout nested é descoberto.
- [ ] `name` foi preservado.
- [ ] `id` e `qualifiedId` são aditivos.
- [ ] Ambiguidade lista IDs qualificados.
- [ ] Path explícito fica dentro de `tasks/`.
- [ ] Symlink externo é rejeitado.
- [ ] Parent docs são determinísticos.
- [ ] Dependências de task continuam locais.

### CLI e JSON

- [ ] Help contém `--initiative` nos seis comandos.
- [ ] Zero/uma/várias features por iniciativa foram testadas.
- [ ] `--initiative` + `--feature` coerente passa.
- [ ] Combinação incoerente falha.
- [ ] JSON de cada comando é parseável.
- [ ] Campos antigos permanecem com mesmos tipos/valores.
- [ ] Flat usa `initiative: null`.
- [ ] Nested usa ID `initiative/feature`.

### Config e paths

- [ ] Config antiga sem flag continua válida.
- [ ] Default efetivo de `validateCodePaths` é `false`.
- [ ] `update` preserva omissão da chave.
- [ ] `true` habilita checks.
- [ ] `false` preserva comportamento antigo.
- [ ] Paths absolutos/traversal são rejeitados.
- [ ] Raízes multi-project explícitas funcionam.
- [ ] Falsos positivos conhecidos não são extraídos.

### Metadados

- [ ] Novos campos são opcionais.
- [ ] Campos presentes têm validação de tipo.
- [ ] Initiative/feature conferem com path.
- [ ] `external_issue` não exige provedor.
- [ ] `design_refs` aceita URL ou path local seguro.
- [ ] Schema documenta todos os campos.
- [ ] Template mostra todos os campos opcionais.

### Skills

- [ ] `flow-initiative` é genérica.
- [ ] Não há path documental organizacional fixo.
- [ ] Não há tracker/design obrigatório.
- [ ] Strict e workspace incluem a skill.
- [ ] Quick permanece sem ela.
- [ ] Nenhum alias novo foi criado.
- [ ] As 14 skills resolvem flat+nested.
- [ ] Destinos qualificados são preservados.
- [ ] Drafts têm promoção segura.

### Conteúdo

- [ ] Fixtures são neutras.
- [ ] README cobre toda a capacidade.
- [ ] Onboarding explica escolha initiative/feature.
- [ ] Troubleshooting cobre ambiguidade, paths e drafts.
- [ ] Landing page preserva conteúdo não relacionado.
- [ ] `docs/` e `RELEASING.md` não foram apagados.
- [ ] Busca por nomes, URLs e siglas particulares não retorna resultados.
- [ ] Não há segredos, tokens ou dados pessoais.

### Release

- [ ] Nome npm é `flow-sdd`.
- [ ] Versão é `0.3.0`.
- [ ] URLs apontam para `Rafael-Messias/flow-sdd`.
- [ ] Lock corresponde ao package.
- [ ] Build, lint e test passam após `npm ci`.
- [ ] Tarball foi inspecionado.
- [ ] PR teve diff completo revisado.
- [ ] Checks remotos estão verdes.
- [ ] Tag `flow-sdd-v0.3.0` aponta para o commit aprovado.
- [ ] Workflow de release concluiu.
- [ ] `npm view` confirma a versão.
- [ ] Smoke via `npx flow-sdd@0.3.0 list --json` passou.

<a id="sec-17"></a>

## 17. Apêndice: contratos, YAML, CLI e inventário

### 17.1 Contrato de resolução

```text
input: feature?, initiative?, projectRoot

discover:
  flat   = tasks/<feature>
  nested = tasks/<initiative>/features/<feature>

filter:
  if initiative:
    keep nested features where feature.initiative == initiative

resolve:
  safe explicit path
  else qualified id
  else unique simple name
  else not-found/ambiguous error

validate:
  if feature and initiative:
    selected.initiative must equal initiative
```

### 17.2 Contrato de identidade

```ts
type FeatureIdentity = {
  name: string;
  id: string;
  qualifiedId: string;
  initiative: string | null;
};
```

Invariantes:

```text
flat:   id === qualifiedId === name; initiative === null
nested: id === qualifiedId === `${initiative}/${name}`
```

### 17.3 Contrato de configuração

Legado:

```yaml
workspace:
  mode: single
```

Opt-in:

```yaml
workspace:
  mode: multi-project
  validateCodePaths: true

projects:
  checkout-api:
    path: ../checkout-api
    type: api
    stack: node
```

Default efetivo:

```json
{
  "mode": "single",
  "validateCodePaths": false
}
```

### 17.4 Contrato YAML de iniciativa

`_initiative_prd.md`:

```yaml
---
initiative: commerce
status: discovery
external_issue: https://tracker.example/items/100
---
```

`external_issue` pode ser omitido:

```yaml
---
initiative: commerce
status: discovery
---
```

`_roadmap.md`:

```yaml
---
initiative: commerce
---
```

`_design.md`:

```yaml
---
initiative: commerce
handoff: n/a
design_origin: n/a
design_refs: []
---
```

### 17.5 Contrato YAML de task

Completo:

```yaml
---
id: task_02
status: pending
title: Publish checkout contract
type: backend
complexity: medium
initiative: commerce
feature: checkout
workstream: api
owner_team: platform
external_issue: https://tracker.example/items/123
design_refs:
  - docs/design/checkout.md
project: checkout-api
repository: ../checkout-api
area: contracts
dependencies:
  - task_01
---
```

Compatível mínimo:

```yaml
---
id: task_02
status: pending
title: Publish checkout contract
type: backend
complexity: medium
dependencies:
  - task_01
---
```

### 17.6 Exemplos CLI

Flat:

```bash
npx flow-sdd status --project . --feature shopping-cart
npx flow-sdd verify --project . --feature shopping-cart --json
```

Nested:

```bash
npx flow-sdd status --project . --feature commerce/checkout
npx flow-sdd next --project . --feature tasks/commerce/features/checkout
npx flow-sdd verify --project . --initiative commerce --json
```

Multi-project:

```bash
npx flow-sdd projects --project . --feature commerce/checkout --json
npx flow-sdd impact --project . --feature commerce/checkout --json
npx flow-sdd contracts --project . --feature commerce/checkout --json
```

### 17.7 Exemplo JSON de workspace misto

```json
{
  "mode": "workspace",
  "features": [
    {
      "id": "commerce/checkout",
      "qualifiedId": "commerce/checkout",
      "name": "checkout",
      "initiative": "commerce",
      "phase": "ready-to-run"
    },
    {
      "id": "shopping-cart",
      "qualifiedId": "shopping-cart",
      "name": "shopping-cart",
      "initiative": null,
      "phase": "ready-to-run"
    }
  ]
}
```

Os objetos reais mantêm todos os demais campos do comando.

### 17.8 Inventário final esperado

Arquivos novos:

```text
skills-src/flow-initiative/SKILL.md
skills-src/flow-initiative/references/initiative-prd-template.md
skills-src/flow-initiative/references/roadmap-template.md
skills-src/flow-initiative/references/design-template.md
```

Arquivos de core alterados:

```text
package.json
package-lock.json
src/cli.mjs
src/lib/manifest.mjs
src/lib/config.mjs
src/lib/workspace.mjs
src/lib/workflow-status.mjs
src/lib/workflow-verify.mjs
src/commands/status.mjs
src/commands/next.mjs
src/commands/verify.mjs
src/commands/impact.mjs
src/commands/projects.mjs
src/commands/contracts.mjs
scripts/test.mjs
```

Skills/referências alteradas:

```text
skills-src/flow-doc-workshop/SKILL.md
skills-src/flow-explore/SKILL.md
skills-src/flow-fix-review/SKILL.md
skills-src/flow-memory/SKILL.md
skills-src/flow-plan/SKILL.md
skills-src/flow-prd/SKILL.md
skills-src/flow-review/SKILL.md
skills-src/flow-run-task/SKILL.md
skills-src/flow-run/SKILL.md
skills-src/flow-tasks/SKILL.md
skills-src/flow-techspec/SKILL.md
skills-src/flow-validate-tasks/SKILL.md
skills-src/flow-validation-plan/SKILL.md
skills-src/flow-verify/SKILL.md
skills-src/flow-tasks/references/task-context-schema.md
skills-src/flow-tasks/references/task-template.md
```

Documentação alterada:

```text
README.md
docs/ONBOARDING.md
docs/TROUBLESHOOTING.md
docs/landing-page-flow-sdd.html
```

Arquivos explicitamente preservados:

```text
RELEASING.md
.github/workflows/flow-sdd-release.yml
LICENSE
bin/flow-sdd.js
src/lib/sync.mjs
src/lib/fs-utils.mjs
scripts/build.mjs
scripts/lint.mjs
```

### 17.9 Comando final de validação

Executar em árvore limpa, depois de atualizar o lock:

```bash
npm ci
npm run build
npm run lint
npm run test
npm pack --dry-run
git diff --check
git status --short
```

Resultado esperado:

- todos os comandos anteriores a `git status` retornam `0`;
- `git diff --check` não reporta whitespace;
- `git status --short` lista somente os arquivos previstos neste inventário;
- o pacote continua chamado `flow-sdd`;
- nenhum arquivo de consumidor foi migrado;
- nenhum conteúdo específico de organização foi incluído.

---
