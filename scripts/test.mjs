import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import YAML from "yaml";

import { runCli } from "../src/cli.mjs";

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
  assert.equal(config.defaultLanguage, "pt-BR");
  assert.equal(config.compat, undefined);

  await fs.access(path.join(root, ".agents", "skills", "flow-doc-workshop"));
  await fs.access(path.join(root, ".agents", "skills", "docs"));
  await fs.access(path.join(root, ".agents", "skills", "flow-plan"));
  await fs.access(path.join(root, ".agents", "skills", "plan"));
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

  await fs.access(path.join(root, ".agents", "skills", "flow-explore"));
  await fs.access(path.join(root, ".agents", "skills", "explore"));
  await fs.access(path.join(root, ".agents", "skills", "propose"));
  await fs.access(path.join(root, ".agents", "skills", "design"));
  await assert.rejects(fs.access(path.join(root, ".agents", "skills", "flow-doc-workshop")));
  await assert.rejects(fs.access(path.join(root, ".agents", "skills", "flow-validation-plan")));
  await assert.rejects(fs.access(path.join(root, ".agents", "skills", "flow-initiative")));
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
  assert.ok(!config.skills.includes("flow-run"));

  await fs.access(path.join(root, ".agents", "skills", "flow-doc-workshop"));
  await fs.access(path.join(root, ".agents", "skills", "docs"));
  await fs.access(path.join(root, ".agents", "skills", "flow-plan"));
  await fs.access(path.join(root, ".agents", "skills", "flow-verify"));
  await fs.access(path.join(root, ".agents", "skills", "flow-initiative"));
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

async function testInvalidToolSelection() {
  const root = await makeTempProjectRoot();
  const { stdout, stderr } = createIo();

  await assert.rejects(
    runCli(["init", "--project", root, "--tools", "unknown-tool", "--profile", "strict"], root, io(stdout, stderr)),
    /No valid tools were selected/
  );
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
