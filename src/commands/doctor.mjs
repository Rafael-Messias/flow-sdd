import fs from "node:fs/promises";
import path from "node:path";

import { loadProjectConfig, normalizeProjectConfig } from "../lib/config.mjs";
import { getInstalledSkillStatus } from "../lib/sync.mjs";

export async function runDoctor({ options, context }) {
  const projectRoot = path.resolve(context.cwd, options.project ?? ".");
  const loadedConfig = await loadProjectConfig(projectRoot);
  const config = normalizeProjectConfig(loadedConfig ?? {});
  const status = await getInstalledSkillStatus({
    projectRoot,
    packageRoot: context.packageRoot,
    config
  });
  const contextDiagnostics = await collectContextDiagnostics(projectRoot, config);

  let issueCount = 0;
  context.io.stdout.write(`Project: ${projectRoot}\n`);
  context.io.stdout.write(`Config file: ${loadedConfig ? "present" : "missing (using defaults)"}\n`);
  context.io.stdout.write(`Profile: ${config.profile}\n`);
  context.io.stdout.write(`Tools: ${config.tools.length ? config.tools.join(", ") : "none selected"}\n`);
  context.io.stdout.write(`Skills selected: ${config.skills.join(", ")}\n`);

  if (config.tools.length === 0) {
    context.io.stderr.write("\nDoctor found no selected tool targets in flow.config.yaml.\n");
    return options.strict ? 1 : 0;
  }

  for (const toolStatus of status.tools) {
    context.io.stdout.write(`\n[${toolStatus.tool}] ${toolStatus.destination}\n`);
    for (const item of toolStatus.skills) {
      const state = !item.present ? "MISSING" : item.drifted ? "DRIFTED" : "OK";
      const line = `- ${item.name}: ${state}\n`;
      context.io.stdout.write(line);
      if (!item.present) {
        issueCount += 1;
      } else if (item.drifted) {
        issueCount += 1;
        renderDriftDetails(item.differences, context.io.stdout);
      }
    }

    for (const unexpected of toolStatus.unexpected) {
      context.io.stdout.write(`- ${unexpected}: UNEXPECTED\n`);
      issueCount += 1;
    }
  }

  if (contextDiagnostics.length > 0) {
    context.io.stdout.write("\n[context]\n");
    for (const diagnostic of contextDiagnostics) {
      context.io.stdout.write(`- ${diagnostic.scope}.${diagnostic.field}: ${diagnostic.status} (${diagnostic.path})\n`);
      if (diagnostic.message) {
        context.io.stdout.write(`  ${diagnostic.message}\n`);
      }
      if (diagnostic.status !== "OK") {
        issueCount += 1;
      }
    }
  }

  if (issueCount > 0) {
    context.io.stderr.write(`\nDoctor found ${issueCount} managed-skill or context issue(s).\n`);
    return options.strict ? 1 : 0;
  }

  context.io.stdout.write("\nDoctor found no managed-skill issues.\n");
  return 0;
}

function renderDriftDetails(differences, stdout) {
  for (const [kind, paths] of Object.entries(differences)) {
    for (const filePath of paths) {
      stdout.write(`  ${kind}: ${filePath}\n`);
    }
  }
}

async function collectContextDiagnostics(projectRoot, config) {
  const diagnostics = [];
  let rulesRoot = projectRoot;
  if (config.workspace?.rulesRoot) {
    const resolved = await resolveContained(projectRoot, config.workspace.rulesRoot);
    if (!resolved) {
      diagnostics.push(createDiagnostic("workspace", "rulesRoot", config.workspace.rulesRoot, "UNSAFE", "Path must be relative and stay inside the workspace."));
    } else {
      rulesRoot = resolved;
      diagnostics.push(await inspectExistingPath("workspace", "rulesRoot", resolved));
    }
  }

  await inspectContextExtension({
    diagnostics,
    scope: "workspace",
    extension: config,
    contextRoot: projectRoot,
    rulesRoot
  });

  for (const [projectName, projectConfig] of Object.entries(config.projects ?? {}).sort(([left], [right]) => left.localeCompare(right))) {
    const projectPath = typeof projectConfig.path === "string" && projectConfig.path.trim()
      ? path.resolve(projectRoot, projectConfig.path)
      : projectRoot;
    await inspectContextExtension({
      diagnostics,
      scope: `projects.${projectName}`,
      extension: projectConfig,
      contextRoot: projectPath,
      rulesRoot
    });
  }

  return diagnostics;
}

async function inspectContextExtension({ diagnostics, scope, extension, contextRoot, rulesRoot }) {
  for (const [field, root] of [
    ["contextFiles", contextRoot],
    ["canonicalExamples", contextRoot],
    ["ruleSet", rulesRoot],
    ["ruleFiles", rulesRoot]
  ]) {
    for (const reference of extension[field] ?? []) {
      const resolved = await resolveContained(root, reference);
      diagnostics.push(resolved
        ? await inspectExistingPath(scope, field, resolved)
        : createDiagnostic(scope, field, reference, "UNSAFE", "Path must be relative and stay inside its configured root."));
    }
  }

  for (const check of extension.contextChecks ?? []) {
    const resolved = await resolveContained(contextRoot, check.path);
    if (!resolved) {
      diagnostics.push(createDiagnostic(scope, "contextChecks", check.path, "UNSAFE", "Path must be relative and stay inside the project root."));
      continue;
    }
    const existence = await inspectExistingPath(scope, "contextChecks", resolved);
    const markers = Array.isArray(check.markers) ? check.markers : [];
    if (existence.status !== "OK" || markers.length === 0) {
      diagnostics.push(existence);
      continue;
    }
    try {
      const contents = await fs.readFile(resolved, "utf8");
      const missingMarkers = markers.filter((marker) => !contents.includes(marker));
      diagnostics.push(missingMarkers.length === 0
        ? existence
        : createDiagnostic(scope, "contextChecks", resolved, "MISSING_MARKER", `Missing configured marker(s): ${missingMarkers.join(", ")}.`));
    } catch (error) {
      diagnostics.push(createDiagnostic(scope, "contextChecks", resolved, "UNREADABLE", error.message));
    }
  }
}

async function inspectExistingPath(scope, field, targetPath) {
  try {
    await fs.access(targetPath);
    return createDiagnostic(scope, field, targetPath, "OK", null);
  } catch (error) {
    if (error?.code === "ENOENT") {
      return createDiagnostic(scope, field, targetPath, "MISSING", "Configured context path does not exist.");
    }
    return createDiagnostic(scope, field, targetPath, "UNREADABLE", error.message);
  }
}

async function resolveContained(root, reference) {
  if (typeof reference !== "string" || !reference.trim() || isCrossPlatformAbsolute(reference)) {
    return null;
  }
  const resolvedRoot = path.resolve(root);
  const normalizedReference = reference.replace(/[\\/]+/g, path.sep);
  const resolved = path.resolve(resolvedRoot, normalizedReference);
  const relative = path.relative(resolvedRoot, resolved);
  if (relative !== "" && (relative.startsWith(`..${path.sep}`) || relative === ".." || path.isAbsolute(relative))) {
    return null;
  }

  const realRoot = await resolveRealCandidate(resolvedRoot);
  const realTarget = await resolveRealCandidate(resolved);
  if (!realRoot || !realTarget || !isPathContained(realRoot, realTarget)) {
    return null;
  }
  return resolved;
}

function isCrossPlatformAbsolute(value) {
  return path.isAbsolute(value) || /^[a-z]:[\\/]/i.test(value) || /^\\\\/.test(value) || /^\//.test(value);
}

async function resolveRealCandidate(targetPath) {
  const suffix = [];
  let current = path.resolve(targetPath);

  while (true) {
    try {
      const real = await fs.realpath(current);
      return path.resolve(real, ...suffix);
    } catch (error) {
      if (!error || !["ENOENT", "ENOTDIR"].includes(error.code)) {
        return null;
      }
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return null;
    }
    suffix.unshift(path.basename(current));
    current = parent;
  }
}

function isPathContained(root, target) {
  const relative = path.relative(root, target);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

function createDiagnostic(scope, field, targetPath, status, message) {
  return { scope, field, path: targetPath, status, message };
}
