# Template de PRD da Iniciativa

Use este template para `tasks/<initiative>/_initiative_prd.md`. Preencha somente com informacoes confirmadas; mantenha campos opcionais ausentes ou nulos quando nao houver dado.

```markdown
---
initiative: <initiative-slug>
status: approved
owner: null
external_issue: null
---

# Iniciativa: <Nome da Iniciativa>

## Visao Geral

- Problema ou oportunidade: <qual problema amplo precisa ser resolvido>
- Publico ou contexto afetado: <quem ou o que e afetado>
- Valor esperado: <por que a iniciativa importa>

## Resultados e Indicadores

| Resultado observavel | Indicador | Situacao atual | Meta ou criterio | Horizonte opcional |
| --- | --- | --- | --- | --- |
| <resultado> | <como observar> | <baseline conhecido ou n/a> | <meta ou criterio> | <quando aplicavel> |

## Escopo

- <capacidade, jornada ou resultado incluido>

## Nao Objetivos

- <item explicitamente fora da iniciativa>

## Sistemas ou Capacidades Potencialmente Impactados

| Sistema ou capacidade | Impacto potencial | Observacao |
| --- | --- | --- |
| <nome generico> | <tipo de mudanca ou dependencia> | <incerteza relevante> |

## Restricoes, Riscos e Dependencias

| Tipo | Descricao | Resposta ou proximo passo |
| --- | --- | --- |
| Restricao | <limite confirmado> | <como respeitar> |
| Risco | <evento ou incerteza> | <mitigacao ou monitoramento> |
| Dependencia | <resultado ou decisao externa> | <condicao necessaria> |

## Features Candidatas

| Feature | Resultado observavel | Dentro da fronteira porque | Dependencias |
| --- | --- | --- | --- |
| `<feature-slug>` | <resultado entregue> | <relacao com a iniciativa> | <feature-slug ou nenhuma> |

## Historico de Mudancas

| Data | Mudanca | Motivo |
| --- | --- | --- |
| <AAAA-MM-DD> | <criacao ou revisao> | <contexto da decisao> |

## Perguntas em Aberto

- <pergunta ainda nao respondida>
```

## Diretrizes

- Use `status: approved` na criacao, pois o arquivo canonico so deve ser gravado depois da aprovacao; atualize o status quando o estado real mudar.
- Remova `owner` e `external_issue` ou mantenha `null` quando nao houver valor confirmado.
- Nunca use texto como `pending` para simular URL, issue ou identificador externo.
- Descreva resultados e fronteiras, nao a implementacao das features.
