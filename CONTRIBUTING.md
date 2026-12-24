# Contributing to Updrift

Thanks for helping maintainers sleep better.

## Setup

Node ≥ 20. No install step — Updrift has zero runtime dependencies.

```bash
git clone https://github.com/expgg/updrift.git
cd updrift
npm test
npm run demo   # fixture-based demo, no API key needed
```

## Guidelines

- Keep it zero-dependency. If a feature needs a package, open an issue first.
- New ecosystem parsers go in `src/deps.mjs` with tests in `test/`.
- Scoring changes need a test case showing the before/after severity.
- Never send user source code anywhere. Only dependency names may leave the machine, as search queries.

## Pull requests

Small, focused PRs with tests. Describe the maintainer pain your change fixes.
