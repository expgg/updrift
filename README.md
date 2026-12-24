# 📡 Updrift

**Know when upstream breaks you.**

Updrift is a GitHub Action + CLI that watches the changelogs, release notes, and docs of the dependencies your code actually uses — and flags breaking changes, deprecations, sunsets, and security notices *before* they land in your production.

Dependabot tells you a new version exists. Updrift tells you **what changed upstream that touches your files**, with sources.

## How it works

1. **Reads your manifests** — `package.json` and `requirements.txt` today, more ecosystems on the roadmap.
2. **Maps usage** — scans imports so every alert names the files that use the dependency.
3. **Searches upstream** — for each dependency, [Exa](https://exa.ai) searches the live web for recent changelogs, migration guides, deprecation notices, and security advisories.
4. **Scores and reports** — findings are ranked by severity signals, source trust, recency, and how much your code uses the package. Output is a Markdown report in your job summary, an optional GitHub issue, or JSON for your own tooling.

Zero runtime dependencies. Your code never leaves your runner — only dependency names are sent as search queries. You bring your own Exa API key, so usage is yours and costs scale with what you check (a weekly scan of 25 dependencies is ~100 searches/month; new Exa accounts include free monthly credits).

## Quick start (GitHub Action)

```yaml
name: Updrift
on:
  schedule:
    - cron: "0 9 * * 1" # Mondays 09:00 UTC
  workflow_dispatch:

permissions:
  contents: read
  issues: write # only needed if create-issue is true

jobs:
  updrift:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: expgg/updrift@v1
        with:
          exa-api-key: ${{ secrets.EXA_API_KEY }}
          lookback-days: "30"
          create-issue: "true"
```

Get a free Exa API key at [dashboard.exa.ai/api-keys](https://dashboard.exa.ai/api-keys) and add it as the `EXA_API_KEY` repository secret.

### Inputs

| Input | Default | Description |
|---|---|---|
| `exa-api-key` | — (required) | Your Exa API key |
| `path` | `.` | Repository path to scan |
| `lookback-days` | `30` | Only consider upstream changes published in the last N days |
| `max-deps` | `25` | Max dependencies per run (most-used first) |
| `min-score` | `35` | Minimum relevance score (0–100) to report |
| `fail-on` | `none` | Fail the job on `medium`/`high` findings |
| `create-issue` | `false` | Open a GitHub issue with the report |
| `github-token` | workflow token | Token for issue creation |

### Outputs

`findings-count`, `high-count`, `report-path`.

## CLI

```bash
git clone https://github.com/expgg/updrift.git
cd updrift
EXA_API_KEY=... node bin/updrift.mjs scan --path /path/to/your/repo --days 30
node bin/updrift.mjs scan --path /path/to/your/repo --dry-run   # no API calls
npm run demo                                                      # fixture demo, no key needed
```

## Configuration

Optional `updrift.config.json` in your repo root:

```json
{
  "ignore": ["some-internal-package"],
  "domains": {
    "react": ["react.dev", "github.com"],
    "express": ["expressjs.com", "github.com"]
  }
}
```

`ignore` skips packages entirely. `domains` pins a dependency's search to its official docs/changelog domains for higher-precision results.

## Example report

```markdown
# 📡 Updrift report

Checked **3** of 3 dependencies for upstream changes in the last **30 days**.
Found **3** finding(s) worth a look.

## express `^4.19.0`
Used in: src/index.js

- 🔴 **high** (100/100 · 2026-12-20) [Express 5.0 release notes — breaking changes…](https://github.com/expressjs/express/releases)
  - Signals: breaking change, deprecation, migration, changelog
  - > Express 5 removes deprecated app.del, changes path-to-regexp syntax…
```

## Roadmap

- [ ] More ecosystems: Go modules, Cargo, Gemfile, composer.json
- [ ] Stale-claim + dead-link checks for docs and READMEs (CiteCheck mode)
- [ ] Seen-findings state file so repeat runs only alert on what's new
- [ ] SARIF output for code scanning
- [ ] npm package for `npx updrift`

## Contributing

Issues and PRs welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Run tests with `npm test` (Node ≥ 20, no install step).

## License

[MIT](LICENSE)

---

Search powered by [Exa](https://exa.ai), Updrift's default web search provider.
