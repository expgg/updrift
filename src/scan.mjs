import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { readDependencies, scanUsage } from "./deps.mjs";
import { exaSearch, buildQuery } from "./exa.mjs";
import { scoreResult } from "./score.mjs";

export async function loadConfig(root) {
  try {
    return JSON.parse(await readFile(join(root, "updrift.config.json"), "utf8"));
  } catch {
    return {};
  }
}

async function mapPool(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

/**
 * Scan a repository for upstream breaking changes.
 * Options: root, apiKey, lookbackDays, maxDeps, minScore, fixture (object
 * mapping package name -> results, for demos/tests), dryRun.
 */
export async function scan({
  root = ".",
  apiKey,
  lookbackDays = 30,
  maxDeps = 25,
  minScore = 35,
  fixture = null,
  dryRun = false,
} = {}) {
  const config = await loadConfig(root);
  const ignore = new Set(config.ignore || []);
  let deps = await readDependencies(root);
  deps = deps.filter((d) => !ignore.has(d.name));
  await scanUsage(root, deps);
  deps.sort((a, b) => b.usedIn.length - a.usedIn.length || a.name.localeCompare(b.name));
  const checked = deps.slice(0, maxDeps);

  if (dryRun) {
    return {
      dryRun: true,
      dependencies: checked.map((d) => ({
        name: d.name, version: d.version, source: d.source,
        usedIn: d.usedIn, query: buildQuery(d),
      })),
      findings: [],
      checkedCount: checked.length,
      totalDeps: deps.length,
    };
  }

  if (!fixture && !apiKey) {
    throw new Error("Missing Exa API key. Set EXA_API_KEY or pass --api-key. Get one at https://dashboard.exa.ai/api-keys");
  }

  const perDep = await mapPool(checked, 4, async (dep) => {
    let results;
    try {
      results = fixture
        ? fixture[dep.name] || []
        : await exaSearch({
            apiKey,
            query: buildQuery(dep),
            lookbackDays,
            includeDomains: config.domains?.[dep.name],
          });
    } catch (err) {
      return [{ dep, error: String(err.message || err) }];
    }
    return results
      .map((result) => ({ dep, result, ...scoreResult(dep, result) }))
      .filter((f) => f.score >= minScore);
  });

  const findings = perDep.flat().sort((a, b) => (b.score || 0) - (a.score || 0));
  return {
    dryRun: false,
    lookbackDays,
    checkedCount: checked.length,
    totalDeps: deps.length,
    findings,
    generatedAt: new Date().toISOString(),
  };
}
