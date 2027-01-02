import path from "node:path";

import { loadProjectConfig, normalizeProjectConfig } from "../lib/config.mjs";
import { collectWorkflowVerification } from "../lib/workflow-verify.mjs";

export async function runVerify({ options, context }) {
  const projectRoot = path.resolve(context.cwd, options.project ?? ".");
  const gate = normalizeGate(options.gate);
  const loadedConfig = await loadProjectConfig(projectRoot);
  const config = normalizeProjectConfig(loadedConfig ?? {});
  const verification = await collectWorkflowVerification({
    projectRoot,
    feature: options.feature,
    initiative: options.initiative,
    config,
    gate,
    stage: options.stage,
    drafts: options.drafts
  });

  const payload = {
    projectRoot,
    config: {
      present: Boolean(loadedConfig),
      profile: config.profile,
      tools: config.tools
    },
    ...(gate ? { gate } : {}),
    ...verification
  };

  if (options.json) {
    context.io.stdout.write(JSON.stringify(payload, null, 2) + "\n");
  } else {
    renderHumanVerify(payload, context.io.stdout);
  }

  return payload.verdict === "PASS" ? 0 : 1;
}

function normalizeGate(rawGate) {
  if (rawGate === undefined || rawGate === null || rawGate === "") {
    return null;
  }

  const gate = String(rawGate).trim().toLowerCase();
  if (gate !== "planning-ready") {
    throw new Error(`Unsupported verification gate '${rawGate}'. Expected 'planning-ready'.`);
  }
  return gate;
}

function renderHumanVerify(payload, stdout) {
  stdout.write(`Project: ${payload.projectRoot}\n`);
  stdout.write(`Config file: ${payload.config.present ? "present" : "missing (using defaults)"}\n`);
  stdout.write(`Profile: ${payload.config.profile}\n`);
  stdout.write(`Tools: ${payload.config.tools.join(", ")}\n`);
  stdout.write(`Workspace mode: ${payload.workspace.mode}\n`);
  if (payload.gate) {
    stdout.write(`Gate: ${payload.gate}\n`);
  }
  if (payload.stage) {
    stdout.write(`Planning preflight: ${payload.stage} (drafts: ${payload.drafts ? "preferred" : "off"})\n`);
  }
  stdout.write(`Verdict: ${payload.verdict}\n`);

  if (payload.mode === "empty") {
    if (payload.stage) {
      stdout.write("\nNo workflow features found. Planning preflight requires at least one feature.\n");
      return;
    }
    stdout.write(payload.gate
      ? "\nNo workflow features found. The requested gate cannot pass.\n"
      : "\nNo workflow features found. Nothing to verify.\n");
    if (payload.findings) {
      renderCategory("Completeness", payload.findings.completeness, stdout);
      renderCategory("Correctness", payload.findings.correctness, stdout);
      renderCategory("Coherence", payload.findings.coherence, stdout);
      renderCategory("Warnings", payload.findings.warnings, stdout);
    }
    stdout.write(`Next step: ${formatNextStep(payload.nextStep)}\n`);
    return;
  }

  if (payload.mode === "workspace") {
    stdout.write("\nFeatures\n");
    for (const feature of payload.features) {
      stdout.write(`- ${formatFeatureId(feature)}: ${feature.verdict} (${feature.phase})\n`);
      if (!payload.stage) {
        stdout.write(`  next: ${formatNextStep(feature.nextStep)}\n`);
      }
      stdout.write(`  findings: completeness ${feature.counts.completeness}, correctness ${feature.counts.correctness}, coherence ${feature.counts.coherence}, warnings ${feature.counts.warnings}\n`);
      if (payload.stage) {
        for (const entry of Object.values(feature.findings).flat()) {
          stdout.write(`  - ${entry}\n`);
        }
      }
    }
    if (!payload.stage) {
      stdout.write(`\nRecommendation: ${formatNextStep(payload.nextStep)}\n`);
    }
    return;
  }

  renderFeature(payload.feature, stdout);
}

function renderFeature(feature, stdout) {
  stdout.write(`\nFeature: ${formatFeatureId(feature)}\n`);
  stdout.write(`Directory: ${feature.directory}\n`);
  stdout.write(`Phase: ${feature.phase}\n`);
  if (!feature.planningPreflight) {
    stdout.write(`Next step: ${formatNextStep(feature.nextStep)}\n`);
  }
  stdout.write(`Verdict: ${feature.verdict}\n`);

  if (feature.projects.items.length > 0) {
    stdout.write("\nProjects\n");
    for (const project of feature.projects.items) {
      stdout.write(`- ${project.name}: completed ${project.counts.completed}, pending ${project.counts.pending}, in progress ${project.counts.inProgress}, blocked ${project.counts.blocked}\n`);
    }
  }

  renderCategory("Completeness", feature.findings.completeness, stdout);
  renderCategory("Correctness", feature.findings.correctness, stdout);
  renderCategory("Coherence", feature.findings.coherence, stdout);
  renderCategory("Warnings", feature.findings.warnings, stdout);
}

function renderCategory(label, entries, stdout) {
  stdout.write(`\n${label}\n`);
  if (entries.length === 0) {
    stdout.write("- none\n");
    return;
  }

  for (const entry of entries) {
    stdout.write(`- ${entry}\n`);
  }
}

function formatNextStep(nextStep) {
  if (!nextStep) {
    return "manual follow-up required";
  }
  if (nextStep.command) {
    return `${nextStep.command} (${nextStep.reason})`;
  }
  return nextStep.reason;
}

function formatFeatureId(feature) {
  return feature.qualifiedId ?? feature.id ?? feature.name;
}
