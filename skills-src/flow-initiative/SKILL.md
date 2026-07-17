---
name: flow-initiative
description: Estrutura uma demanda ampla como iniciativa, definindo problema, resultados, fronteira, roadmap de features e direcao de experiencia antes do planejamento de cada feature. Use quando o trabalho abrange varias features relacionadas ou exige sequenciamento entre entregas. Nao use para uma feature isolada, criar PRD ou TechSpec de feature, decompor tarefas ou implementar codigo.
argument-hint: "[nome-ou-caminho-da-iniciativa]"
---

# Estruturar Iniciativa

Transforme uma demanda ampla em tres artefatos aprovados que orientem o planejamento independente de features.

<HARD-GATE>
NAO crie o diretorio da iniciativa, `features/` nem qualquer artefato antes de apresentar os tres rascunhos completos e receber aprovacao explicita do usuario.
NAO trate tracker, owner, handoff, ferramenta de design ou documentacao adicional como pre-requisito.
NAO crie PRD, TechSpec, tarefas ou codigo de uma feature.
</HARD-GATE>

## Perguntas

Quando precisar de informacao do usuario, use a ferramenta interativa do runtime quando existir. Caso contrario, faca uma pergunta curta como a mensagem completa e pare. Faca uma pergunta por vez e nao responda pelo usuario.

## Entradas

- Nome, slug ou caminho explicito da iniciativa.
- Problema ou oportunidade que motiva o trabalho.
- Opcional: idioma desejado para os artefatos.
- Opcional: caminhos de documentos locais adicionais.
- Opcional: referencias externas, owners, stakeholders, handoff ou referencias de design.

## Checklist

1. **Confirmar granularidade**: verificar se a demanda comporta duas ou mais features coerentes.
2. **Resolver o alvo com seguranca**: determinar `tasks/<initiative>/` sem permitir escape de `tasks/`.
3. **Coletar contexto**: ler configuracao, orientacoes locais, iniciativas irmas e somente documentos adicionais explicitamente indicados.
4. **Esclarecer a iniciativa**: alinhar problema, resultados, escopo, nao objetivos, riscos e features candidatas.
5. **Propor fronteira e roadmap**: separar features por resultado observavel, sequencia e dependencia.
6. **Rascunhar os tres artefatos**: usar os templates de PRD, roadmap e design da iniciativa.
7. **Obter aprovacao**: apresentar os tres rascunhos e iterar sem gravar arquivos.
8. **Materializar a iniciativa**: apos aprovacao, gravar os tres artefatos e criar `features/`.
9. **Validar e encaminhar**: validar YAML, links relativos e recomendar a primeira feature para `flow-plan`.

## Fluxo

1. Confirme que a demanda deve ser uma iniciativa.
   - Verifique se existem ao menos duas features candidatas com resultados distinguiveis, unidas por um mesmo objetivo.
   - Se a demanda couber em uma unica feature, nao crie a iniciativa; recomende `flow-plan`.
   - Se a fronteira ainda estiver incerta, esclareca o objetivo antes de propor a decomposicao.

2. Resolva o diretorio alvo.
   - Derive um slug lowercase em hyphen-case quando a entrada for um nome.
   - Use `tasks/<initiative>/` como raiz da iniciativa.
   - Se o usuario fornecer um caminho, normalize-o e confirme que ele representa um diretorio de iniciativa dentro de `tasks/`.
   - Rejeite path traversal, arquivo regular, caminho fora de `tasks/` e escape por symlink.
   - Se `_initiative_prd.md`, `_roadmap.md` ou `_design.md` ja existirem, leia-os e opere em modo de atualizacao.
   - Nao crie o diretorio nesta etapa.

3. Colete apenas o contexto disponivel e autorizado.
   - Leia `flow.config.yaml` quando existir.
   - Use `context` e `rules` como orientacao local opcional, sem transforma-los em gates nao solicitados.
   - Leia documentacao adicional somente quando o usuario fornecer um caminho explicito ou quando uma regra local referenciar explicitamente um documento existente.
   - Normalize cada caminho documental e leia apenas arquivos locais que permaneçam dentro do workspace ou de uma raiz configurada.
   - A ausencia de documentacao adicional nao bloqueia o intake.
   - Nao presuma nome nem local fixo para documentacao externa aos artefatos desta skill.
   - Nao abra URLs externas sem solicitacao do usuario e suporte do runtime.

4. Explore iniciativas irmas para evitar sobreposicao.
   - Procure em `tasks/*/` por diretorios que contenham `_initiative_prd.md`, `_roadmap.md` ou `_design.md`.
   - Leia apenas o necessario para comparar problema, escopo, resultados e features candidatas.
   - Aponte sobreposicoes, dependencias ou fronteiras conflitantes antes de continuar.

5. Esclareca a iniciativa.
   - Pergunte sobre problema, publico afetado, resultados observaveis, indicadores, escopo e nao objetivos.
   - Identifique restricoes, riscos, dependencias, sistemas ou capacidades potencialmente impactados e perguntas abertas.
   - Trate owner, referencia externa, handoff e referencias de design como opcionais; omita-os ou use `null`/lista vazia quando nao houver dado real.
   - Nunca use `pending` ou outro placeholder como URL ficticia.

6. Proponha a fronteira e o roadmap.
   - Defina features candidatas pequenas o bastante para planejamento independente e grandes o bastante para entregar resultado observavel.
   - Para cada feature, informe slug, resultado, status inicial, sequencia e dependencias de outras features.
   - Explique o que pertence a iniciativa e o que permanece fora dela.
   - Defina criterios genericos de prontidao para iniciar `flow-plan`, sem impor processo organizacional.

7. Prepare os tres rascunhos completos.
   - Leia `references/initiative-prd-template.md` e rascunhe `_initiative_prd.md`.
   - Leia `references/roadmap-template.md` e rascunhe `_roadmap.md`.
   - Leia `references/design-template.md` e rascunhe `_design.md`.
   - Mantenha o mesmo valor de `initiative` nos tres frontmatters.
   - Use o idioma solicitado pelo usuario; na ausencia, use o idioma padrao do `Flow Package Overlay`; se ele nao existir, use `pt-BR`.
   - Nao invente fatos. Registre lacunas em perguntas abertas.

8. Revise os rascunhos com o usuario.
   - Apresente os tres rascunhos antes de escrever qualquer arquivo.
   - Pergunte:
     - "Revise o PRD da iniciativa, o roadmap e o design. Escolha:"
     - A) Aprovar os tres e materializar a iniciativa
     - B) Ajustar partes especificas
     - C) Reabrir fronteira ou decomposicao
     - D) Descartar
   - Se B ou C, ajuste e apresente os tres rascunhos novamente.
   - Prossiga somente com aprovacao explicita da opcao A.

9. Materialize a iniciativa aprovada.
   - Crie `tasks/<initiative>/` e `tasks/<initiative>/features/`.
   - Grave `tasks/<initiative>/_initiative_prd.md`.
   - Grave `tasks/<initiative>/_roadmap.md`.
   - Grave `tasks/<initiative>/_design.md`.
   - Em modo de atualizacao, preserve conteudo fora do escopo aprovado e nao remova diretorios de features existentes.
   - Nao crie diretorios nem artefatos das features candidatas.

10. Valide antes de concluir.
   - Parseie o YAML frontmatter dos tres documentos e corrija qualquer erro.
   - Confirme que `initiative` corresponde ao slug do diretorio e que os status usados sao coerentes.
   - Verifique todos os links locais: devem ser relativos, resolver para arquivos existentes e permanecer dentro do workspace ou de uma raiz configurada.
   - Nao valide uma URL externa acessando-a; apenas preserve referencias fornecidas quando forem pertinentes.
   - Confirme que `features/` existe e que nenhum PRD, TechSpec ou arquivo de tarefa de feature foi criado.
   - Recomende a primeira feature pronta do roadmap para planejamento com `flow-plan`, usando `initiative/feature` ou o caminho qualificado.

## Tratamento de Erros

- Se a demanda nao justificar varias features, pare e recomende `flow-plan`.
- Se o alvo escapar de `tasks/`, for ambiguo ou conflitar com uma feature flat existente, pare e solicite outro slug ou caminho valido.
- Se houver sobreposicao relevante com iniciativa irma, apresente opcoes de fronteira antes dos rascunhos.
- Se faltar informacao, registre a lacuna em perguntas abertas em vez de inventar tracker, owner, design ou prazo.
- Se apenas parte dos rascunhos for aprovada, mantenha todos em memoria e nao grave nenhum arquivo.

## Principios

- Iniciativa coordena features; nao substitui seus artefatos de planejamento.
- Resultado observavel define a fronteira de cada feature.
- Contexto e regras locais orientam, mas integracoes externas permanecem opcionais.
- Tres rascunhos completos, uma aprovacao explicita, depois materializacao atomica.
- Nenhuma dependencia de fornecedor, estrutura organizacional ou caminho documental fixo.
