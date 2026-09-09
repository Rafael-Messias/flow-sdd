# Relatório de delta: `flow-sdd` local versus pacote publicado no npm

## Objetivo

Identificar o que existe em `packages/flow-sdd` e não está no pacote público
`flow-sdd` do npm, filtrando regras e processos exclusivos da Frenet. O
resultado deve servir como insumo para uma feature de implementação/atualização
do pacote original.

## Escopo e método

- Pacote comparado: [`flow-sdd` no npm](https://www.npmjs.com/package/flow-sdd).
- Versão publicada verificada: `0.3.0` (`latest`), publicada em 2026-07-17.
- Código local: `@frenet/flow-sdd` `0.3.0-frenet.2`, em `packages/flow-sdd`.
- O tarball publicado foi baixado e comparado por árvore de arquivos, hash e
  diff de conteúdo.
- Os testes existentes do pacote local foram executados: `smoke tests passed`.

Resultado estrutural, desconsiderando `node_modules/.package-lock.json`: 7
arquivos existem apenas no local, 1 arquivo existe apenas no npm e 28 arquivos
compartilhados possuem diferenças. O arquivo
exclusivo do npm (`skills-src/flow-prd/references/adr-template.md`) não é um
delta local e, portanto, não entra nas propostas abaixo.

## Delta genérico recomendado para o pacote original

### 1. Criar a skill `flow-micro-task`

Arquivos locais ausentes no npm:

- `skills-src/flow-micro-task/SKILL.md`
- `skills-src/flow-micro-task/agents/openai.yaml`
- `skills-src/flow-micro-task/references/micro-change-artifacts.md`

Capacidade adicionada: classificar uma mudança pequena e bounded, gerar um
conjunto mínimo de artefatos SDD compatíveis, criar tasks por repositório e
escalar para o planejamento completo quando aparecerem contratos cross-repo,
migração, rollout, UI ou outra feature independente.

Implementação upstream sugerida:

- adicionar a skill e seu alias ao manifesto;
- incluí-la nos perfis apropriados, provavelmente `strict`/`workspace`,
  preservando compatibilidade com o fluxo completo;
- documentar o roteamento e os artefatos mínimos no README;
- cobrir a instalação, aliases e conteúdo distribuído nos testes.

### 2. Adicionar um gate semântico de Planning Ready

Arquivo local ausente no npm:

- `src/lib/planning-readiness.mjs`

O módulo valida o conteúdo, além da simples presença de arquivos:

- matriz de capacidades `CAP-###` no PRD;
- evidências `EVD-###` e buscas de ausência `ABS-###` no baseline;
- componentes `CMP-###` e deltas técnicos na TechSpec;
- rastreabilidade entre PRD, baseline, TechSpec e tasks;
- duplicidade, itens desconhecidos, placeholders e referências incompletas;
- coerência entre o footprint arquitetural planejado e o distribuído às tasks.

O CLI local expõe isso por `verify --gate planning-ready`. Para upstream, o
gate deve ser opcional, compatível com layouts flat e nested, e não deve exigir
Jira, Figma, equipes ou qualquer sistema corporativo. As mensagens devem
explicar categoria (`completeness`, `correctness`, `coherence`, `warnings`) e
preservar o formato JSON já usado pelo comando.

### 3. Formalizar o footprint arquitetural nominal

Diferenças distribuídas entre as skills locais de `flow-techspec`, `flow-tasks`,
`flow-run-task`, `flow-run`, `flow-review`, `flow-fix-review`, `flow-verify` e
`flow-plan` introduzem uma proteção genérica:

- a TechSpec declara, por componente `CMP-###`, arquivos, abstrações e
  registros de composição previstos;
- cada task recebe apenas o subconjunto autorizado;
- execução, review e verificação comparam o resultado real com o footprint
  aprovado;
- footprint novo ou incerto retorna o planejamento à TechSpec/tasks;
- a união das tasks deve equivaler exatamente ao footprint da TechSpec, sem
  itens ausentes, extras ou duplicados não justificados.

Isso reduz deriva arquitetural e é aplicável a qualquer linguagem ou stack.
Deve ser implementado como regra genérica de rastreabilidade, sem nomes de
projetos, convenções de DI ou padrões de uma empresa.

Arquivos de referência relacionados:

- `skills-src/flow-techspec/references/techspec-template.md`;
- `skills-src/flow-tasks/references/task-template.md`;
- `skills-src/flow-tasks/references/task-context-schema.md`;
- `skills-src/flow-verify/SKILL.md`;
- `skills-src/flow-review/SKILL.md`;
- `skills-src/flow-fix-review/SKILL.md`.

### 4. Adicionar ciclo de vida seguro para drafts

As skills locais de PRD, TechSpec e planejamento acrescentam o uso de:

- `_prd.draft.md`;
- `_baseline.draft.md`;
- `_techspec.draft.md`.

O comportamento genérico é:

1. manter o documento canônico aprovado enquanto uma revisão está pendente,
   pausada ou rejeitada;
2. gravar alterações em draft durante a revisão;
3. promover para o canônico somente após aprovação explícita;
4. reler e confirmar o canônico promovido;
5. remover somente o draft correspondente após a promoção bem-sucedida;
6. fazer `status`/`verify` tratarem draft pendente como fase incompleta.

Esse mecanismo evita perda de trabalho e mistura entre conteúdo aprovado e
rascunho. Deve ser incorporado ao fluxo upstream e coberto para criação,
atualização, rejeição e falha de promoção.

### 5. Detectar drift das skills instaladas

`src/lib/sync.mjs` e `src/commands/doctor.mjs` locais adicionam comparação
entre a skill canônica e a skill instalada, considerando transformações,
aliases e overlay de configuração. O `doctor` passa a acusar conteúdo gerado
desatualizado, além de problemas de arquivos de contexto.

É uma melhoria genérica de manutenção do pacote: depois de atualizar o pacote
ou a configuração, o usuário consegue saber se as skills locais precisam ser
ressincronizadas. A implementação upstream deve:

- comparar arquivos textuais após aplicar o transform correto;
- comparar arquivos binários por bytes;
- comparar conjunto de arquivos, não somente `SKILL.md`;
- considerar aliases e overlays sem marcar falsos positivos;
- manter a correção automática separada do diagnóstico.

### 6. Validar arquivos de contexto e regras configuradas

O local adiciona suporte operacional genérico a `workspace.rulesRoot`,
`projects.<name>.contextFiles`, `ruleSet`, `ruleFiles`, `contextChecks` e
`canonicalExamples`, incluindo verificação de existência e marcadores pelo
`doctor`, além da injeção desses contextos no planejamento.

O conceito é útil ao pacote original como mecanismo configurável de contexto
por projeto. A implementação upstream deve ser neutra: nomes, diretórios,
marcadores e conteúdo são fornecidos pelo consumidor. Não deve embutir a árvore
`rules/` da Frenet, arquivos de API específicos ou uma política de aprovação
corporativa.

Também deve ser decidido explicitamente se o contrato será mantido como
extensão opcional. A ausência desses campos precisa continuar válida para
projetos que usam somente o fluxo básico.

### 7. Template de baseline técnico

Arquivo local ausente no npm:

- `skills-src/flow-techspec/references/baseline-template.md`

O template organiza revisão por repositório, evidências, buscas de ausência,
padrões aplicáveis, valores operacionais observados e divergências com o PRD.
É um artefato genérico valioso para tornar o baseline reproduzível antes do
desenho técnico.

Ao portar, manter a estrutura de evidência e remover campos que sejam apenas
governança local, como uma revisão obrigatória de regras centrais ou owners
específicos.

## Itens locais deliberadamente excluídos

Os itens abaixo existem no local ou aparecem nas diferenças, mas não devem ser
levados ao pacote original como regra padrão porque são específicos da Frenet
ou de sua governança:

- `skills-src/frenet-api-swagger-first/SKILL.md` e `reference.md`, incluindo
  Swagger Codegen, stacks .NET, JARs, repositórios e módulos Frenet;
- gate e metadados de aprovação DBA (`dba_approval`, aprovador, data,
  evidência e bloqueio de tasks dependentes);
- exigências de Jira, Figma, `owner_team`, `workstream`,
  `external_issue`, `design_refs` e papéis/links corporativos;
- nomes de repositórios, projetos, regras, arquivos e convenções internas da
  Frenet;
- qualquer regra de banco, integração, release ou sequência que decorra do
  modelo operacional interno da empresa.

Esses itens podem permanecer em um pacote/overlay Frenet separado ou em
configuração do consumidor; não devem virar comportamento obrigatório do
`flow-sdd` público.

## Priorização sugerida da feature upstream

1. `flow-micro-task` + manifesto, distribuição, README e testes.
2. drafts seguros, por serem uma correção de confiabilidade do fluxo de
   planejamento.
3. baseline técnico e gate semântico de Planning Ready.
4. footprint arquitetural nominal, com testes de equivalência e integração
   nos gates de execução/review.
5. diagnóstico de drift das skills e contexto configurável por projeto.

## Critérios de aceite propostos

- Um projeto genérico instala e executa `flow-micro-task` sem depender de
  configuração Frenet.
- `verify --gate planning-ready` detecta ausência, duplicidade e referências
  inconsistentes entre PRD, baseline, TechSpec e tasks, retornando JSON estável.
- Um draft pendente nunca substitui o documento canônico aprovado e só é
  removido após promoção confirmada.
- O footprint agregado das tasks é comparado nominalmente ao da TechSpec.
- `doctor` identifica skill instalada divergente e contexto configurado ausente
  ou com marcador alterado.
- O fluxo básico continua funcionando sem `rulesRoot`, regras centrais,
  Jira/Figma, DBA ou metadados corporativos.
- Testes unitários/smoke cobrem layouts flat e nested, aliases, falhas de
  promoção, drafts rejeitados e projetos multi-repositório.

## Conclusão

O maior delta genérico do pacote local não é a hierarquia de iniciativas — ela
já está presente no npm `0.3.0` —, mas a camada de rigor e segurança ao redor
do planejamento e da execução. A atualização upstream deve portar essas
capacidades como extensões opcionais e neutras, mantendo as regras Frenet em
uma camada de configuração/skills específicas.
