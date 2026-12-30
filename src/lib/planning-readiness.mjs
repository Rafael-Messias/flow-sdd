import fs from "node:fs/promises";
import path from "node:path";

import YAML from "yaml";

const TASK_FILE_PATTERN = /^task_\d+\.md$/i;
const ID_PATTERNS = {
  capabilities: /\bCAP-\d{3,}\b/gi,
  evidence: /\bEVD-\d{3,}\b/gi,
  absence: /\bABS-\d{3,}\b/gi,
  components: /\bCMP-\d{3,}\b/gi
};
const PLACEHOLDER_PATTERN = /\b(?:TODO|TBD|FIXME|TK)\b|\?\?\?|\[(?:preencher|placeholder|descrever|definir|motivo|reason)[^\]]*\]|<(?:fill|replace|describe|define|preencher|descrever|definir|placeholder)[^>\n]*>/i;
const FOOTPRINT_ACTIONS = new Set(["create", "modify", "remove"]);
const UNSAFE_FILE_PATTERN = /[*?\[\]{}<>|]/;
const URI_SCHEME_PATTERN = /^[a-z][a-z\d+.-]*:/i;
const KIND_ALIASES = new Map([
  ["file", "file"],
  ["files", "file"],
  ["arquivo", "file"],
  ["arquivos", "file"],
  ["abstraction", "abstraction"],
  ["abstractions", "abstraction"],
  ["abstracao", "abstraction"],
  ["abstracoes", "abstraction"],
  ["composition", "composition"],
  ["composition point", "composition"],
  ["composition points", "composition"],
  ["composicao", "composition"],
  ["ponto de composicao", "composition"],
  ["pontos de composicao", "composition"],
  ["registration", "composition"],
  ["registrations", "composition"],
  ["registro", "composition"],
  ["registros", "composition"],
  ["wiring", "composition"]
]);

const PLANNING_STAGES = ["prd", "baseline", "techspec", "tasks"];

export function validatePlanningOptions({ gate = null, stage = null, drafts = false }) {
  if (stage !== null && !PLANNING_STAGES.includes(stage)) {
    throw new Error(`Unsupported planning stage '${stage}'. Expected ${PLANNING_STAGES.join(", ")}.`);
  }
  if (stage !== null && gate !== null) {
    throw new Error("--stage and --gate are mutually exclusive.");
  }
  if (typeof drafts !== "boolean") {
    throw new Error("--drafts must be a boolean flag.");
  }
  if (drafts && stage === null) {
    throw new Error("--drafts requires --stage.");
  }
}

export async function collectPlanningReadiness({ featureDirectory, stage = null, drafts = false }) {
  validatePlanningOptions({ stage, drafts });
  const stages = PLANNING_STAGES.slice(0, PLANNING_STAGES.indexOf(stage ?? "tasks") + 1);
  const findings = createFindings();
  const artifacts = await readPlanningArtifacts(featureDirectory, stages, drafts);
  const prd = inspectArtifact(artifacts.prd, "capabilities");
  const baselineEvidence = inspectArtifact(artifacts.baseline, "evidence");
  const baselineAbsence = inspectArtifact(artifacts.baseline, "absence");
  const techspecComponents = inspectArtifact(artifacts.techspec, "components");
  const taskInspections = artifacts.tasks.map((task) => inspectTask(task));
  const capIds = prd.definitions;
  const evidenceIds = baselineEvidence.definitions;
  const absenceIds = baselineAbsence.definitions;
  const componentIds = techspecComponents.definitions;

  const prdName = artifacts.prd?.name ?? "_prd.md";
  requireArtifact(artifacts.prd, prdName, findings, stage);
  requireIds(capIds, "CAP", `${prdName} capability matrix`, findings);
  reportDuplicateDefinitions(prd.duplicates, prdName, findings);
  reportPlaceholders(artifacts, findings);
  if (stages.includes("baseline")) {
    const name = artifacts.baseline?.name ?? "_baseline.md";
    requireArtifact(artifacts.baseline, name, findings, stage);
    requireIds(evidenceIds, "EVD", `${name} evidence inventory`, findings);
    requireIds(absenceIds, "ABS", `${name} absence searches`, findings);
    reportDuplicateDefinitions(baselineEvidence.duplicates, name, findings);
    reportDuplicateDefinitions(baselineAbsence.duplicates, name, findings);
    validateDefinitionLinks(artifacts.baseline, "evidence", capIds, "CAP", findings);
    validateDefinitionLinks(artifacts.baseline, "absence", capIds, "CAP", findings);
    checkReferences(name, artifacts.baseline, "CAP", capIds, { requireAll: true }, findings);
  }

  const techspecFootprint = collectTechspecFootprint(artifacts.techspec, findings);
  if (stages.includes("techspec")) {
    const name = artifacts.techspec?.name ?? "_techspec.md";
    requireArtifact(artifacts.techspec, name, findings, stage);
    requireIds(componentIds, "CMP", `${name} component inventory`, findings);
    reportDuplicateDefinitions(techspecComponents.duplicates, name, findings);
    validateDefinitionLinks(artifacts.techspec, "components", capIds, "CAP", findings);
    validateComponentEvidenceLinks(artifacts.techspec, evidenceIds, absenceIds, findings);
    checkReferences(name, artifacts.techspec, "CAP", capIds, { requireAll: true }, findings);
    checkReferences(name, artifacts.techspec, "EVD", evidenceIds, { requireAll: false }, findings);
    checkReferences(name, artifacts.techspec, "ABS", absenceIds, { requireAll: false }, findings);
    if (artifacts.techspec && !/\b(?:deltas?\s+(?:t[eé]cnicos?|de\s+implementa[cç][aã]o)|technical\s+deltas?)\b/i.test(artifacts.techspec.contents)) {
      findings.completeness.push(`${name} is missing an explicit technical deltas section.`);
    }

    if (componentIds.size > 0 && techspecFootprint.items.size === 0) {
      findings.completeness.push(`${name} defines components but no nominal footprint entries.`);
    }
    for (const componentId of sorted(componentIds)) {
      if (!(techspecFootprint.byComponent.get(componentId)?.size > 0)) {
        findings.completeness.push(`${name} component ${componentId} has no nominal footprint entries.`);
      }
    }
    for (const componentId of sorted(techspecFootprint.byComponent.keys())) {
      if (!componentIds.has(componentId)) {
        findings.correctness.push(`${name} footprint references unknown component ${componentId}.`);
      }
    }
  }

  const taskCapabilityRefs = new Set();
  const taskComponentRefs = new Set();
  let taskFootprint = createFootprint();
  if (stages.includes("tasks")) {
    if (artifacts.tasks.length === 0) {
      findings.completeness.push(stage ? "Task preflight requires at least one task_*.md file." : "Planning Ready requires at least one task_*.md file.");
    }
    for (const task of taskInspections) {
      const capabilities = readTaskIdList(task, "capabilities", "CAP", capIds, findings);
      const components = readTaskIdList(task, "components", "CMP", componentIds, findings);
      reportUnknownIds(task.name, collectIds(task.contents, "capabilities"), capIds, "CAP", findings);
      reportUnknownIds(task.name, collectIds(task.contents, "components"), componentIds, "CMP", findings);
      task.capabilities = capabilities;
      task.components = components;
      capabilities.forEach((id) => taskCapabilityRefs.add(id));
      components.forEach((id) => taskComponentRefs.add(id));
    }
    reportMissingCoverage("Tasks", capIds, taskCapabilityRefs, "CAP", findings);
    reportMissingCoverage("Tasks", componentIds, taskComponentRefs, "CMP", findings);

    taskFootprint = collectTaskFootprint(taskInspections, findings);
    for (const task of taskInspections) {
      if (!(taskFootprint.byTask.get(task.name)?.size > 0)) {
        findings.completeness.push(`${task.name} has no structured authorized footprint entries.`);
      }
    }
    compareFootprints(techspecFootprint, taskFootprint, findings);
  }

  normalizeFindings(findings);
  const counts = countFindings(findings);
  const verdict = counts.completeness + counts.correctness + counts.coherence === 0 ? "PASS" : "FAIL";

  return {
    ...(stage ? { stage, drafts } : { gate: "planning-ready" }),
    verdict,
    findings,
    counts,
    traceability: {
      capabilities: sorted(capIds),
      evidence: sorted(evidenceIds),
      absenceSearches: sorted(absenceIds),
      components: sorted(componentIds),
      taskCapabilityReferences: sorted(taskCapabilityRefs),
      taskComponentReferences: sorted(taskComponentRefs)
    },
    footprint: {
      techspec: serializeFootprint(techspecFootprint),
      tasks: serializeFootprint(taskFootprint)
    }
  };
}

async function readPlanningArtifacts(featureDirectory, stages, drafts) {
  const entries = await fs.readdir(featureDirectory, { withFileTypes: true });
  const names = entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  const read = async (name) => ({ name, contents: await fs.readFile(path.join(featureDirectory, name), "utf8") });
  const artifacts = { tasks: [] };
  for (const stage of stages) {
    if (stage === "tasks") {
      artifacts.tasks = await Promise.all(names.filter((name) => TASK_FILE_PATTERN.test(name)).sort().map(read));
    } else {
      const draft = `_${stage}.draft.md`;
      const name = drafts && names.includes(draft) ? draft : `_${stage}.md`;
      artifacts[stage] = names.includes(name) ? await read(name) : null;
    }
  }
  return artifacts;
}

function inspectArtifact(artifact, family) {
  if (!artifact) {
    return { definitions: new Set(), duplicates: [] };
  }

  const definitionCounts = new Map();
  for (const line of artifact.contents.split(/\r?\n/)) {
    for (const id of collectDefinitionIds(line, family)) {
      definitionCounts.set(id, (definitionCounts.get(id) ?? 0) + 1);
    }
  }

  return {
    definitions: new Set(definitionCounts.keys()),
    duplicates: sorted([...definitionCounts].filter(([, count]) => count > 1).map(([id]) => id))
  };
}

function inspectTask(task) {
  const match = task.contents.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  let metadata = {};
  if (match) {
    try {
      const parsed = YAML.parse(match[1]);
      metadata = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      metadata = {};
    }
  }
  return { ...task, metadata };
}

function readTaskIdList(task, field, prefix, knownIds, findings) {
  if (!Object.hasOwn(task.metadata, field)) {
    findings.completeness.push(`${task.name} is missing YAML ${field}.`);
    return new Set();
  }

  const rawIds = task.metadata[field];
  if (!Array.isArray(rawIds)) {
    findings.correctness.push(`${task.name} YAML ${field} must be an array.`);
    return new Set();
  }
  if (rawIds.length === 0) {
    findings.completeness.push(`${task.name} YAML ${field} must contain at least one ${prefix}-### identifier.`);
    return new Set();
  }

  const ids = new Set();
  for (const rawId of rawIds) {
    if (typeof rawId !== "string" || !new RegExp(`^${prefix}-\\d{3,}$`, "i").test(rawId.trim())) {
      findings.correctness.push(`${task.name} YAML ${field} contains invalid ${prefix} identifier '${String(rawId)}'.`);
      continue;
    }
    const id = rawId.trim().toUpperCase();
    if (ids.has(id)) {
      findings.correctness.push(`${task.name} YAML ${field} contains duplicate identifier ${id}.`);
      continue;
    }
    ids.add(id);
  }
  reportUnknownIds(task.name, ids, knownIds, prefix, findings);
  return ids;
}

function collectDefinitionIds(line, family) {
  const cells = parseTableRow(line);
  if (cells.length > 0) {
    const firstCell = stripInlineCode(cells[0]);
    const expected = exactIdPattern(family);
    if (!expected.test(firstCell)) {
      return new Set();
    }
    if (family === "components" && cells.length >= 2 && normalizeKind(cells[1])) {
      return new Set();
    }
    return new Set([firstCell.toUpperCase()]);
  }

  const heading = line.match(/^\s*#{1,6}\s+(.+)$/);
  if (!heading) {
    return new Set();
  }
  const ids = [...collectIds(heading[1], family)];
  return new Set(ids.slice(0, 1));
}

function looksLikeDefinitionLine(line, family) {
  return collectDefinitionIds(line, family).size > 0;
}

function exactIdPattern(family) {
  return {
    capabilities: /^CAP-\d{3,}$/i,
    evidence: /^EVD-\d{3,}$/i,
    absence: /^ABS-\d{3,}$/i,
    components: /^CMP-\d{3,}$/i
  }[family];
}

function stripInlineCode(value) {
  return String(value).trim().replace(/^`|`$/g, "");
}

function collectIds(contents, family) {
  const pattern = ID_PATTERNS[family];
  pattern.lastIndex = 0;
  return new Set([...String(contents).matchAll(pattern)].map((match) => match[0].toUpperCase()));
}

function requireArtifact(artifact, name, findings, stage) {
  if (!artifact) {
    findings.completeness.push(`${stage ? 'Planning preflight' : 'Planning Ready'} requires ${name}.`);
  }
}

function requireIds(ids, prefix, label, findings) {
  if (ids.size === 0) {
    findings.completeness.push(`${label} has no ${prefix}-### identifiers.`);
  }
}

function reportDuplicateDefinitions(ids, artifactName, findings) {
  for (const id of ids) {
    findings.correctness.push(`${artifactName} defines ${id} more than once.`);
  }
}

function reportPlaceholders(artifacts, findings) {
  for (const artifact of [artifacts.prd, artifacts.baseline, artifacts.techspec, ...artifacts.tasks].filter(Boolean)) {
    const lineNumber = artifact.contents.split(/\r?\n/).findIndex((line) => PLACEHOLDER_PATTERN.test(line));
    if (lineNumber >= 0) {
      findings.correctness.push(`${artifact.name} contains an unresolved placeholder at line ${lineNumber + 1}.`);
    }
  }
}

function validateDefinitionLinks(artifact, family, knownIds, targetPrefix, findings) {
  if (!artifact || knownIds.size === 0) {
    return;
  }
  const targetFamily = familyForPrefix(targetPrefix);
  for (const line of artifact.contents.split(/\r?\n/)) {
    if (!looksLikeDefinitionLine(line, family)) {
      continue;
    }
    const cells = parseTableRow(line);
    if (family === "components" && cells.length >= 2 && normalizeKind(cells[1])) {
      continue;
    }
    const definitionIds = sorted(collectDefinitionIds(line, family));
    const references = collectIds(line, targetFamily);
    reportUnknownIds(artifact.name, references, knownIds, targetPrefix, findings);
    const knownReferences = [...references].filter((id) => knownIds.has(id));
    for (const definitionId of definitionIds) {
      if (knownReferences.length === 0) {
        findings.coherence.push(`${artifact.name} definition ${definitionId} does not trace a known ${targetPrefix}-### identifier.`);
      }
    }
  }
}

function validateComponentEvidenceLinks(artifact, evidenceIds, absenceIds, findings) {
  if (!artifact || evidenceIds.size + absenceIds.size === 0) {
    return;
  }
  for (const line of artifact.contents.split(/\r?\n/)) {
    if (!looksLikeDefinitionLine(line, "components")) {
      continue;
    }
    const cells = parseTableRow(line);
    if (cells.length >= 2 && normalizeKind(cells[1])) {
      continue;
    }
    const componentIds = sorted(collectDefinitionIds(line, "components"));
    const evidence = collectIds(line, "evidence");
    const absence = collectIds(line, "absence");
    const knownReferenceCount = [...evidence].filter((id) => evidenceIds.has(id)).length
      + [...absence].filter((id) => absenceIds.has(id)).length;
    for (const componentId of componentIds) {
      if (knownReferenceCount === 0) {
        findings.coherence.push(`${artifact.name} definition ${componentId} does not trace a known EVD-### or ABS-### baseline identifier.`);
      }
    }
  }
}

function checkReferences(label, artifact, prefix, knownIds, { requireAll }, findings) {
  if (!artifact || knownIds.size === 0) {
    return;
  }
  const family = familyForPrefix(prefix);
  const references = collectIds(artifact.contents, family);
  reportUnknownIds(label, references, knownIds, prefix, findings);
  if (requireAll) {
    reportMissingCoverage(label, knownIds, references, prefix, findings);
  } else if (references.size === 0) {
    findings.completeness.push(`${label} does not reference any ${prefix}-### identifier from the baseline.`);
  }
}

function reportUnknownIds(label, references, knownIds, prefix, findings) {
  for (const id of sorted(references)) {
    if (!knownIds.has(id)) {
      findings.correctness.push(`${label} references unknown ${prefix} identifier ${id}.`);
    }
  }
}

function reportMissingCoverage(label, requiredIds, references, prefix, findings) {
  for (const id of sorted(requiredIds)) {
    if (!references.has(id)) {
      findings.coherence.push(`${label} does not trace ${prefix} identifier ${id}.`);
    }
  }
}

function familyForPrefix(prefix) {
  return {
    CAP: "capabilities",
    EVD: "evidence",
    ABS: "absence",
    CMP: "components"
  }[prefix];
}

function collectTechspecFootprint(artifact, findings) {
  const contents = artifact?.contents ?? "";
  const footprint = createFootprint();
  let inFootprintSection = false;

  for (const rawLine of String(contents).split(/\r?\n/)) {
    if (/^\s*#{1,6}\s+/.test(rawLine)) {
      inFootprintSection = /footprint/i.test(rawLine);
      continue;
    }
    if (!inFootprintSection) {
      continue;
    }
    const row = parseFootprintRow(rawLine, artifact.name, findings);
    if (row) {
      addFootprintItem(footprint, row, null, findings);
    }
  }
  return footprint;
}

function collectTaskFootprint(tasks, findings) {
  const footprint = createFootprint();

  for (const task of tasks) {
    let inFootprintSection = false;
    for (const rawLine of task.contents.split(/\r?\n/)) {
      if (/^\s*#{1,6}\s+/.test(rawLine)) {
        inFootprintSection = /footprint/i.test(rawLine);
        continue;
      }
      if (!inFootprintSection) {
        continue;
      }
      const row = parseFootprintRow(rawLine, task.name, findings);
      if (!row) {
        continue;
      }
      if (!task.components.has(row.component)) {
        findings.correctness.push(`${task.name} footprint references ${row.component}, which is not listed in YAML components.`);
      }
      addFootprintItem(footprint, row, task.name, findings);
    }
    collectSharedJustifications(footprint, task, findings);
  }
  return footprint;
}

function createFootprint() {
  return {
    items: new Set(),
    byComponent: new Map(),
    byTask: new Map(),
    assignments: new Map(),
    justifications: new Map(),
    assignmentCounts: new Map()
  };
}

function parseFootprintRow(line, sourceLabel, findings) {
  const cells = parseTableRow(line);
  if (cells.length === 0) {
    return null;
  }
  const component = stripInlineCode(cells[0]).toUpperCase();
  if (!/^CMP-\d{3,}$/.test(component)) {
    return null;
  }
  if (cells.length < 4) {
    findings.correctness.push(`${sourceLabel} footprint row for ${component} must contain component, category, action, and nominal item.`);
    return null;
  }

  const kind = normalizeKind(cells[1]);
  if (!kind) {
    findings.correctness.push(`${sourceLabel} footprint row for ${component} has unsupported category '${cells[1]}'.`);
    return null;
  }

  const third = normalizeFootprintAction(cells[2]);
  const fourth = normalizeFootprintAction(cells[3]);
  const usesLegacyOrder = !FOOTPRINT_ACTIONS.has(third) && FOOTPRINT_ACTIONS.has(fourth);
  const action = usesLegacyOrder ? fourth : third;
  const value = normalizeFootprintValue(kind, usesLegacyOrder ? cells[2] : cells[3]);
  if (!FOOTPRINT_ACTIONS.has(action)) {
    findings.correctness.push(`${sourceLabel} footprint row for ${component} has unsupported action '${cells[2]}'. Use create, modify, or remove.`);
  }
  if (!value || PLACEHOLDER_PATTERN.test(value)) {
    findings.correctness.push(`${sourceLabel} footprint row for ${component} has an empty or placeholder nominal item.`);
    return null;
  }
  if (kind === "file" && !isSafeRelativeFile(value)) {
    findings.correctness.push(`${sourceLabel} footprint file '${value}' must be a safe relative path without traversal, URLs, or globs.`);
  }
  return { component, kind, action, value };
}

function addFootprintItem(footprint, row, taskName, findings) {
  const item = formatFootprintItem(row);
  footprint.items.add(item);
  if (!footprint.byComponent.has(row.component)) {
    footprint.byComponent.set(row.component, new Set());
  }
  footprint.byComponent.get(row.component).add(item);
  if (!taskName) {
    return;
  }

  if (!footprint.byTask.has(taskName)) {
    footprint.byTask.set(taskName, new Set());
  }
  footprint.byTask.get(taskName).add(item);
  if (!footprint.assignments.has(item)) {
    footprint.assignments.set(item, new Set());
  }
  footprint.assignments.get(item).add(taskName);
  const assignmentKey = `${taskName}\u0000${item}`;
  const assignmentCount = (footprint.assignmentCounts.get(assignmentKey) ?? 0) + 1;
  footprint.assignmentCounts.set(assignmentKey, assignmentCount);
  if (assignmentCount > 1) {
    findings.correctness.push(`${taskName} assigns footprint item ${item} more than once.`);
  }
}

function normalizeFootprintValue(kind, rawValue) {
  let value = String(rawValue).trim().replace(/^['"`]|['"`]$/g, "").trim();
  if (kind === "file") {
    value = value.replace(/\\/g, "/").replace(/^\.\//, "");
  }
  return value;
}

function formatFootprintItem({ component, kind, action, value }) {
  return `${component}|${kind}|${action}|${value}`;
}

function isSafeRelativeFile(value) {
  if (!value || isCrossPlatformAbsolute(value) || URI_SCHEME_PATTERN.test(value) || UNSAFE_FILE_PATTERN.test(value)) {
    return false;
  }
  const normalized = value.replace(/\\/g, "/");
  const segments = normalized.split("/");
  return segments.every((segment) => segment && segment !== "." && segment !== "..");
}

function isCrossPlatformAbsolute(value) {
  return path.isAbsolute(value) || /^[a-z]:[\\/]/i.test(value) || /^\\\\/.test(value) || /^\//.test(value);
}

function collectSharedJustifications(footprint, task, findings) {
  const raw = task.metadata.footprint_justifications ?? task.metadata.footprintJustifications;
  if (raw === undefined) {
    return;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    findings.correctness.push(`${task.name} YAML footprint_justifications must be a mapping from nominal footprint item to reason.`);
    return;
  }
  for (const [rawItem, rawReason] of Object.entries(raw)) {
    const item = String(rawItem).trim();
    const reason = typeof rawReason === "string" ? rawReason.trim() : "";
    if (!item || !reason) {
      findings.correctness.push(`${task.name} YAML footprint_justifications contains an empty item or reason.`);
      continue;
    }
    if (!footprint.justifications.has(item)) {
      footprint.justifications.set(item, new Map());
    }
    footprint.justifications.get(item).set(task.name, reason);
  }
}

function normalizeKind(rawKind) {
  const normalized = String(rawKind ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
  return KIND_ALIASES.get(normalized) ?? null;
}

function parseTableRow(line) {
  if (!/^\s*\|.*\|\s*$/.test(line) || /^\s*\|?\s*:?-{3,}/.test(line)) {
    return [];
  }
  return line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
}

function normalizeFootprintAction(action) {
  return String(action ?? "").trim().toLowerCase();
}

function compareFootprints(techspec, tasks, findings) {
  for (const item of sorted(techspec.items)) {
    if (!tasks.items.has(item)) {
      findings.coherence.push(`Task footprint is missing TechSpec item ${item}.`);
    }
  }
  for (const item of sorted(tasks.items)) {
    if (!techspec.items.has(item)) {
      findings.coherence.push(`Task footprint contains unplanned item ${item}.`);
    }
  }
  for (const [item, taskNames] of [...tasks.assignments].sort(([left], [right]) => left.localeCompare(right))) {
    if (taskNames.size > 1) {
      const justifications = tasks.justifications.get(item);
      const missingJustifications = sorted(taskNames).filter((taskName) => !justifications?.get(taskName));
      if (missingJustifications.length > 0) {
        findings.correctness.push(`Task footprint assigns ${item} more than once without explicit footprint_justifications in: ${missingJustifications.join(", ")}.`);
      }
    }
  }
  for (const [item, justifications] of [...tasks.justifications].sort(([left], [right]) => left.localeCompare(right))) {
    for (const taskName of sorted(justifications.keys())) {
      if (!tasks.byTask.get(taskName)?.has(item)) {
        findings.correctness.push(`${taskName} justifies footprint item ${item}, but does not assign that exact item.`);
      }
    }
  }
  for (const [component, items] of [...tasks.byComponent].sort(([left], [right]) => left.localeCompare(right))) {
    const allowed = techspec.byComponent.get(component);
    if (!allowed) {
      continue;
    }
    for (const item of sorted(items)) {
      if (!allowed.has(item)) {
        findings.coherence.push(`${component} task footprint contains item outside its TechSpec subset: ${item}.`);
      }
    }
  }
}

function serializeFootprint(footprint) {
  return {
    items: sorted(footprint.items),
    byComponent: Object.fromEntries(
      [...footprint.byComponent]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([component, items]) => [component, sorted(items)])
    )
  };
}

function createFindings() {
  return { completeness: [], correctness: [], coherence: [], warnings: [] };
}

function normalizeFindings(findings) {
  for (const category of Object.keys(findings)) {
    findings[category] = [...new Set(findings[category])].sort((left, right) => left.localeCompare(right));
  }
}

function countFindings(findings) {
  return Object.fromEntries(Object.entries(findings).map(([category, entries]) => [category, entries.length]));
}

function sorted(values) {
  return [...values].sort((left, right) => left.localeCompare(right));
}
