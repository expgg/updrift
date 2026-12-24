import { appendFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { scan } from "./scan.mjs";
import { toMarkdown, summarize } from "./report.mjs";

const input = (name, fallback = "") =>
  process.env[`INPUT_${name.replace(/-/g, "_").toUpperCase()}`] || fallback;

async function setOutput(name, value) {
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
  }
}

async function createIssue({ token, title, body }) {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !token) return null;
  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title, body, labels: ["updrift"] }),
  });
  if (!res.ok) {
    console.log(`::warning::Updrift could not create issue (${res.status}): ${(await res.text()).slice(0, 200)}`);
    return null;
  }
  return (await res.json()).html_url;
}

async function run() {
  const root = input("path", ".");
  const report = await scan({
    root,
    apiKey: input("exa-api-key") || process.env.EXA_API_KEY,
    lookbackDays: Number(input("lookback-days", "30")),
    maxDeps: Number(input("max-deps", "25")),
    minScore: Number(input("min-score", "35")),
  });
  const markdown = toMarkdown(report);
  const reportPath = join(process.cwd(), "updrift-report.md");
  await writeFile(reportPath, markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown);
  }
  const s = summarize(report);
  await setOutput("findings-count", s.total);
  await setOutput("high-count", s.high);
  await setOutput("report-path", reportPath);
  console.log(`Updrift: checked ${report.checkedCount} dependencies, ${s.total} finding(s), ${s.high} high.`);

  if (input("create-issue") === "true" && s.total > 0) {
    const url = await createIssue({
      token: input("github-token"),
      title: `📡 Updrift: ${s.total} upstream change(s) to review (${s.high} high)`,
      body: markdown,
    });
    if (url) console.log(`Updrift issue: ${url}`);
  }

  const failOn = input("fail-on", "none");
  if ((failOn === "high" && s.high > 0) || (failOn === "medium" && s.high + s.medium > 0)) {
    console.log(`::error::Updrift found ${failOn}-severity upstream changes. See the job summary.`);
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.log(`::error::Updrift failed: ${err.message}`);
  process.exitCode = 1;
});
