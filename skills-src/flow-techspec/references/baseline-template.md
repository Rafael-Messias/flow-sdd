# Template de Baseline Tecnico

Use este template quando a exploracao precisar ser registrada de forma reproduzivel, especialmente antes de uma TechSpec validada pelo gate `planning-ready`. O baseline descreve o estado observado; nao antecipa o desenho futuro.

## Escopo da Revisao

- Feature e diretorio resolvido
- Projetos ou repositorios inspecionados
- Revisao, branch ou estado do workspace observado
- Data da coleta
- Limites conhecidos da exploracao

## Evidencias

Use IDs `EVD-###` unicos. Cada linha deve apontar para uma fonte concreta e registrar somente o que ela sustenta.

| ID | Projeto/Repositório | Local/Comando | Observação | Capacidades |
|---|---|---|---|---|
| EVD-001 | [projeto] | [arquivo:linha, simbolo, comando ou documento] | [fato observado] | CAP-001 |

## Buscas de Ausencia

Use IDs `ABS-###` unicos para buscas reproduziveis cujo resultado relevante foi a ausencia de um arquivo, simbolo, registro, contrato ou comportamento.

| ID | Projeto/Repositório e escopo | Busca/Comando | Resultado | Implicação | Capacidades |
|---|---|---|---|---|---|
| ABS-001 | [projeto e paths consultados] | [consulta ou comando] | [o que nao foi encontrado] | [efeito no desenho] | CAP-001 |

Nao transforme uma busca incompleta em prova de ausencia. Registre ferramentas indisponiveis, caminhos ignorados e outras limitacoes.

## Padroes Aplicaveis

| Padrao | Evidencias | Aplicacao provavel | Limites ou excecoes |
|---|---|---|---|
| [padrao arquitetural ou convencao] | EVD-001 | [onde orienta o desenho] | [quando nao se aplica] |

## Valores Operacionais Observados

| Tema | Valor observado | Evidencias | Relevancia para a TechSpec |
|---|---|---|---|
| [timeout, limite, volume, versao ou comportamento] | [valor] | EVD-001 | [impacto] |

## Divergencias com o PRD

| Capacidade | Evidencias | Divergencia ou restricao | Decisao necessaria |
|---|---|---|---|
| CAP-001 | EVD-001, ABS-001 | [lacuna, conflito ou "nenhuma"] | [pergunta, ADR ou "nenhuma"] |

## Lacunas e Confianca

- Evidencias ainda necessarias
- Buscas que precisam ser repetidas
- Hipoteses que nao podem ser tratadas como fatos
- Nivel de confianca e justificativa
