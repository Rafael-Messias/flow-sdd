# Onboarding

## Goal

Get a repository to a usable `flow-*` workflow quickly, then move to the full governed mode when the team needs it.

## Quick path

Use this when the team wants the shortest path to exploration, planning, execution, and review.

```bash
npx flow-sdd init --project . --tools codex --profile quick
```

Recommended habit:

1. `explore` when the problem is still fuzzy.
2. `plan` when the feature needs the full planning chain.
3. `run` when the tasks already exist.
4. `verify` before review claims.
5. `review` after implementation stabilizes.

## Strict path

Use this when the repo needs the whole governed workflow, including validation planning and memory.

```bash
npx flow-sdd init --project . --tools codex,claude --profile strict
```

Recommended habit:

1. `flow-explore` when discovery is needed.
2. `flow-doc-workshop` for generic repository documents outside the SDD core.
3. `flow-initiative` when the demand needs multiple independently planned features.
4. `flow-micro-task` for a bounded technical change, or `flow-plan` for the full PRD + TechSpec + task chain.
5. Optionally run `flow-sdd verify --gate planning-ready` when semantic traceability is required.
6. Optionally accept the `preliminary` validation draft that `flow-plan` can offer right after validated tasks.
7. `flow-run` or `flow-run-task` for implementation.
8. `flow-sdd verify` before `flow-review`.
9. `flow-fix-review` when review rounds create issues.
10. Accept the final `flow-validation-plan` when execution is done and review is clean.
11. `flow-verify` before any completion or merge claim.

## Codex example

Install for Codex only:

```bash
npx flow-sdd init --project . --tools codex --profile quick
```

Expected target:

- `.agents/skills/`

## Claude example

Install for Claude only:

```bash
npx flow-sdd init --project . --tools claude --profile strict
```

Expected target:

- `.claude/skills/`

## Which entry point to use

Use `flow-initiative` when:

- the demand has a shared outcome but needs multiple features
- sequencing and dependencies between features need a roadmap
- parent product or design context should be shared without replacing each feature's PRD and TechSpec

Use `flow-plan` when:

- the feature still needs structured planning artifacts
- the team wants the full PRD -> TechSpec -> tasks chain
- the team may benefit from an optional validation draft before implementation starts

Use `flow-micro-task` when:

- the change has one small result and a known architectural boundary
- its files, abstractions, and composition points can be named before implementation
- each affected repository can receive a small, explicit task without changing a cross-repository contract

Use `flow-plan` instead when the change adds a product feature or UI flow, evolves a cross-repository contract, requires migration/backfill or coordinated rollout, or has an uncertain footprint. `flow-micro-task` performs this classification before it writes artifacts.

Use `flow-doc-workshop` when:

- the repo needs a `README`, runbook, onboarding doc, migration guide, short `RFC`, or standalone `ADR`
- the document is important, but not part of the specialized PRD/TechSpec/validation flow

Use `flow-prd` directly when:

- business framing is still the main gap
- the technical shape would be premature

Use `flow-run` when:

- the task set already exists and should be executed end-to-end
- the team wants the workflow to offer final validation planning after a clean review

Use `flow-run-task` when:

- only one task should move forward
- you need tighter control over scope or sequencing

## Introspection commands

Use these to keep the workflow consultable:

```bash
npx flow-sdd status --project . --feature shopping-cart
npx flow-sdd next --project . --feature shopping-cart
npx flow-sdd verify --project . --feature shopping-cart
npx flow-sdd verify --project . --feature shopping-cart --gate planning-ready
npx flow-sdd status --project . --initiative commerce
```

For a nested feature, prefer its qualified ID:

```bash
npx flow-sdd status --project . --feature commerce/checkout
npx flow-sdd verify --project . --feature commerce/checkout
npx flow-sdd verify --project . --initiative commerce
```

Both layouts are supported in the same repository:

```text
tasks/<feature>/
tasks/<initiative>/features/<feature>/
```

Existing features can remain flat. Use the nested layout only when initiative-level context and sequencing add value; no migration is required.

The `planning-ready` gate is also optional. Existing artifacts without `CAP/EVD/ABS/CMP` remain valid under the default audit; use the gate when the team wants semantic traceability and exact footprint coverage before execution.

## Multi-project onboarding

Use this when one feature spans more than one repository or service.

1. Configure `workspace.mode: multi-project` in `flow.config.yaml`.
2. Register each impacted project under `projects`.
3. Ask `flow-plan` or `flow-tasks` to include project ownership in task files.
4. Use `flow-sdd projects --feature <name>` to inspect grouped progress.
5. Use `flow-sdd impact --feature <name>` and `flow-sdd contracts --feature <name>` when the feature crosses service boundaries.

Optional context files can be configured globally or per project with `contextFiles`, `ruleSet`, `ruleFiles`, `contextChecks`, and `canonicalExamples`; `workspace.rulesRoot` supplies the base directory for rule files. Repositories that omit these fields continue to use the basic flow.
