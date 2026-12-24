import { readFile, writeFile } from "node:fs/promises";
import { scan } from "./scan.mjs";
import { toMarkdown, summarize } from "./report.mjs";

const HELP = `updrift — know when upstream breaks you

Usage:
  updrift scan [options]

Options:
  --path <dir>        Repository to scan (default: .)
  --days <n>          Lookback window in days (default: 30)
  --max-deps <n>      Max dependencies to check (default: 25)
  --min-score <n>     Minimum finding score 0-100 (default: 35)
  --format <fmt>      md | json (default: md)
  --out <file>        Write report to a file instead of stdout
  --dry-run           List dependencies + queries, no API calls
  --fixture <file>    Use recorded results JSON instead of the Exa API (demo/tests)
  --api-key <key>     Exa API key (default: $EXA_API_KEY)
  -h, --help          Show this help
`;

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") opts.help = true;
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg.startsWith("--")) opts[arg.slice(2)] = argv[++i];
    else opts._ = [...(opts._ || []), arg];
  }
  return opts;
}

export async function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.help || !opts._?.includes("scan")) {
    console.log(HELP);
    return 0;
  }
  const fixture = opts.fixture ? JSON.parse(await readFile(opts.fixture, "utf8")) : null;
  const report = await scan({
    root: opts.path || ".",
    apiKey: opts["api-key"] || process.env.EXA_API_KEY,
    lookbackDays: Number(opts.days || 30),
    maxDeps: Number(opts["max-deps"] || 25),
    minScore: Number(opts["min-score"] || 35),
    fixture,
    dryRun: Boolean(opts.dryRun),
  });
  const output = opts.format === "json"
    ? JSON.stringify(report, null, 2)
    : toMarkdown(report);
  if (opts.out) {
    await writeFile(opts.out, output);
    const s = summarize(report);
    console.log(`Updrift: ${s.total} finding(s) (${s.high} high) → ${opts.out}`);
  } else {
    console.log(output);
  }
  return 0;
}
