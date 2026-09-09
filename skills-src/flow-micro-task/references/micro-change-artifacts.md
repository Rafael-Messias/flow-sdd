# Artefatos de Micro Mudanca

Use este formato somente depois de confirmar que a demanda cabe na rota de micro mudanca. Os documentos continuam compativeis com o lifecycle completo e podem ser expandidos depois sem trocar identificadores.

## `_prd.md`

Registre problema, resultado esperado, nao objetivos e uma matriz curta de capacidades. Cada capacidade deve ser unica e verificavel.

```markdown
# [Nome da mudanca] - PRD compacto

## Problema e Resultado

[Problema observado, usuario ou consumidor afetado e resultado esperado.]

## Matriz de Capacidades

| ID | Capacidade | Resultado de usuario ou negocio | Criterio observavel | Origem |
|---|---|---|---|---|
| CAP-001 | [comportamento entregue] | [resultado esperado] | [sinal verificavel] | [pedido do usuario] |

## Nao Objetivos

- [limite explicito]
```

## `_baseline.md`

Registre apenas observacoes reproduziveis. `EVD-###` ancora fatos encontrados; `ABS-###` documenta buscas executadas que nao encontraram um elemento esperado ou suspeito.

```markdown
# [Nome da mudanca] - Baseline tecnico compacto

## Evidencias

| ID | Projeto/Repositorio | Local/Comando | Observacao | Capacidades |
|---|---|---|---|---|
| EVD-001 | [projeto] | [arquivo:linha, simbolo ou comando] | [fato observado] | CAP-001 |

## Buscas de Ausencia

| ID | Projeto/Repositorio e escopo | Busca/Comando | Resultado | Implicacao | Capacidades |
|---|---|---|---|---|---|
| ABS-001 | [projeto e paths] | [consulta ou comando] | [elemento nao encontrado] | [efeito no desenho] | CAP-001 |
```

Se nenhuma busca de ausencia for relevante, explique isso no texto da secao; quando o gate `planning-ready` for solicitado, registre ao menos uma `ABS-###` reproduzivel.

## `_techspec.md`

Cada `CMP-###` referencia ao menos uma `CAP-###`. O texto deve declarar os Deltas Tecnicos, e todo item do footprint deve usar um tipo nominal aceito: `file`, `abstraction` ou `composition`.

```markdown
# [Nome da mudanca] - TechSpec compacta

## Matriz de Componentes e Deltas Tecnicos

| ID | Capacidades | Componente | Projeto ou repositorio | Delta tecnico | Evidencias |
|---|---|---|---|---|---|
| CMP-001 | CAP-001 | [componente] | [projeto] | [mudanca tecnica] | EVD-001, ABS-001 |

## Footprint Arquitetural Nominal

| Componente | Categoria | Acao | Identificador nominal |
|---|---|---|---|
| CMP-001 | file | modify | src/exemplo.ext |
| CMP-001 | abstraction | create | src/exemplo.ext#NomeDaAbstracao |
| CMP-001 | composition | modify | src/composicao.ext#registro |

## Validacao

- [comando ou observacao que prova CAP-001]
```

Use nomes exatos e estaveis. Caminhos sao relativos ao repositorio da task. Abstracoes usam o nome qualificado suficiente para evitar colisao. Pontos de composicao identificam nominalmente o registro, rota, container, modulo ou mecanismo equivalente.

## `_tasks.md` e `task_NN.md`

Crie uma task por repositorio afetado no minimo; um repositorio pode ter mais de uma task quando a decomposicao continuar pequena e independente. O frontmatter carrega a rastreabilidade e o subconjunto autorizado:

```yaml
---
id: task_01
status: pending
title: Aplicar a mudanca limitada
type: bugfix
complexity: low
project: projeto-quando-aplicavel
dependencies: []
capabilities: [CAP-001]
components: [CMP-001]
---
```

No corpo, descreva entregaveis, testes, limites e uma seção `## Footprint Autorizado` com a mesma tabela de quatro colunas da TechSpec. Nao autorize itens que nao aparecam no footprint da TechSpec. Compare conjuntos pela tupla `Componente, Categoria, Acao, Identificador nominal`; a uniao de todas as tasks deve cobrir exatamente a TechSpec.
