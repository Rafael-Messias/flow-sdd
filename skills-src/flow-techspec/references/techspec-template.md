# Template de TechSpec

Use este template para estruturar toda Especificação Técnica. Preencha com base nos esclarecimentos técnicos e na exploração do código. Omita seções sem aplicação e registre o motivo.

## Resumo Executivo

Visão técnica em 1 a 2 parágrafos:

- Decisões arquiteturais principais
- Estratégia de implementação
- Trade-off técnico principal

## Histórico de Revisões

| Versão | Data         | Autor   | Comentário        |
| :----- | :----------- | :------ | :---------------- |
| [1.0]  | [06/04/2026] | [Autor] | [breve descrição] |

## Arquitetura do Sistema

### Visão dos Componentes

Componentes, responsabilidades e relações:

- Nome, propósito e fronteiras
- Fluxo de dados
- Interações com sistemas externos

### Matriz de Componentes e Deltas Técnicos

Quando o planejamento adotar rastreabilidade semântica ou o gate `planning-ready`, use IDs `CMP-###` únicos e ligue cada componente a pelo menos uma capacidade `CAP-###` do PRD.

| ID | Capacidades | Componente | Projeto ou repositório | Delta técnico | Evidências |
|---|---|---|---|---|---|
| CMP-001 | CAP-001 | [nome e responsabilidade] | [projeto] | [criar, modificar ou remover] | EVD-001, ABS-001 |

### Footprint Arquitetural Nominal

Declare o conjunto exato planejado por componente. Use somente `file`, `abstraction` e `composition` como tipos nominais. Caminhos são relativos ao repositório; abstrações e pontos de composição devem ter nomes estáveis e sem ambiguidade.

| Componente | Categoria | Ação | Identificador nominal |
|---|---|---|---|
| CMP-001 | file | modify | src/caminho.ext |
| CMP-001 | abstraction | create | src/caminho.ext#NomeDaAbstracao |
| CMP-001 | composition | modify | src/composicao.ext#registro |

A união do footprint autorizado nas tasks deve ser exatamente igual a esta tabela. Justifique qualquer compartilhamento intencional de um mesmo item entre tasks; itens novos ou incertos exigem revisão da TechSpec e da decomposição antes da implementação.

Quando uma linha precisar pertencer a mais de uma task, cada task envolvida deve registrar `footprint_justifications` no frontmatter, mapeando a tupla exata `CMP|categoria|ação|item` para um motivo concreto e não vazio.

## Desenho de Implementação

### Interfaces Centrais

Interfaces ou tipos principais com exemplos de até 20 linhas:

- Contratos
- Assinaturas e tipos
- Convenções de erro

### Modelos de Dados

Entidades e relações:

- Campos e tipos
- Tipos de requisição e resposta
- Esquemas ou estruturas de armazenamento

### Endpoints de API

Superfície de API por recurso:

- Método, caminho e descrição
- Formato da requisição e campos obrigatórios
- Resposta e códigos de status

## Pontos de Integração

Sistemas externos e fronteiras:

- Serviço e propósito
- Autenticação/autorização
- Erros, retentativas e timeouts

## Análise de Impacto

| Componente   | Tipo de Impacto              | Descrição e Risco | Ação Necessária |
| ------------ | ---------------------------- | ----------------- | --------------- |
| [componente] | [novo/modificado/depreciado] | [mudança e risco] | [ação]          |

## Coordenação Multi-Project (Opcional)

Use esta seção quando a feature atravessar mais de um projeto, repositório ou serviço.

- Projetos impactados e responsabilidade técnica de cada um
- Dependências cross-project e ordem de implementação
- Contratos que devem existir ou evoluir entre serviços
- Artefatos auxiliares esperados em `tasks/<feature>/`, como `_impact-map.md`, `_contracts.md`, `_release-plan.md` e `_rollback-plan.md`

## Estratégia de Entrega e Ativação (Opcional)

Use esta seção quando a implementação exigir cuidado operacional além de um deploy simples.

- Modo de ativação: release único, feature flag, dark launch, rollout gradual ou migração
- Compatibilidade retroativa e convivência entre versões
- Migrações, backfills ou ordem operacional de ativação
- Kill switch, rollback e critérios de reversão

## Abordagem de Testes

### Testes Unitários

- Estratégia e componentes
- Mocks e fronteiras
- Cenários críticos e bordas

### Testes de Integração

- Componentes testados juntos
- Dados e setup
- Dependências de ambiente

## Sequenciamento de Desenvolvimento

### Ordem de Construção

1. [Primeiro componente]: sem dependências
2. [Segundo componente]: depende do passo 1
3. [Continuar cadeia de dependências]

### Dependências Técnicas

- Infraestrutura necessária
- Serviços externos
- Entregas de outros times ou componentes compartilhados

## Monitoramento e Observabilidade

- Métricas principais
- Eventos de log e campos estruturados
- Alertas e limiares

## Considerações Técnicas

### Decisões Principais

- Decisão: o que foi escolhido
- Justificativa: por que esta opção
- Trade-offs: o que foi sacrificado
- Alternativas rejeitadas

### Riscos Conhecidos

- Risco e probabilidade
- Mitigação
- Áreas que exigem pesquisa ou protótipo

## Registros de Decisão de Arquitetura

ADRs criados no brainstorming de PRD e desenho técnico:

- [ADR-NNN: Título](adrs/adr-NNN.md): resumo em uma linha
