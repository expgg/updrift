import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readDependencies, scanUsage } from "../src/deps.mjs";
import { scoreResult } from "../src/score.mjs";
import { scan } from "../src/scan.mjs";
import { toMarkdown, summarize } from "../src/report.mjs";

async function fixtureRepo() {
  const root = await mkdtemp(join(tmpdir(), "updrift-"));
  await writeFile(join(root, "package.json"), JSON.stringify({
    dependencies: { express: "^4.19.0", "@scope/pkg": "^1.0.0" },
    devDependencies: { vite: "^5.0.0" },
  }));
  await writeFile(join(root, "requirements.txt"), "requests>=2.31\n# comment\nflask[async]==3.0\n");
  await mkdir(join(root, "src"));
  await writeFile(join(root, "src", "a.js"), 'import express from "express";\nimport x from "@scope/pkg/sub";\n');
  await writeFile(join(root, "src", "b.py"), "import requests\nfrom flask import Flask\n");
  return root;
}

test("reads npm + python dependencies", async () => {
  const deps = await readDependencies(await fixtureRepo());
  assert.deepEqual(deps.map((d) => d.name).sort(), ["@scope/pkg", "express", "flask", "requests", "vite"]);
});

test("maps usage files to dependencies", async () => {
  const root = await fixtureRepo();
  const deps = await scanUsage(root, await readDependencies(root));
  const byName = Object.fromEntries(deps.map((d) => [d.name, d.usedIn]));
  assert.deepEqual(byName.express, ["src/a.js"]);
  assert.deepEqual(byName["@scope/pkg"], ["src/a.js"]);
  assert.deepEqual(byName.requests, ["src/b.py"]);
  assert.deepEqual(byName.vite, []);
});

test("scores breaking-change results high, noise low", () => {
  const dep = { name: "express", usedIn: ["src/a.js"] };
  const hot = scoreResult(dep, {
    title: "Express 5 breaking changes",
    url: "https://github.com/expressjs/express/releases",
    publishedDate: new Date().toISOString(),
    highlights: ["Breaking change: deprecated APIs removed. Migration guide inside."],
  });
  assert.equal(hot.severity, "high");
  const noise = scoreResult(dep, {
    title: "Top 10 recipes",
    url: "https://example.com/food",
    publishedDate: null,
    highlights: ["Delicious pasta."],
  });
  assert.ok(noise.score < 35);
});

test("scan with fixture produces a markdown report", async () => {
  const root = await fixtureRepo();
  const report = await scan({
    root,
    fixture: {
      express: [{
        title: "Express 5 breaking changes",
        url: "https://github.com/expressjs/express/releases",
        publishedDate: new Date().toISOString(),
        highlights: ["Breaking change and deprecation removal."],
      }],
    },
  });
  assert.equal(summarize(report).total, 1);
  assert.match(toMarkdown(report), /express/);
});

test("dry run needs no API key", async () => {
  const report = await scan({ root: await fixtureRepo(), dryRun: true });
  assert.equal(report.dryRun, true);
  assert.ok(report.checkedCount >= 5);
});

test("parses go.mod, Cargo.toml and Gemfile", async () => {
  const { mkdtemp, writeFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "updrift-"));
  await writeFile(join(dir, "go.mod"), "module example.com/x\n\nrequire github.com/gin-gonic/gin v1.10.0\n\nrequire (\n\tgithub.com/spf13/cobra v1.8.0 // indirect\n)\n");
  await writeFile(join(dir, "Cargo.toml"), '[package]\nname = "x"\n\n[dependencies]\nserde = "1.0"\ntokio = { version = "1", features = ["full"] }\n');
  await writeFile(join(dir, "Gemfile"), "source 'https://rubygems.org'\ngem 'rails', '~> 7.1'\ngem 'puma'\n");
  const deps = await readDependencies(dir);
  const names = deps.map((d) => d.name);
  assert.ok(names.includes("github.com/gin-gonic/gin"));
  assert.ok(!names.includes("github.com/spf13/cobra"));
  assert.ok(names.includes("serde") && names.includes("tokio"));
  assert.ok(names.includes("rails") && names.includes("puma"));
});
