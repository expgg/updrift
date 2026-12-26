<p align="center">
  <img src="assets/banner.png" alt="Updrift — Know when upstream breaks you" width="100%">
</p>

<p align="center">
  <a href="https://github.com/expgg/updrift/actions/workflows/ci.yml"><img src="https://github.com/expgg/updrift/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/expgg/updrift/releases"><img src="https://img.shields.io/github/v/release/expgg/updrift?color=8b5cf6" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-8b5cf6.svg" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-8b5cf6.svg" alt="Node >= 20">
  <img src="https://img.shields.io/badge/dependencies-zero-8b5cf6.svg" alt="Zero dependencies">
  <a href="https://github.com/expgg/updrift/stargazers"><img src="https://img.shields.io/github/stars/expgg/updrift?color=8b5cf6" alt="Stars"></a>
</p>

<p align="center">
  <b>Dependabot tells you a new version exists.<br>
  Updrift tells you what changed upstream that touches <i>your</i> files — with sources.</b>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="#cli">CLI</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

---

## The problem

Your dependencies ship breaking changes, deprecations, sunsets, and security fixes every week. The notices live in changelogs, migration guides, and docs blogs nobody has time to read — until production breaks or an upgrade turns into an archaeology project.

Updrift runs on a schedule in your CI, searches the live web for what changed upstream in the packages your code actually imports, scores each finding, and reports only what's worth your attention — naming the files in your repo that use each dependency.

## Features

- 📡 **Changelog radar** — breaking changes, deprecations, removals, renames, sunsets, and security notices, found via [Exa](https://exa.ai) web search over official docs, release notes, and migration guides
- 🗂️ **Codebase-aware** — scans your imports, so every alert names the files that use the dependency
- 🎯 **Severity scoring** — findings ranked 0–100 by signal strength, source trust, recency, and how much your code uses the package; noise filtered below your threshold
- 🔑 **Bring your own key** — runs on your runner with your Exa API key; no hosted service, no account, no code leaves your CI (only dependency names are sent as search queries)
- 🪶 **Zero dependencies** — pure Node ≥ 20, nothing to install, nothing to audit
- 📝 **Reports where you work** — GitHub job summary, optional auto-created issue, Markdown file, or JSON for your own tooling
- 🧪 **Dry-run & fixture modes** — preview exactly what would be checked, or run the demo with no API key at all

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="assets/snapshot-action.png" alt="Updrift report in the GitHub Actions job summary"><br><sub><b>Job summary report</b> — severity-ranked findings, mapped to your files</sub></td>
    <td width="50%"><img src="assets/snapshot-cli.png" alt="Updrift CLI scan in the terminal"><br><sub><b>CLI</b> — same scan locally, Markdown or JSON out</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/snapshot-issue.png" alt="Auto-created GitHub issue with Updrift findings"><br><sub><b>Auto-created issue</b> — optional, only when findings pass your threshold</sub></td>
    <td width="50%"><img src="assets/snapshot-workflow.png" alt="Updrift workflow YAML setup"><br><sub><b>Setup</b> — one workflow file, weekly schedule, bring your own key</sub></td>
  </tr>
</table>

## Quick start

Add `.github/workflows/updrift.yml` to your repository:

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

1. Get a free Exa API key at [dashboard.exa.ai/api-keys](https://dashboard.exa.ai/api-keys) — new accounts include free monthly credits.
2. Add it as the `EXA_API_KEY` repository secret (**Settings → Secrets and variables → Actions**).
3. Run the workflow once manually (**Actions → Updrift → Run workflow**) and read your first report.

A weekly scan of 25 dependencies is roughly 100 searches a month — comfortably inside Exa's free tier for most projects.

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

| Output | Description |
|---|---|
| `findings-count` | Number of findings reported |
| `high-count` | Number of high-severity findings |
| `report-path` | Path to the Markdown report file |

## How it works

1. **Reads your manifests** — `package.json` (dependencies, dev, peer, optional) and `requirements.txt` today; more ecosystems on the [roadmap](#roadmap).
2. **Maps usage** — scans JS/TS/Python/etc. import statements (skipping `node_modules`, build output, vendored code) so alerts point at real files.
3. **Searches upstream** — for each dependency, Exa searches for recent changelogs, release notes, migration guides, deprecation and security notices, restricted to your lookback window.
4. **Scores and reports** — each result is scored on breaking-change/deprecation/security signals, official-source hints, recency, and usage in your codebase. Findings below `min-score` are dropped.

### Example report

```markdown
# 📡 Updrift report

Checked **3** of 3 dependencies for upstream changes in the last **30 days**.
Found **3** finding(s) worth a look.

## express `^4.19.0`
Used in: src/index.js

- 🔴 **high** (100/100 · 2026-12-20) [Express 5.0 release notes — breaking changes…](https://github.com/expressjs/express/releases)
  - Signals: breaking change, deprecation, migration, changelog
  - > Express 5 removes deprecated app.del, changes path-to-regexp syntax…

## react `^18.3.0`
Used in: src/index.js

- 🔴 **high** (100/100 · 2026-12-18) [React 19 upgrade guide: removed APIs…](https://react.dev/blog/react-19-upgrade-guide)
  - Signals: breaking change, deprecation, removal, migration, changelog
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

- `ignore` — packages to skip entirely.
- `domains` — pin a dependency's search to its official docs/changelog domains for higher-precision results.

## CLI

```bash
git clone https://github.com/expgg/updrift.git
cd updrift

# Real scan (needs an Exa key)
EXA_API_KEY=... node bin/updrift.mjs scan --path /path/to/your/repo --days 30

# Preview what would be checked — no API calls
node bin/updrift.mjs scan --path /path/to/your/repo --dry-run

# JSON output for your own tooling
EXA_API_KEY=... node bin/updrift.mjs scan --path . --format json --out report.json

# Fixture demo — no key needed
npm run demo
```

## How is this different?

| | Dependabot / Renovate | Updrift |
|---|---|---|
| Tells you a new version exists | ✅ | — |
| Opens upgrade PRs | ✅ | — |
| Explains **what broke upstream** (deprecations, removals, sunsets) | ❌ | ✅ |
| Covers docs/blog notices, not just releases | ❌ | ✅ |
| Maps findings to files in your repo | ❌ | ✅ |
| Works before you upgrade anything | ❌ | ✅ |

Updrift complements your update bot: it gives you the *context* to decide when and how to upgrade.

## Privacy & security

- Runs entirely on your runner/machine. Your source code is read locally and never uploaded.
- The only data sent out is dependency names, used as Exa search queries with your own API key.
- Your key is never logged or written into reports. See [SECURITY.md](SECURITY.md).

## FAQ

**What does it cost?** Updrift is free and MIT-licensed. Exa searches run on your own key; new Exa accounts include free monthly credits, and a typical weekly scan fits inside them.

**Which ecosystems are supported?** npm (`package.json`), Python (`requirements.txt`), Go (`go.mod`), Rust (`Cargo.toml`) and Ruby (`Gemfile`) today. PHP is on the roadmap — PRs welcome.

**Will it spam me with issues?** Only if you enable `create-issue`, and only when findings pass your `min-score`. Tune `lookback-days` and `min-score` to your noise tolerance.

**Can it fail my CI?** Only if you set `fail-on: medium` or `fail-on: high`. Default is report-only.

## Roadmap

- [ ] More ecosystems: Go modules, Cargo, Gemfile, composer.json
- [ ] Stale-claim + dead-link checks for docs and READMEs
- [ ] Seen-findings state file so repeat runs only alert on what's new
- [ ] SARIF output for GitHub code scanning
- [ ] npm package for `npx updrift`
- [ ] Per-dependency severity overrides

## Contributing

Issues and PRs welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Tests run with `npm test` (Node ≥ 20, no install step). Brand assets regenerate with `python3 scripts/make-assets.py`.

If Updrift saves you one surprise breaking change, a ⭐ helps other maintainers find it.

## License

[MIT](LICENSE) © exploriot

---

<p align="center">
  Search powered by <a href="https://exa.ai">Exa</a>, Updrift's default web search provider.<br>
  <sub>Know when upstream breaks you. 📡</sub>
</p>
