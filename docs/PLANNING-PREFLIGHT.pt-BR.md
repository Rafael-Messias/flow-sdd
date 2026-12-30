# Preflight de planejamento por fase

Este guia permite reproduzir a contribuição em um checkout do `flow-sdd` público e testar a CLI antes de uma publicação no npm. A base é a versão `0.4.0`, commit `3deef00838530260a99c6d821a043ce513d7baba`. Os exemplos usam Git, Node.js 24 e npm, a partir da raiz do repositório.

## Executar a implementação em outra máquina

Em um diretório de trabalho novo, obtenha a revisão do [PR nº 2](https://github.com/Rafael-Messias/flow-sdd/pull/2) diretamente do repositório original. Essa referência também funciona para contribuições enviadas por um fork.

```sh
git clone https://github.com/Rafael-Messias/flow-sdd.git
cd flow-sdd
git fetch origin refs/pull/2/head:refs/heads/review/planning-preflight
git switch review/planning-preflight
npm ci
npm run build
npm run lint
npm test
node ./bin/flow-sdd.js help
```

Os resultados esperados são `build check passed`, `manifest lint passed` e `smoke tests passed`. A ajuda de `verify` deve listar `--stage` e `--drafts`. Chamar o binário pelo checkout garante que o teste usa o código do PR. O pacote publicado como `flow-sdd@0.4.0` é a referência anterior à mudança.

Para usar o checkout em um projeto existente, passe o diretório que contém `tasks/` em `--project`. O comando abaixo aceita o nome da feature, seu caminho ou seu ID qualificado.

```sh
node ./bin/flow-sdd.js verify --project "../meu-projeto" --feature checkout --stage baseline --drafts --json
```

## Contrato da CLI

| Fase | O que o verificador acrescenta às fases anteriores |
| --- | --- |
| `prd` | Presença do PRD, definições de capacidades `CAP-###`, duplicatas e placeholders. |
| `baseline` | Evidências `EVD-###`, buscas de ausência `ABS-###` e referências às capacidades do PRD. |
| `techspec` | Componentes `CMP-###`, referências a capacidades e evidências, deltas técnicos e escopo nominal de cada componente. |
| `tasks` | Lista `_tasks.md` e arquivos `task_*.md`, coerência entre ambos, dependências, cobertura de capacidades e componentes e correspondência do escopo das tasks com a TechSpec. |

A verificação é cumulativa. Um problema no PRD afeta as quatro fases. Um problema restrito às tasks só afeta a fase `tasks`. As regras semânticas e os formatos de tabela e frontmatter vêm do verificador público da `0.4.0`.

Por padrão, cada fase usa os arquivos canônicos. Com `--drafts`, a seleção acontece **por documento**. Por exemplo, a fase `techspec` pode usar `_prd.md`, `_baseline.draft.md` e `_techspec.draft.md` na mesma execução. Um rascunho existente com erro produz `FAIL` mesmo que o canônico esteja válido. Os arquivos de tasks são sempre os canônicos. A CLI apenas lê os artefatos.

O código de saída é `0` para `PASS` e `1` para `FAIL`. Uma seleção vazia falha no preflight. Em JSON, leia `verdict`, `stage` e `drafts` na raiz. Para uma feature, os detalhes ficam em `feature.planningPreflight`. Para várias, ficam em cada item de `features`. Um `PASS` de fase registra o resultado da verificação até aquele ponto. A aprovação do conteúdo continua com o responsável pela feature.

Use `verify` para a auditoria habitual e `verify --gate planning-ready` para o gate final sobre os canônicos. Ambos mantêm o comportamento e o formato de saída da `0.4.0`. O gate continua apontando drafts pendentes. A CLI rejeita fase desconhecida, `--drafts` sem fase e a combinação de `--stage` com `--gate`.

## Prova manual em um checkout limpo

O primeiro comando cria um exemplo descartável em `.temp/preflight-demo/`. Use-o uma vez no checkout novo. O arquivo é criado em modo exclusivo para preservar qualquer exemplo preexistente.

```sh
node -e "const fs = require('node:fs'); const dir = '.temp/preflight-demo/tasks/checkout'; fs.mkdirSync(dir, {recursive:true}); fs.writeFileSync(dir + '/_prd.draft.md', '# PRD\n\n## CAP-001 Confirmar pedido\n', {flag:'wx'});"
node ./bin/flow-sdd.js verify --project .temp/preflight-demo --feature checkout --stage prd --drafts --json
node ./bin/flow-sdd.js verify --project .temp/preflight-demo --feature checkout --stage prd
node ./bin/flow-sdd.js verify --project .temp/preflight-demo --feature checkout --stage baseline --drafts
node ./bin/flow-sdd.js verify --project .temp/preflight-demo --feature checkout --gate planning-ready
```

Execute os quatro comandos de verificação individualmente. O primeiro deve passar. O segundo deve apontar o PRD canônico ausente. O terceiro deve pedir a baseline. O último deve acusar o draft pendente e os demais artefatos ausentes. A suíte automatizada também cobre a passagem de todas as fases e o gate final com canônicos completos.

## Reaplicar ou reimplementar a mudança sobre a 0.4.0

Para reaplicar exatamente o patch em uma branch de trabalho, execute os comandos abaixo no clone que já contém a contribuição. O intervalo seleciona os commits do PR posteriores à base pública. Depois, execute os checks e o exemplo acima.

```sh
git switch -c reproduce/planning-preflight 3deef00838530260a99c6d821a043ce513d7baba
git cherry-pick 3deef00838530260a99c6d821a043ce513d7baba..review/planning-preflight
```

Para implementar em outra revisão, use a sequência abaixo. Ela descreve as interfaces e os testes necessários, independentemente da organização interna do checkout.

1. Em `src/cli.mjs`, aceite `--stage` com valor e `--drafts` como flag booleana de `verify`, inclusive pelo alias `flow-verify`. Atualize a ajuda. Em `src/commands/verify.mjs`, encaminhe a seleção e identifique a fase na saída em texto.
2. Em `src/lib/planning-readiness.mjs`, valide as combinações e delimite as fases de PRD até a fase pedida. Selecione o arquivo de cada documento antes de executar suas regras. Reuse o parser, os validadores de referências e a comparação de escopo da versão pública. Execute as regras de cobertura por task apenas quando as tasks entrarem no escopo.
3. Em `src/lib/workflow-verify.mjs`, preserve a resolução de features flat, aninhadas e por iniciativa. No preflight, agregue os resultados da fase selecionada. Na fase de tasks, reutilize também a validação estrutural da lista e dos arquivos individuais. Reserve pendências de review, homologação e promoção de drafts para a auditoria correspondente.
4. Em `scripts/test.mjs`, reutilize as fixtures públicas do gate para testar limites de fase, propagação de erros anteriores, precedência e fallback de drafts, master list ausente, combinações inválidas, seleção vazia, agregação e filtros. Execute também os testes anteriores de `verify` e `planning-ready` com os mesmos resultados.
5. Documente os comandos no README e indique a verificação opcional em `skills-src/flow-plan/SKILL.md`. O recurso usa a configuração e as dependências existentes. Nenhuma política de organização é necessária.
