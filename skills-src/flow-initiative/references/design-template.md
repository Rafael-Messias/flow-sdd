# Template de Design da Iniciativa

Use este template para `tasks/<initiative>/_design.md`. Registre a direcao compartilhada de experiencia sem exigir ferramenta, arquivo externo ou handoff.

```markdown
---
initiative: <initiative-slug>
status: approved
handoff: null
design_origin: n/a
design_refs: []
---

# Design da Iniciativa: <Nome da Iniciativa>

## Visao da Experiencia

- Experiencia desejada: <como a situacao melhora para o publico afetado>
- Principios orientadores: <principios que devem permanecer entre features>
- Continuidade: <como as features formam uma experiencia coerente>

## Referencias

| Referencia | Tipo | Relevancia |
| --- | --- | --- |
| <caminho relativo ou referencia externa fornecida> | <repository, external, legacy ou outra> | <o que orienta> |

## Jornadas e Features

| Jornada ou etapa | Necessidade | Feature candidata | Resultado esperado |
| --- | --- | --- | --- |
| <etapa> | <necessidade> | `<feature-slug>` | <mudanca observavel> |

## Estados Compartilhados

| Estado | Comportamento esperado | Features afetadas |
| --- | --- | --- |
| Inicial ou vazio | <orientacao comum> | <feature-slugs> |
| Carregamento ou processamento | <orientacao comum> | <feature-slugs> |
| Sucesso | <orientacao comum> | <feature-slugs> |
| Erro ou indisponibilidade | <orientacao comum> | <feature-slugs> |

## Decisoes

| Decisao | Alternativas consideradas | Motivo | Impacto nas features |
| --- | --- | --- | --- |
| <decisao de experiencia> | <alternativas> | <trade-off> | <feature-slugs> |

## Perguntas em Aberto

- <pergunta de experiencia ainda nao respondida>
```

## Diretrizes

- Use `design_origin` generico, por exemplo `repository`, `external-tool`, `legacy` ou `n/a`.
- Remova `handoff` ou mantenha `null` quando nao existir um handoff real.
- Remova `design_refs` ou mantenha `[]` quando nao houver referencias confirmadas.
- Para arquivos locais, use links relativos que permaneçam dentro do workspace; nao invente URLs, IDs ou nomes de ferramentas.
- Mantenha decisoes no nivel compartilhado da iniciativa; o design detalhado pertence ao planejamento de cada feature.
