---
name: flow-run-task
description: Executa uma tarefa de PRD de ponta a ponta usando arquivo de tarefa, diretório de PRD, tracking e modo de auto-commit. Use quando o prompt trouxer uma especificação de tarefa que deve ser implementada, validada e refletida nos arquivos de tracking.
---

# Executar Tarefa de PRD

Execute uma tarefa de PRD desde exploração até atualização de tracking.

## Entradas

- Markdown de especificação da tarefa.
- Caminho do diretório do PRD.
- Caminho do arquivo da tarefa.
- Caminho da lista mestre `_tasks.md`.
- Modo de auto-commit.
- Opcional: diretório de memória do fluxo.
- Opcional: memória compartilhada.
- Opcional: memória da tarefa atual.

## Resolução da Feature

1. Se o chamador fornecer o diretório da feature ou um arquivo dentro dele, aceite somente `tasks/<feature>/` ou `tasks/<initiative>/features/<feature>/` e derive um único diretório resolvido.
2. Se receber ID qualificado `initiative/feature`, resolva o diretório nested correspondente.
3. Se receber nome simples, procure nos layouts flat e nested. Em mais de um match, liste os IDs qualificados e peça ID ou path; não execute até eliminar a ambiguidade.
4. Para nested, leia os arquivos Markdown diretamente em `tasks/<initiative>/` antes dos documentos e ADRs da feature.
5. Confirme que arquivo da tarefa e `_tasks.md` pertencem ao mesmo diretório resolvido. Grave memória, checkboxes, status e demais artefatos de tracking somente nele; nunca atualize o pai nem um flat homônimo.

As alterações de código continuam seguindo o escopo da tarefa no repositório; a restrição de destino acima se aplica aos artefatos e ao tracking do workflow.

## Fluxo

1. Aterre no repositório e no PRD.
   - Resolva a feature pelas regras acima e preserve seu caminho qualificado durante toda a execução.
   - Leia a especificação da tarefa.
   - Leia orientações do repositório indicadas pelo chamador.
   - Leia documentos do PRD, especialmente `_techspec.md` e `_tasks.md`.
   - Leia `_baseline.md` quando existir e extraia da task as referências `CAP-###`, `CMP-###` e a tabela `Footprint Autorizado` quando presentes.
   - Se houver qualquer draft de planejamento pendente, não use o canônico anterior para iniciar trabalho novo; reporte a fase incompleta.
   - Leia ADRs em `adrs/`.
   - Em nested, trate os Markdown do pai como contexto e restrições adicionais, sem substituir a tarefa ou a TechSpec local.
   - Se houver conflito entre tarefa, TechSpec e ADRs, pare e reporte.
   - Se houver caminhos de memória, use `flow-memory` antes de editar.
   - Reconcilie o estado atual do workspace.

2. Monte checklist de execução.
   - Extraia entregáveis, critérios de aceite e itens de validação/teste para checklist numerado.
   - Mostre o checklist antes da implementação.
   - Capture o sinal pré-mudança que prova que a tarefa ainda não está concluída.
   - Use o checklist como gate.
   - Quando houver footprint nominal, liste separadamente arquivos, abstrações e pontos de composição autorizados e confirme que cada linha existe na TechSpec.

3. Implemente.
   - Mantenha escopo estrito.
   - Siga padrões do repositório e APIs reais.
   - Registre trabalho fora de escopo como follow-up.
   - Não crie, altere ou remova item nominal fora do `Footprint Autorizado`, incluindo arquivos de teste e registros de composição.
   - Se um item novo for legitimamente necessário, pare antes de expandir a arquitetura e encaminhe a revisão para `flow-techspec` e `flow-tasks`.

4. Valide e faça auto-revisão.
   - Rode todos os comandos de teste/validação da tarefa.
   - Use `flow-verify` antes de qualquer afirmação de conclusão.
   - Faça auto-revisão e corrija bloqueios.
   - Compare o diff e as mudanças de símbolos/composição com as tuplas autorizadas. Ausência planejada, item extra ou ação divergente bloqueia a conclusão.

5. Atualize tracking.
   - Se houver memória, atualize-a primeiro.
   - Use os caminhos de tarefa e lista mestre confirmados dentro do diretório resolvido.
   - Marque subtarefas concluídas só com evidência.
   - Mude status para `completed` só após verificação limpa e auto-revisão.
   - Leia `references/tracking-checklist.md`.
   - Sequência: memória -> checkboxes -> status -> lista mestre -> commit se aplicável.

6. Commit.
   - Se auto-commit estiver ligado, crie um commit local após verificação, revisão e tracking.
   - Se desligado, deixe o diff pronto.
   - Nunca faça push automaticamente.

## Tratamento de Erros

- Se o sinal pré-mudança não puder ser reproduzido, registre o melhor baseline disponível.
- Se validação falhar, não altere status até resolver.
- Se tracking faltar, pare e reporte o caminho ausente.
- Se a task não tiver footprint, preserve o comportamento legado. Se a feature declarar footprint na TechSpec, a ausência na task é conflito de planejamento.
