---
name: flow-verify
description: Verifica alinhamento entre PRD, baseline, TechSpec, tarefas, reviews, validacao e codigo, alem de exigir evidencia fresca antes de afirmacoes de conclusao. Use no gate planning-ready quando solicitado, antes de flow-review, antes de fechar uma feature e quando houver risco de drift. Nao use para criar o planejamento.
---

# Verificacao de Alinhamento e Evidencia

## Visão Geral

`flow-verify` possui duas funcoes complementares:

1. auditar alinhamento entre artefatos e implementacao;
2. exigir evidencia fresca antes de qualquer afirmacao de conclusao.

O objetivo nao e substituir `flow-review`, e sim detectar drift e claims fracos antes que eles virem problema.

**Principio central:** evidencia antes de afirmacoes, sempre.

## Resolucao da Feature

1. Aceite caminho explicito somente para `tasks/<feature>/` ou `tasks/<initiative>/features/<feature>/`.
2. Aceite ID qualificado `initiative/feature` e resolva o diretorio nested correspondente.
3. Para nome simples, procure nos layouts flat e nested. Em mais de um match, liste os IDs qualificados e peca ID ou path; nao audite uma feature escolhida por heuristica.
4. Em nested, leia todos os arquivos Markdown diretamente em `tasks/<initiative>/` antes dos artefatos da feature.
5. A verificacao e normalmente somente leitura. Se um relatorio persistente for solicitado, grave-o apenas no diretorio resolvido da feature, nunca no pai nem em um flat homonimo.

## Camada 1: Auditoria de Alinhamento

Antes de concluir, revisar ou validar uma feature, verifique pelo menos estes eixos:

- **completude**: PRD, baseline quando exigido, TechSpec, `_tasks.md`, tarefas, reviews e validacao existem quando deveriam existir;
- **corretude**: frontmatters, referencias de arquivo, status e comandos de verificacao fazem sentido;
- **coerencia**: PRD, TechSpec, tarefas e codigo contam a mesma historia sem drift estrutural.

## Fluxo de Auditoria

1. Resolva o escopo.
   - Use caminho explicito, ID qualificado ou nome simples conforme a resolucao acima.
   - Registre o diretorio resolvido, o nome da feature e a iniciativa, quando houver.

2. Leia o conjunto minimo de artefatos.
   - `_prd.md`
   - `_baseline.md`, quando existir ou quando o gate for solicitado
   - `_techspec.md`
   - `_tasks.md`
   - `task_NN.md`
   - ADRs
   - `reviews-NNN/`
   - artefatos de validacao, se existirem
   - para nested, documentos Markdown do pai

3. Compare os artefatos entre si e com o workspace.
   - Tarefas completas devem bater com `_tasks.md`.
   - Dependencias devem apontar para tarefas reais.
   - Reviews devem apontar para arquivos reais ou justificar `unknown`.
   - Validacao nao deve parecer concluida se execucao ou review ainda estao abertas.
   - Em nested, confira se PRD, TechSpec e tasks da feature permanecem coerentes com objetivos, restricoes e roadmap do pai, sem exigir que copiem seus textos.
   - Quando `initiative` ou `feature` aparecer no frontmatter de uma task, confira correspondencia com o path resolvido.
   - Resolva dependencias de task somente dentro da feature; referencias entre features devem permanecer no roadmap da iniciativa.
   - Trate `_prd.draft.md`, `_baseline.draft.md` e `_techspec.draft.md` como revisoes pendentes, nunca como substitutos dos canonicos, e nao os remova durante a auditoria.

4. Reporte gaps por categoria.
   - **Completude**
   - **Corretude**
   - **Coerencia**
   - **Warnings** para lacunas justificadas e nao bloqueantes

5. Recomende o proximo passo.
   - `flow-tasks`
   - `flow-run`
   - `flow-review`
   - `flow-fix-review`
   - `flow-validation-plan`
   - ou bloqueio manual quando houver inconsistencia estrutural

## Gate Planning Ready Opcional

Execute esta camada somente quando o usuario ou o fluxo pedir `planning-ready`. Sem esse pedido, artefatos legados sem IDs ou baseline continuam validos segundo a auditoria existente.

1. Valide completude semantica.
   - PRD com `CAP-###` unicos, criterios observaveis e sem placeholders.
   - Baseline canonico com `EVD-###` e `ABS-###` reproduziveis; qualquer draft pendente e erro de completude.
   - TechSpec com `CMP-###`, Deltas Tecnicos e footprint nominal sem globs nem placeholders.
   - Tasks com listas `capabilities` e `components` e uma tabela `Footprint Autorizado`.
2. Valide corretude e referencias.
   - IDs nao podem ser duplicados, desconhecidos ou reutilizados com outro significado.
   - Toda CAP deve chegar a ao menos um CMP e uma task; todo CMP deve referenciar CAP e EVD/ABS existentes.
   - Toda linha de footprint usa categoria `file`, `abstraction` ou `composition` e acao `create`, `modify` ou `remove`.
3. Valide coerencia nominal.
   - Compare as tuplas `Componente, Categoria, Acao, Identificador nominal` da TechSpec com a uniao das tasks.
   - Itens ausentes, extras ou duplicados sem justificativa sao falha.
   - Depois da implementacao, compare tambem arquivos, abstracoes e pontos de composicao reais com o conjunto aprovado.
4. Reporte nas categorias `completeness`, `correctness`, `coherence` e `warnings`, preservando o formato de saida solicitado pelo chamador.

## Lei de Ferro

```text
NENHUMA AFIRMACAO DE CONCLUSAO SEM EVIDENCIA FRESCA DE VERIFICACAO
```

Se o comando de verificacao nao rodou na mensagem atual, seu resultado nao pode ser usado como prova.

## Função de Gate

```text
ANTES de afirmar status ou satisfacao:

1. IDENTIFIQUE: qual comando prova esta afirmação?
2. RODE: execute o comando completo e fresco.
3. LEIA: saída completa, exit code e falhas.
4. VERIFIQUE: a saida confirma a afirmacao?
   - Se NAO: relate o estado real com evidencia.
   - Se SIM: afirme com evidencia.
5. SÓ ENTÃO: faça a afirmação.
```

## Escopo

O escopo da verificação deve cobrir o escopo da afirmação:

- Afirmação estreita: rode o teste específico.
- Afirmação ampla: rode pipeline completo de formatação, lint, testes e build, ou o gate do projeto como `make verify`.

Verificação estreita não sustenta afirmação ampla. Se estiver em dúvida, rode o pipeline completo.

Pipeline verde nao prova requisitos atendidos. Para "tarefa concluida" ou "requisitos atendidos", confira entregaveis contra a especificacao original, linha por linha.

## Falhas Comuns

| Afirmação | Exige | Não Basta |
|----------|-------|-----------|
| Testes passam | Saída do comando com 0 falhas | Execução antiga |
| Linter limpo | 0 erros | Checagem parcial |
| Build OK | Exit code 0 | Logs aparentam bons |
| Bug corrigido | Sintoma original testado | Código alterado |
| Regressão coberta | Ciclo vermelho-verde | Passou uma vez |
| Agente concluiu | Diff revisado | Relato do agente |
| Requisitos atendidos | Checklist linha a linha | Testes passando |

## Aplique Antes De

- Qualquer afirmacao de sucesso ou conclusao.
- Commit ou PR.
- Handoff que implique correcao.
- Avancar para proxima tarefa por conclusao.

## Gate Pré-Commit e Pré-PR

Antes de `git commit`:
1. Rode o pipeline completo.
2. Confirme zero erros, warnings e falhas.
3. Produza relatório de verificação com veredito PASS.
4. Só então faça commit.

Antes de PR:
1. Faça tudo acima.
2. Revise `git diff`.
3. Confirme que não há arquivos não relacionados staged.

## Relatório de Verificação

Toda verificação deve ser reportada assim:

```text
RELATÓRIO DE VERIFICAÇÃO
------------------------
Afirmação: [o que está sendo afirmado]
Comando: [comando exato]
Executado: [timestamp ou "agora, após todas as mudanças"]
Exit code: [0 ou não zero]
Resumo da saída: [linhas-chave, contagem de testes, resultado do build]
Warnings: [warnings ou "nenhum"]
Erros: [erros ou "nenhum"]
Veredito: PASS ou FAIL
```

Se o veredito for FAIL, nao use linguagem de conclusao. Diga o que falhou e o que resta.

## Quando Falhar

1. Leia a falha e identifique erro exato.
2. Diagnostique a causa raiz.
3. Corrija a menor causa real.
4. Revalide do zero.
5. Reporte com evidência.

Nunca declare sucesso parcial como suficiente, pule revalidacao, culpe ferramentas sem evidencia ou avance com verificacao falhando.
