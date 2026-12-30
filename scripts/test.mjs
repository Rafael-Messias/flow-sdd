import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import YAML from "yaml";

import { runCli } from "../src/cli.mjs";
import { compareSkillDirectory } from "../src/lib/sync.mjs";

const packageRoot = path.resolve(import.meta.dirname, "..");

await testListCommand();
await testStrictProfileLifecycle();
await testQuickProfileOverlay();
await testWorkspaceProfile();
await testCustomToolTargets();
await testWorkflowIntrospectionAndVerification();
await testMultiProjectWorkflow();
await testInitiativeHierarchyAndFilters();
await testInitiativeMetadataAndPathSafety();
await testPlanningReadyGateAndDrafts();
await testPlanningReadyStrictRegressions();
await testPlanningPreflightDrafts();
await testPlanningPreflightStages();
await testPlanningPreflightSelection();
await testSkillDriftAndConfiguredContext();
await testInvalidToolSelection();

console.log("smoke tests passed");

async function testListCommand() {
  const root = await makeTempProjectRoot();
  const { stdout } = createIo();

  const exitCode = await runCli(["list", "--json"], root, io(stdout));
  assert.equal(exitCode, 0);

  const payload = JSON.parse(stdout.value());
  assert.ok(payload.skills.some((skill) => skill.canonical === "flow-explore"));
  assert.ok(payload.skills.some((skill) => skill.canonical === "flow-doc-workshop"));
  assert.ok(payload.skills.some((skill) => skill.canonical === "flow-initiative"));
  assert.deepEqual(payload.skills.find((skill) => skill.canonical === "flow-micro-task").aliases, ["micro-task"]);
  assert.ok(payload.profiles.strict.skills.includes("flow-micro-task"));
  assert.ok(payload.profiles.workspace.skills.includes("flow-micro-task"));
  assert.ok(!payload.profiles.quick.skills.includes("flow-micro-task"));
  assert.ok(payload.profiles.quick);
  assert.ok(payload.profiles.workspace);
}

async function testStrictProfileLifecycle() {
  const root = await makeTempProjectRoot();
  const { stdout, stderr } = createIo();

  let exitCode = await runCli(["init", "--project", root, "--tools", "codex,claude", "--profile", "strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const config = await readYaml(path.join(root, "flow.config.yaml"));
  assert.equal(config.profile, "strict");
  assert.ok(config.skills.includes("flow-explore"));
  assert.ok(config.skills.includes("flow-doc-workshop"));
  assert.ok(config.skills.includes("flow-initiative"));
  assert.ok(config.skills.includes("flow-micro-task"));
  assert.equal(config.defaultLanguage, "pt-BR");
  assert.equal(config.compat, undefined);

  await fs.access(path.join(root, ".agents", "skills", "flow-doc-workshop"));
  await fs.access(path.join(root, ".agents", "skills", "docs"));
  await fs.access(path.join(root, ".agents", "skills", "flow-plan"));
  await fs.access(path.join(root, ".agents", "skills", "plan"));
  await fs.access(path.join(root, ".agents", "skills", "flow-micro-task"));
  await fs.access(path.join(root, ".agents", "skills", "micro-task"));
  await fs.access(path.join(root, ".agents", "skills", "flow-initiative", "references", "initiative-prd-template.md"));
  await fs.access(path.join(root, ".agents", "skills", "flow-initiative", "references", "roadmap-template.md"));
  await fs.access(path.join(root, ".agents", "skills", "flow-initiative", "references", "design-template.md"));
  await assert.rejects(fs.access(path.join(root, ".agents", "skills", "initiative")));
  await fs.access(path.join(root, ".claude", "skills", "flow-plan"));

  const skillBefore = await fs.readFile(path.join(root, ".agents", "skills", "flow-plan", "SKILL.md"), "utf8");

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["update", "--project", root, "--tools", "codex,claude", "--profile", "strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const skillAfter = await fs.readFile(path.join(root, ".agents", "skills", "flow-plan", "SKILL.md"), "utf8");
  assert.equal(skillAfter, skillBefore);

  const prdSkill = await fs.readFile(path.join(root, ".agents", "skills", "flow-prd", "SKILL.md"), "utf8");
  const techspecSkill = await fs.readFile(path.join(root, ".agents", "skills", "flow-techspec", "SKILL.md"), "utf8");
  const planSkill = await fs.readFile(path.join(root, ".agents", "skills", "flow-plan", "SKILL.md"), "utf8");
  assert.match(prdSkill, /_prd\.draft\.md/);
  assert.match(prdSkill, /aprova/i);
  assert.match(techspecSkill, /_techspec\.draft\.md/);
  assert.match(techspecSkill, /aprova/i);
  assert.match(planSkill, /draft/i);
  assert.match(planSkill, /initiative\/feature/i);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["doctor", "--project", root, "--strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);
  assert.match(stdout.value(), /Doctor found no managed-skill issues/);
}

async function testQuickProfileOverlay() {
  const root = await makeTempProjectRoot();
  const { stdout, stderr } = createIo();

  let exitCode = await runCli(["init", "--project", root, "--tools", "codex", "--profile", "quick"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  let config = await readYaml(path.join(root, "flow.config.yaml"));
  config.context = "API monolith with strict change control.";
  config.defaultLanguage = "en-US";
  config.rules = {
    review: ["Always compare task files with _tasks.md.", "Prefer feature-level verification before review."],
    testing: ["Run focused tests before broad suite."]
  };
  await fs.writeFile(path.join(root, "flow.config.yaml"), YAML.stringify(config), "utf8");

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["update", "--project", root], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  config = await readYaml(path.join(root, "flow.config.yaml"));
  assert.equal(config.profile, "quick");
  assert.equal(config.compat, undefined);
  assert.equal(config.defaultLanguage, "en-US");
  assert.ok(config.skills.includes("flow-explore"));
  assert.ok(!config.skills.includes("flow-doc-workshop"));
  assert.ok(!config.skills.includes("flow-validation-plan"));
  assert.ok(!config.skills.includes("flow-initiative"));
  assert.ok(!config.skills.includes("flow-micro-task"));

  await fs.access(path.join(root, ".agents", "skills", "flow-explore"));
  await fs.access(path.join(root, ".agents", "skills", "explore"));
  await fs.access(path.join(root, ".agents", "skills", "propose"));
  await fs.access(path.join(root, ".agents", "skills", "design"));
  await assert.rejects(fs.access(path.join(root, ".agents", "skills", "flow-doc-workshop")));
  await assert.rejects(fs.access(path.join(root, ".agents", "skills", "flow-validation-plan")));
  await assert.rejects(fs.access(path.join(root, ".agents", "skills", "flow-initiative")));
  await assert.rejects(fs.access(path.join(root, ".agents", "skills", "flow-micro-task")));
  await assert.rejects(fs.access(path.join(root, ".claude")));

  const installedSkill = await fs.readFile(path.join(root, ".agents", "skills", "flow-plan", "SKILL.md"), "utf8");
  assert.match(installedSkill, /Flow Package Overlay/);
  assert.match(installedSkill, /Idioma padrao do projeto: `en-US`/);
  assert.match(installedSkill, /Contexto do Projeto/);
  assert.match(installedSkill, /Regras do Projeto/);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["doctor", "--project", root, "--strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);
}

async function testWorkspaceProfile() {
  const root = await makeTempProjectRoot();
  const { stdout, stderr } = createIo();

  const exitCode = await runCli(["init", "--project", root, "--tools", "codex", "--profile", "workspace"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const config = await readYaml(path.join(root, "flow.config.yaml"));
  assert.equal(config.profile, "workspace");
  assert.equal(config.compat, undefined);
  assert.equal(config.defaultLanguage, "pt-BR");
  assert.ok(config.skills.includes("flow-doc-workshop"));
  assert.ok(config.skills.includes("flow-plan"));
  assert.ok(config.skills.includes("flow-verify"));
  assert.ok(config.skills.includes("flow-initiative"));
  assert.ok(config.skills.includes("flow-micro-task"));
  assert.ok(!config.skills.includes("flow-run"));

  await fs.access(path.join(root, ".agents", "skills", "flow-doc-workshop"));
  await fs.access(path.join(root, ".agents", "skills", "docs"));
  await fs.access(path.join(root, ".agents", "skills", "flow-plan"));
  await fs.access(path.join(root, ".agents", "skills", "flow-verify"));
  await fs.access(path.join(root, ".agents", "skills", "flow-initiative"));
  await fs.access(path.join(root, ".agents", "skills", "flow-micro-task"));
  await fs.access(path.join(root, ".agents", "skills", "micro-task"));
  await assert.rejects(fs.access(path.join(root, ".agents", "skills", "flow-run")));
  await assert.rejects(fs.access(path.join(root, ".claude")));
}

async function testCustomToolTargets() {
  const root = await makeTempProjectRoot();
  const { stdout, stderr } = createIo();

  let exitCode = await runCli(["init", "--project", root, "--tools", "codex", "--profile", "quick"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const configPath = path.join(root, "flow.config.yaml");
  const config = await readYaml(configPath);
  config.tools = ["codex", "gemini"];
  config.toolTargets = {
    gemini: ".gemini/skills"
  };
  await fs.writeFile(configPath, YAML.stringify(config), "utf8");

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["update", "--project", root], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  await fs.access(path.join(root, ".gemini", "skills", "flow-plan"));
  await fs.access(path.join(root, ".gemini", "skills", "plan"));
  await fs.access(path.join(root, ".gemini", "skills", "flow-explore"));
  await assert.rejects(fs.access(path.join(root, ".claude")));

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["doctor", "--project", root, "--strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);
  assert.match(stdout.value(), /\[gemini\]/);
}

async function testWorkflowIntrospectionAndVerification() {
  const root = await makeTempProjectRoot();
  const { stdout, stderr } = createIo();

  let exitCode = await runCli(["init", "--project", root, "--tools", "codex", "--profile", "strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  await fs.mkdir(path.join(root, "src"), { recursive: true });
  await fs.writeFile(path.join(root, "src", "example.ts"), "export const ok = true;\n", "utf8");

  await fs.mkdir(path.join(root, "tasks", "demo-review", "reviews-001"), { recursive: true });
  await fs.writeFile(path.join(root, "tasks", "demo-review", "_prd.md"), "# PRD\n", "utf8");
  await fs.writeFile(path.join(root, "tasks", "demo-review", "_techspec.md"), "# TechSpec\n", "utf8");
  await fs.writeFile(
    path.join(root, "tasks", "demo-review", "_tasks.md"),
    `# Demo Review - Lista de Tarefas

## Tarefas

| # | Título | Status | Complexidade | Dependências |
|---|--------|--------|---------------|--------------|
| 01 | Implement review-ready task | completed | medium | - |
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "demo-review", "task_01.md"),
    `---
status: completed
title: Implement review-ready task
type: backend
complexity: medium
dependencies: []
---

# Task 01: Implement review-ready task

## Arquivos Relevantes
- \`src/example.ts\`: runtime file
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "demo-review", "reviews-001", "issue_001.md"),
    `---
status: pending
file: src\\example.ts
line: 12
severity: high
author: claude-code
provider_ref:
---

# Issue 001: Example review finding
`,
    "utf8"
  );

  await fs.mkdir(path.join(root, "tasks", "demo-plan"), { recursive: true });
  await fs.writeFile(path.join(root, "tasks", "demo-plan", "_prd.md"), "# PRD\n", "utf8");

  await fs.mkdir(path.join(root, "tasks", "demo-draft"), { recursive: true });
  await fs.writeFile(path.join(root, "tasks", "demo-draft", "_prd.md"), "# PRD\n", "utf8");
  await fs.writeFile(path.join(root, "tasks", "demo-draft", "_techspec.md"), "# TechSpec\n", "utf8");
  await fs.writeFile(
    path.join(root, "tasks", "demo-draft", "_tasks.md"),
    `# Demo Draft - Lista de Tarefas

## Tarefas

| # | Título | Status | Complexidade | Dependências |
|---|--------|--------|---------------|--------------|
| 01 | Prepare implementation | pending | medium | - |
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "demo-draft", "task_01.md"),
    `---
status: pending
title: Prepare implementation
type: backend
complexity: medium
dependencies: []
---

# Task 01: Prepare implementation
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "demo-draft", "_test_plan.preliminary.md"),
    "# Draft test plan\n",
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "demo-draft", "_validation_scenarios_manual.preliminary.md"),
    "# Draft scenarios\n",
    "utf8"
  );

  await fs.mkdir(path.join(root, "tasks", "demo-validation-ready", "reviews-001"), { recursive: true });
  await fs.writeFile(path.join(root, "tasks", "demo-validation-ready", "_prd.md"), "# PRD\n", "utf8");
  await fs.writeFile(path.join(root, "tasks", "demo-validation-ready", "_techspec.md"), "# TechSpec\n", "utf8");
  await fs.writeFile(
    path.join(root, "tasks", "demo-validation-ready", "_tasks.md"),
    `# Demo Validation Ready - Lista de Tarefas

## Tarefas

| # | Título | Status | Complexidade | Dependências |
|---|--------|--------|---------------|--------------|
| 01 | Ship implementation | completed | medium | - |
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "demo-validation-ready", "task_01.md"),
    `---
status: completed
title: Ship implementation
type: backend
complexity: medium
dependencies: []
---

# Task 01: Ship implementation

## Arquivos Relevantes
- \`src/example.ts\`: runtime file
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "demo-validation-ready", "reviews-001", "issue_001.md"),
    `---
status: resolved
file: src\\example.ts
line: 12
severity: medium
author: claude-code
provider_ref:
---

# Issue 001: Resolved review finding
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "demo-validation-ready", "_test_plan.preliminary.md"),
    "# Draft test plan\n",
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "demo-validation-ready", "_validation_scenarios_manual.preliminary.md"),
    "# Draft scenarios\n",
    "utf8"
  );

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["status", "--project", root, "--feature", "demo-review", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const statusPayload = JSON.parse(stdout.value());
  assert.equal(statusPayload.mode, "feature");
  assert.equal(statusPayload.feature.phase, "review-fixes");
  assert.equal(statusPayload.feature.reviews.openIssues, 1);
  assert.equal(statusPayload.feature.nextStep.command, "flow-fix-review demo-review");

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["status", "--project", root, "--feature", "demo-draft", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const draftStatusPayload = JSON.parse(stdout.value());
  assert.equal(draftStatusPayload.feature.phase, "ready-to-run");
  assert.equal(draftStatusPayload.feature.nextStep.command, "flow-run-task demo-draft task_01");
  assert.equal(draftStatusPayload.feature.validation.testPlanPresent, false);
  assert.equal(draftStatusPayload.feature.validation.preliminaryTestPlanPresent, true);
  assert.equal(draftStatusPayload.feature.validation.preliminaryScenarioCount, 1);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["status", "--project", root, "--feature", "demo-validation-ready", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const validationReadyPayload = JSON.parse(stdout.value());
  assert.equal(validationReadyPayload.feature.phase, "ready-for-validation");
  assert.equal(validationReadyPayload.feature.nextStep.command, "flow-validation-plan demo-validation-ready");
  assert.match(validationReadyPayload.feature.nextStep.reason, /preliminary validation draft/i);
  assert.equal(validationReadyPayload.feature.validation.testPlanPresent, false);
  assert.equal(validationReadyPayload.feature.validation.preliminaryTestPlanPresent, true);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["next", "--project", root, "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const nextPayload = JSON.parse(stdout.value());
  assert.equal(nextPayload.mode, "workspace");
  assert.equal(nextPayload.nextStep.command, "flow-fix-review demo-review");
  assert.equal(nextPayload.options.length, 4);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["verify", "--project", root, "--feature", "demo-review", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 1);

  const verifyPayload = JSON.parse(stdout.value());
  assert.equal(verifyPayload.mode, "feature");
  assert.equal(verifyPayload.verdict, "FAIL");
  assert.match(verifyPayload.feature.findings.coherence.join("\n"), /unresolved review issue/);
  assert.doesNotMatch(verifyPayload.feature.findings.correctness.join("\n"), /missing file/);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["verify", "--project", root, "--feature", "demo-draft", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const draftVerifyPayload = JSON.parse(stdout.value());
  assert.equal(draftVerifyPayload.mode, "feature");
  assert.equal(draftVerifyPayload.verdict, "PASS");
  assert.doesNotMatch(draftVerifyPayload.feature.findings.coherence.join("\n"), /validation artifacts exist even though not all task files are completed/i);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["verify", "--project", root, "--feature", "demo-validation-ready", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 1);

  const validationReadyVerifyPayload = JSON.parse(stdout.value());
  assert.equal(validationReadyVerifyPayload.mode, "feature");
  assert.match(
    validationReadyVerifyPayload.feature.findings.completeness.join("\n"),
    /Only preliminary validation draft artifacts exist/i
  );
}

async function testMultiProjectWorkflow() {
  const root = await makeTempProjectRoot();
  const { stdout, stderr } = createIo();

  let exitCode = await runCli(["init", "--project", root, "--tools", "codex", "--profile", "strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const configPath = path.join(root, "flow.config.yaml");
  const config = await readYaml(configPath);
  config.workspace = { mode: "multi-project" };
  config.projects = {
    "frontend-portal": { path: "../frontend-portal", type: "frontend", stack: "react" },
    database: { path: "../database", type: "database", stack: "sqlserver" },
    "jobs-fechamento-fatura": { path: "../jobs-fechamento-fatura", type: "worker", stack: "dotnet" },
    "api-boleto": { path: "../api-boleto", type: "api", stack: "dotnet" },
    "api-invoice": { path: "../api-invoice", type: "api", stack: "dotnet" }
  };
  await fs.writeFile(configPath, YAML.stringify(config), "utf8");

  await fs.mkdir(path.join(root, "tasks", "billing-orchestration"), { recursive: true });
  await fs.writeFile(path.join(root, "tasks", "billing-orchestration", "_prd.md"), "# PRD\n", "utf8");
  await fs.writeFile(path.join(root, "tasks", "billing-orchestration", "_techspec.md"), "# TechSpec\n", "utf8");
  await fs.writeFile(
    path.join(root, "tasks", "billing-orchestration", "_tasks.md"),
    `# Tasks

| ID | Projeto | Título | Status | Complexidade | Dependências |
|---|---|---|---|---|---|
| task_001 | database | Criar tabela de configuração | completed | medium | - |
| task_002 | api-boleto | Implementar geração idempotente de boleto | pending | medium | task_001 |
| task_003 | api-invoice | Implementar geração idempotente de nota fiscal | pending | medium | task_001 |
| task_004 | jobs-fechamento-fatura | Orquestrar geração automática | pending | high | task_001, task_002, task_003 |
| task_005 | frontend-portal | Criar configuração no portal | pending | low | task_001 |
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "billing-orchestration", "_impact-map.md"),
    `# Impact Map

| Projeto | Tipo | Repositório | Responsabilidade |
|---|---|---|---|
| frontend-portal | Front-end | ../frontend-portal | Permitir ativação |
| database | Banco de dados | ../database | Criar tabela |
| jobs-fechamento-fatura | Worker | ../jobs-fechamento-fatura | Orquestrar fechamento |
| api-boleto | API | ../api-boleto | Gerar boleto |
| api-invoice | API | ../api-invoice | Gerar nota fiscal |
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "billing-orchestration", "_contracts.md"),
    `# Service Contracts

## API de Boleto

### Endpoint

POST /boletos/gerar-por-fatura

## API de Invoice

### Endpoint

POST /invoices/gerar-por-fatura
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "billing-orchestration", "task_001.md"),
    `---
id: task_001
title: Criar tabela de configuração
status: completed
complexity: medium
project: database
repository: ../database
area: database
dependencies: []
---
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "billing-orchestration", "task_002.md"),
    `---
id: task_002
title: Implementar geração idempotente de boleto
status: pending
complexity: medium
project: api-boleto
repository: ../api-boleto
area: backend
dependencies:
  - task_001
---
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "billing-orchestration", "task_003.md"),
    `---
id: task_003
title: Implementar geração idempotente de nota fiscal
status: pending
complexity: medium
project: api-invoice
repository: ../api-invoice
area: backend
dependencies:
  - task_001
---
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "billing-orchestration", "task_004.md"),
    `---
id: task_004
title: Orquestrar geração automática
status: pending
complexity: high
project: jobs-fechamento-fatura
repository: ../jobs-fechamento-fatura
area: worker
dependencies:
  - task_001
  - task_002
  - task_003
---
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "billing-orchestration", "task_005.md"),
    `---
id: task_005
title: Criar configuração no portal
status: pending
complexity: low
project: frontend-portal
repository: ../frontend-portal
area: frontend
dependencies:
  - task_001
---
`,
    "utf8"
  );

  await fs.mkdir(path.join(root, "tasks", "broken-multi-project"), { recursive: true });
  await fs.writeFile(path.join(root, "tasks", "broken-multi-project", "_prd.md"), "# PRD\n", "utf8");
  await fs.writeFile(path.join(root, "tasks", "broken-multi-project", "_techspec.md"), "# TechSpec\n", "utf8");
  await fs.writeFile(
    path.join(root, "tasks", "broken-multi-project", "_tasks.md"),
    `# Tasks

| ID | Projeto | Título | Status | Dependências |
|---|---|---|---|---|
| task_001 |  | Task sem projeto | pending | - |
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(root, "tasks", "broken-multi-project", "task_001.md"),
    `---
id: task_001
title: Task sem projeto
status: pending
dependencies: []
---
`,
    "utf8"
  );

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["status", "--project", root, "--feature", "billing-orchestration", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const statusPayload = JSON.parse(stdout.value());
  assert.equal(statusPayload.feature.mode, "multi-project");
  assert.equal(statusPayload.feature.phase, "executing");
  assert.equal(statusPayload.feature.projects.items.length, 5);
  assert.equal(statusPayload.feature.nextStep.command, "flow-run-task billing-orchestration task_002");
  assert.equal(
    statusPayload.feature.projects.items.find((project) => project.name === "jobs-fechamento-fatura").counts.blocked,
    1
  );
  assert.match(statusPayload.feature.warnings.join("\n"), /task_004 \(jobs-fechamento-fatura\) depends on task_002/i);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["next", "--project", root, "--feature", "billing-orchestration", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const nextPayload = JSON.parse(stdout.value());
  assert.equal(nextPayload.nextStep.task.id, "task_002");
  assert.equal(nextPayload.nextStep.task.project, "api-boleto");

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["impact", "--project", root, "--feature", "billing-orchestration", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const impactPayload = JSON.parse(stdout.value());
  assert.equal(impactPayload.feature.source, "artifact");
  assert.equal(impactPayload.feature.entries.length, 5);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["projects", "--project", root, "--feature", "billing-orchestration", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const projectsPayload = JSON.parse(stdout.value());
  assert.equal(projectsPayload.feature.projects.length, 5);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["contracts", "--project", root, "--feature", "billing-orchestration", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const contractsPayload = JSON.parse(stdout.value());
  assert.equal(contractsPayload.verdict, "PASS");
  assert.equal(contractsPayload.sections.length, 2);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["verify", "--project", root, "--feature", "billing-orchestration", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const verifyPayload = JSON.parse(stdout.value());
  assert.equal(verifyPayload.feature.verdict, "PASS");
  assert.match(verifyPayload.feature.findings.warnings.join("\n"), /_release-plan\.md is recommended/i);
  assert.match(verifyPayload.feature.findings.warnings.join("\n"), /_rollback-plan\.md is recommended/i);
  assert.match(verifyPayload.feature.findings.warnings.join("\n"), /depends on task_002 from project api-boleto/i);

  stdout.reset();
  stderr.reset();

  exitCode = await runCli(["verify", "--project", root, "--feature", "broken-multi-project", "--json"], root, io(stdout, stderr));
  assert.equal(exitCode, 1);

  const brokenPayload = JSON.parse(stdout.value());
  assert.equal(brokenPayload.feature.verdict, "FAIL");
  assert.match(brokenPayload.feature.findings.completeness.join("\n"), /missing the project field in multi-project mode/i);
}

async function testInitiativeHierarchyAndFilters() {
  const root = await makeTempProjectRoot();

  await fs.mkdir(path.join(root, "tasks", "commerce"), { recursive: true });
  await fs.writeFile(path.join(root, "tasks", "commerce", "_initiative_prd.md"), "# Commerce initiative\n", "utf8");
  await fs.writeFile(path.join(root, "tasks", "commerce", "_roadmap.md"), "# Roadmap\n", "utf8");
  await fs.writeFile(path.join(root, "tasks", "commerce", "_design.md"), "# Design\n", "utf8");

  await writeWorkflowFeature(root, ["commerce", "features", "checkout"], { completed: true });
  await writeWorkflowFeature(root, ["commerce", "features", "returns"], { completed: true });
  await writeWorkflowFeature(root, ["catalog", "features", "search"], { completed: true });
  await writeWorkflowFeature(root, ["support", "features", "search"], { completed: true });
  await writeWorkflowFeature(root, ["flat-feature"], { completed: true });

  let result = await runJsonCommand(["status", "--project", root], root);
  assert.equal(result.exitCode, 0);
  assert.equal(result.payload.mode, "workspace");
  assert.equal(result.payload.features.length, 5);

  const flat = result.payload.features.find((feature) => feature.name === "flat-feature");
  assert.deepEqual(
    { id: flat.id, qualifiedId: flat.qualifiedId, name: flat.name, initiative: flat.initiative },
    { id: "flat-feature", qualifiedId: "flat-feature", name: "flat-feature", initiative: null }
  );

  const checkout = result.payload.features.find((feature) => feature.qualifiedId === "commerce/checkout");
  assert.deepEqual(
    { id: checkout.id, qualifiedId: checkout.qualifiedId, name: checkout.name, initiative: checkout.initiative },
    { id: "commerce/checkout", qualifiedId: "commerce/checkout", name: "checkout", initiative: "commerce" }
  );
  assert.deepEqual(
    checkout.parentDocuments.map((document) => path.basename(document.path)),
    ["_design.md", "_initiative_prd.md", "_roadmap.md"]
  );
  assert.equal(checkout.parentDocuments.find((document) => path.basename(document.path) === "_initiative_prd.md").kind, "initiative-prd");
  assert.equal(checkout.nextStep.command, null);

  for (const selector of ["commerce/checkout", "tasks/commerce/features/checkout", "checkout"]) {
    result = await runJsonCommand(["status", "--project", root, "--feature", selector], root);
    assert.equal(result.exitCode, 0);
    assert.equal(result.payload.feature.qualifiedId, "commerce/checkout");
  }

  result = await runJsonCommand([
    "status",
    "--project",
    root,
    "--feature",
    path.join(root, "tasks", "commerce", "features", "checkout")
  ], root);
  assert.equal(result.exitCode, 0);
  assert.equal(result.payload.feature.qualifiedId, "commerce/checkout");

  await assert.rejects(
    runCli(["status", "--project", root, "--feature", "search", "--json"], root, io(createBuffer())),
    /catalog\/search.*support\/search|support\/search.*catalog\/search/i
  );

  result = await runJsonCommand(["status", "--project", root, "--initiative", "commerce"], root);
  assert.equal(result.exitCode, 0);
  assert.equal(result.payload.mode, "workspace");
  assert.deepEqual(result.payload.features.map((feature) => feature.qualifiedId), ["commerce/checkout", "commerce/returns"]);

  result = await runJsonCommand(["status", "--project", root, "--initiative", "missing"], root);
  assert.equal(result.exitCode, 0);
  assert.equal(result.payload.mode, "empty");
  assert.deepEqual(result.payload.features, []);

  result = await runJsonCommand([
    "status",
    "--project",
    root,
    "--initiative",
    "commerce",
    "--feature",
    "commerce/checkout"
  ], root);
  assert.equal(result.payload.feature.qualifiedId, "commerce/checkout");

  await assert.rejects(
    runCli([
      "status",
      "--project",
      root,
      "--initiative",
      "catalog",
      "--feature",
      "commerce/checkout",
      "--json"
    ], root, io(createBuffer())),
    /initiative.*catalog|does not belong/i
  );

  for (const command of ["next", "verify", "projects"]) {
    result = await runJsonCommand([command, "--project", root, "--initiative", "commerce"], root);
    assert.equal(result.exitCode, 0);
    assert.equal(result.payload.mode, "workspace");
    const items = command === "next" ? result.payload.options : result.payload.features;
    assert.ok(items.every((feature) => feature.initiative === "commerce"));
    assert.ok(items.every((feature) => feature.qualifiedId.startsWith("commerce/")));
  }

  result = await runJsonCommand(["impact", "--project", root, "--initiative", "commerce"], root);
  assert.equal(result.exitCode, 1);
  assert.equal(result.payload.mode, "error");
  assert.match(result.payload.message, /--feature/);

  result = await runJsonCommand(["contracts", "--project", root, "--initiative", "commerce"], root);
  assert.equal(result.exitCode, 1);
  assert.equal(result.payload.mode, "error");
  assert.match(result.payload.findings.join("\n"), /--feature/);
}

async function testInitiativeMetadataAndPathSafety() {
  const root = await makeTempProjectRoot();
  const outsideRoot = await fs.mkdtemp(path.join(os.tmpdir(), "flow-sdd-outside-"));
  const designPath = path.join(root, "docs", "design", "checkout.md");
  await fs.mkdir(path.dirname(designPath), { recursive: true });
  await fs.writeFile(designPath, "# Checkout design\n", "utf8");

  await fs.mkdir(path.join(root, "tasks", "commerce"), { recursive: true });
  await fs.writeFile(path.join(root, "tasks", "commerce", "_initiative_prd.md"), "# Commerce initiative\n", "utf8");
  const featureDir = await writeWorkflowFeature(root, ["commerce", "features", "checkout"], {
    completed: true,
    referencedPaths: ["src/missing.ts", "ORDER_STATUS", "src/**/*.ts", "https://example.com/file.ts", "path/..."],
    metadata: {
      initiative: "commerce",
      feature: "checkout",
      workstream: "api",
      owner_team: "platform",
      external_issue: "TRACK-123",
      design_refs: ["https://design.example/items/123", "docs/design/checkout.md"]
    }
  });

  let result = await runJsonCommand(["status", "--project", root, "--feature", "commerce/checkout"], root);
  assert.equal(result.exitCode, 0);
  assert.equal(result.payload.workspace.validateCodePaths, false);
  const task = result.payload.feature.tasks.files[0];
  assert.equal(task.initiative, "commerce");
  assert.equal(task.feature, "checkout");
  assert.equal(task.workstream, "api");
  assert.equal(task.owner_team, "platform");
  assert.equal(task.external_issue, "TRACK-123");
  assert.deepEqual(task.design_refs, ["https://design.example/items/123", "docs/design/checkout.md"]);

  result = await runJsonCommand(["verify", "--project", root, "--feature", "commerce/checkout"], root);
  assert.equal(result.exitCode, 0);
  assert.equal(result.payload.verdict, "PASS");

  const configPath = path.join(root, "flow.config.yaml");
  await fs.writeFile(configPath, YAML.stringify({ workspace: { mode: "single", validateCodePaths: true } }), "utf8");
  result = await runJsonCommand(["verify", "--project", root, "--feature", "commerce/checkout"], root);
  assert.equal(result.exitCode, 1);
  assert.equal(result.payload.workspace.validateCodePaths, true);
  assert.match(result.payload.feature.findings.correctness.join("\n"), /src\/missing\.ts/i);
  assert.doesNotMatch(result.payload.feature.findings.correctness.join("\n"), /ORDER_STATUS|\*\*|example\.com|path\/\.\.\./i);

  await fs.mkdir(path.join(root, "tasks", "draft-only"), { recursive: true });
  await fs.writeFile(path.join(root, "tasks", "draft-only", "_idea.md"), "# Idea\n", "utf8");
  await fs.writeFile(path.join(root, "tasks", "draft-only", "_prd.draft.md"), "# Pending PRD\n", "utf8");
  result = await runJsonCommand(["status", "--project", root, "--feature", "draft-only"], root);
  assert.equal(result.payload.feature.artifacts.prdPresent, false);
  assert.equal(result.payload.feature.phase, "needs-prd");

  await fs.mkdir(path.join(outsideRoot, "external-feature"), { recursive: true });
  await fs.writeFile(path.join(outsideRoot, "external-feature", "_prd.md"), "# External\n", "utf8");
  await assert.rejects(
    runCli([
      "status",
      "--project",
      root,
      "--feature",
      path.join(outsideRoot, "external-feature"),
      "--json"
    ], root, io(createBuffer())),
    /inside tasks|stay inside|must be within/i
  );

  await fs.writeFile(path.join(root, "tasks", "not-a-directory.md"), "# File\n", "utf8");
  await fs.mkdir(path.join(root, "tasks", "empty-directory"), { recursive: true });
  await assert.rejects(
    runCli(["status", "--project", root, "--feature", "tasks/not-a-directory.md", "--json"], root, io(createBuffer())),
    /directory|workflow artifacts|not found/i
  );
  await assert.rejects(
    runCli(["status", "--project", root, "--feature", "tasks/empty-directory", "--json"], root, io(createBuffer())),
    /workflow artifacts|not found/i
  );

  const symlinkPath = path.join(root, "tasks", "external-link");
  try {
    await fs.symlink(path.join(outsideRoot, "external-feature"), symlinkPath, process.platform === "win32" ? "junction" : "dir");
    await assert.rejects(
      runCli(["status", "--project", root, "--feature", "tasks/external-link", "--json"], root, io(createBuffer())),
      /inside tasks|stay inside|must be within/i
    );
  } catch (error) {
    if (!error || !["EPERM", "EACCES", "ENOSYS"].includes(error.code)) {
      throw error;
    }
  }

  const taskPath = path.join(featureDir, "task_01.md");
  const invalidMetadata = {
    id: "task_01",
    status: "completed",
    title: "Implement checkout",
    type: "backend",
    complexity: "medium",
    initiative: "catalog",
    feature: "checkout",
    design_refs: ["../outside.md"],
    dependencies: []
  };
  await fs.writeFile(taskPath, `---\n${YAML.stringify(invalidMetadata)}---\n`, "utf8");
  result = await runJsonCommand(["verify", "--project", root, "--feature", "commerce/checkout"], root);
  assert.equal(result.exitCode, 1);
  assert.match(
    [
      ...result.payload.feature.findings.correctness,
      ...result.payload.feature.findings.coherence
    ].join("\n"),
    /initiative|design_refs|outside/i
  );
}

async function testPlanningReadyGateAndDrafts() {
  const root = await makeTempProjectRoot();
  const flatDirectory = await writePlanningReadyFeature(root, ["planning-ready"]);
  await writePlanningReadyFeature(root, ["commerce", "features", "checkout"], {
    initiative: "commerce",
    feature: "checkout"
  });

  let result = await runJsonCommand(["verify", "--project", root, "--feature", "planning-ready", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 0);
  assert.equal(result.payload.gate, "planning-ready");
  assert.equal(result.payload.feature.planningReadiness.verdict, "PASS");
  assert.deepEqual(result.payload.feature.planningReadiness.traceability.capabilities, ["CAP-001"]);
  assert.deepEqual(result.payload.feature.planningReadiness.traceability.evidence, ["EVD-001"]);
  assert.deepEqual(result.payload.feature.planningReadiness.traceability.absenceSearches, ["ABS-001"]);
  assert.deepEqual(result.payload.feature.planningReadiness.traceability.components, ["CMP-001"]);
  assert.deepEqual(result.payload.feature.planningReadiness.footprint.techspec.items, [
    "CMP-001|abstraction|create|CartService",
    "CMP-001|composition|modify|registerCart",
    "CMP-001|file|modify|src/cart.mjs"
  ]);

  result = await runJsonCommand(["verify", "--project", root, "--feature", "commerce/checkout", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 0);
  assert.equal(result.payload.feature.planningReadiness.verdict, "PASS");

  const taskPath = path.join(flatDirectory, "task_01.md");
  const taskContents = await fs.readFile(taskPath, "utf8");
  await fs.writeFile(taskPath, taskContents.replace("src/cart.mjs", "src/unplanned.mjs"), "utf8");
  result = await runJsonCommand(["verify", "--project", root, "--feature", "planning-ready", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 1);
  assert.equal(result.payload.feature.planningReadiness.verdict, "FAIL");
  assert.match(result.payload.feature.findings.coherence.join("\n"), /missing TechSpec item CMP-001\|file\|modify\|src\/cart\.mjs/i);
  assert.match(result.payload.feature.findings.coherence.join("\n"), /unplanned item CMP-001\|file\|modify\|src\/unplanned\.mjs/i);
  await fs.writeFile(taskPath, taskContents, "utf8");

  const prdPath = path.join(flatDirectory, "_prd.md");
  const prdContents = await fs.readFile(prdPath, "utf8");
  await fs.writeFile(prdPath, `${prdContents}| CAP-001 | Duplicate definition | Must fail |\n`, "utf8");
  await fs.writeFile(taskPath, taskContents.replaceAll("CAP-001", "CAP-999"), "utf8");
  result = await runJsonCommand(["verify", "--project", root, "--feature", "planning-ready", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.planningReadiness.findings.correctness.join("\n"), /defines CAP-001 more than once/i);
  assert.match(result.payload.feature.planningReadiness.findings.correctness.join("\n"), /unknown CAP identifier CAP-999/i);
  await fs.writeFile(prdPath, prdContents, "utf8");
  await fs.writeFile(taskPath, taskContents, "utf8");

  await fs.writeFile(path.join(flatDirectory, "_techspec.draft.md"), "# Pending revision\n", "utf8");
  result = await runJsonCommand(["status", "--project", root, "--feature", "planning-ready"], root);
  assert.equal(result.payload.feature.phase, "needs-techspec");
  assert.deepEqual(result.payload.feature.drafts.pending, ["_techspec.draft.md"]);
  assert.equal(result.payload.feature.artifacts.techspecPresent, true);
  result = await runJsonCommand(["verify", "--project", root, "--feature", "planning-ready"], root);
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.findings.completeness.join("\n"), /Pending planning draft _techspec\.draft\.md/);

  await fs.rm(path.join(flatDirectory, "_techspec.draft.md"));
  await fs.writeFile(path.join(flatDirectory, "_baseline.draft.md"), "# Pending baseline revision\n", "utf8");
  result = await runJsonCommand(["status", "--project", root, "--feature", "planning-ready"], root);
  assert.equal(result.payload.feature.phase, "needs-techspec");
  assert.equal(result.payload.feature.drafts.baselinePresent, true);
}

async function testPlanningReadyStrictRegressions() {
  const emptyRoot = await makeTempProjectRoot();
  let result = await runJsonCommand(["verify", "--project", emptyRoot, "--gate", "planning-ready"], emptyRoot);
  assert.equal(result.exitCode, 1);
  assert.equal(result.payload.verdict, "FAIL");
  assert.equal(result.payload.counts.completeness, 1);
  assert.match(result.payload.findings.completeness.join("\n"), /at least one workflow feature/i);

  const root = await makeTempProjectRoot();
  const featureDirectory = await writePlanningReadyFeature(root, ["strict-regressions"]);
  const baselinePath = path.join(featureDirectory, "_baseline.md");
  const baselineContents = await fs.readFile(baselinePath, "utf8");
  await fs.writeFile(baselinePath, `${baselineContents}
## Padroes Aplicaveis

| Padrao | Evidencia |
|---|---|
| Existing extension | EVD-001 |
`, "utf8");
  result = await runJsonCommand(["verify", "--project", root, "--feature", "strict-regressions", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 0);
  assert.doesNotMatch(result.payload.feature.findings.correctness.join("\n"), /defines EVD-001 more than once/i);

  const taskPath = path.join(featureDirectory, "task_01.md");
  const originalTask = await fs.readFile(taskPath, "utf8");
  await updateTaskFrontmatter(taskPath, (metadata) => ({
    ...metadata,
    footprint: { files: ["src/cart.mjs"] }
  }));
  result = await runJsonCommand(["verify", "--project", root, "--feature", "strict-regressions", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 0);
  assert.doesNotMatch(result.payload.feature.findings.coherence.join("\n"), /unspecified/i);

  await updateTaskFrontmatter(taskPath, (metadata) => {
    const { capabilities, components, ...withoutTraceability } = metadata;
    return withoutTraceability;
  });
  result = await runJsonCommand(["verify", "--project", root, "--feature", "strict-regressions", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.planningReadiness.findings.completeness.join("\n"), /missing YAML capabilities/i);
  assert.match(result.payload.feature.planningReadiness.findings.completeness.join("\n"), /missing YAML components/i);
  await fs.writeFile(taskPath, originalTask, "utf8");

  await updateTaskFrontmatter(taskPath, (metadata) => ({
    ...metadata,
    capabilities: "CAP-001",
    components: ["CMP-001", "CMP-001", "CMP-999"]
  }));
  result = await runJsonCommand(["verify", "--project", root, "--feature", "strict-regressions", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 1);
  const arrayFindings = result.payload.feature.planningReadiness.findings.correctness.join("\n");
  assert.match(arrayFindings, /capabilities must be an array/i);
  assert.match(arrayFindings, /duplicate identifier CMP-001/i);
  assert.match(arrayFindings, /unknown CMP identifier CMP-999/i);
  await fs.writeFile(taskPath, originalTask, "utf8");

  await fs.writeFile(taskPath, originalTask.replace("Verify CAP-001 behavior", "Verify CAP-999 behavior"), "utf8");
  result = await runJsonCommand(["verify", "--project", root, "--feature", "strict-regressions", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.planningReadiness.findings.correctness.join("\n"), /unknown CAP identifier CAP-999/i);
  await fs.writeFile(taskPath, originalTask, "utf8");

  const unsafeFootprint = originalTask
    .replace("| CMP-001 | file | modify | src/cart.mjs |", "| CMP-001 | file | update | src/cart.mjs |")
    .replace("| CMP-001 | abstraction | create | CartService |", `| CMP-001 | abstraction | create | CartService |
| CMP-001 | file | create | ../outside.js |
| CMP-001 | file | create | src/**/*.js |
| CMP-001 | file | create | https://example.com/file.js |`);
  await fs.writeFile(taskPath, unsafeFootprint, "utf8");
  result = await runJsonCommand(["verify", "--project", root, "--feature", "strict-regressions", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 1);
  const footprintCorrectness = result.payload.feature.planningReadiness.findings.correctness.join("\n");
  assert.match(footprintCorrectness, /unsupported action 'update'/i);
  assert.match(footprintCorrectness, /\.\.\/outside\.js.*safe relative path/i);
  assert.match(footprintCorrectness, /src\/\*\*\/\*\.js.*safe relative path/i);
  assert.match(footprintCorrectness, /https:\/\/example\.com\/file\.js.*safe relative path/i);
  await fs.writeFile(taskPath, originalTask, "utf8");

  const techspecPath = path.join(featureDirectory, "_techspec.md");
  const originalTechspec = await fs.readFile(techspecPath, "utf8");
  await fs.writeFile(
    techspecPath,
    originalTechspec.replace(
      "| CMP-001 | CAP-001 | Cart component | default | Extend behavior using EVD-001 and ABS-001 |",
      "| CMP-001 | CAP-999 | Cart component | default | Extend behavior using EVD-999 |"
    ),
    "utf8"
  );
  result = await runJsonCommand(["verify", "--project", root, "--feature", "strict-regressions", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.planningReadiness.findings.coherence.join("\n"), /CMP-001 does not trace a known CAP-###/i);
  const componentCoherence = result.payload.feature.planningReadiness.findings.coherence.join("\n");
  assert.match(componentCoherence, /CMP-001 does not trace a known EVD-### or ABS-###/i);
  await fs.writeFile(techspecPath, originalTechspec, "utf8");

  const proseDirectory = await writePlanningReadyFeature(root, ["prose-only"]);
  await fs.writeFile(path.join(proseDirectory, "_prd.md"), "# PRD\n\nCAP-001 appears only in prose.\n", "utf8");
  await fs.writeFile(path.join(proseDirectory, "_baseline.md"), "# Baseline\n\nEVD-001, ABS-001 and CAP-001 appear only in prose.\n", "utf8");
  await fs.writeFile(path.join(proseDirectory, "_techspec.md"), `# TechSpec

CMP-001, CAP-001, EVD-001 and ABS-001 appear only in prose.

## Deltas Tecnicos

No structured component definition exists.

## Footprint Arquitetural Nominal

| Componente | Categoria | Acao | Identificador nominal |
|---|---|---|---|
| CMP-001 | file | modify | src/cart.mjs |
`, "utf8");
  result = await runJsonCommand(["verify", "--project", root, "--feature", "prose-only", "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.planningReadiness.findings.completeness.join("\n"), /no CAP-### identifiers/i);
  assert.match(result.payload.feature.planningReadiness.findings.completeness.join("\n"), /no EVD-### identifiers/i);
  assert.match(result.payload.feature.planningReadiness.findings.completeness.join("\n"), /no CMP-### identifiers/i);

  const sharedRoot = await makeTempProjectRoot();
  const sharedDirectory = await writePlanningReadyFeature(sharedRoot, ["shared-footprint"]);
  const sharedItem = "CMP-001|file|modify|src/cart.mjs";
  const secondTaskPath = path.join(sharedDirectory, "task_02.md");
  await fs.writeFile(path.join(sharedDirectory, "_tasks.md"), `# Tasks

| ID | Title | Status | Complexity | Dependencies |
|---|---|---|---|---|
| task_01 | Implement planned change | pending | medium | - |
| task_02 | Implement shared registration | pending | medium | - |
`, "utf8");
  await fs.writeFile(secondTaskPath, `---
${YAML.stringify({
  id: "task_02",
  status: "pending",
  title: "Implement shared registration",
  type: "backend",
  complexity: "medium",
  dependencies: [],
  capabilities: ["CAP-001"],
  components: ["CMP-001"]
})}---

# Implement shared registration

## Footprint Autorizado

| Componente | Categoria | Acao | Identificador nominal |
|---|---|---|---|
| CMP-001 | file | modify | src/cart.mjs |
`, "utf8");
  result = await runJsonCommand(["verify", "--project", sharedRoot, "--feature", "shared-footprint", "--gate", "planning-ready"], sharedRoot);
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.planningReadiness.findings.correctness.join("\n"), /without explicit footprint_justifications/i);

  await updateTaskFrontmatter(path.join(sharedDirectory, "task_01.md"), (metadata) => ({
    ...metadata,
    footprint_justifications: { [sharedItem]: "Both tasks coordinate changes to the shared entry point." }
  }));
  await updateTaskFrontmatter(secondTaskPath, (metadata) => ({
    ...metadata,
    footprint_justifications: { [sharedItem]: "Both tasks coordinate changes to the shared entry point." }
  }));
  result = await runJsonCommand(["verify", "--project", sharedRoot, "--feature", "shared-footprint", "--gate", "planning-ready"], sharedRoot);
  assert.equal(result.exitCode, 0);
  assert.equal(result.payload.feature.planningReadiness.verdict, "PASS");
  result = await runJsonCommand(["verify", "--stage", "tasks"], sharedRoot);
  assert.equal(result.exitCode, 0);
  assert.equal(result.payload.feature.planningPreflight.verdict, "PASS");
}

async function testPlanningPreflightDrafts() {
  const root = await makeTempProjectRoot();
  const directory = path.join(root, "tasks", "checkout");
  await fs.mkdir(directory, { recursive: true });
  const draft = path.join(directory, "_prd.draft.md");
  const prd = "# PRD\n\n## CAP-001 Confirmar pedido\n";
  await fs.writeFile(draft, prd);
  const verify = ["verify", "--project", root, "--feature", "checkout"];
  const preflight = (stage, ...options) => runJsonCommand([...verify, "--stage", stage, ...options], root);

  const first = await preflight("prd", "--drafts");
  assert.equal(first.exitCode, 0);
  assert.equal(first.payload.stage, "prd");
  assert.equal(first.payload.drafts, true);
  assert.equal(first.payload.verdict, "PASS");
  assert.equal(first.payload.feature.planningPreflight.verdict, "PASS");
  assert.deepEqual(first.payload.feature.planningPreflight.traceability.capabilities, ["CAP-001"]);
  assert.deepEqual(await preflight("prd", "--drafts"), first);
  assert.deepEqual(await fs.readdir(directory), ["_prd.draft.md"]);
  assert.equal(await fs.readFile(draft, "utf8"), prd);

  let result = await preflight("prd");
  assert.equal(result.exitCode, 1);
  assert.equal(result.payload.drafts, false);
  assert.match(result.payload.feature.findings.completeness.join("\n"), /_prd\.md/);
  result = await preflight("baseline", "--drafts");
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.findings.completeness.join("\n"), /_baseline\.md/);
  result = await runJsonCommand([...verify, "--gate", "planning-ready"], root);
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.findings.completeness.join("\n"), /Pending planning draft _prd\.draft\.md/);

  await writePlanningReadyFeature(root, ["checkout"]);
  await fs.writeFile(draft, "");
  for (const stage of ["prd", "baseline", "techspec", "tasks"]) {
    result = await preflight(stage, "--drafts");
    assert.equal(result.exitCode, 1);
    assert.match(result.payload.feature.findings.completeness.join("\n"), /_prd\.draft\.md.*CAP/);
  }
  assert.equal((await preflight("prd")).exitCode, 0);
  await fs.writeFile(draft, prd + "## CAP-001 TODO\n");
  result = await preflight("prd", "--drafts");
  assert.equal(result.exitCode, 1);
  const errors = result.payload.feature.findings.correctness.join("\n");
  assert.match(errors, /_prd\.draft\.md defines CAP-001 more than once/);
  assert.match(errors, /_prd\.draft\.md contains an unresolved placeholder/);

  await fs.writeFile(draft, prd);
  for (const args of [verify, [...verify, "--gate", "planning-ready"]]) {
    result = await runJsonCommand(args, root);
    assert.equal(result.exitCode, 1);
    assert.match(result.payload.feature.findings.completeness.join("\n"), /Pending planning draft _prd\.draft\.md/);
    assert.equal("planningPreflight" in result.payload.feature, false);
    assert.equal("stage" in result.payload, false);
    assert.equal("drafts" in result.payload, false);
  }
  await fs.rename(draft, path.join(directory, "_prd.md"));
  assert.equal((await runJsonCommand([...verify, "--gate", "planning-ready"], root)).exitCode, 0);
}

async function testPlanningPreflightStages() {
  const root = await makeTempProjectRoot();
  const directory = await writePlanningReadyFeature(root, ["cart"]);
  const file = (name) => path.join(directory, name);
  const preflight = (stage, ...options) => runJsonCommand(["verify", "--stage", stage, ...options], root);
  const baseline = await fs.readFile(file("_baseline.md"), "utf8");
  await fs.writeFile(file("_baseline.draft.md"), baseline.replaceAll("CAP-001", "CAP-999"));
  let result = await preflight("baseline", "--drafts");
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.findings.correctness.join("\n"), /_baseline\.draft\.md.*unknown CAP identifier CAP-999/);
  assert.match(result.payload.feature.findings.coherence.join("\n"), /_baseline\.draft\.md does not trace CAP identifier CAP-001/);
  await fs.rename(file("_baseline.md"), file("_baseline.draft.md"));
  const techspec = await fs.readFile(file("_techspec.md"), "utf8");
  await fs.writeFile(file("_techspec.md"), "# Incomplete");
  assert.equal((await preflight("baseline", "--drafts")).exitCode, 0);
  result = await preflight("techspec", "--drafts");
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.findings.completeness.join("\n"), /_techspec\.md.*CMP/);

  await fs.writeFile(file("_techspec.draft.md"), techspec.replace("modify | src/cart.mjs", "src/cart.mjs | modify"));
  await fs.writeFile(file("_tasks.draft.md"), "Invalid draft");
  await fs.writeFile(file("task_01.draft.md"), "Invalid draft");
  assert.equal((await preflight("tasks", "--drafts")).exitCode, 0);
  await fs.writeFile(file("_techspec.draft.md"), techspec.replace("modify", "unsupported"));
  result = await preflight("techspec", "--drafts");
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.findings.correctness.join("\n"), /_techspec\.draft\.md.*unsupported action/);
  await fs.rename(file("_baseline.draft.md"), file("_baseline.md"));
  await fs.writeFile(file("_techspec.md"), techspec);
  await fs.rename(file("_tasks.md"), file("_tasks.draft.md"));
  await fs.rename(file("task_01.md"), file("task_01.draft.md"));
  assert.equal((await preflight("techspec")).exitCode, 0);
  result = await preflight("tasks");
  assert.equal(result.exitCode, 1);
  const missing = result.payload.feature.findings.completeness.join("\n");
  assert.match(missing, /Missing _tasks\.md/);
  assert.match(missing, /No individual task files/);

  await fs.rename(file("_tasks.draft.md"), file("_tasks.md"));
  await fs.rename(file("task_01.draft.md"), file("task_01.md"));
  await fs.writeFile(file("_test_plan.md"), "# Early validation");
  assert.equal((await preflight("tasks")).exitCode, 0);
  const task = file("task_01.md");
  const original = await fs.readFile(task, "utf8");
  await fs.writeFile(task, "# Missing frontmatter");
  result = await preflight("tasks");
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.planningPreflight.findings.correctness.join("\n"), /Task frontmatter needs repair/);
  await fs.writeFile(task, original);
  await updateTaskFrontmatter(task, (data) => ({ ...data, title: "Different title" }));
  result = await preflight("tasks");
  assert.equal(result.exitCode, 1);
  const { feature } = result.payload;
  for (const report of [result.payload, feature, feature.planningPreflight]) {
    assert.equal(report.verdict, "FAIL");
  }
  assert.deepEqual(feature.planningPreflight.findings, feature.findings);
  assert.deepEqual(feature.planningPreflight.counts, feature.counts);
  assert.match(feature.findings.coherence.join("\n"), /title differs/);
  await updateTaskFrontmatter(task, (data) => ({ ...data, components: ["CMP-999"], dependencies: ["task_99"] }));
  result = await preflight("tasks");
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.findings.correctness.join("\n"), /unknown CMP identifier CMP-999/);
  assert.match(result.payload.feature.findings.coherence.join("\n"), /depends on missing task id/);
  await fs.writeFile(task, original.replace("src/cart.mjs", "src/other.mjs"));
  result = await preflight("tasks");
  assert.equal(result.exitCode, 1);
  assert.match(result.payload.feature.findings.coherence.join("\n"), /unplanned item/);
  assert.equal((await preflight("techspec")).exitCode, 0);
}

async function testPlanningPreflightSelection() {
  const root = await makeTempProjectRoot();
  const args = ["flow-verify", "--drafts", "--stage", "prd"];
  let result = await runJsonCommand(args, root);
  assert.equal(result.exitCode, 1);
  assert.equal(result.payload.mode, "empty");
  assert.equal(result.payload.verdict, "FAIL");
  const stdout = createBuffer();
  assert.equal(await runCli(args, root, io(stdout)), 1);
  assert.match(stdout.value(), /preflight: prd .*drafts: preferred/);
  assert.match(stdout.value(), /No workflow features found/);

  const flat = await writePlanningReadyFeature(root, ["cart"]);
  await fs.writeFile(path.join(flat, "_prd.draft.md"), "# Incomplete");
  await writePlanningReadyFeature(root, ["commerce", "features", "checkout"]);
  for (const selector of [["--initiative", "commerce"], ["--feature", "commerce/checkout"], ["--feature", "tasks/commerce/features/checkout"]]) {
    result = await runJsonCommand([...args, ...selector], root);
    assert.equal(result.exitCode, 0);
    assert.equal(result.payload.feature.qualifiedId, "commerce/checkout");
    assert.equal(result.payload.feature.initiative, "commerce");
  }
  result = await runJsonCommand([...args, "--initiative", "unknown"], root);
  assert.equal(result.exitCode, 1);
  assert.equal(result.payload.mode, "empty");
  result = await runJsonCommand(args, root);
  assert.equal(result.exitCode, 1);
  assert.equal(result.payload.verdict, "FAIL");
  assert.deepEqual(Object.fromEntries(result.payload.features.map((feature) => [
    feature.qualifiedId, feature.planningPreflight.verdict
  ])), { cart: "FAIL", "commerce/checkout": "PASS" });

  for (const [invalid, option] of [
    [["verify", "--stage"], /--stage/],
    [["verify", "--stage", "other"], /--stage/],
    [["verify", "--drafts"], /--drafts/],
    [["verify", "--stage", "prd", "--drafts", "false"], /--drafts/],
    [["verify", "--stage", "prd", "--drafts=false"], /--drafts/],
    [["flow-verify", "--gate", "planning-ready", "--stage", "prd"], /--stage.*--gate/],
    [["status", "--stage", "tasks"], /--stage/],
    [["next", "--drafts"], /--drafts/]
  ]) {
    await assert.rejects(runCli(invalid, root, createIo()), option);
  }
}

async function testSkillDriftAndConfiguredContext() {
  const root = await makeTempProjectRoot();
  const { stdout, stderr } = createIo();
  let exitCode = await runCli(["init", "--project", root, "--tools", "codex", "--profile", "strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);

  const canonicalSkill = path.join(root, ".agents", "skills", "flow-plan", "SKILL.md");
  await fs.appendFile(canonicalSkill, "\nlocal drift\n", "utf8");
  stdout.reset();
  stderr.reset();
  exitCode = await runCli(["doctor", "--project", root, "--strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 1);
  assert.match(stdout.value(), /flow-plan: DRIFTED/);
  assert.match(stdout.value(), /changed: SKILL\.md/);

  stdout.reset();
  stderr.reset();
  exitCode = await runCli(["update", "--project", root], root, io(stdout, stderr));
  assert.equal(exitCode, 0);
  const aliasExtra = path.join(root, ".agents", "skills", "plan", "unexpected.bin");
  await fs.writeFile(aliasExtra, Buffer.from([0, 1, 2, 255]));
  stdout.reset();
  stderr.reset();
  exitCode = await runCli(["doctor", "--project", root, "--strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 1);
  assert.match(stdout.value(), /plan: DRIFTED/);
  assert.match(stdout.value(), /unexpected: unexpected\.bin/);

  stdout.reset();
  stderr.reset();
  await runCli(["update", "--project", root], root, io(stdout, stderr));
  const canonicalSkillDirectory = path.dirname(canonicalSkill);
  await fs.rm(canonicalSkillDirectory, { recursive: true, force: true });
  await fs.writeFile(canonicalSkillDirectory, "not a directory\n", "utf8");
  stdout.reset();
  stderr.reset();
  exitCode = await runCli(["doctor", "--project", root, "--strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 1);
  assert.match(stdout.value(), /flow-plan: DRIFTED/);
  assert.match(stdout.value(), /changed: <skill-directory>/);

  stdout.reset();
  stderr.reset();
  exitCode = await runCli(["update", "--project", root], root, io(stdout, stderr));
  assert.equal(exitCode, 0);
  await fs.mkdir(path.join(root, "rules", "core"), { recursive: true });
  await fs.mkdir(path.join(root, "docs"), { recursive: true });
  await fs.mkdir(path.join(root, "examples"), { recursive: true });
  await fs.writeFile(path.join(root, "rules", "base.md"), "# Base rule\n", "utf8");
  await fs.writeFile(path.join(root, "docs", "context.md"), "REQUIRED_CONTEXT_MARKER\n", "utf8");
  await fs.writeFile(path.join(root, "docs", "project.md"), "Project context\n", "utf8");
  await fs.writeFile(path.join(root, "examples", "canonical.md"), "# Canonical example\n", "utf8");
  const configPath = path.join(root, "flow.config.yaml");
  const config = await readYaml(configPath);
  config.workspace = { ...config.workspace, rulesRoot: "rules" };
  config.ruleSet = ["core"];
  config.ruleFiles = ["base.md"];
  config.contextFiles = ["docs/context.md"];
  config.contextChecks = [{ path: "docs/context.md", markers: ["REQUIRED_CONTEXT_MARKER"] }];
  config.canonicalExamples = ["examples/canonical.md"];
  config.projects = {
    app: {
      path: ".",
      contextFiles: ["docs/project.md"]
    }
  };
  await fs.writeFile(configPath, YAML.stringify(config), "utf8");
  stdout.reset();
  stderr.reset();
  exitCode = await runCli(["update", "--project", root], root, io(stdout, stderr));
  assert.equal(exitCode, 0);
  const overlay = await fs.readFile(canonicalSkill, "utf8");
  assert.match(overlay, /Configured Rules Root/);
  assert.match(overlay, /Rule set: core/);
  assert.match(overlay, /Project app/);
  stdout.reset();
  stderr.reset();
  exitCode = await runCli(["doctor", "--project", root, "--strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 0);
  assert.match(stdout.value(), /workspace\.contextChecks: OK/);

  await fs.writeFile(path.join(root, "docs", "context.md"), "changed\n", "utf8");
  stdout.reset();
  stderr.reset();
  exitCode = await runCli(["doctor", "--project", root, "--strict"], root, io(stdout, stderr));
  assert.equal(exitCode, 1);
  assert.match(stdout.value(), /MISSING_MARKER/);

  const outsideRoot = await makeTempProjectRoot();
  await fs.writeFile(path.join(outsideRoot, "context.md"), "OUTSIDE_MARKER\n", "utf8");
  const linkedContext = path.join(root, "docs", "external-link");
  try {
    await fs.symlink(outsideRoot, linkedContext, process.platform === "win32" ? "junction" : "dir");
    const linkedConfig = await readYaml(configPath);
    linkedConfig.contextChecks = [{ path: "docs/external-link/context.md", markers: ["OUTSIDE_MARKER"] }];
    await fs.writeFile(configPath, YAML.stringify(linkedConfig), "utf8");
    stdout.reset();
    stderr.reset();
    await runCli(["update", "--project", root], root, io(stdout, stderr));
    stdout.reset();
    stderr.reset();
    exitCode = await runCli(["doctor", "--project", root, "--strict"], root, io(stdout, stderr));
    assert.equal(exitCode, 1);
    assert.match(stdout.value(), /workspace\.contextChecks: UNSAFE/);
  } catch (error) {
    if (!error || !["EPERM", "EACCES", "ENOSYS"].includes(error.code)) {
      throw error;
    }
  }

  const source = path.join(root, "binary-source");
  const target = path.join(root, "binary-target");
  await fs.mkdir(source);
  await fs.mkdir(target);
  await fs.writeFile(path.join(source, "asset.bin"), Buffer.from([0, 10, 20, 30]));
  await fs.writeFile(path.join(target, "asset.bin"), Buffer.from([0, 10, 20, 31]));
  const differences = await compareSkillDirectory({ sourceDir: source, targetDir: target });
  assert.deepEqual(differences.changed, ["asset.bin"]);
}

async function testInvalidToolSelection() {
  const root = await makeTempProjectRoot();
  const { stdout, stderr } = createIo();

  await assert.rejects(
    runCli(["init", "--project", root, "--tools", "unknown-tool", "--profile", "strict"], root, io(stdout, stderr)),
    /No valid tools were selected/
  );
}

async function writePlanningReadyFeature(root, relativeParts, metadata = {}) {
  const featureDirectory = path.join(root, "tasks", ...relativeParts);
  await fs.mkdir(featureDirectory, { recursive: true });
  await fs.writeFile(path.join(featureDirectory, "_prd.md"), `# PRD

## Matriz de Capacidades

| ID | Capacidade | Criterio verificavel |
|---|---|---|
| CAP-001 | Planned change | Behavior is observable |
`, "utf8");
  await fs.writeFile(path.join(featureDirectory, "_baseline.md"), `# Baseline

CAP-001 is grounded by the evidence and absence search below.

## Evidencias

| ID | Projeto | Local | Constatacao |
|---|---|---|---|
| EVD-001 | default | src/cart.mjs | Existing extension point for CAP-001 |

## Buscas de Ausencia

| ID | Projeto | Busca | Escopo | Resultado |
|---|---|---|---|---|
| ABS-001 | default | legacy cart | src | No legacy implementation for CAP-001 |
`, "utf8");
  await fs.writeFile(path.join(featureDirectory, "_techspec.md"), `# TechSpec

## Matriz de Componentes

| ID | CAPs | Componente | Projeto | Delta |
|---|---|---|---|---|
| CMP-001 | CAP-001 | Cart component | default | Extend behavior using EVD-001 and ABS-001 |

## Deltas Tecnicos

The design follows EVD-001 and preserves the boundary confirmed by ABS-001.

## Footprint Arquitetural Nominal

| Componente | Categoria | Acao | Identificador nominal |
|---|---|---|---|
| CMP-001 | file | modify | src/cart.mjs |
| CMP-001 | abstraction | create | CartService |
| CMP-001 | composition | modify | registerCart |
`, "utf8");
  await fs.writeFile(path.join(featureDirectory, "_tasks.md"), `# Tasks

| ID | Title | Status | Complexity | Dependencies |
|---|---|---|---|---|
| task_01 | Implement planned change | pending | medium | - |
`, "utf8");
  const taskMetadata = {
    id: "task_01",
    status: "pending",
    title: "Implement planned change",
    type: "backend",
    complexity: "medium",
    dependencies: [],
    capabilities: ["CAP-001"],
    components: ["CMP-001"],
    ...metadata
  };
  await fs.writeFile(path.join(featureDirectory, "task_01.md"), `---
${YAML.stringify(taskMetadata)}---

# Implement planned change

## Testes

- Verify CAP-001 behavior for CMP-001.

## Footprint Autorizado

| Componente | Categoria | Acao | Identificador nominal |
|---|---|---|---|
| CMP-001 | file | modify | src/cart.mjs |
| CMP-001 | abstraction | create | CartService |
| CMP-001 | composition | modify | registerCart |
`, "utf8");
  return featureDirectory;
}

async function updateTaskFrontmatter(taskPath, updateMetadata) {
  const contents = await fs.readFile(taskPath, "utf8");
  const match = contents.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  assert.ok(match, `Expected YAML frontmatter in ${taskPath}`);
  const metadata = YAML.parse(match[1]);
  const updated = updateMetadata(metadata);
  const body = contents.slice(match[0].length);
  await fs.writeFile(taskPath, `---\n${YAML.stringify(updated)}---\n${body}`, "utf8");
}

async function makeTempProjectRoot() {
  return fs.mkdtemp(path.join(os.tmpdir(), "flow-sdd-"));
}

async function writeWorkflowFeature(root, relativeParts, options = {}) {
  const featureDir = path.join(root, "tasks", ...relativeParts);
  const completed = options.completed === true;
  const status = completed ? "completed" : "pending";
  const title = options.title ?? "Implement checkout";
  const metadata = {
    id: "task_01",
    status,
    title,
    type: "backend",
    complexity: "medium",
    dependencies: [],
    ...(options.metadata ?? {})
  };
  const referenceLines = (options.referencedPaths ?? []).map((reference) => `- \`${reference}\`: reference`).join("\n");

  await fs.mkdir(featureDir, { recursive: true });
  await fs.writeFile(path.join(featureDir, "_prd.md"), "# PRD\n", "utf8");
  await fs.writeFile(path.join(featureDir, "_techspec.md"), "# TechSpec\n", "utf8");
  await fs.writeFile(
    path.join(featureDir, "_tasks.md"),
    `# Tasks

| ID | Title | Status | Complexity | Dependencies |
|---|---|---|---|---|
| task_01 | ${title} | ${status} | medium | - |
`,
    "utf8"
  );
  await fs.writeFile(
    path.join(featureDir, "task_01.md"),
    `---\n${YAML.stringify(metadata)}---

# Task 01

${referenceLines ? `## Relevant files\n${referenceLines}\n` : ""}`,
    "utf8"
  );

  if (completed) {
    await fs.mkdir(path.join(featureDir, "reviews-001"), { recursive: true });
    await fs.writeFile(path.join(featureDir, "_test_plan.md"), "# Test plan\n", "utf8");
  }

  return featureDir;
}

async function runJsonCommand(args, root) {
  const { stdout, stderr } = createIo();
  const exitCode = await runCli([...args, "--json"], root, io(stdout, stderr));
  return {
    exitCode,
    payload: JSON.parse(stdout.value()),
    stderr: stderr.value()
  };
}

function createIo() {
  return {
    stdout: createBuffer(),
    stderr: createBuffer()
  };
}

function io(stdout, stderr = createBuffer()) {
  return {
    stdout,
    stderr,
    packageRoot
  };
}

function createBuffer() {
  let buffer = "";
  return {
    write(chunk) {
      buffer += chunk;
    },
    value() {
      return buffer;
    },
    reset() {
      buffer = "";
    }
  };
}

async function readYaml(filePath) {
  const contents = await fs.readFile(filePath, "utf8");
  return YAML.parse(contents);
}
