---
name: flow-techspec
description: Cria baseline tecnico reproduzivel quando aplicavel e traduz requisitos de PRD em TechSpec por esclarecimento interativo. Use quando houver PRD e for necessario desenho tecnico, evidencias, footprint ou ADRs. Nao use para criar PRD, decompor tarefas ou implementar codigo.
argument-hint: "[nome-da-funcionalidade] [arquivo-prd]"
---

# Criar TechSpec

Traduza requisitos de negócio em especificação técnica detalhada.

<HARD-GATE>
NÃO crie nem sobrescreva `_baseline.md` ou `_techspec.md` até a revisão do respectivo artefato estar completa e o usuário aprovar seu conteúdo. `_baseline.draft.md` e `_techspec.draft.md` podem ser usados antes da aprovação quando a revisão exigir um artefato persistente.
NÃO pule exploração do código: toda TechSpec deve refletir a arquitetura existente.
NÃO pule interação com o usuário.
NÃO exija aprovação seção por seção: gere o rascunho completo e deixe o usuário revisar.
</HARD-GATE>

## Perguntas

Use a ferramenta interativa de perguntas quando disponível. Se não existir, faça a pergunta como mensagem completa e pare.

## Entradas

- Nome simples da funcionalidade, ID qualificado `initiative/feature` ou caminho explícito do diretório da feature.
- Opcional: `_prd.md` como entrada primária.
- Opcional: `_techspec.md` para modo de atualização.
- Opcional: pedido de baseline reproduzível ou do gate `planning-ready`.
- Opcional: idioma desejado para o artefato final.

## Resolução da Feature

1. Para caminho explícito, aceite somente um diretório de feature em `tasks/<feature>/` ou `tasks/<initiative>/features/<feature>/` e mantenha esse caminho como destino.
2. Para ID qualificado `initiative/feature`, resolva `tasks/<initiative>/features/<feature>/`.
3. Para nome simples, procure em `tasks/<feature>/` e `tasks/*/features/<feature>/`. Se houver mais de um resultado, liste os IDs qualificados e peça o ID ou caminho explícito; não escolha por heurística.
4. Em layout nested, leia os documentos Markdown diretamente em `tasks/<initiative>/` antes do PRD e da exploração técnica.
5. Grave baseline, TechSpec, drafts e ADRs somente no diretório resolvido da feature. Nunca use um flat homônimo como fallback nem grave no diretório pai.

## Checklist

1. **Coletar contexto**: ler PRD, ADRs e explorar arquitetura do código.
2. **Registrar baseline quando aplicável**: usar `references/baseline-template.md`, revisar e promover com segurança.
3. **Fazer perguntas técnicas**: 3 a 6 perguntas sobre arquitetura, dados, APIs, testes e operação.
4. **Criar ADRs**: registrar decisões técnicas relevantes.
5. **Rascunhar TechSpec**: usar `references/techspec-template.md`.
6. **Revisar com usuário**: apresentar rascunho e iterar.
7. **Promover arquivo**: após aprovação explícita, publicar `_techspec.md`, verificar a promoção e remover somente `_techspec.draft.md`.

## Fluxo

1. Colete contexto.
   - Aplique a precedência de caminho explícito, ID qualificado e nome simples definida acima.
   - Registre o diretório resolvido e o ID qualificado, quando houver.
   - Verifique `<diretório-resolvido>/_prd.md`; se existir, leia como entrada primária.
   - Se não houver PRD, peça descrição do que precisa de especificação técnica.
   - Leia `flow.config.yaml` quando existir para entender se o workspace é `single` ou `multi-project`.
   - Em nested, leia os Markdown do pai e trate suas decisões como objetivos e restrições; não as apresente como desenho técnico já decidido para a feature.
   - Leia ADRs em `<diretório-resolvido>/adrs/`.
   - Crie `<diretório-resolvido>/adrs/` se necessário.
   - Explore o código para padrões arquiteturais, componentes, dependências e stack.
   - Leia `_baseline.md` quando existir. Se `_baseline.draft.md` existir, retome esse draft antes do desenho e não o considere obsoleto porque o canônico também existe.
   - Se `_techspec.md` já existir, opere em modo de atualização.
   - Se `_techspec.draft.md` já existir, retome esse draft; não o descarte nem o considere obsoleto porque `_techspec.md` também existe.

2. Registre um baseline técnico quando solicitado ou quando a exploração precisar ser auditável.
   - O baseline é obrigatório quando o usuário solicitar o gate `planning-ready`; sua ausência continua válida no fluxo básico.
   - Leia `references/baseline-template.md` e registre `EVD-###` para fatos positivos e `ABS-###` para buscas de ausência reproduzíveis.
   - Relacione as evidências às `CAP-###` existentes. Não invente paths, símbolos, comandos, resultados ou certezas.
   - O baseline descreve o estado observado e suas lacunas; não antecipe a solução da TechSpec.
   - Se a revisão precisar persistir o conteúdo, escreva somente `_baseline.draft.md` e preserve `_baseline.md` como última versão aprovada.
   - Apresente o baseline ao usuário. Após aprovação explícita, escreva `_baseline.md`, releia por completo, compare com o conteúdo aprovado e só então remova `_baseline.draft.md`.
   - Se a promoção falhar, preserve o draft e não trate o baseline como concluído. Se o usuário optar por não criar baseline e o gate não foi solicitado, prossiga e registre a decisão.

3. Faça perguntas técnicas.
   - Foque em COMO implementar, ONDE componentes vivem e QUAIS tecnologias usar.
   - Cubra arquitetura, fronteiras de componentes, dados, APIs, integração, testes e desempenho.
   - So pergunte sobre rollout, ativacao gradual, migracoes ou compatibilidade entre versoes quando isso for relevante para a entrega.
   - Faça uma pergunta por mensagem.
   - Prefira múltipla escolha e inclua opção "Outro".

4. Crie ADRs para decisões relevantes.
   - Para cada decisão significativa, leia `references/adr-template.md`.
   - Determine o próximo número em `<diretório-resolvido>/adrs/`.
   - Preencha decisão, alternativas rejeitadas e consequências.
   - Use status "Aceito" e data atual.
   - Escreva `<diretório-resolvido>/adrs/adr-NNN.md`.

5. Rascunhe a TechSpec.
   - Leia `references/techspec-template.md` e preencha as seções aplicáveis.
   - A seção "Registros de Decisão de Arquitetura" é obrigatória e deve listar todos os ADRs criados.
   - Mesmo funcionalidades simples exigem pelo menos um ADR com a abordagem técnica principal e alternativas rejeitadas.
   - Aplique YAGNI: não proponha pacotes, diretórios ou abstrações sem necessidade.
   - Mapeie cada `CAP-###` do PRD para ao menos um `CMP-###` único. Preserve IDs em atualizações e não renumere para fechar lacunas.
   - Relacione cada `CMP-###` às `EVD-###` ou `ABS-###` que sustentam o delta quando houver baseline.
   - Declare os Deltas Técnicos e o footprint nominal de cada componente com as categorias `file`, `abstraction` e `composition` e ações `create`, `modify` ou `remove`.
   - Use identificadores exatos: path relativo para arquivo e `path#símbolo` ou `path#ponto-de-composição` para abstração e composição. Não use globs, placeholders ou itens incertos em um plano `planning-ready`.
   - O footprint novo ou incerto é pergunta aberta e impede o gate; não o esconda em uma task.
   - Mapeie todo objetivo e história do PRD para um componente técnico.
   - Em multi-project, mapeie explicitamente quais projetos, serviços ou repositórios serão impactados e quais contratos existirão entre eles.
   - Referencie seções do PRD sem duplicar contexto de negócio.
   - Referencie documentos da iniciativa quando forem relevantes, mas converta suas decisões em restrições verificáveis; derive e aprove o desenho próprio da feature em vez de copiar um desenho do pai.
   - Se o PRD trouxer estrategia de entrega, traduza isso tecnicamente em ativacao, rollout, compatibilidade, migracao e rollback. Se nao trouxer, trate a entrega como release unico simples e registre isso apenas se agregar clareza.
   - Quando a entrega envolver mais de um projeto, antecipe os artefatos auxiliares esperados no diretório resolvido, como `_impact-map.md`, `_contracts.md`, `_release-plan.md` e `_rollback-plan.md`.
   - Inclua exemplos de código só para interfaces centrais, no máximo 20 linhas cada.
   - A seção de Sequenciamento deve ter ordem numerada, com dependências explícitas após o primeiro passo.
   - Escreva todo conteúdo gerado no idioma explicitamente pedido pelo usuário.
   - Se o usuário não pedir idioma, siga o idioma padrão do projeto indicado no `Flow Package Overlay`.
   - Se o overlay não trouxer idioma, use `pt-BR`.
   - Mantenha tom claro e técnico.
   - Apresente o rascunho completo.
   - Se a revisão precisar persistir o conteúdo, escreva ou atualize somente `<diretório-resolvido>/_techspec.draft.md`; preserve `_techspec.md` como última versão aprovada.

6. Revise com o usuário.
   - Pergunte:
     - "Aqui está o rascunho da TechSpec. Revise e escolha:"
     - A) Aprovado: salvar como está
     - B) Ajustar seções específicas
     - C) Reescrever uma seção
     - D) Descartar e recomeçar
   - Se B ou C, ajuste e apresente novamente. Se D, volte às perguntas técnicas.

7. Promova a TechSpec aprovada.
   - Exija aprovação explícita do conteúdo atual do rascunho.
   - Escreva o conteúdo aprovado em `<diretório-resolvido>/_techspec.md` sem alterar outros artefatos.
   - Releia `_techspec.md` por completo e confirme igualdade com a versão aprovada.
   - Remova somente `<diretório-resolvido>/_techspec.draft.md`, e apenas se ele existir e a escrita, releitura e comparação tiverem sido bem-sucedidas.
   - Confirme que `_techspec.md` existe e `_techspec.draft.md` não existe. Qualquer falha mantém a fase aberta e o draft preservado.
   - Confirme o caminho resolvido.
   - Informe que o próximo passo é criar tarefas com `flow-tasks`.

## Lifecycle dos Rascunhos

- Trabalhe na conversa quando ela bastar; use `_baseline.draft.md` e `_techspec.draft.md` quando a revisão exigir artefato persistente.
- Preserve cada draft enquanto sua revisão estiver pendente, pausada ou rejeitada. Não remova um draft rejeitado sem decisão explícita.
- Se um canônico e seu draft coexistirem, o canônico continua sendo a última versão aprovada e o draft representa uma atualização em revisão.
- Nunca sobrescreva o canônico antes da aprovação explícita nem conclua a subfase enquanto o draft correspondente existir.
- Cada promoção só termina depois de escrever, reler e comparar o canônico, remover apenas o draft correspondente e verificar o estado final.

## Tratamento de Erros

- Se faltar PRD, prossiga com contexto do usuário e registre ausência no resumo.
- Se padrões arquiteturais conflitarem, documente e recomende uma opção.
- Se o usuário rejeitar a proposta, incorpore feedback.
- Se o diretório alvo não existir, crie.
- Em modo de atualização, preserve seções fora do escopo pedido.
- Se escrita, releitura, comparação ou remoção falhar durante a promoção, preserve `_techspec.draft.md`, não avance e reporte a etapa exata.
- Se a promoção do baseline falhar, preserve `_baseline.draft.md`; não use `_baseline.md` anterior como se representasse a exploração atual.

## Princípios

- Uma pergunta por vez.
- Múltipla escolha quando possível e trazer recomendação sempre que possível.
- YAGNI rigoroso.
- Rascunho completo, depois revisão.
- Foco técnico; negócio pertence ao PRD.
- Trade-offs são obrigatórios.
- A TechSpec alimenta `flow-tasks`.
- O baseline é uma subfase opcional desta skill no fluxo básico e obrigatória somente quando o gate `planning-ready` for solicitado.
- Todo conteúdo produzido deve seguir a prioridade: idioma pedido pelo usuário, depois idioma padrão do projeto, depois `pt-BR`, exceto identificadores técnicos.
