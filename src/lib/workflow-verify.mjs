import fs from "node:fs/promises";
import path from "node:path";

import { collectPlanningReadiness, validatePlanningOptions } from "./planning-readiness.mjs";
import { collectWorkflowStatus } from "./workflow-status.mjs";

export async function collectWorkflowVerification({ projectRoot, feature, initiative, config = {}, gate = null, stage = null, drafts = false }) {
  validatePlanningOptions({ gate, stage, drafts });
  const selection = stage ? { stage, drafts } : gate ? { gate } : {};
  const status = await collectWorkflowStatus({ projectRoot, feature, initiative, config });
  const validateCodePaths = status.workspace.validateCodePaths === true;

  if (status.mode === "empty") {
    if (stage || gate === "planning-ready") {
      const findings = {
        completeness: [stage
          ? "Planning preflight requires at least one workflow feature under tasks/."
          : "Planning Ready requires at least one workflow feature under tasks/."],
        correctness: [],
        coherence: [],
        warnings: []
      };
      const counts = { completeness: 1, correctness: 0, coherence: 0, warnings: 0 };
      return {
        mode: "empty",
        workspace: status.workspace,
        verdict: "FAIL",
        workflowRoots: status.workflowRoots,
        features: [],
        nextStep: status.nextStep,
        ...selection,
        findings,
        counts,
        [stage ? "planningPreflight" : "planningReadiness"]: {
          ...selection,
          verdict: "FAIL",
          findings,
          counts,
          traceability: {
            capabilities: [],
            evidence: [],
            absenceSearches: [],
            components: [],
            taskCapabilityReferences: [],
            taskComponentReferences: []
          },
          footprint: {
            techspec: { items: [], byComponent: {} },
            tasks: { items: [], byComponent: {} }
          }
        }
      };
    }
    return {
      mode: "empty",
      workspace: status.workspace,
      verdict: "PASS",
      workflowRoots: status.workflowRoots,
      features: [],
      nextStep: status.nextStep,
      ...selection
    };
  }

  if (status.mode === "feature") {
    const report = await verifyFeature(status.feature, projectRoot, status.workspace, validateCodePaths, selection);
    return {
      mode: "feature",
      workspace: status.workspace,
      verdict: report.verdict,
      workflowRoots: status.workflowRoots,
      feature: report,
      ...selection
    };
  }

  const features = [];
  for (const item of status.features) {
    features.push(await verifyFeature(item, projectRoot, status.workspace, validateCodePaths, selection));
  }

  return {
    mode: "workspace",
    workspace: status.workspace,
    verdict: features.every((item) => item.verdict === "PASS") ? "PASS" : "FAIL",
    workflowRoots: status.workflowRoots,
    features,
    nextStep: status.nextStep,
    ...selection
  };
}

async function verifyFeature(feature, projectRoot, workspace, validateCodePaths, { gate, stage, drafts }) {
  const findings = {
    completeness: [],
    correctness: [],
    coherence: [],
    warnings: []
  };
  if (stage) {
    const planningPreflight = await collectPlanningReadiness({ featureDirectory: feature.directory, stage, drafts });
    if (stage === "tasks") {
      if (!feature.artifacts.tasksMasterPresent) findings.completeness.push("Missing _tasks.md.");
      checkTaskParsing(feature, findings);
      await checkTaskFiles(feature, findings, projectRoot, false);
      checkMasterList(feature, findings);
    }
    return buildFeatureReport(feature, findings, { planningPreflight });
  }

  const allTasksCompleted = feature.tasks.total > 0 && feature.tasks.counts.completed === feature.tasks.total;
  const hasFinalValidationArtifacts =
    feature.validation.testPlanPresent ||
    feature.validation.scenarioCount > 0 ||
    feature.validation.evidenceReportPresent;
  const hasPreliminaryValidationArtifacts =
    feature.validation.preliminaryTestPlanPresent ||
    feature.validation.preliminaryScenarioCount > 0 ||
    feature.validation.preliminaryEvidenceReportPresent;

  if (!feature.artifacts.prdPresent) {
    findings.completeness.push("Missing _prd.md.");
  }

  for (const draft of feature.drafts.pending) {
    findings.completeness.push(`Pending planning draft ${draft} must be promoted before verification can pass.`);
  }

  if (!feature.artifacts.techspecPresent) {
    findings.completeness.push("Missing _techspec.md.");
  }

  if (!feature.artifacts.tasksMasterPresent) {
    findings.completeness.push("Missing _tasks.md.");
  }

  if (feature.tasks.total === 0) {
    findings.completeness.push("No individual task files were found.");
  }

  if (feature.mode === "multi-project" && feature.requirements.requiresImpactMap && !feature.artifacts.impactMapPresent) {
    findings.completeness.push("Missing _impact-map.md for a multi-project feature.");
  }

  if (feature.mode === "multi-project" && feature.requirements.requiresContracts && !feature.artifacts.contractsPresent) {
    findings.completeness.push("Missing _contracts.md for a multi-project service integration.");
  }

  checkTaskParsing(feature, findings);

  if (allTasksCompleted && feature.reviews.rounds === 0) {
    findings.completeness.push("All tasks are completed, but no review round exists yet.");
  }

  if (allTasksCompleted && feature.reviews.rounds > 0 && !hasFinalValidationArtifacts) {
    findings.completeness.push(
      hasPreliminaryValidationArtifacts
        ? "Only preliminary validation draft artifacts exist. Generate the final validation plan after review."
        : "Execution and review exist, but validation artifacts are missing."
    );
  }

  if (feature.reviews.openIssues > 0) {
    findings.coherence.push(`${feature.reviews.openIssues} unresolved review issue(s) still block closure.`);
  }

  if (hasFinalValidationArtifacts && !allTasksCompleted) {
    findings.coherence.push("Final validation artifacts exist even though not all task files are completed.");
  }

  await checkTaskFiles(feature, findings, projectRoot, validateCodePaths);

  checkMasterList(feature, findings);

  const reviewRoots = collectReviewReferenceRoots(feature, workspace, projectRoot);
  for (const reviewDirectory of feature.reviews.directories) {
    for (const issue of reviewDirectory.issues) {
      if (issue.error) {
        findings.correctness.push(`${reviewDirectory.name}/${issue.name} has invalid frontmatter.`);
      }

      if (validateCodePaths && issue.file && issue.file !== "unknown") {
        const resolution = await resolveAuthorizedReference(issue.file, reviewRoots);
        if (resolution === "unsafe") {
          findings.correctness.push(`${reviewDirectory.name}/${issue.name} points to unsafe file path ${issue.file}.`);
        } else if (resolution === "missing") {
          findings.correctness.push(`${reviewDirectory.name}/${issue.name} points to missing file ${issue.file}.`);
        }
      }
    }
  }

  if (feature.requirements.requiresReleasePlan && !feature.artifacts.releasePlanPresent) {
    findings.warnings.push("_release-plan.md is recommended for multi-project release orchestration.");
  }

  if (feature.requirements.requiresRollbackPlan && !feature.artifacts.rollbackPlanPresent) {
    findings.warnings.push("_rollback-plan.md is recommended when the feature changes data or critical integrations.");
  }

  for (const warning of feature.warnings) {
    findings.warnings.push(warning);
  }

  const planningReadiness = gate === "planning-ready"
    ? await collectPlanningReadiness({ featureDirectory: feature.directory })
    : null;
  return buildFeatureReport(feature, findings, planningReadiness ? { planningReadiness } : {});
}

function buildFeatureReport(feature, findings, detail) {
  const planning = detail.planningReadiness ?? detail.planningPreflight;
  if (planning) {
    for (const category of Object.keys(findings)) {
      findings[category].push(...planning.findings[category]);
    }
  }

  const counts = {
    completeness: findings.completeness.length,
    correctness: findings.correctness.length,
    coherence: findings.coherence.length,
    warnings: findings.warnings.length
  };
  const verdict = counts.completeness + counts.correctness + counts.coherence === 0 ? "PASS" : "FAIL";

  return {
    name: feature.name,
    id: feature.id,
    qualifiedId: feature.qualifiedId,
    initiative: feature.initiative,
    parentDocuments: feature.parentDocuments,
    initiativePrdPresent: feature.initiativePrdPresent,
    mode: feature.mode,
    directory: feature.directory,
    workflowRoot: feature.workflowRoot,
    phase: feature.phase,
    verdict,
    findings,
    counts,
    projects: feature.projects,
    artifacts: feature.artifacts,
    nextStep: feature.nextStep,
    ...(detail.planningPreflight ? { planningPreflight: { ...planning, verdict, counts, findings } } : detail)
  };
}

function checkTaskParsing(feature, findings) {
  const masterList = feature.tasks.masterList;
  if (feature.tasks.invalidFiles.length > 0) {
    findings.correctness.push(`Task frontmatter needs repair: ${feature.tasks.invalidFiles.join(", ")}.`);
  }

  if (masterList.present && masterList.error) {
    findings.correctness.push(`_tasks.md could not be parsed cleanly: ${masterList.error}.`);
  }
}

async function checkTaskFiles(feature, findings, projectRoot, validateCodePaths) {
  for (const task of feature.tasks.files) {
    if (task.status === "unknown") {
      findings.correctness.push(`${task.name} has an unsupported status value.`);
    }

    if (feature.mode === "multi-project" && task.project.name === "unassigned") {
      findings.completeness.push(`${task.name} is missing the project field in multi-project mode.`);
    }

    if (task.hasInvalidProject) {
      findings.correctness.push(`${task.name} points to unknown project '${task.project.name}'.`);
    }

    for (const dependencyId of task.missingDependencies) {
      findings.coherence.push(`${task.name} depends on missing task id ${dependencyId}.`);
    }

    if (task.hasCycle) {
      findings.coherence.push(`${task.name} participates in a dependency cycle.`);
    }

    for (const dependency of task.crossProjectDependencies) {
      findings.warnings.push(`${task.name} depends on ${dependency.dependencyId} from project ${dependency.dependencyProject}.`);
    }

    for (const metadataError of task.metadataErrors ?? []) {
      findings.correctness.push(`${task.name}: ${metadataError}.`);
    }

    if (validateCodePaths && task.status === "completed") {
      const authorizedRoots = collectTaskReferenceRoots(task, projectRoot);
      for (const referencedPath of task.referencedPaths) {
        const resolution = await resolveAuthorizedReference(referencedPath, authorizedRoots);
        if (resolution === "unsafe") {
          findings.correctness.push(`${task.name} references unsafe path ${referencedPath}.`);
        } else if (resolution === "missing") {
          findings.correctness.push(`${task.name} references missing path ${referencedPath}.`);
        }
      }
    }
  }
}

function checkMasterList(feature, findings) {
  const taskMap = new Map(feature.tasks.files.map((task) => [task.id, task]));
  const masterList = feature.tasks.masterList;
  if (masterList.present && !masterList.error) {
    const masterMap = new Map(masterList.rows.map((row) => [row.id, row]));

    for (const task of feature.tasks.files) {
      const masterRow = masterMap.get(task.id);
      if (!masterRow) {
        findings.coherence.push(`${task.name} exists as a task file but is missing from _tasks.md.`);
        continue;
      }

      if (task.title && masterRow.title && task.title !== masterRow.title) {
        findings.coherence.push(`${task.name} title differs between task file and _tasks.md.`);
      }

      if (task.status !== masterRow.status) {
        findings.coherence.push(`${task.name} status differs between task file and _tasks.md.`);
      }

      if (task.complexity && masterRow.complexity && task.complexity !== masterRow.complexity) {
        findings.coherence.push(`${task.name} complexity differs between task file and _tasks.md.`);
      }

      if (!sameDependencies(task.dependencies, masterRow.dependencies)) {
        findings.coherence.push(`${task.name} dependencies differ between task file and _tasks.md.`);
      }

      if (feature.mode === "multi-project") {
        const taskProject = task.project.name;
        const masterProject = masterRow.project ?? "unassigned";
        if (taskProject !== masterProject) {
          findings.coherence.push(`${task.name} project differs between task file and _tasks.md.`);
        }
      }
    }

    for (const row of masterList.rows) {
      if (!taskMap.has(row.id)) {
        findings.coherence.push(`_tasks.md lists ${row.id}, but the task file is missing.`);
      }
    }
  }
}

function sameDependencies(left, right) {
  const normalizedLeft = [...left].sort().join("|");
  const normalizedRight = [...right].sort().join("|");
  return normalizedLeft === normalizedRight;
}

function collectTaskReferenceRoots(task, projectRoot) {
  return uniqueRoots([projectRoot, task.project?.path]);
}

function collectReviewReferenceRoots(feature, workspace, projectRoot) {
  const impactedProjects = new Set(feature.projects.items.map((item) => item.name));
  const configuredRoots = (workspace.projects ?? [])
    .filter((project) => impactedProjects.has(project.name))
    .map((project) => project.path);
  const summarizedRoots = feature.projects.items.map((project) => project.path);
  return uniqueRoots([projectRoot, ...configuredRoots, ...summarizedRoots]);
}

function uniqueRoots(roots) {
  const result = [];
  const seen = new Set();

  for (const root of roots) {
    if (typeof root !== "string" || !root.trim()) {
      continue;
    }
    const resolved = path.resolve(root);
    const key = process.platform === "win32" ? resolved.toLowerCase() : resolved;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(resolved);
    }
  }

  return result;
}

async function resolveAuthorizedReference(reference, roots) {
  if (
    typeof reference !== "string"
    || !reference.trim()
    || isAbsoluteOnAnyPlatform(reference)
    || hasTraversalSegment(reference)
    || /^[a-z][a-z\d+.-]*:/i.test(reference)
  ) {
    return "unsafe";
  }

  const parts = reference.split(/[\\/]+/).filter((part) => part && part !== ".");
  let unsafeCandidate = false;

  for (const root of roots) {
    const rootRealPath = await tryRealpath(root);
    if (!rootRealPath) {
      continue;
    }

    for (const relativeParts of buildReferenceVariants(parts, root)) {
      const candidatePath = path.resolve(root, ...relativeParts);
      if (!isWithin(root, candidatePath)) {
        unsafeCandidate = true;
        continue;
      }

      const candidateRealPath = await tryRealpath(candidatePath);
      if (!candidateRealPath) {
        continue;
      }
      if (!isWithin(rootRealPath, candidateRealPath)) {
        unsafeCandidate = true;
        continue;
      }

      return "found";
    }
  }

  return unsafeCandidate ? "unsafe" : "missing";
}

function buildReferenceVariants(parts, root) {
  const variants = [parts];
  const rootBasename = path.basename(root);
  const firstSegment = parts[0];
  const segmentsMatch = process.platform === "win32"
    ? firstSegment?.toLowerCase() === rootBasename.toLowerCase()
    : firstSegment === rootBasename;

  if (segmentsMatch && parts.length > 1) {
    variants.push(parts.slice(1));
  }

  return variants;
}

function isAbsoluteOnAnyPlatform(value) {
  return path.isAbsolute(value) || path.posix.isAbsolute(value) || path.win32.isAbsolute(value);
}

function hasTraversalSegment(value) {
  return value.split(/[\\/]+/).includes("..");
}

function isWithin(root, candidate) {
  const relativePath = path.relative(root, candidate);
  return relativePath === "" || (!relativePath.startsWith(`..${path.sep}`) && relativePath !== ".." && !path.isAbsolute(relativePath));
}

async function tryRealpath(targetPath) {
  try {
    return await fs.realpath(targetPath);
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") {
      return null;
    }
    throw error;
  }
}
