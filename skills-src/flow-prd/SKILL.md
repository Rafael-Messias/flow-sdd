---
name: flow-prd
description: Cria um Documento de Requisitos de Produto (PRD) por brainstorming interativo com pesquisa paralela no código e na web. Use ao iniciar uma funcionalidade/produto, criar PRD ou amadurecer requisitos. Não use para especificação técnica, decomposição em tarefas ou implementação.
argument-hint: "[nome-ou-ideia-da-funcionalidade] [arquivo-de-ideia]"
---

# Criar PRD

Crie um PRD focado em negócio por meio de brainstorming estruturado.

<HARD-GATE>
NÃO crie nem sobrescreva `_prd.md` até que todas as etapas estejam completas e o usuário aprove o rascunho final. `_prd.draft.md` pode ser usado antes da aprovação somente quando a revisão exigir um artefato persistente.
NÃO pule a etapa de pesquisa: todo PRD deve ser enriquecido com contexto do código e do mercado.
NÃO pule interações com o usuário: o usuário deve participar dos pontos de decisão.
NÃO exija aprovação seção por seção: gere o rascunho completo e deixe o usuário revisar.
Isto vale para todo PRD, mesmo quando a demanda parecer simples.
</HARD-GATE>

## Perguntas

Quando esta skill mandar perguntar algo ao usuário, use a ferramenta interativa do runtime que apresenta a pergunta e pausa a execução até a resposta. Se ela não existir, faça a pergunta como a mensagem completa e pare. Não responda à própria pergunta nem continue sem entrada do usuário.

## Entradas

- Nome simples da funcionalidade, ID qualificado `initiative/feature`, caminho explícito do diretório da feature ou ideia de produto.
- Opcional: arquivo `_idea.md` existente como contexto primário.
- Opcional: arquivo `_prd.md` existente para modo de atualização.
- Opcional: idioma desejado para o artefato final.

## Resolução da Feature

1. Para caminho explícito, aceite somente um diretório de feature em `tasks/<feature>/` ou `tasks/<initiative>/features/<feature>/` e mantenha esse caminho como destino.
2. Para ID qualificado `initiative/feature`, resolva `tasks/<initiative>/features/<feature>/`.
3. Para nome simples, procure em `tasks/<feature>/` e `tasks/*/features/<feature>/`. Se houver mais de um resultado, liste os IDs qualificados e peça o ID ou caminho explícito; não escolha silenciosamente. Se não houver resultado e for criação, use `tasks/<feature>/`.
4. Em layout nested, leia os documentos Markdown diretamente em `tasks/<initiative>/`, incluindo `_initiative_prd.md` quando existir, antes da pesquisa da feature.
5. Grave PRD, draft e ADRs somente no diretório resolvido da feature. Nunca use um flat homônimo como fallback nem grave no diretório pai.

## Checklist

Crie uma tarefa para cada etapa e conclua em ordem:

1. **Determinar projeto e diretório**: resolver path, ID qualificado ou nome simples e criar o diretório da feature e `adrs/` quando necessário.
2. **Descobrir contexto**: explorar código e pesquisar mercado em paralelo.
3. **Entender a necessidade**: fazer 3 a 6 perguntas direcionadas sobre escopo e intenção.
4. **Apresentar abordagens de produto**: oferecer 2 a 3 opções com trade-offs e registrar ADR da escolha.
5. **Rascunhar o PRD**: usar o template canônico em `references/prd-template.md`.
6. **Revisar com o usuário**: apresentar o rascunho e iterar até aprovação.
7. **Promover o arquivo**: após aprovação explícita, publicar `_prd.md`, verificar a promoção e remover somente `_prd.draft.md`.

## Fluxo

1. Determine o nome do projeto e o diretório de trabalho.
   - Aplique a precedência de caminho explícito, ID qualificado e nome simples definida acima.
   - Registre o diretório resolvido e o ID qualificado, quando houver.
   - Leia `flow.config.yaml` quando existir para entender se o workspace é `single` ou `multi-project`.
   - Se `_idea.md` existir no diretório alvo, leia como contexto primário.
   - Se `_prd.md` já existir, leia e opere em modo de atualização.
   - Se `_prd.draft.md` já existir, retome esse draft; não o descarte nem o considere obsoleto porque `_prd.md` também existe.
   - Em nested, leia os Markdown do pai e separe suas restrições e objetivos do escopo próprio da feature.
   - Crie o diretório se ele não existir.
   - Crie `<diretório-resolvido>/adrs/` se não existir.

2. Descubra contexto por pesquisa paralela. Execute os dois trilhos antes de perguntar.
   - **Trilho A: código**: busque arquivos, padrões, modelos e integrações relacionados; resuma em 3 a 5 bullets.
   - **Trilho B: mercado e usuários**: faça 3 a 5 buscas web sobre tendências, concorrentes e expectativas; resuma em 3 a 5 bullets.
   - Apresente um resumo combinado ao usuário antes das perguntas. Se busca web não estiver disponível, declare a limitação e prossiga com o contexto do código.

3. Faça perguntas usando `references/question-protocol.md`.
   - Foque somente em O QUE os usuários precisam, POR QUE isso gera valor e QUEM são os usuários.
   - Pergunte sobre critérios de sucesso e restrições.
   - Em multi-project, pergunte também quais sistemas, serviços ou repositórios são impactados do ponto de vista de negócio.
   - Nunca pergunte sobre bancos, APIs, frameworks, arquitetura, testes ou estratégia de implementação.
   - Faça exatamente uma pergunta por mensagem. Quando houver opções razoáveis, use múltipla escolha com letras e uma opção "Outro".
   - Complete ao menos uma rodada de esclarecimento antes de apresentar abordagens.

4. Apresente abordagens de produto.
   - Ofereça 2 a 3 abordagens com trade-offs.
   - Comece pela recomendada e explique o motivo.
   - Aguarde o usuário escolher.
   - Após a escolha, leia `references/adr-template.md`, determine o próximo número em `<diretório-resolvido>/adrs/`, preencha a decisão e escreva `<diretório-resolvido>/adrs/adr-NNN.md`.

5. Rascunhe o PRD.
   - Sintetize a direção aprovada sem pedir aprovação seção por seção.
   - Crie ADR adicional para decisões relevantes de escopo feitas no processo.
   - Leia `references/prd-template.md` e preencha todas as seções.
   - Inclua "Registros de Decisão de Arquitetura" com links para ADRs em `adrs/`.
   - Quando houver `_initiative_prd.md`, referencie objetivos ou restrições do PRD pai por caminho ou seção; não copie seu conteúdo para o PRD da feature.
   - Aplique YAGNI: remova tudo que nao pertence ao menor recorte viavel desta entrega.
   - O PRD deve descrever capacidades do usuário e resultados de negócio.
   - Crie a seção "Matriz de Capacidades" com um `CAP-###` único para cada capacidade dentro do escopo, incluindo resultado de usuário ou negócio, critério observável e origem no PRD.
   - Preserve IDs existentes em atualizações. Não renumere para fechar lacunas, não reutilize um ID para outro significado e não associe `CAP-###` a não objetivos.
   - Em multi-project, preencha a seção de sistemas ou projetos impactados quando ela fizer sentido para a entrega.
   - So descreva rollout, fases de liberacao ou estrategia incremental quando isso realmente fizer parte da entrega.
   - Não inclua bancos, APIs, estrutura de código, frameworks, estratégia de testes ou decisões arquiteturais.
   - Escreva todo o conteúdo gerado no idioma explicitamente pedido pelo usuário.
   - Se o usuário não pedir idioma, siga o idioma padrão do projeto indicado no `Flow Package Overlay`.
   - Se o overlay não trouxer idioma, use `pt-BR`.
   - Mantenha tom claro, técnico e consistente.
   - Apresente o rascunho completo ao usuário.
   - Se a revisão precisar persistir o conteúdo, escreva ou atualize somente `<diretório-resolvido>/_prd.draft.md`; preserve `_prd.md` como última versão aprovada.

6. Revise com o usuário.
   - Pergunte pela ferramenta interativa:
     - "Aqui está o rascunho do PRD. Revise e escolha:"
     - A) Aprovado: salvar como está
     - B) Ajustar seções específicas
     - C) Reescrever uma seção
     - D) Descartar e recomeçar
   - Se B ou C, ajuste e apresente novamente. Se D, volte às perguntas.

7. Promova o PRD aprovado.
   - Exija aprovação explícita do conteúdo atual do rascunho.
   - Escreva o conteúdo aprovado em `<diretório-resolvido>/_prd.md` sem alterar outros artefatos.
   - Releia `_prd.md` por completo e confirme igualdade com a versão aprovada.
   - Remova somente `<diretório-resolvido>/_prd.draft.md`, e apenas se ele existir e a escrita, releitura e comparação tiverem sido bem-sucedidas.
   - Confirme que `_prd.md` existe e `_prd.draft.md` não existe. Qualquer falha mantém a fase aberta e o draft preservado.
   - Confirme o caminho resolvido.
   - Informe que o próximo passo é criar a TechSpec com `flow-techspec`.

## Lifecycle do Rascunho

- Trabalhe na conversa quando ela bastar; use `_prd.draft.md` quando a revisão exigir um artefato persistente.
- Preserve o draft enquanto a revisão estiver pendente, pausada ou rejeitada. Não remova um draft rejeitado sem decisão explícita.
- Se `_prd.md` e `_prd.draft.md` coexistirem, o canônico continua sendo a última versão aprovada e o draft representa uma atualização em revisão.
- Nunca sobrescreva o canônico antes da aprovação explícita nem conclua a fase enquanto o draft existir.
- A promoção só termina depois de escrever, reler e comparar o canônico, remover apenas o draft correspondente e verificar o estado final.

## Tratamento de Erros

- Se faltar contexto para uma seção, registre em "Perguntas em Aberto" em vez de adivinhar.
- Se a pesquisa web estiver indisponível, declare a limitação.
- Se o diretório alvo não puder ser criado, pare e informe o erro.
- Em modo de atualização, preserve seções que o usuário não pediu para mudar.
- Se escrita, releitura, comparação ou remoção falhar durante a promoção, preserve `_prd.draft.md`, não avance e reporte a etapa exata.

## Princípios

- Uma pergunta por vez.
- Múltipla escolha sempre que opções puderem ser previstas e trazer recomendação sempre que possível.
- YAGNI rigoroso.
- Aprovar abordagem, gerar rascunho completo e depois iterar.
- Foco de negócio; implementação pertence à TechSpec.
- `_idea.md` acelera o contexto quando existir.
- O PRD alimenta `flow-techspec`; foque em O QUE e POR QUE.
- Todo PRD deve seguir o template canônico.
- PRDs novos devem tornar as capacidades rastreáveis por `CAP-###`; documentos legados sem a matriz continuam utilizáveis enquanto o gate `planning-ready` não for solicitado.
- Todo conteúdo produzido por esta skill deve seguir a prioridade: idioma pedido pelo usuário, depois idioma padrão do projeto, depois `pt-BR`.
