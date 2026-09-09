import fs from "node:fs/promises";
import path from "node:path";

import { ensureDir, copyDir, pathExists, removeDirIfExists } from "./fs-utils.mjs";
import {
  DEFAULT_PROJECT_CONFIG,
  PROFILE_PRESETS,
  SKILLS,
  resolveToolDestinations
} from "./manifest.mjs";

const TEXT_EXTENSIONS = new Set([".md", ".yaml", ".yml", ".json", ".txt"]);

export async function syncProjectSkills({ packageRoot, projectRoot, config }) {
  const normalizedConfig = { ...DEFAULT_PROJECT_CONFIG, ...config };
  const selectedSkills = new Set(normalizedConfig.skills);
  const toolDestinations = resolveToolDestinations(normalizedConfig.toolTargets);

  for (const [tool, destinationParts] of Object.entries(toolDestinations)) {
    const destinationRoot = path.join(projectRoot, ...destinationParts);
    await removeManagedSkillDirectories(destinationRoot);

    if (!normalizedConfig.tools.includes(tool)) {
      await pruneEmptyToolPath(projectRoot, destinationParts);
      continue;
    }

    await ensureDir(destinationRoot);
    const transforms = buildTransforms(normalizedConfig);

    for (const skill of SKILLS) {
      if (!selectedSkills.has(skill.canonical)) {
        continue;
      }

      const sourceDir = path.join(packageRoot, "skills-src", skill.canonical);

      await copyDir(sourceDir, path.join(destinationRoot, skill.canonical), transforms.canonical(skill));

      if (normalizedConfig.aliases) {
        for (const alias of skill.aliases) {
          await copyDir(sourceDir, path.join(destinationRoot, alias), transforms.alias(skill, alias));
        }
      }
    }
  }

  return { config: normalizedConfig };
}

export async function getInstalledSkillStatus({ projectRoot, packageRoot = null, config }) {
  const tools = [];
  const normalizedConfig = { ...DEFAULT_PROJECT_CONFIG, ...config };
  const toolDestinations = resolveToolDestinations(normalizedConfig.toolTargets);

  for (const tool of normalizedConfig.tools) {
    const destinationParts = toolDestinations[tool];
    if (!destinationParts) {
      continue;
    }

    const destinationRoot = path.join(projectRoot, ...destinationParts);
    const installedNames = await readInstalledNames(destinationRoot);
    const skills = [];

    for (const skill of SKILLS) {
      if (!normalizedConfig.skills.includes(skill.canonical)) {
        continue;
      }

      const canonicalTarget = path.join(destinationRoot, skill.canonical);
      skills.push(await inspectInstalledSkill({
        name: skill.canonical,
        targetDir: canonicalTarget,
        sourceDir: packageRoot ? path.join(packageRoot, "skills-src", skill.canonical) : null,
        transform: buildTransforms(normalizedConfig).canonical(skill)
      }));

      if (normalizedConfig.aliases) {
        for (const alias of skill.aliases) {
          skills.push(await inspectInstalledSkill({
            name: alias,
            targetDir: path.join(destinationRoot, alias),
            sourceDir: packageRoot ? path.join(packageRoot, "skills-src", skill.canonical) : null,
            transform: buildTransforms(normalizedConfig).alias(skill, alias)
          }));
        }
      }
    }

    tools.push({
      tool,
      destination: destinationRoot,
      skills,
      unexpected: installedNames.filter((name) => !buildExpectedNamesForTool(normalizedConfig).has(name))
    });
  }

  return {
    tools,
    profiles: PROFILE_PRESETS
  };
}

function buildTransforms(config) {
  return {
    canonical(skill) {
      return (contents, sourcePath) => transformSkillContents(contents, sourcePath, skill.canonical, config);
    },
    alias(skill, alias) {
      return (contents, sourcePath) => transformSkillContents(contents, sourcePath, alias, config, skill.canonical);
    }
  };
}

function transformSkillContents(contents, sourcePath, installedName, config, replaceSelfReferenceFrom = null) {
  let transformed = contents;

  if (replaceSelfReferenceFrom) {
    transformed = transformed.split(replaceSelfReferenceFrom).join(installedName);
  }

  if (path.basename(sourcePath).toLowerCase() === "skill.md") {
    transformed = injectProjectOverlay(transformed, config);
  }

  return transformed;
}

function injectProjectOverlay(contents, config) {
  const sections = [];

  sections.push("## Flow Package Overlay");
  sections.push("");
  sections.push("Estas instrucoes sao geradas a partir de `flow.config.yaml` pelo pacote `flow-sdd`.");
  sections.push("");
  sections.push(`- Perfil ativo: \`${config.profile}\``);
  sections.push(`- Aliases de UX: ${config.aliases ? "enabled" : "disabled"}`);
  sections.push(`- Idioma padrao do projeto: \`${config.defaultLanguage}\``);

  if (config.context) {
    sections.push("");
    sections.push("### Contexto do Projeto");
    sections.push(config.context);
  }

  const ruleEntries = Object.entries(config.rules);
  if (ruleEntries.length > 0) {
    sections.push("");
    sections.push("### Regras do Projeto");
    for (const [scope, rules] of ruleEntries) {
      sections.push(`- ${scope}: ${rules.join(" | ")}`);
    }
  }

  if (config.workspace?.rulesRoot) {
    sections.push("");
    sections.push("### Configured Rules Root");
    sections.push(`- ${config.workspace.rulesRoot}`);
  }

  appendContextExtensionOverlay(sections, "Workspace", config);
  for (const [projectName, projectConfig] of Object.entries(config.projects ?? {}).sort(([left], [right]) => left.localeCompare(right))) {
    appendContextExtensionOverlay(sections, `Project ${projectName}`, projectConfig);
  }

  return `${contents.trimEnd()}\n\n${sections.join("\n")}\n`;
}

function appendContextExtensionOverlay(sections, label, extension) {
  const entries = [
    ["Rule set", extension.ruleSet],
    ["Rule files", extension.ruleFiles],
    ["Context files", extension.contextFiles],
    ["Canonical examples", extension.canonicalExamples]
  ].filter(([, values]) => Array.isArray(values) && values.length > 0);
  const checks = Array.isArray(extension.contextChecks) ? extension.contextChecks : [];

  if (entries.length === 0 && checks.length === 0) {
    return;
  }
  sections.push("");
  sections.push(`### ${label} Context Sources`);
  for (const [entryLabel, values] of entries) {
    sections.push(`- ${entryLabel}: ${values.join(" | ")}`);
  }
  for (const check of checks) {
    const markerSuffix = check.markers?.length ? ` (markers: ${check.markers.join(" | ")})` : "";
    sections.push(`- Context check: ${check.path}${markerSuffix}`);
  }
}

async function inspectInstalledSkill({ name, targetDir, sourceDir, transform }) {
  const targetStats = await tryLstat(targetDir);
  const present = Boolean(targetStats);
  if (!present || !sourceDir) {
    return { name, present, drifted: false, differences: emptyDifferences() };
  }
  if (!targetStats.isDirectory()) {
    return {
      name,
      present: true,
      drifted: true,
      differences: { missing: [], unexpected: [], changed: ["<skill-directory>"] }
    };
  }
  const differences = await compareSkillDirectory({ sourceDir, targetDir, transform });
  return {
    name,
    present,
    drifted: differences.missing.length + differences.unexpected.length + differences.changed.length > 0,
    differences
  };
}

export async function compareSkillDirectory({ sourceDir, targetDir, transform = null }) {
  const expected = await readDirectoryTree(sourceDir, { transform });
  const targetStats = await tryLstat(targetDir);
  if (!targetStats?.isDirectory()) {
    return { missing: sortedMapKeys(expected), unexpected: [], changed: ["<skill-directory>"] };
  }
  const installed = await readDirectoryTree(targetDir);
  const missing = [];
  const unexpected = [];
  const changed = [];

  for (const [relativePath, expectedContents] of expected) {
    if (!installed.has(relativePath)) {
      missing.push(relativePath);
    } else if (!expectedContents.equals(installed.get(relativePath))) {
      changed.push(relativePath);
    }
  }
  for (const relativePath of installed.keys()) {
    if (!expected.has(relativePath)) {
      unexpected.push(relativePath);
    }
  }
  return {
    missing: missing.sort(),
    unexpected: unexpected.sort(),
    changed: changed.sort()
  };
}

async function readDirectoryTree(rootDir, { transform = null } = {}) {
  const files = new Map();
  await visit(rootDir, "");
  return files;

  async function visit(currentDir, relativeDir) {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
      const absolutePath = path.join(currentDir, entry.name);
      const relativePath = path.join(relativeDir, entry.name).split(path.sep).join("/");
      if (entry.isDirectory()) {
        await visit(absolutePath, relativePath);
        continue;
      }
      let contents = await fs.readFile(absolutePath);
      if (transform && TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        contents = Buffer.from(transform(contents.toString("utf8"), absolutePath), "utf8");
      }
      files.set(relativePath, contents);
    }
  }
}

function emptyDifferences() {
  return { missing: [], unexpected: [], changed: [] };
}

async function tryLstat(targetPath) {
  try {
    return await fs.lstat(targetPath);
  } catch (error) {
    if (error?.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

function sortedMapKeys(map) {
  return [...map.keys()].sort((left, right) => left.localeCompare(right));
}

async function removeManagedSkillDirectories(destinationRoot) {
  for (const skill of SKILLS) {
    await removeDirIfExists(path.join(destinationRoot, skill.canonical));
    for (const alias of skill.aliases) {
      await removeDirIfExists(path.join(destinationRoot, alias));
    }
  }
}

async function readInstalledNames(destinationRoot) {
  if (!(await pathExists(destinationRoot))) {
    return [];
  }

  const entries = await fs.readdir(destinationRoot, { withFileTypes: true });
  const managedNames = new Set();

  for (const skill of SKILLS) {
    managedNames.add(skill.canonical);
    for (const alias of skill.aliases) {
      managedNames.add(alias);
    }
  }

  return entries
    .filter((entry) => entry.isDirectory() && managedNames.has(entry.name))
    .map((entry) => entry.name)
    .sort();
}

function buildExpectedNamesForTool(config) {
  const names = new Set();

  for (const skill of SKILLS) {
    if (!config.skills.includes(skill.canonical)) {
      continue;
    }

    names.add(skill.canonical);

    if (config.aliases) {
      for (const alias of skill.aliases) {
        names.add(alias);
      }
    }
  }

  return names;
}

async function pruneEmptyToolPath(projectRoot, destinationParts) {
  for (let length = destinationParts.length; length > 0; length -= 1) {
    const currentPath = path.join(projectRoot, ...destinationParts.slice(0, length));
    if (!(await pathExists(currentPath))) {
      continue;
    }

    const entries = await fs.readdir(currentPath);
    if (entries.length > 0) {
      break;
    }

    await fs.rmdir(currentPath);
  }
}
