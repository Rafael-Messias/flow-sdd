# Template de Roadmap da Iniciativa

Use este template para `tasks/<initiative>/_roadmap.md`. O roadmap expressa sequencia e dependencias entre resultados; nao exige tracker externo nem handoff de fornecedor.

```markdown
---
initiative: <initiative-slug>
status: approved
---

# Roadmap: <Nome da Iniciativa>

## Features Candidatas

| Sequencia | Feature | Resultado observavel | Status | Depende de |
| ---: | --- | --- | --- | --- |
| 1 | `<feature-slug>` | <resultado que pode ser validado> | candidate | nenhuma |
| 2 | `<feature-slug>` | <resultado que pode ser validado> | candidate | `<feature-slug>` |

## Logica de Sequenciamento

1. `<feature-slug>` primeiro porque <fundamento baseado em valor, risco ou dependencia>.
2. `<feature-slug>` depois porque <dependencia ou aprendizado necessario>.

## Dependencias entre Features

| Feature | Tipo de dependencia | Feature predecessora | Condicao de liberacao |
| --- | --- | --- | --- |
| `<feature-slug>` | <resultado, contrato, decisao ou aprendizado> | `<feature-slug>` | <condicao observavel> |

## Criterios para Iniciar Planning

Uma feature pode seguir para `flow-plan` quando:

- seu problema e resultado observavel estiverem claros;
- sua fronteira nao se sobrepuser a outra feature candidata;
- dependencias bloqueantes estiverem resolvidas ou explicitamente tratadas;
- riscos e perguntas que mudariam a fronteira estiverem respondidos;
- houver contexto suficiente para produzir PRD e TechSpec da feature sem inventar requisitos.

## Historico de Mudancas

| Data | Mudanca | Motivo |
| --- | --- | --- |
| <AAAA-MM-DD> | <criacao, reordenacao, inclusao ou remocao> | <contexto da decisao> |
```

## Diretrizes

- Use status reais e genericos, por exemplo `candidate`, `ready-for-planning`, `planned`, `in-progress`, `completed`, `paused` ou `cancelled`.
- Mantenha cada resultado verificavel sem descrever detalhes de implementacao.
- Use `nenhuma` quando nao houver dependencia; nao invente issue ou referencia externa.
