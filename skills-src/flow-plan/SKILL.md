---
name: flow-plan
description: Orquestra planejamento SDD em workers frescos, produzindo PRD, baseline tecnico quando aplicavel, TechSpec e tarefas validadas. Use para transformar uma ideia em um plano completo e, quando solicitado, aplicar o gate planning-ready. Nao use para micro mudanca limitada, implementar codigo ou revisar PR.
---

# Planejar Feature

Orquestre a fase de documentacao e planejamento SDD sem eliminar os gates interativos dos skills especializados.

## Regra Central

Rode cada fase em um worker/subagente fresco e isolado:

1. `flow-prd`
2. `flow-techspec`
3. `flow-tasks`
4. `flow-validate-tasks`
5. Opcional: `flow-validation-plan` em modo `preliminary`

Nao execute PRD, TechSpec e Tasks diretamente no contexto do orquestrador. Nao reutilize worker entre fases. Reutilize o mesmo worker apenas dentro da fase atual para preservar as perguntas, respostas e aprovacoes daquela fase.

Se o runtime nao permitir contexto fresco por worker, pare antes de iniciar e explique que a skill nao pode garantir controle de janela de contexto.

Leia `references/planning-context-isolation.md` antes de despachar o primeiro worker.

## Entradas

- Nome simples da funcionalidade, ID qualificado `initiative/feature`, caminho explicito do diretorio da feature ou caminho de arquivo de ideia.
- Opcional: slug desejado para uma feature flat em `tasks/<slug>/`.
- Opcional: `_idea.md`, `_prd.md` ou `_techspec.md` ja existente para modo de atualizacao.
- Opcional: pedir baseline tecnico reproduzivel e gate semantico `planning-ready`.

## Resolucao da Feature

1. Se a entrada for um caminho explicito, aceite somente um diretorio de feature em `tasks/<feature>/` ou `tasks/<initiative>/features/<feature>/` e use o caminho resolvido.
2. Se a entrada for `initiative/feature`, resolva para `tasks/<initiative>/features/<feature>/`.
3. Se for nome simples, procure tanto `tasks/<feature>/` quanto `tasks/*/features/<feature>/`. Se houver mais de um resultado, liste os IDs qualificados e peca `initiative/feature` ou o caminho explicito; nao escolha por heuristica.
4. Para uma feature nested, leia os arquivos Markdown diretamente em `tasks/<initiative>/` antes de iniciar as fases. Eles sao contexto pai, nao artefatos da feature.
5. Fixe o diretorio resolvido durante todo o plano. Todos os workers devem receber esse caminho e, quando nested, o ID qualificado; nenhum artefato pode ser redirecionado para um diretorio flat homonimo ou para a iniciativa.

Se a demanda abranger varias features ou ainda exigir definir uma fronteira de iniciativa, encaminhe para `flow-initiative` em vez de criar uma feature arbitraria.

## Preflight opcional por fase

Durante a revisao, voce pode conferir o planejamento ate a fase desejada com `--stage`. As verificacoes sao cumulativas na ordem `prd`, `baseline`, `techspec` e `tasks`. O exemplo abaixo confere o PRD antes da promocao.

```sh
flow-sdd verify --project <workspace> --feature <id-ou-path> --stage prd --drafts
```

Use `--drafts` somente com `--stage`. A opcao prefere o draft de cada documento (PRD, baseline e TechSpec) e usa o canonico quando aquele draft estiver ausente. Um draft vazio ou invalido falha. Sem a opcao, a verificacao usa os canonicos. A lista e os arquivos de tarefas sao sempre canonicos.

O preflight apenas le os artefatos. Um `PASS` nao aprova a fase, nao promove drafts e nao substitui a aprovacao explicita nem o gate `--gate planning-ready`. Execute o gate separadamente depois da promocao, quando solicitado.

## Fluxo

1. Resolva o diretorio de planejamento.
   - Aplique a precedencia de caminho explicito, ID qualificado e nome simples definida acima.
   - Derive um slug flat apenas quando a entrada representar inequivocamente uma unica feature nova fora de uma iniciativa.
   - Registre o diretorio resolvido e o ID qualificado, quando houver.
   - Identifique artefatos existentes: `_idea.md`, `_prd.md`, `_baseline.md`, `_techspec.md`, `_tasks.md`, drafts e `adrs/`.
   - Leia caminhos de contexto e regras configurados quando existirem e passe somente os paths aplicaveis ao worker da fase. Esses campos sao extensoes opcionais; sua ausencia nao bloqueia o fluxo basico.
   - Crie um checklist de fases com status `pending`.

2. Execute PRD em worker fresco.
   - Inicie um worker sem copiar a conversa do orquestrador.
   - Instrua o worker a usar `flow-prd`.
   - Passe somente nome/ideia, caminho de ideia se houver, diretorio resolvido, ID qualificado e caminhos dos documentos pai quando houver.
   - Quando o worker pedir entrada, repasse a pergunta ao usuario e aguarde resposta.
   - Envie a resposta do usuario ao mesmo worker da fase.
   - Repita ate o worker promover `<diretorio-resolvido>/_prd.md` com seguranca.
   - Verifique que `_prd.md` existe e `_prd.draft.md` nao existe antes de encerrar o worker.

3. Execute TechSpec em worker fresco.
   - Feche o worker de PRD.
   - Inicie outro worker sem copiar a conversa do orquestrador.
   - Instrua o worker a usar `flow-techspec`.
   - Passe o diretorio resolvido, o ID qualificado, o caminho de `_prd.md`, `_baseline.md` quando existir ou for solicitado, e os documentos pai.
   - Preserve todas as perguntas e aprovacoes tecnicas do worker.
   - Quando o baseline for produzido, preserve sua revisao e aprovacao dentro deste mesmo worker antes do desenho tecnico.
   - Verifique que `_techspec.md` existe e que `_baseline.draft.md` e `_techspec.draft.md` nao existem antes de encerrar o worker.

4. Execute Tasks em worker fresco.
   - Feche o worker de TechSpec.
   - Inicie outro worker sem copiar a conversa do orquestrador.
   - Instrua o worker a usar `flow-tasks`.
   - Passe o diretorio resolvido, o ID qualificado, `_prd.md`, `_baseline.md` quando existir, `_techspec.md` e os documentos pai.
   - Preserve a aprovacao explicita da decomposicao.
   - Verifique `_tasks.md` e arquivos `task_NN.md`.

5. Valide tarefas.
   - Use `flow-validate-tasks` no diretorio resolvido.
   - Se a validacao falhar, corrija somente problemas de metadata/estrutura reportados pela validacao ou retorne ao worker de tasks quando a correcao exigir decisao de decomposicao.
   - Nao conclua ate a validacao reportar `PASS` ou ate registrar bloqueio explicito.
   - Quando o usuario tiver solicitado o gate `planning-ready`, rode `flow-sdd verify --project <workspace> --feature <id-ou-path> --gate planning-ready` depois do `PASS` estrutural.
   - Se o gate falhar, retorne ao worker da fase responsavel por CAP, EVD/ABS, CMP ou footprint. Nao corrija semantica por heuristica no orquestrador.
   - Sem pedido do gate, nao exija baseline nem IDs de artefatos legados.

6. Ofereca rascunho preliminar de validacao.
   - Depois que `flow-validate-tasks` reportar `PASS`, pergunte explicitamente ao usuario se ele quer gerar agora um rascunho preliminar do plano de validacao.
   - Se o usuario recusar, siga para o resumo final sem gerar artefatos de validacao.
   - Se o usuario aceitar, inicie um worker fresco dedicado a `flow-validation-plan`.
   - Passe o diretorio alvo e deixe explicito que o modo de saida e `preliminary`.
   - Diga ao worker para gerar artefatos com nomes preliminares, como `_test_plan.preliminary.md` e `_validation_scenarios_<tool>.preliminary.md`.
   - Nao trate esse rascunho como validacao final; o objetivo e antecipar escopo, massa, ferramentas e riscos.
   - Se o worker precisar de perguntas adicionais, preserve a interacao com o usuario no mesmo worker dessa fase.

7. Resuma o resultado.
   - Liste caminhos gerados: `_prd.md`, `_baseline.md` quando produzido, `_techspec.md`, `_tasks.md`, `task_NN.md` e ADRs.
   - Se houve rascunho preliminar, liste tambem `_test_plan.preliminary.md`, `_validation_scenarios_<tool>.preliminary.md` e artefatos preliminares equivalentes.
   - Informe se cada fase usou contexto fresco.
   - Informe se o rascunho preliminar foi gerado, recusado pelo usuario ou adiado.
   - Informe se `planning-ready` foi solicitado e seu resultado; nao apresente a auditoria padrao como se fosse esse gate.
   - Informe o proximo passo recomendado: `flow-run`.

## Interacao Com Usuario

- Preserve uma pergunta por vez quando o worker perguntar.
- Nao responda perguntas pelo usuario.
- Nao aprove rascunhos pelo usuario.
- Nao transforme uma escolha do usuario em outra opcao; repasse a resposta de forma fiel ao worker.
- Se o usuario pedir ajuste, envie o ajuste ao worker da fase atual e aguarde novo rascunho/aprovacao.
- A pergunta sobre rascunho preliminar de validacao deve ser objetiva e acontecer somente apos `flow-validate-tasks` concluir com `PASS`.

## Lifecycle dos Drafts

- Uma fase pode trabalhar somente na conversa. Quando a revisao exigir persistencia, use `_prd.draft.md`, `_baseline.draft.md` ou `_techspec.draft.md` no diretorio resolvido.
- Preserve o draft enquanto estiver pendente, pausado ou rejeitado, inclusive quando ja existir um arquivo canonico aprovado. A existencia do canonico nao torna o draft obsoleto.
- Nao avance da fase de PRD ou TechSpec enquanto qualquer draft correspondente, inclusive o baseline, existir.
- Depois da aprovacao explicita, o worker deve escrever o conteudo aprovado no arquivo canonico, reler o canonico completo, confirmar igualdade com a versao aprovada e somente entao remover o draft correspondente.
- Confirme ao final da promocao que o canonico existe e o draft nao existe. Falha de escrita, releitura, comparacao ou remocao mantem a fase aberta e o draft preservado.
- Nunca remova draft rejeitado nem sobrescreva um canonico antes de uma decisao explicita do usuario.

## Orcamento do Contexto do Orquestrador

Mantenha no contexto pai apenas:

- Slug e diretorio alvo.
- Fase atual.
- Caminhos dos artefatos.
- Resultado resumido do gate opcional e contagens de CAP/EVD/ABS/CMP, sem copiar tabelas completas.
- Status resumido de cada worker.
- Bloqueios e decisoes do usuario em uma frase cada.

Nao cole PRD completo, TechSpec completa, listas longas de tarefas, diffs, logs completos ou arquivos fonte no contexto pai. Quando um rascunho longo precisar de aprovacao, prefira artefato em arquivo e repasse ao usuario o caminho e as opcoes de revisao.

## Templates de Prompt Para Workers

### Worker de PRD

```text
Use flow-prd para criar ou atualizar o PRD desta feature.

Nome/ideia: <nome-ou-ideia>
Caminho de ideia, se houver: <arquivo-ou-vazio>
ID qualificado, se houver: <initiative/feature-ou-vazio>
Diretorio alvo resolvido: <diretorio-resolvido>
Documentos Markdown da iniciativa, se houver: <paths-ou-vazio>

Modo obrigatorio: estritamente interativo. Quando precisar de pergunta, escolha ou aprovacao do usuario, emita exatamente uma pergunta/opcoes e pare. Nao responda pelo usuario. Nao prossiga sem entrada explicita.

Controle de contexto: nao cole conteudo longo na resposta final ao orquestrador. Quando a revisao exigir arquivo, preserve _prd.draft.md ate a promocao segura. O arquivo canonico _prd.md so pode ser criado ou atualizado apos aprovacao explicita, releitura e comparacao.
```

### Worker de TechSpec

```text
Use flow-techspec para criar ou atualizar a especificacao tecnica desta feature.

ID qualificado, se houver: <initiative/feature-ou-vazio>
Diretorio alvo resolvido: <diretorio-resolvido>
PRD: <diretorio-resolvido>/_prd.md
Baseline tecnico: <diretorio-resolvido>/_baseline.md quando solicitado ou aplicavel
Documentos Markdown da iniciativa, se houver: <paths-ou-vazio>
Contextos e regras opcionais configurados: <paths-aplicaveis-ou-vazio>
Gate planning-ready solicitado: <sim|nao>

Modo obrigatorio: estritamente interativo. Preserve perguntas tecnicas e aprovacao final. Nao prossiga sem entrada explicita do usuario.

Controle de contexto: retorne perguntas, opcoes e caminhos. Evite colar documentos longos no contexto do orquestrador. Quando a revisao exigir arquivo, preserve _baseline.draft.md ou _techspec.draft.md ate a promocao segura. Cada canonico so pode ser criado ou atualizado apos aprovacao explicita, releitura e comparacao.
```

### Worker de Tasks

```text
Use flow-tasks para decompor a feature em tarefas executaveis.

ID qualificado, se houver: <initiative/feature-ou-vazio>
Diretorio alvo resolvido: <diretorio-resolvido>
PRD: <diretorio-resolvido>/_prd.md
Baseline: <diretorio-resolvido>/_baseline.md quando existir
TechSpec: <diretorio-resolvido>/_techspec.md

Modo obrigatorio: estritamente interativo. Apresente a decomposicao para aprovacao e pare. Nao aprove pelo usuario.

Controle de contexto: retorne perguntas, opcoes e caminhos. Evite colar documentos longos no contexto do orquestrador. Gere _tasks.md e task_NN.md somente apos aprovacao.
```

### Worker de Validacao Preliminar

```text
Use flow-validation-plan para gerar um rascunho preliminar do plano de validacao desta feature.

ID qualificado, se houver: <initiative/feature-ou-vazio>
Diretorio alvo resolvido: <diretorio-resolvido>
Modo de saida: preliminary

Modo obrigatorio: estritamente interativo. Pergunte somente o minimo necessario para produzir um rascunho acionavel. Se a informacao nao for necessaria agora, registre como pergunta em aberto em vez de bloquear o rascunho.

Controle de contexto: retorne perguntas, opcoes e caminhos. Gere artefatos preliminares com nomes distintos dos finais, como _test_plan.preliminary.md e _validation_scenarios_<tool>.preliminary.md.
```

## Criterios de Conclusao

- `_prd.md`, `_techspec.md`, `_tasks.md` e `task_NN.md` existem ou ha bloqueio documentado; `_baseline.md` existe quando o gate solicitado o exigir.
- `_prd.draft.md`, `_baseline.draft.md` e `_techspec.draft.md` nao existem quando suas fases forem consideradas concluidas.
- As aprovacoes exigidas pelos skills de PRD, TechSpec e Tasks foram obtidas do usuario.
- Cada fase rodou em worker fresco distinto.
- `flow-validate-tasks` reportou `PASS` ou o motivo de falha esta claro.
- Quando solicitado, o gate `planning-ready` reportou `PASS` ou o bloqueio semantico esta claro.
- Quando o usuario pediu rascunho preliminar, os artefatos preliminares existem ou o bloqueio esta documentado.
- O resumo final contem caminhos e proximo passo.
