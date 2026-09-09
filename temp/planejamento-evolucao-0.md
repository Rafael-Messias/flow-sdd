# Planejamento da evolucao generica do `flow-sdd`

## Objetivo

Portar para o pacote publico as capacidades genericas descritas em
`temp/evolucao-0.md`, sem incorporar regras ou metadados exclusivos da Frenet e
sem tornar extensoes avancadas obrigatorias para consumidores do fluxo basico.

## Diagnostico do estado atual

- `flow-micro-task`, baseline tecnico, gate `planning-ready`, footprint nominal,
  diagnostico de drift e contexto estruturado por projeto ainda nao existem.
- O lifecycle seguro de `_prd.draft.md` e `_techspec.draft.md` ja esta descrito
  nas skills e no README.
- A lacuna real dos drafts e operacional: `status` e `verify` nao impedem o
  avanco quando um draft coexiste com o documento canonico. O novo baseline
  tambem precisa seguir o mesmo lifecycle.
- A verificacao atual deve permanecer como comportamento padrao. A validacao
  semantica mais estrita sera ativada somente por `--gate planning-ready`.

## Decisoes de compatibilidade

1. Instalar `flow-micro-task` e o alias `micro-task` nos perfis `strict` e
   `workspace`; preservar o perfil `quick` atual.
2. Manter todos os novos campos de configuracao opcionais. Sem eles, a
   normalizacao, instalacao e verificacao continuam validas.
3. Preservar o shape existente do JSON de `verify`; o gate acrescenta dados e
   usa as categorias `completeness`, `correctness`, `coherence` e `warnings`.
4. Considerar `_prd.md`, `_baseline.md` e `_techspec.md` como canonicos. Um
   `.draft.md` correspondente deixa a fase de planejamento incompleta, mesmo
   quando o canonico anterior existe.
5. Tratar o footprint como conjuntos nominais de arquivos, abstracoes e pontos
   de composicao associados a `CMP-###`. A uniao autorizada nas tasks deve ser
   exatamente igual ao footprint da TechSpec; qualquer item novo retorna ao
   planejamento.
6. Nao exigir Jira, Figma, DBA, times, owners ou convencoes de um consumidor.

## Fases de implementacao

### Fase 1 - Roteamento de micro mudancas

- Criar `skills-src/flow-micro-task/` com `SKILL.md`, metadados de UI e a
  referencia de artefatos minimos.
- Classificar mudancas pequenas e limitadas; escalar quando houver contrato
  cross-repo, migracao, rollout, UI/fluxo novo ou feature independente.
- Registrar a skill no manifesto, perfis, aliases, README e onboarding.

### Fase 2 - Baseline e drafts observaveis

- Criar o template de baseline em `flow-techspec/references` com `EVD-###` e
  `ABS-###`.
- Integrar `_baseline.md` e `_baseline.draft.md` a `flow-techspec`, `flow-plan`
  e `flow-verify`.
- Expor a presenca de drafts em `workflow-status` e bloquear o proximo passo
  enquanto qualquer draft de planejamento estiver pendente.

### Fase 3 - Planning Ready e footprint nominal

- Introduzir `CAP-###` no PRD, `CMP-###` na TechSpec e referencias CAP/CMP nas
  tasks.
- Declarar footprint por componente e distribuir apenas subconjuntos
  autorizados as tasks.
- Criar `src/lib/planning-readiness.mjs` e integrar
  `verify --gate planning-ready` para detectar ausencias, duplicidades,
  placeholders, referencias desconhecidas e divergencia de conjuntos.
- Atualizar execucao, validacao de tasks, review, correcao e verificacao para
  impedir expansao arquitetural nao planejada.

### Fase 4 - Drift e contexto configuravel

- Comparar arvore e conteudo das skills instaladas com a fonte transformada,
  inclusive aliases, overlay, texto e binarios.
- Fazer `doctor` distinguir `MISSING`, `DRIFTED` e arquivos inesperados sem
  corrigir automaticamente.
- Normalizar e documentar `workspace.rulesRoot`,
  `projects.<name>.contextFiles`, `ruleSet`, `ruleFiles`, `contextChecks` e
  `canonicalExamples` como extensoes opcionais.
- Injetar referencias configuradas no overlay e validar existencia, limites de
  caminho e marcadores no `doctor`.

### Fase 5 - Validacao e entrega

- Ampliar os smoke tests para instalacao/alias, layouts flat e nested,
  multi-project, gate semantico, igualdade de footprint, drafts coexistentes,
  drift de texto/binario e checks de contexto.
- Rodar `npm test`, `npm run lint` e `npm run build`.
- Revisar o diff para garantir que nenhuma regra Frenet foi incorporada.

## Criterios de aceite

- `flow-micro-task` e `micro-task` sao distribuidos nos perfis definidos sem
  depender de configuracao corporativa.
- `verify --gate planning-ready` retorna resultado deterministico e detecta
  problemas de CAP/EVD/ABS/CMP, rastreabilidade e footprint em layouts flat e
  nested.
- Um draft pendente mantem o canonico anterior intacto e impede o avanco da
  fase ate promocao confirmada.
- O `doctor` detecta arquivos instalados ausentes, extras ou divergentes e
  falhas nos contextos configurados, sem executar a correcao.
- Projetos sem as extensoes de contexto continuam funcionando com o fluxo
  basico.
- Testes, lint e build passam.
