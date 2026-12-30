# flow-sdd

Installable `flow-*` skills package for a governed Spec-Driven Development workflow.

Created and maintained by Rafael Messias.

## SDD First

`flow-sdd` is an SDD workflow, not a loose prompt bundle.

Artifact chain:

`Initiative -> Explore -> PRD -> Baseline (optional) -> TechSpec -> Tasks -> Execute -> Review -> Fix -> Validation`

Operational loop:

- plan before implementation
- keep artifacts in sync with code
- review and remediate explicitly
- separate preliminary validation from final validation
- verify artifact coherence before claiming completion

## What It Adds

- installable `flow-*` skills package for Codex, Claude, and custom LLM/agent targets
- project-local sync driven by `flow.config.yaml`
- single-project and multi-project workspace support
- `flow-initiative` for an optional initiative hierarchy above independently executable features
- CLI introspection for `status`, `next`, `verify`, `impact`, `projects`, and `contracts`
- task-aware next-step resolution with dependency checks
- multi-project verification for project ownership, cross-project dependencies, and recommended release artifacts
- optional semantic planning gate with `CAP`, `EVD`/`ABS`, `CMP`, and nominal footprint traceability
- `flow-micro-task` for bounded changes that do not need the full feature-planning route
- optional UX aliases such as `plan`, `review`, and `verify`

## Install

```bash
npm i -D flow-sdd
```

Initialize in a repository:

```bash
npx flow-sdd init --project . --tools codex,claude --profile strict
```

## CLI

```bash
npx flow-sdd list --json
npx flow-sdd init --project . --tools codex,claude --profile strict
npx flow-sdd update --project .
npx flow-sdd doctor --project . --strict
npx flow-sdd status --project . --feature shopping-cart
npx flow-sdd next --project . --feature shopping-cart
npx flow-sdd verify --project . --feature shopping-cart
npx flow-sdd verify --project . --feature shopping-cart --gate planning-ready
npx flow-sdd impact --project . --feature shopping-cart
npx flow-sdd projects --project . --feature shopping-cart
npx flow-sdd contracts --project . --feature shopping-cart
npx flow-sdd status --project . --initiative commerce
npx flow-sdd status --project . --feature commerce/checkout
npx flow-sdd verify --project . --feature commerce/checkout
```

## Workspace Modes

### Single project

Default mode. Existing repositories do not need extra metadata.

```yaml
profile: strict
defaultLanguage: en-US
workspace:
  mode: single
```

Typical structure:

```text
tasks/
  shopping-cart/
    _prd.md
    _baseline.md
    _techspec.md
    _tasks.md
    task_01.md
    task_02.md
```

### Initiatives and nested features

Use `flow-initiative` when a demand is broad enough to require a roadmap of independently planned features. The existing flat layout remains supported and can coexist with nested features:

```text
tasks/
  shopping-cart/
    _prd.md
    ...
  commerce/
    _initiative_prd.md
    _roadmap.md
    _design.md
    features/
      checkout/
        _prd.md
        _baseline.md
        _techspec.md
        _tasks.md
        task_01.md
```

For a flat feature, `id`, `qualifiedId`, and `name` are all `shopping-cart`, and `initiative` is `null`. For a nested feature, `id` and `qualifiedId` are both `commerce/checkout`, `name` is `checkout`, and `initiative` is `commerce`.

`--feature` accepts a path such as `tasks/commerce/features/checkout`, a qualified ID such as `commerce/checkout`, or a simple name such as `checkout` when that name is unique. If the same simple name exists in multiple initiatives, the CLI rejects it as ambiguous and lists the qualified IDs to use. `--initiative commerce` filters `status`, `next`, `verify`, `impact`, `projects`, and `contracts`; when combined with `--feature`, both selectors must refer to the same initiative.

JSON compatibility is additive: every feature representation gains `id`, `qualifiedId`, and `initiative` without losing existing fields. Full feature reports from `status` and `verify` also expose deterministic `parentDocuments`; flat features use an empty array.

### Multi-project

Use one workflow feature across multiple repositories or services.

```yaml
profile: strict
defaultLanguage: en-US

workspace:
  mode: multi-project

projects:
  storefront:
    path: ../storefront
    type: frontend
    stack: nextjs
  catalog-api:
    path: ../catalog-api
    type: api
    stack: node
  carts-api:
    path: ../carts-api
    type: api
    stack: node
  database:
    path: ../database
    type: database
    stack: postgres
```

Recommended feature structure:

```text
tasks/
  shopping-cart/
    _prd.md
    _baseline.md
    _techspec.md
    _tasks.md
    _impact-map.md
    _contracts.md
    _release-plan.md
    _rollback-plan.md
    task_001.md
    task_002.md
    task_003.md
```

Task files may include multi-project metadata:

```markdown
---
id: task_002
title: Implement cart API endpoint
status: pending
type: backend
complexity: medium
project: carts-api
repository: ../carts-api
area: backend
dependencies:
  - task_001
---
```

Tasks may also include optional hierarchy and coordination metadata:

```yaml
initiative: commerce
feature: checkout
workstream: api
owner_team: platform
external_issue: https://tracker.example/items/123
design_refs:
  - docs/design/checkout.md
```

All six fields are optional and are validated only when present. `initiative` and `feature` must match the nested path when applicable; `workstream`, `owner_team`, and `external_issue` accept non-empty project conventions without requiring a provider; and each `design_refs` item must be an HTTP(S) URL or a safe workspace-relative path.

## Choose the Planning Route

Use `flow-micro-task` for a small, bounded change with a known technical boundary. It creates a compact but compatible package: PRD capabilities (`CAP-###`), technical baseline evidence (`EVD-###` and `ABS-###`), TechSpec components (`CMP-###`) with a nominal footprint, and at least one task per affected repository.

Escalate to `flow-plan` when the work introduces an independent product capability, a new UI flow, a new or changed cross-repository contract, migration or backfill, coordinated rollout, or an uncertain architectural footprint. The micro route classifies first and does not implement code.

```text
Use `flow-micro-task` for the bounded cache-key correction described below.

Classify it first, create the minimum SDD artifacts and one task per affected repository, and escalate to `flow-plan` if the boundary is not actually small.
```

Both `flow-micro-task` and its `micro-task` alias are installed by the `strict` and `workspace` profiles. The `quick` profile keeps its existing lean route.

## Example: Shopping Cart Feature

### 1. Bootstrap the repo

```bash
npm i -D flow-sdd
npx flow-sdd init --project . --tools codex --profile strict
npx flow-sdd status --project .
```

### 2. Plan the feature in the LLM client

```text
Use `flow-plan` for a feature named `shopping-cart`.

Context:
- this is a product catalog website
- product listing and product detail pages already exist
- users can browse as guests
- the cart must support add item, remove item, change quantity, subtotal, and empty state
- checkout is out of scope for this feature

Generate the PRD, TechSpec, task breakdown, and a preliminary validation draft.
```

Expected artifacts:

- `tasks/shopping-cart/_prd.md`
- `tasks/shopping-cart/_baseline.md` when a reproducible baseline or `planning-ready` gate was requested
- `tasks/shopping-cart/_techspec.md`
- `tasks/shopping-cart/_tasks.md`
- `tasks/shopping-cart/task_*.md`

### 3. Inspect the plan from the terminal

```bash
npx flow-sdd status --project . --feature shopping-cart
npx flow-sdd next --project . --feature shopping-cart
npx flow-sdd verify --project . --feature shopping-cart
npx flow-sdd verify --project . --feature shopping-cart --gate planning-ready
```

#### Optional planning preflight

Run `verify --stage` (or its alias `flow-verify --stage`) to check a plan as you write it. Each stage includes the checks above it.

| Stage | Additional checks |
| --- | --- |
| `prd` | Capability definitions (`CAP`), duplicates and placeholders |
| `baseline` | Evidence (`EVD`), absence searches (`ABS`) and coverage of PRD capabilities |
| `techspec` | Components (`CMP`), capability and baseline links, technical deltas and nominal footprint per component |
| `tasks` | Task list, frontmatter, dependencies, capability and component coverage, and exact footprint assignments |

For example, if checkout has only a valid `_prd.draft.md`, the first command passes. The second reports a missing `_prd.md`. The final gate still reports the pending draft and missing artifacts.

```bash
npx flow-sdd verify --feature checkout --stage prd --drafts --json
npx flow-sdd verify --feature checkout --stage prd
npx flow-sdd verify --feature checkout --gate planning-ready
```

By default, preflight reads canonical files. With `--drafts`, it prefers each available PRD, baseline or TechSpec draft independently and uses the canonical file only when that draft is absent. An empty or invalid draft fails the check. Tasks always use `_tasks.md` and `task_<number>.md`.

Preflight is read-only. A pass neither promotes drafts nor approves the plan. Use `--drafts` only with `--stage`. Run `--gate planning-ready` separately after promotion for the full audit and semantic checks.

JSON includes `stage`, `drafts` and `verdict` at the root and `planningPreflight` on each feature. The command exits with 0 when all selected features pass and 1 when any fails or the selection is empty.

### 4. Execute in the LLM client

```text
Use `flow-run` for feature `shopping-cart`.

Implement the planned tasks end to end, keep task tracking updated, and stop when the feature is ready for structured review.
```

When you want to execute a single next task explicitly:

```text
Use `flow-run-task` for feature `shopping-cart` and task `task_02`.

Implement only this task, update task tracking, and stop after verification.
```

### 5. Review and fix

```text
Use `flow-review` for feature `shopping-cart`.

Review the implementation against the PRD, TechSpec, task files, and current code. Create a review round with concrete issues if problems are found.
```

If issues exist:

```text
Use `flow-fix-review` for feature `shopping-cart`.

Resolve the latest review issues, update the review files, and verify the result before closure.
```

### 6. Final validation

```text
Use `flow-validation-plan` for feature `shopping-cart`.

Generate the final validation package with scenarios for:
- add to cart from listing page
- add to cart from product detail page
- remove item
- change item quantity
- subtotal update
- empty-cart state
- stock-limit rejection
```

### 7. Final audit

```bash
npx flow-sdd status --project . --feature shopping-cart
npx flow-sdd verify --project . --feature shopping-cart
```

## Command Behavior

`status`

- detects the current workflow phase
- shows artifacts, blockers, dependency-blocked tasks, and next step
- groups work by project in multi-project mode

`next`

- recommends the next executable task
- does not suggest dependency-blocked tasks
- includes project ownership in multi-project mode

`verify`

- audits workflow artifacts by `completeness`, `correctness`, and `coherence`
- validates multi-project task ownership and configured projects
- flags cross-project dependencies and recommended release artifacts
- validates referenced code paths only when `workspace.validateCodePaths: true`
- keeps the existing audit as the default; `--gate planning-ready` opts into semantic checks
- under `planning-ready`, validates `CAP -> EVD/ABS -> CMP -> task` traceability and exact nominal footprint coverage
- reports semantic findings as `completeness`, `correctness`, `coherence`, and `warnings`

`impact`

- reads `_impact-map.md` when present
- falls back to derived impacted-project data from task metadata

`projects`

- groups workflow progress by project
- useful for orchestration-heavy features

`contracts`

- checks `_contracts.md` for service contract sections
- useful when APIs, workers, or services integrate across projects

## Profiles

`strict`

- full governed workflow
- installs initiative planning, exploration, generic docs, feature planning, execution, review, verification, validation, and memory skills
- includes `flow-micro-task`

`quick`

- lean workflow for faster adoption
- installs exploration, planning, execution, review, and verification skills

`workspace`

- planning-centric profile
- installs initiative planning, exploration, generic docs, feature planning, task design, verification, and memory skills
- includes `flow-micro-task`

## Targets

Built-in targets:

- `codex` -> `.agents/skills/`
- `claude` -> `.claude/skills/`

Custom targets:

```yaml
tools:
  - codex
  - claude
  - gemini
  - cursor
toolTargets:
  gemini: .gemini/skills
  cursor: .cursor/skills
```

This lets the same package serve more than one LLM client without hardcoding provider-specific behavior into the repo.

## Config

`flow.config.yaml`

```yaml
profile: strict
tools:
  - codex
skills:
  - flow-explore
  - flow-initiative
  - flow-plan
  - flow-micro-task
  - flow-prd
  - flow-techspec
  - flow-tasks
  - flow-validate-tasks
  - flow-run-task
  - flow-run
  - flow-review
  - flow-fix-review
  - flow-verify
delivery: skills
aliases: true
defaultLanguage: en-US
workspace:
  mode: single
  validateCodePaths: false
projects: {}
context: |
  Product catalog platform with strict feature-level reviews.
rules:
  review:
    - Compare task files against _tasks.md before review.
    - Prefer flow-sdd verify before flow-review.
  testing:
    - Run focused tests before broad suites.
```

Notes:

- `workspace.mode` defaults to `single`
- `workspace.validateCodePaths` defaults to `false`; enable it explicitly to verify code and review file references
- `workspace.rulesRoot` is optional and defines the base for `ruleSet` and `ruleFiles`
- `contextFiles`, `ruleSet`, `ruleFiles`, `contextChecks`, and `canonicalExamples` are optional; omit all of them to preserve the basic flow
- the same five context extensions may be set per `projects.<name>` in multi-project workspaces
- `doctor` checks configured paths and markers, while planning receives only the applicable context paths
- `defaultLanguage` defines the fallback language for generated artifacts
- explicit user language requests still win
- `context` and `rules` are injected into installed `SKILL.md` files as a managed overlay
- extra agent/LLM targets can be added through `toolTargets`

Optional context extensions can be added only where they are useful:

```yaml
workspace:
  mode: single
  rulesRoot: .flow/rules
contextFiles:
  - docs/architecture.md
ruleSet:
  - shared.md
ruleFiles:
  - testing.md
contextChecks:
  - path: docs/architecture.md
    markers: ["Architecture"]
canonicalExamples:
  - examples/reference.md
```

The same five extension fields can be placed under `projects.<name>` for project-specific context. Context and example paths resolve from that project's root; rule sets and rule files resolve from `workspace.rulesRoot`. Configure only files that exist.

## Installed Names

Canonical skills:

- `flow-explore`
- `flow-doc-workshop`
- `flow-initiative`
- `flow-plan`
- `flow-micro-task`
- `flow-prd`
- `flow-techspec`
- `flow-tasks`
- `flow-validate-tasks`
- `flow-run-task`
- `flow-run`
- `flow-review`
- `flow-fix-review`
- `flow-verify`
- `flow-validation-plan`
- `flow-memory`

`flow-initiative` has no alias and is installed by the `strict` and `workspace` profiles, but not by `quick`. `flow-micro-task` and its `micro-task` alias use the same two profiles.

## Draft Lifecycle

`flow-prd`, `flow-techspec`, `flow-plan`, and `flow-micro-task` preserve `_prd.draft.md`, `_baseline.draft.md`, and `_techspec.draft.md` while review is pending, paused, or rejected. The last approved canonical document remains active until explicit approval, successful promotion, a full reread, and removal of only the corresponding draft. A pending planning draft keeps that phase incomplete even when an older canonical document exists.

Aliases:

- `explore`
- `docs`
- `plan`
- `micro-task`
- `prd`
- `propose`
- `techspec`
- `design`
- `tasks`
- `breakdown`
- `run`
- `review`
- `verify`

## Verification Model

Use both layers:

- `flow-sdd verify`: workflow and artifact audit
- `flow-sdd verify --gate planning-ready`: optional semantic traceability and nominal-footprint gate
- `flow-verify`: in-agent completion guard with fresh evidence expectations

## Generic Documents

Use `flow-doc-workshop` for repository documents outside the specialized SDD chain, such as:

- `README`
- `runbook`
- `migration guide`
- `onboarding doc`
- short `RFC`
- standalone `ADR`

## Guides

- [docs/ONBOARDING.md](docs/ONBOARDING.md)
- [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
- [RELEASING.md](RELEASING.md)
