import fs from "node:fs/promises";
import path from "node:path";

import YAML from "yaml";

import { pathExists } from "./fs-utils.mjs";
import { resolveTaskProject, resolveWorkspace } from "./workspace.mjs";

const WORKFLOW_ROOT_SPECS = [{ kind: "tasks", parts: ["tasks"], label: "tasks/" }];
const TASK_FILE_PATTERN = /^task_\d+\.md$/i;
const REVIEW_DIR_PATTERN = /^reviews-(\d+)$/i;
const ISSUE_FILE_PATTERN = /^issue_\d+\.md$/i;
const ADR_FILE_PATTERN = /^adr-\d+\.md$/i;
const VALIDATION_SCENARIO_PATTERN = /^_validation_scenarios_.+\.md$/i;
const PRELIMINARY_VALIDATION_SCENARIO_PATTERN = /^_validation_scenarios_.+\.preliminary\.md$/i;
const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const FEATURE_ARTIFACT_FILES = new Set([
  "_idea.md",
  "_prd.md",
  "_prd.draft.md",
  "_baseline.md",
  "_baseline.draft.md",
  "_techspec.md",
  "_techspec.draft.md",
  "_tasks.md",
  "_impact-map.md",
  "_contracts.md",
  "_release-plan.md",
  "_rollback-plan.md",
  "_test_plan.md",
  "_test_plan.preliminary.md",
  "_validation_evidence_report.md",
  "_validation_evidence_report.preliminary.md"
]);
const KNOWN_PATH_EXTENSION_PATTERN = /\.(?:[cm]?[jt]s|[jt]sx|json|ya?ml|md|cs|fsx?|java|kt|kts|go|rs|py|rb|php|swift|c|cc|cpp|h|hpp|sql|sh|bash|zsh|ps1|html|css|scss|sass|less|vue|svelte|proto|graphql|gql|xml|toml|ini|env|gradle|csproj|sln)$/i;
const URI_SCHEME_PATTERN = /^[a-z][a-z\d+.-]*:/i;
const UNSAFE_REFERENCE_META_PATTERN = /[*?\[\]{}<>|]/;
const PHASE_PRIORITY = new Map([
  ["blocked", 0],
  ["review-fixes", 1],
  ["executing", 2],
  ["ready-for-review", 3],
  ["ready-for-validation", 4],
  ["validation-planned", 5],
  ["ready-to-run", 6],
  ["needs-tasks", 7],
  ["needs-techspec", 8],
  ["needs-prd", 9],
  ["validation-documented", 10]
]);
const INTEGRATION_PROJECT_TYPES = new Set(["api", "worker", "service", "backend"]);
const DATABASE_HINTS = ["database", "db", "migration", "schema", "sql"];

export async function collectWorkflowStatus({ projectRoot, feature, initiative, config = {} }) {
  const workspace = resolveWorkspace(config, projectRoot);
  const workflowRoots = await discoverWorkflowRoots(projectRoot);
  const discoveredFeatures = await collectFeatures(workflowRoots, projectRoot, workspace);
  const initiativeFilter = normalizeOptionalString(initiative);

  if (feature) {
    const selectedFeature = await resolveFeature(discoveredFeatures, projectRoot, feature);
    if (initiativeFilter && selectedFeature.initiative !== initiativeFilter) {
      throw new Error(`Feature '${selectedFeature.qualifiedId}' does not belong to initiative '${initiativeFilter}'.`);
    }
    return {
      mode: "feature",
      workspace: serializeWorkspace(workspace),
      workflowRoots: workflowRoots.map(serializeWorkflowRoot),
      feature: selectedFeature
    };
  }

  const features = initiativeFilter
    ? discoveredFeatures.filter((item) => item.initiative === initiativeFilter)
    : discoveredFeatures;

  if (features.length === 0) {
    return {
      mode: "empty",
      workspace: serializeWorkspace(workspace),
      workflowRoots: workflowRoots.map(serializeWorkflowRoot),
      features: [],
      nextStep: {
        command: "flow-plan <feature>",
        reason: "No workflow artifacts were found."
      }
    };
  }

  if (features.length === 1) {
    return {
      mode: "feature",
      workspace: serializeWorkspace(workspace),
      workflowRoots: workflowRoots.map(serializeWorkflowRoot),
      feature: features[0]
    };
  }

  return {
    mode: "workspace",
    workspace: serializeWorkspace(workspace),
    workflowRoots: workflowRoots.map(serializeWorkflowRoot),
    features,
    nextStep: {
      ...features[0].nextStep,
      reason: `Multiple workflow features were found. Start with ${features[0].qualifiedId} because it is in phase ${features[0].phase}.`
    }
  };
}

async function discoverWorkflowRoots(projectRoot) {
  const workflowRoots = [];

  for (const spec of WORKFLOW_ROOT_SPECS) {
    const rootPath = path.join(projectRoot, ...spec.parts);
    if (await pathExists(rootPath)) {
      workflowRoots.push({
        ...spec,
        path: rootPath
      });
    }
  }

  return workflowRoots;
}

async function collectFeatures(workflowRoots, projectRoot, workspace) {
  const features = [];

  for (const workflowRoot of workflowRoots) {
    const entries = await fs.readdir(workflowRoot.path, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }

      const featureDir = path.join(workflowRoot.path, entry.name);
      if (await looksLikeFeatureDirectory(featureDir)) {
        features.push(await inspectFeatureDirectory(featureDir, workflowRoot, projectRoot, workspace));
      }

      const nestedRoot = path.join(featureDir, "features");
      if (!(await isDirectoryWithoutFollowingSymlink(nestedRoot))) {
        continue;
      }

      const parentDocuments = await inspectParentDocuments(featureDir);
      const nestedEntries = await fs.readdir(nestedRoot, { withFileTypes: true });
      for (const nestedEntry of nestedEntries) {
        if (!nestedEntry.isDirectory()) {
          continue;
        }

        const nestedFeatureDir = path.join(nestedRoot, nestedEntry.name);
        if (!(await looksLikeFeatureDirectory(nestedFeatureDir))) {
          continue;
        }

        features.push(await inspectFeatureDirectory(
          nestedFeatureDir,
          workflowRoot,
          projectRoot,
          workspace,
          {
            initiative: entry.name,
            parentDocuments
          }
        ));
      }
    }
  }

  return features.sort(compareFeatures);
}

async function resolveFeature(features, projectRoot, feature) {
  const directMatch = await resolveExplicitFeaturePath(features, projectRoot, feature);
  if (directMatch) {
    return directMatch;
  }

  const normalizedSelector = normalizeFeatureSelector(feature);
  const qualifiedMatch = features.find((item) => item.qualifiedId === normalizedSelector);
  if (qualifiedMatch) {
    return qualifiedMatch;
  }

  const matches = features.filter((item) => item.name === normalizedSelector);
  if (matches.length === 1) {
    return matches[0];
  }

  if (matches.length > 1) {
    const qualifiedIds = matches.map((item) => item.qualifiedId).sort((left, right) => left.localeCompare(right));
    throw new Error(`Feature '${feature}' is ambiguous. Use a qualified id or path: ${qualifiedIds.join(", ")}.`);
  }

  throw new Error(`Feature '${feature}' was not found under tasks/.`);
}

async function inspectFeatureDirectory(
  featureDir,
  workflowRoot,
  projectRoot,
  workspace,
  { initiative = null, parentDocuments = [] } = {}
) {
  const entries = await fs.readdir(featureDir, { withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  const directories = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  const masterTaskList = files.includes("_tasks.md")
    ? await inspectMasterTaskList(path.join(featureDir, "_tasks.md"))
    : { present: false, rows: [], columns: {}, error: null };

  const taskFiles = files.filter((fileName) => TASK_FILE_PATTERN.test(fileName)).sort();
  const taskSummaries = await Promise.all(
    taskFiles.map((fileName) => inspectTaskFile(
      path.join(featureDir, fileName),
      fileName,
      workspace,
      {
        projectRoot,
        initiative,
        featureName: path.basename(featureDir)
      }
    ))
  );
  const analyzedTasks = analyzeTaskGraph(taskSummaries, workspace);
  const reviewDirectories = directories
    .map((name) => ({ name, match: name.match(REVIEW_DIR_PATTERN) }))
    .filter((entry) => entry.match)
    .sort((left, right) => Number(left.match[1]) - Number(right.match[1]));
  const reviews = await Promise.all(
    reviewDirectories.map((entry) => inspectReviewDirectory(path.join(featureDir, entry.name), entry.name))
  );

  const taskCounts = countTaskStatuses(taskSummaries);
  const reviewCounts = countReviewStatuses(reviews);
  const validation = {
    testPlanPresent: files.includes("_test_plan.md"),
    scenarioCount: files.filter((fileName) => isFinalValidationScenarioFile(fileName)).length,
    evidenceReportPresent: files.includes("_validation_evidence_report.md"),
    preliminaryTestPlanPresent: files.includes("_test_plan.preliminary.md"),
    preliminaryScenarioCount: files.filter((fileName) => isPreliminaryValidationScenarioFile(fileName)).length,
    preliminaryEvidenceReportPresent: files.includes("_validation_evidence_report.preliminary.md")
  };
  const memoryFileCount = directories.includes("memory")
    ? await countFiles(path.join(featureDir, "memory"))
    : 0;

  const name = path.basename(featureDir);
  const qualifiedId = initiative ? `${initiative}/${name}` : name;
  const initiativePrdPresent = parentDocuments.some((document) => document.kind === "initiative-prd");
  const summary = {
    name,
    id: qualifiedId,
    qualifiedId,
    initiative,
    parentDocuments,
    initiativePrdPresent,
    mode: workspace.mode,
    directory: featureDir,
    workflowRoot: workflowRoot.label,
    phase: "needs-prd",
    artifacts: {
      ideaPresent: files.includes("_idea.md"),
      prdPresent: files.includes("_prd.md"),
      baselinePresent: files.includes("_baseline.md"),
      techspecPresent: files.includes("_techspec.md"),
      prdDraftPresent: files.includes("_prd.draft.md"),
      baselineDraftPresent: files.includes("_baseline.draft.md"),
      techspecDraftPresent: files.includes("_techspec.draft.md"),
      tasksMasterPresent: files.includes("_tasks.md"),
      impactMapPresent: files.includes("_impact-map.md"),
      contractsPresent: files.includes("_contracts.md"),
      releasePlanPresent: files.includes("_release-plan.md"),
      rollbackPlanPresent: files.includes("_rollback-plan.md"),
      adrCount: directories.includes("adrs")
        ? await countMatchingFiles(path.join(featureDir, "adrs"), ADR_FILE_PATTERN)
        : 0
    },
    drafts: buildDraftStatus(files),
    tasks: {
      total: taskSummaries.length,
      counts: taskCounts,
      files: analyzedTasks.tasks,
      invalidFiles: taskSummaries.filter((task) => task.error).map((task) => task.name),
      masterList: masterTaskList,
      execution: analyzedTasks.execution
    },
    projects: {
      items: analyzedTasks.projectSummaries,
      configuredCount: workspace.projectNames.length,
      impactedCount: analyzedTasks.projectSummaries.length,
      crossProjectDependencies: analyzedTasks.crossProjectDependencies,
      invalidAssignments: analyzedTasks.invalidAssignments,
      unassignedTasks: analyzedTasks.unassignedTasks
    },
    reviews: {
      rounds: reviews.length,
      latestRound: reviews.at(-1)?.name ?? null,
      latestOpenRound: reviews.findLast((review) => review.counts.open > 0)?.name ?? null,
      openIssues: reviewCounts.open,
      counts: reviewCounts,
      directories: reviews
    },
    validation,
    memory: {
      fileCount: memoryFileCount
    },
    requirements: deriveFeatureRequirements(analyzedTasks, workspace),
    blockers: [],
    warnings: []
  };

  summary.phase = derivePhase(summary);
  summary.blockers = deriveBlockers(summary);
  summary.warnings = deriveWarnings(summary);
  summary.nextStep = deriveNextStep(summary);
  return summary;
}

async function looksLikeFeatureDirectory(featureDir) {
  const entries = await fs.readdir(featureDir, { withFileTypes: true });

  return entries.some((entry) => {
    if (entry.isDirectory()) {
      return entry.name === "adrs" || entry.name === "memory" || REVIEW_DIR_PATTERN.test(entry.name);
    }

    return FEATURE_ARTIFACT_FILES.has(entry.name)
      || TASK_FILE_PATTERN.test(entry.name)
      || VALIDATION_SCENARIO_PATTERN.test(entry.name);
  });
}

async function resolveExplicitFeaturePath(features, projectRoot, selector) {
  const directPath = path.resolve(projectRoot, normalizeSelectorPath(selector));
  const candidateRealPath = await tryRealpath(directPath);
  if (!candidateRealPath) {
    return null;
  }

  const tasksRealPath = await tryRealpath(path.join(projectRoot, "tasks"));
  if (!tasksRealPath || !isWithin(tasksRealPath, candidateRealPath)) {
    throw new Error("Feature path must stay inside tasks/.");
  }

  const candidateStats = await fs.stat(candidateRealPath);
  if (!candidateStats.isDirectory()) {
    throw new Error("Feature path must point to a workflow directory inside tasks/.");
  }

  for (const item of features) {
    const featureRealPath = await tryRealpath(item.directory);
    if (featureRealPath && samePath(featureRealPath, candidateRealPath)) {
      return item;
    }
  }

  throw new Error("Feature path does not match a supported flat or nested layout with workflow artifacts.");
}

function normalizeFeatureSelector(selector) {
  const normalized = String(selector)
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/+$/g, "");
  const parts = normalized.split("/").filter(Boolean);

  if (parts.length === 2 && parts[0] === "tasks") {
    return parts[1];
  }
  if (parts.length === 4 && parts[0] === "tasks" && parts[2] === "features") {
    return `${parts[1]}/${parts[3]}`;
  }

  return normalized;
}

function normalizeSelectorPath(selector) {
  const value = String(selector).trim();
  return path.sep === "/" ? value.replace(/\\/g, "/") : value.replace(/\//g, "\\");
}

async function inspectParentDocuments(initiativeDir) {
  const entries = await fs.readdir(initiativeDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".md"))
    .map((entry) => ({
      kind: entry.name.toLowerCase() === "_initiative_prd.md" ? "initiative-prd" : "initiative-document",
      path: path.join(initiativeDir, entry.name)
    }))
    .sort((left, right) => left.path.localeCompare(right.path));
}

async function isDirectoryWithoutFollowingSymlink(directoryPath) {
  try {
    return (await fs.lstat(directoryPath)).isDirectory();
  } catch (error) {
    if (isMissingPathError(error)) {
      return false;
    }
    throw error;
  }
}

async function inspectTaskFile(filePath, name, workspace, featureContext) {
  const contents = await fs.readFile(filePath, "utf8");
  const frontmatter = parseFrontmatter(contents);
  const data = frontmatter.data && typeof frontmatter.data === "object" && !Array.isArray(frontmatter.data)
    ? frontmatter.data
    : {};
  const metadataErrors = [];
  const rawStatus = typeof data.status === "string" ? data.status : null;
  const rawProject = normalizeOptionalString(data.project);
  const rawRepository = normalizeOptionalString(data.repository);
  const taskInitiative = readOptionalMetadataString(data, "initiative", metadataErrors);
  const taskFeature = readOptionalMetadataString(data, "feature", metadataErrors);
  const workstream = readOptionalMetadataString(data, "workstream", metadataErrors);
  const ownerTeam = readOptionalMetadataString(data, "owner_team", metadataErrors);
  const externalIssue = readOptionalMetadataString(data, "external_issue", metadataErrors);
  const designRefs = await inspectDesignRefs(data, featureContext.projectRoot, metadataErrors);

  if (featureContext.initiative && taskInitiative && taskInitiative !== featureContext.initiative) {
    metadataErrors.push(`initiative '${taskInitiative}' does not match parent initiative '${featureContext.initiative}'`);
  }
  if (taskFeature && taskFeature !== featureContext.featureName) {
    metadataErrors.push(`feature '${taskFeature}' does not match feature directory '${featureContext.featureName}'`);
  }

  const resolvedProject = resolveTaskProject({
    workspace,
    projectName: rawProject,
    repository: rawRepository
  });
  const errors = [frontmatter.error, ...metadataErrors].filter(Boolean);

  return {
    id: normalizeTaskId(data.id ?? name.replace(/\.md$/i, "")),
    name,
    path: filePath,
    status: normalizeTaskStatus(rawStatus),
    title: normalizeOptionalString(data.title),
    complexity: normalizeOptionalString(data.complexity)?.toLowerCase() ?? null,
    dependencies: normalizeDependencies(data.dependencies),
    project: resolvedProject,
    repository: rawRepository,
    area: normalizeOptionalString(data.area)?.toLowerCase() ?? null,
    type: normalizeOptionalString(data.type)?.toLowerCase() ?? null,
    initiative: taskInitiative,
    feature: taskFeature,
    workstream,
    owner_team: ownerTeam,
    external_issue: externalIssue,
    design_refs: designRefs,
    metadataErrors,
    referencedPaths: parseTaskReferencedPaths(contents),
    error: errors.length > 0 ? errors.join("; ") : null
  };
}

function readOptionalMetadataString(data, key, errors) {
  if (!Object.hasOwn(data, key)) {
    return null;
  }

  if (typeof data[key] !== "string" || !data[key].trim()) {
    errors.push(`${key} must be a non-empty string when present`);
    return null;
  }

  return data[key].trim();
}

async function inspectDesignRefs(data, projectRoot, errors) {
  if (!Object.hasOwn(data, "design_refs")) {
    return [];
  }
  if (!Array.isArray(data.design_refs)) {
    errors.push("design_refs must be an array of non-empty strings when present");
    return [];
  }

  const designRefs = [];
  for (const rawReference of data.design_refs) {
    if (typeof rawReference !== "string" || !rawReference.trim()) {
      errors.push("design_refs entries must be non-empty strings");
      continue;
    }

    const reference = rawReference.trim();
    designRefs.push(reference);
    if (isHttpUrl(reference)) {
      continue;
    }
    if (URI_SCHEME_PATTERN.test(reference)) {
      errors.push(`design_refs entry '${reference}' must use HTTP(S) or a workspace-relative path`);
      continue;
    }

    const pathError = await validateWorkspaceLocalReference(projectRoot, reference);
    if (pathError) {
      errors.push(`design_refs entry '${reference}' ${pathError}`);
    }
  }

  return designRefs;
}

async function validateWorkspaceLocalReference(projectRoot, reference) {
  if (isAbsoluteOnAnyPlatform(reference) || hasTraversalSegment(reference)) {
    return "must be a safe relative path inside the workspace";
  }

  const candidatePath = resolvePortableRelativePath(projectRoot, reference);
  if (!isWithin(projectRoot, candidatePath)) {
    return "must stay inside the workspace";
  }

  const projectRealPath = await tryRealpath(projectRoot);
  const candidateRealPath = await tryRealpath(candidatePath);
  if (!candidateRealPath) {
    return "does not exist inside the workspace";
  }
  if (!projectRealPath || !isWithin(projectRealPath, candidateRealPath)) {
    return "must not escape the workspace through a symlink";
  }

  return null;
}

async function inspectReviewDirectory(reviewDir, name) {
  const entries = await fs.readdir(reviewDir, { withFileTypes: true });
  const issueFiles = entries
    .filter((entry) => entry.isFile() && ISSUE_FILE_PATTERN.test(entry.name))
    .map((entry) => entry.name)
    .sort();
  const issues = await Promise.all(issueFiles.map((fileName) => inspectIssueFile(path.join(reviewDir, fileName), fileName)));

  return {
    name,
    directory: reviewDir,
    counts: countIssueStatuses(issues),
    issues
  };
}

async function inspectIssueFile(filePath, name) {
  const contents = await fs.readFile(filePath, "utf8");
  const frontmatter = parseFrontmatter(contents);
  const rawStatus = typeof frontmatter.data?.status === "string" ? frontmatter.data.status : null;
  const normalizedStatus = normalizeIssueStatus(rawStatus);

  return {
    name,
    path: filePath,
    status: normalizedStatus,
    file: typeof frontmatter.data?.file === "string" ? frontmatter.data.file.trim() : null,
    severity: typeof frontmatter.data?.severity === "string" ? frontmatter.data.severity.trim().toLowerCase() : null,
    error: frontmatter.error
  };
}

function parseFrontmatter(contents) {
  const match = contents.match(FRONTMATTER_PATTERN);

  if (!match) {
    return {
      data: {},
      error: "missing frontmatter"
    };
  }

  try {
    return {
      data: YAML.parse(match[1]) ?? {},
      error: null
    };
  } catch (error) {
    return {
      data: {},
      error: error instanceof Error ? error.message : "invalid frontmatter"
    };
  }
}

async function inspectMasterTaskList(filePath) {
  const contents = await fs.readFile(filePath, "utf8");
  return {
    present: true,
    ...parseMasterTaskList(contents)
  };
}

function parseMasterTaskList(contents) {
  const table = parseMarkdownTable(contents);
  if (!table) {
    return {
      rows: [],
      columns: {},
      error: "no task rows found in _tasks.md"
    };
  }

  const columns = detectMasterTaskColumns(table.header);
  if (columns.id === null || columns.title === null || columns.status === null) {
    return {
      rows: [],
      columns,
      error: "required task table columns were not found in _tasks.md"
    };
  }

  const rows = [];

  for (const cells of table.rows) {
    const rawId = cells[columns.id] ?? "";
    const id = normalizeTaskId(rawId);
    if (!id) {
      continue;
    }

    rows.push({
      id,
      project: columns.project === null ? null : normalizeOptionalString(cells[columns.project]),
      title: normalizeOptionalString(cells[columns.title]),
      status: normalizeTaskStatus(cells[columns.status]),
      complexity: columns.complexity === null
        ? null
        : normalizeOptionalString(cells[columns.complexity])?.toLowerCase() ?? null,
      dependencies: columns.dependencies === null ? [] : parseDependencyCell(cells[columns.dependencies])
    });
  }

  return {
    rows,
    columns,
    error: rows.length === 0 ? "no task rows found in _tasks.md" : null
  };
}

function parseMarkdownTable(contents) {
  const lines = contents
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|"));

  if (lines.length < 2) {
    return null;
  }

  const header = parseTableRow(lines[0]);
  const hasDivider = /^\|\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(lines[1]);
  const dataLines = lines.slice(hasDivider ? 2 : 1);
  const rows = dataLines
    .map(parseTableRow)
    .filter((cells) => cells.length >= header.length && cells.some((cell) => cell.length > 0));

  if (header.length === 0 || rows.length === 0) {
    return null;
  }

  return { header, rows };
}

function parseTableRow(line) {
  return line
    .split("|")
    .slice(1, -1)
    .map((cell) => cell.trim());
}

function detectMasterTaskColumns(header) {
  const normalized = header.map(normalizeHeaderLabel);

  return {
    id: findColumnIndex(normalized, ["#", "id"]),
    project: findColumnIndex(normalized, ["projeto", "project"]),
    title: findColumnIndex(normalized, ["titulo", "title"]),
    status: findColumnIndex(normalized, ["status", "estado"]),
    complexity: findColumnIndex(normalized, ["complexidade", "complexity"]),
    dependencies: findColumnIndex(normalized, ["dependencias", "dependencies"])
  };
}

function findColumnIndex(normalizedHeader, candidates) {
  const index = normalizedHeader.findIndex((value) => candidates.includes(value));
  return index === -1 ? null : index;
}

function normalizeHeaderLabel(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function analyzeTaskGraph(taskSummaries, workspace) {
  const sortedTasks = [...taskSummaries].sort((left, right) => compareTaskIds(left.id, right.id));
  const taskMap = new Map(sortedTasks.map((task) => [task.id, task]));
  const cycles = detectCycles(taskMap);
  const taskIdsInCycles = new Set(cycles.flat());
  const crossProjectDependencies = [];
  const invalidAssignments = [];
  const unassignedTasks = [];
  const executableTasks = [];
  const inProgressTasks = [];
  const projectSummaries = new Map();
  let missingDependencyCount = 0;

  for (const task of sortedTasks) {
    const missingDependencies = [];
    const pendingDependencies = [];
    const crossProject = [];

    for (const dependencyId of task.dependencies) {
      const dependency = taskMap.get(dependencyId);
      if (!dependency) {
        missingDependencies.push(dependencyId);
        missingDependencyCount += 1;
        continue;
      }

      if (dependency.project.name !== task.project.name) {
        const relation = {
          taskId: task.id,
          taskProject: task.project.name,
          dependencyId,
          dependencyProject: dependency.project.name
        };
        crossProject.push(relation);
        crossProjectDependencies.push(relation);
      }

      if (dependency.status !== "completed") {
        pendingDependencies.push({
          id: dependencyId,
          project: dependency.project.name,
          status: dependency.status
        });
      }
    }

    task.missingDependencies = missingDependencies;
    task.pendingDependencies = pendingDependencies;
    task.crossProjectDependencies = crossProject;
    task.hasCycle = taskIdsInCycles.has(task.id);
    task.hasInvalidProject = workspace.mode === "multi-project" && !task.project.configured;
    task.isExecutable = task.status === "pending"
      && !task.hasCycle
      && task.missingDependencies.length === 0
      && task.pendingDependencies.length === 0
      && !task.hasInvalidProject;
    task.isBlockedByDependencies = task.status === "pending"
      && (task.missingDependencies.length > 0 || task.pendingDependencies.length > 0 || task.hasCycle || task.hasInvalidProject);
    task.executionState = deriveTaskExecutionState(task);
    task.blockedReasons = buildTaskBlockedReasons(task);

    if (task.isExecutable) {
      executableTasks.push(task);
    }
    if (task.status === "in_progress") {
      inProgressTasks.push(task);
    }
    if (task.hasInvalidProject) {
      invalidAssignments.push({
        taskId: task.id,
        taskName: task.name,
        project: task.project.name
      });
    }
    if (workspace.mode === "multi-project" && task.project.name === "unassigned") {
      unassignedTasks.push(task.id);
    }

    const projectKey = task.project.name;
    if (!projectSummaries.has(projectKey)) {
      projectSummaries.set(projectKey, {
        name: task.project.name,
        configured: task.project.configured,
        path: task.project.path,
        type: task.project.type,
        stack: task.project.stack,
        repository: task.project.repository,
        taskCount: 0,
        counts: {
          pending: 0,
          inProgress: 0,
          completed: 0,
          blocked: 0,
          unknown: 0
        },
        execution: {
          executable: 0,
          crossProjectBlocked: 0
        }
      });
    }

    const projectSummary = projectSummaries.get(projectKey);
    projectSummary.taskCount += 1;
    projectSummary.counts[task.executionState] += 1;
    if (task.isExecutable) {
      projectSummary.execution.executable += 1;
    }
    if (task.crossProjectDependencies.length > 0 && task.isBlockedByDependencies) {
      projectSummary.execution.crossProjectBlocked += 1;
    }
  }

  const blockedTasks = sortedTasks.filter((task) => task.executionState === "blocked");

  return {
    tasks: sortedTasks,
    taskMap,
    cycles,
    invalidAssignments,
    unassignedTasks,
    crossProjectDependencies,
    execution: {
      executableTasks: executableTasks.map(serializeTaskPointer),
      inProgressTasks: inProgressTasks.map(serializeTaskPointer),
      blockedTasks: blockedTasks.map((task) => ({
        ...serializeTaskPointer(task),
        blockedReasons: task.blockedReasons
      })),
      missingDependencyCount,
      cycleCount: cycles.length
    },
    projectSummaries: [...projectSummaries.values()].sort((left, right) => left.name.localeCompare(right.name))
  };
}

function detectCycles(taskMap) {
  const visiting = new Set();
  const visited = new Set();
  const trail = [];
  const cycles = [];
  const seen = new Set();

  function visit(taskId) {
    if (visited.has(taskId)) {
      return;
    }

    if (visiting.has(taskId)) {
      const cycleStart = trail.indexOf(taskId);
      if (cycleStart >= 0) {
        const cycle = [...trail.slice(cycleStart), taskId];
        const signature = cycle.join("->");
        if (!seen.has(signature)) {
          seen.add(signature);
          cycles.push(cycle);
        }
      }
      return;
    }

    visiting.add(taskId);
    trail.push(taskId);

    const task = taskMap.get(taskId);
    for (const dependencyId of task?.dependencies ?? []) {
      if (!taskMap.has(dependencyId)) {
        continue;
      }
      visit(dependencyId);
    }

    trail.pop();
    visiting.delete(taskId);
    visited.add(taskId);
  }

  for (const taskId of taskMap.keys()) {
    visit(taskId);
  }

  return cycles;
}

function deriveTaskExecutionState(task) {
  if (task.status === "completed") {
    return "completed";
  }
  if (task.status === "in_progress") {
    return "inProgress";
  }
  if (task.status === "unknown") {
    return "unknown";
  }
  if (task.status === "blocked" || task.isBlockedByDependencies) {
    return "blocked";
  }
  return "pending";
}

function buildTaskBlockedReasons(task) {
  const reasons = [];

  if (task.hasInvalidProject) {
    reasons.push(`project '${task.project.name}' is not configured in flow.config.yaml`);
  }
  if (task.hasCycle) {
    reasons.push("task is part of a dependency cycle");
  }
  for (const dependencyId of task.missingDependencies) {
    reasons.push(`depends on missing task ${dependencyId}`);
  }
  for (const dependency of task.pendingDependencies) {
    reasons.push(`depends on ${dependency.id} (${dependency.project}) with status ${dependency.status}`);
  }

  return reasons;
}

function serializeTaskPointer(task) {
  return {
    id: task.id,
    title: task.title,
    project: task.project.name,
    status: task.status
  };
}

function deriveFeatureRequirements(analyzedTasks, workspace) {
  const impactedProjectNames = analyzedTasks.projectSummaries
    .filter((projectSummary) => projectSummary.name !== "default" && projectSummary.name !== "unassigned")
    .map((projectSummary) => projectSummary.name);
  const impactedProjects = impactedProjectNames
    .map((name) => workspace.projects[name])
    .filter(Boolean);
  const impactedCount = impactedProjects.length || analyzedTasks.projectSummaries.length;
  const projectTypes = new Set(
    impactedProjects
      .map((projectInfo) => normalizeOptionalString(projectInfo.type)?.toLowerCase())
      .filter(Boolean)
  );
  const areaHints = analyzedTasks.tasks
    .flatMap((task) => [task.area, task.type, task.project.type])
    .filter(Boolean)
    .map((value) => value.toLowerCase());

  const requiresContracts = workspace.mode === "multi-project"
    && impactedCount > 1
    && (
      analyzedTasks.crossProjectDependencies.length > 0
      || [...projectTypes].some((projectType) => INTEGRATION_PROJECT_TYPES.has(projectType))
    );
  const requiresReleasePlan = workspace.mode === "multi-project" && impactedCount > 1;
  const requiresRollbackPlan = workspace.mode === "multi-project"
    && areaHints.some((value) => DATABASE_HINTS.some((hint) => value.includes(hint)));

  return {
    requiresImpactMap: workspace.mode === "multi-project" && impactedCount > 1,
    requiresContracts,
    requiresReleasePlan,
    requiresRollbackPlan
  };
}

function countTaskStatuses(taskSummaries) {
  const counts = {
    pending: 0,
    inProgress: 0,
    completed: 0,
    blocked: 0,
    unknown: 0
  };

  for (const task of taskSummaries) {
    switch (task.status) {
      case "pending":
        counts.pending += 1;
        break;
      case "in_progress":
        counts.inProgress += 1;
        break;
      case "completed":
        counts.completed += 1;
        break;
      case "blocked":
        counts.blocked += 1;
        break;
      default:
        counts.unknown += 1;
        break;
    }
  }

  return counts;
}

function countIssueStatuses(issues) {
  const counts = {
    pending: 0,
    valid: 0,
    invalid: 0,
    resolved: 0,
    unknown: 0,
    open: 0
  };

  for (const issue of issues) {
    switch (issue.status) {
      case "pending":
        counts.pending += 1;
        counts.open += 1;
        break;
      case "valid":
        counts.valid += 1;
        counts.open += 1;
        break;
      case "invalid":
        counts.invalid += 1;
        counts.open += 1;
        break;
      case "resolved":
        counts.resolved += 1;
        break;
      default:
        counts.unknown += 1;
        counts.open += 1;
        break;
    }
  }

  return counts;
}

function countReviewStatuses(reviews) {
  const counts = {
    pending: 0,
    valid: 0,
    invalid: 0,
    resolved: 0,
    unknown: 0,
    open: 0
  };

  for (const review of reviews) {
    counts.pending += review.counts.pending;
    counts.valid += review.counts.valid;
    counts.invalid += review.counts.invalid;
    counts.resolved += review.counts.resolved;
    counts.unknown += review.counts.unknown;
    counts.open += review.counts.open;
  }

  return counts;
}

function derivePhase(summary) {
  if (summary.drafts.prdPresent) {
    return "needs-prd";
  }

  if (!summary.artifacts.prdPresent) {
    return "needs-prd";
  }

  if (summary.drafts.baselinePresent || summary.drafts.techspecPresent) {
    return "needs-techspec";
  }

  if (!summary.artifacts.techspecPresent) {
    return "needs-techspec";
  }

  if (!summary.artifacts.tasksMasterPresent || summary.tasks.total === 0) {
    return "needs-tasks";
  }

  if (hasHardTaskProblems(summary)) {
    return "blocked";
  }

  const allTasksCompleted = summary.tasks.total > 0 && summary.tasks.counts.completed === summary.tasks.total;
  const hasPendingExecution = summary.tasks.counts.pending > 0 || summary.tasks.counts.inProgress > 0;

  if (!allTasksCompleted) {
    if (summary.tasks.counts.completed === 0 && summary.tasks.counts.inProgress === 0 && hasExecutableTask(summary)) {
      return "ready-to-run";
    }
    return hasPendingExecution ? "executing" : "blocked";
  }

  if (summary.reviews.openIssues > 0) {
    return "review-fixes";
  }

  if (summary.reviews.rounds === 0) {
    return "ready-for-review";
  }

  if (!hasFinalValidationArtifacts(summary.validation)) {
    return "ready-for-validation";
  }

  if (!summary.validation.evidenceReportPresent) {
    return "validation-planned";
  }

  return "validation-documented";
}

function hasHardTaskProblems(summary) {
  return (
    summary.tasks.counts.blocked > 0
    || summary.tasks.counts.unknown > 0
    || summary.tasks.invalidFiles.length > 0
    || summary.tasks.execution.missingDependencyCount > 0
    || summary.tasks.execution.cycleCount > 0
    || summary.projects.invalidAssignments.length > 0
    || (summary.mode === "multi-project" && summary.projects.unassignedTasks.length > 0)
  );
}

function hasExecutableTask(summary) {
  return summary.tasks.execution.executableTasks.length > 0;
}

function deriveBlockers(summary) {
  const blockers = [];

  for (const draft of summary.drafts.pending) {
    blockers.push(`Pending planning draft ${draft} must be approved and promoted before the workflow can advance.`);
  }

  if (!summary.artifacts.prdPresent) {
    blockers.push("Missing _prd.md.");
  }

  if (summary.artifacts.prdPresent && !summary.artifacts.techspecPresent) {
    blockers.push("Missing _techspec.md.");
  }

  if (summary.artifacts.techspecPresent && (!summary.artifacts.tasksMasterPresent || summary.tasks.total === 0)) {
    blockers.push("Missing _tasks.md or individual task files.");
  }

  if (summary.tasks.counts.blocked > 0) {
    blockers.push(`${summary.tasks.counts.blocked} task file(s) are explicitly marked as blocked.`);
  }

  if (summary.tasks.counts.unknown > 0) {
    blockers.push(`${summary.tasks.counts.unknown} task file(s) have unreadable or unsupported status values.`);
  }

  if (summary.tasks.invalidFiles.length > 0) {
    blockers.push(`Task frontmatter needs repair: ${summary.tasks.invalidFiles.join(", ")}.`);
  }

  if (summary.tasks.execution.missingDependencyCount > 0) {
    blockers.push("At least one task depends on a missing task id.");
  }

  if (summary.tasks.execution.cycleCount > 0) {
    blockers.push(`Detected ${summary.tasks.execution.cycleCount} dependency cycle(s) across task files.`);
  }

  if (summary.projects.invalidAssignments.length > 0) {
    blockers.push(`Tasks reference unknown projects: ${summary.projects.invalidAssignments.map((item) => `${item.taskId} -> ${item.project}`).join(", ")}.`);
  }

  if (summary.mode === "multi-project" && summary.projects.unassignedTasks.length > 0) {
    blockers.push(`Tasks missing project metadata in multi-project mode: ${summary.projects.unassignedTasks.join(", ")}.`);
  }

  if (summary.reviews.openIssues > 0) {
    blockers.push(`${summary.reviews.openIssues} unresolved review issue(s) across ${summary.reviews.rounds} round(s).`);
  }

  return blockers;
}

function deriveWarnings(summary) {
  const warnings = [];

  if (summary.initiative && !summary.initiativePrdPresent) {
    warnings.push(`Parent initiative '${summary.initiative}' is missing _initiative_prd.md.`);
  }

  for (const relation of summary.projects.crossProjectDependencies) {
    warnings.push(`${relation.taskId} (${relation.taskProject}) depends on ${relation.dependencyId} (${relation.dependencyProject}).`);
  }

  if (summary.requirements.requiresImpactMap && !summary.artifacts.impactMapPresent) {
    warnings.push("_impact-map.md is recommended for multi-project features.");
  }

  if (summary.requirements.requiresContracts && !summary.artifacts.contractsPresent) {
    warnings.push("_contracts.md is recommended when multiple services integrate.");
  }

  if (summary.requirements.requiresReleasePlan && !summary.artifacts.releasePlanPresent) {
    warnings.push("_release-plan.md is recommended for multi-project release orchestration.");
  }

  if (summary.requirements.requiresRollbackPlan && !summary.artifacts.rollbackPlanPresent) {
    warnings.push("_rollback-plan.md is recommended when the feature changes data or critical integrations.");
  }

  return warnings;
}

function deriveNextStep(summary) {
  const nextTask = pickNextExecutableTask(summary);
  const featureId = summary.qualifiedId;

  switch (summary.phase) {
    case "needs-prd":
      return {
        command: `flow-plan ${featureId}`,
        reason: summary.drafts.prdPresent
          ? "A PRD draft is pending approval and safe promotion."
          : "The workflow has not produced a PRD yet."
      };
    case "needs-techspec":
      return {
        command: `flow-techspec ${featureId}`,
        reason: summary.drafts.baselinePresent || summary.drafts.techspecPresent
          ? "A baseline or TechSpec draft is pending approval and safe promotion."
          : "A PRD exists, but the TechSpec is missing."
      };
    case "needs-tasks":
      return {
        command: `flow-tasks ${featureId}`,
        reason: "Planning is missing the executable task breakdown."
      };
    case "blocked":
      return {
        command: null,
        reason: summary.blockers[0] ?? "Resolve blockers before continuing execution."
      };
    case "ready-to-run":
    case "executing":
      if (nextTask) {
        return {
          command: `flow-run-task ${featureId} ${nextTask.id}`,
          reason: buildNextTaskReason(nextTask),
          task: serializeTaskPointer(nextTask)
        };
      }
      if (summary.tasks.execution.inProgressTasks.length > 0) {
        return {
          command: null,
          reason: `No pending executable task was found. Continue the in-progress work: ${summary.tasks.execution.inProgressTasks.map((task) => task.id).join(", ")}.`
        };
      }
      return {
        command: null,
        reason: "No executable task is available because the remaining tasks are blocked by dependencies."
      };
    case "review-fixes":
      return {
        command: `flow-fix-review ${featureId}`,
        reason: "There are unresolved issues in the review rounds."
      };
    case "ready-for-review":
      return {
        command: `flow-review ${featureId}`,
        reason: "All tracked tasks are completed and no review round exists yet."
      };
    case "ready-for-validation":
      return {
        command: `flow-validation-plan ${featureId}`,
        reason: hasPreliminaryValidationArtifacts(summary.validation)
          ? "A preliminary validation draft exists, but final validation artifacts are still missing after execution/review."
          : "Execution and review are done, but validation artifacts are still missing."
      };
    case "validation-planned":
      return {
        command: null,
        reason: "Run the validation scenarios and update the evidence artifacts."
      };
    case "validation-documented":
      return {
        command: null,
        reason: "Validation artifacts are present. Close the workflow or reopen review if code changed."
      };
    default:
      return {
        command: null,
        reason: "Manual follow-up required."
      };
  }
}

function buildDraftStatus(files) {
  const draftSpecs = [
    ["prdPresent", "_prd.draft.md"],
    ["baselinePresent", "_baseline.draft.md"],
    ["techspecPresent", "_techspec.draft.md"]
  ];
  const pending = draftSpecs.filter(([, fileName]) => files.includes(fileName)).map(([, fileName]) => fileName);

  return {
    prdPresent: files.includes("_prd.draft.md"),
    baselinePresent: files.includes("_baseline.draft.md"),
    techspecPresent: files.includes("_techspec.draft.md"),
    pending,
    count: pending.length
  };
}

function pickNextExecutableTask(summary) {
  const candidates = summary.tasks.files.filter((task) => task.isExecutable);
  if (candidates.length === 0) {
    return null;
  }

  return candidates.sort((left, right) => {
    if (left.dependencies.length !== right.dependencies.length) {
      return left.dependencies.length - right.dependencies.length;
    }
    return compareTaskIds(left.id, right.id);
  })[0];
}

function buildNextTaskReason(task) {
  if (task.dependencies.length === 0) {
    return task.project.name === "default"
      ? `${task.id} has no pending dependencies.`
      : `${task.id} is ready in project ${task.project.name} because it has no pending dependencies.`;
  }

  const dependencyList = task.dependencies.join(", ");
  return task.project.name === "default"
    ? `${task.id} is ready because ${dependencyList} are completed.`
    : `${task.id} is ready in project ${task.project.name} because ${dependencyList} are completed.`;
}

function normalizeTaskStatus(status) {
  if (!status) {
    return "unknown";
  }

  const normalized = String(status).trim().toLowerCase();
  if (normalized === "done" || normalized === "finished") {
    return "completed";
  }
  if (normalized === "in progress") {
    return "in_progress";
  }

  if (["pending", "in_progress", "completed", "blocked"].includes(normalized)) {
    return normalized;
  }

  return "unknown";
}

function normalizeDependencies(rawDependencies) {
  if (!Array.isArray(rawDependencies)) {
    return [];
  }

  return rawDependencies
    .map((dependency) => normalizeTaskId(dependency))
    .filter(Boolean);
}

function parseTaskReferencedPaths(contents) {
  const references = new Set();
  const lines = contents.split(/\r?\n/);

  for (const line of lines) {
    if (!/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) {
      continue;
    }

    for (const match of line.matchAll(/`([^`]+)`/g)) {
      const candidate = match[1].trim();
      if (!isConservativeFileReference(candidate)) {
        continue;
      }

      references.add(candidate);
    }
  }

  return [...references].sort();
}

function isConservativeFileReference(candidate) {
  if (
    !candidate
    || (URI_SCHEME_PATTERN.test(candidate) && !isAbsoluteOnAnyPlatform(candidate))
    || UNSAFE_REFERENCE_META_PATTERN.test(candidate)
    || candidate.includes("...")
    || /^(?:caminho|path)(?:[\\/]|$)/i.test(candidate)
    || /^(?:your|placeholder)[-_]/i.test(candidate)
  ) {
    return false;
  }

  return /[\\/]/.test(candidate) || KNOWN_PATH_EXTENSION_PATTERN.test(candidate);
}

function parseDependencyCell(value) {
  if (!value || value === "-") {
    return [];
  }

  return value
    .split(/[;,]/)
    .flatMap((entry) => entry.split(/\s+/))
    .map((entry) => normalizeTaskId(entry))
    .filter(Boolean);
}

function normalizeIssueStatus(status) {
  if (!status) {
    return "unknown";
  }

  const normalized = String(status).trim().toLowerCase();
  if (["pending", "valid", "invalid", "resolved"].includes(normalized)) {
    return normalized;
  }

  return "unknown";
}

function normalizeTaskId(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const normalized = String(value).trim().replace(/\.md$/i, "");
  if (!normalized || normalized === "-") {
    return null;
  }

  if (/^\d+$/.test(normalized)) {
    return `task_${normalized}`;
  }

  const lowered = normalized.toLowerCase().replace(/\s+/g, "_");
  if (/^task[-_]\d+$/i.test(lowered)) {
    return lowered.replace("-", "_");
  }

  return lowered;
}

function normalizeOptionalString(value) {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized || null;
}

function isPreliminaryValidationScenarioFile(fileName) {
  return PRELIMINARY_VALIDATION_SCENARIO_PATTERN.test(fileName);
}

function isFinalValidationScenarioFile(fileName) {
  return VALIDATION_SCENARIO_PATTERN.test(fileName) && !isPreliminaryValidationScenarioFile(fileName);
}

function hasFinalValidationArtifacts(validation) {
  return validation.testPlanPresent || validation.scenarioCount > 0 || validation.evidenceReportPresent;
}

function hasPreliminaryValidationArtifacts(validation) {
  return (
    validation.preliminaryTestPlanPresent
    || validation.preliminaryScenarioCount > 0
    || validation.preliminaryEvidenceReportPresent
  );
}

function serializeWorkflowRoot(workflowRoot) {
  return {
    kind: workflowRoot.kind,
    label: workflowRoot.label,
    path: workflowRoot.path
  };
}

function serializeWorkspace(workspace) {
  return {
    mode: workspace.mode,
    validateCodePaths: workspace.validateCodePaths,
    projects: workspace.projectNames.map((name) => workspace.projects[name])
  };
}

function compareFeatures(left, right) {
  const leftPriority = PHASE_PRIORITY.get(left.phase) ?? Number.MAX_SAFE_INTEGER;
  const rightPriority = PHASE_PRIORITY.get(right.phase) ?? Number.MAX_SAFE_INTEGER;

  if (leftPriority !== rightPriority) {
    return leftPriority - rightPriority;
  }

  return left.qualifiedId.localeCompare(right.qualifiedId);
}

function compareTaskIds(left, right) {
  return left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" });
}

async function countMatchingFiles(directoryPath, pattern) {
  const entries = await fs.readdir(directoryPath, { withFileTypes: true });
  return entries.filter((entry) => entry.isFile() && pattern.test(entry.name)).length;
}

async function countFiles(directoryPath) {
  const entries = await fs.readdir(directoryPath, { withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).length;
}

function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isAbsoluteOnAnyPlatform(value) {
  return path.isAbsolute(value) || path.posix.isAbsolute(value) || path.win32.isAbsolute(value);
}

function hasTraversalSegment(value) {
  return value.split(/[\\/]+/).includes("..");
}

function resolvePortableRelativePath(root, value) {
  return path.resolve(root, ...value.split(/[\\/]+/));
}

function isWithin(root, candidate) {
  const relativePath = path.relative(root, candidate);
  return relativePath === "" || (!relativePath.startsWith(`..${path.sep}`) && relativePath !== ".." && !path.isAbsolute(relativePath));
}

function samePath(left, right) {
  return path.relative(left, right) === "";
}

async function tryRealpath(targetPath) {
  try {
    return await fs.realpath(targetPath);
  } catch (error) {
    if (isMissingPathError(error)) {
      return null;
    }
    throw error;
  }
}

function isMissingPathError(error) {
  return error?.code === "ENOENT" || error?.code === "ENOTDIR";
}
