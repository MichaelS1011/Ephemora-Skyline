# Contributing to Ephemora Skyline

Thanks for your interest. Ephemora Skyline is a focused 3D visualizer — small, reviewable pull requests land far faster than big rewrites. How we treat each other while doing that is written down in [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

## Ground rules

- **Local-first, always.** Nothing here should send analyzed file content off the machine. A PR that introduces network egress for code that was analyzed from a local folder is a security bug, not a feature.
- **The name is yours to keep out of.** `Ephemora Skyline` is the project's name; Apache-2.0 licenses the code, not the mark.
- **UI strings need both languages.** Every interface string lives in `frontend/src/i18n.ts` with an English and a German entry; a key that exists in one language only falls back to printing its own name, which is a visible bug, not a missing translation.
- **3D / render-critical files** (`CityScene`, `Building`, `District`, `RoadSystem`, the `renderer/` folder) need a real-GPU screenshot in the PR before they are reviewed — the headless CI cannot render WebGL.

## Getting set up

```bash
git clone https://github.com/MichaelS1011/Ephemora-Skyline.git
cd Ephemora-Skyline
npm install                 # engines: node ^20.19.0 || >=22.12.0, npm >= 10 — Node 21 is unsupported
npm run dev                 # backend :4000 + frontend :3010
```

Optional, for the deeper scans: put `gitleaks`, `semgrep`, `osv-scanner` and `ruff` on your `PATH`. Without them the corresponding checks report themselves as skipped — they never pretend to have run.

**Two checkouts on one machine.** Neither server drifts on its own: the backend owns `:4000` and says so and exits rather than dying in a stack trace, and the dev server runs with `strictPort`, so it fails instead of quietly moving to `:3011`. Give the second checkout all three numbers and it runs beside the first:

```bash
PORT=4100 FRONTEND_ORIGIN=http://localhost:3011 npm run dev --workspace backend
BACKEND_PORT=4100 npm run dev --workspace frontend -- --port 3011
```

`FRONTEND_ORIGIN` is what the write guard reads: without it, every upload from the moved page is refused, because the guard only admits the origins it was told to serve. `BACKEND_PORT` is what the dev proxy reads: without it, the second frontend keeps talking to the **first** checkout's backend and your server-side edits appear to do nothing.

## Where to start

You do not need the 3D city, a GPU screenshot or a scanner to make a first contribution. Three kinds of change land without any of them — measured 2026-10-31 against this tree:

- **Interface text.** Every UI string lives with both languages in `frontend/src/i18n/dict.ts` (the loader is `frontend/src/i18n.ts`). A key in one language only prints its own name — a visible bug, and one of the smallest fixes in the repository.
- **A document whose number no command reproduces.** README.md and docs/ are laid out in plain language: if a sentence's figure does not come out of the command it names, that is a defect like any other. Put the command you ran into the report. Two issue forms exist in `.github/ISSUE_TEMPLATE` — bug and feature; blank issues are switched off in `config.yml` on purpose.
- **A test for behavior that already works.** `frontend/tests/` guards the interface, `backend/tests/` guards the scan, the routes and the public claims (including the document numbers themselves). Pick behavior that ships and stands unguarded, write the guard, change nothing else.

Whichever you pick, the gates below are the ones your pull request has to pass — CI runs the same six, and the template lists them as a checklist.

## The hosted demo

`https://` Pages builds the start screen with one flag, and the flag is the whole difference from a local install:

```bash
npm run build --workspace backend      # the demo city is the backend's own code
node scripts/demo-city.mjs --check     # the committed bake still matches
VITE_HOSTED_DEMO=1 npm run build --workspace frontend -- --base=/<repo-name>/
```

The page reads `frontend/public/demo/city.json` instead of `GET /api/cities/default`, hides the folder picker and points the in-city entry at the release — a hosted page has no backend, so it must not offer a scan it cannot perform. `frontend/src/demo/hosted.ts` is the only module that reads the flag, `backend/tests/demo-city-baked.test.ts` keeps the bake equal to `getDemoResult()` + `mapResultToCityData()`, and `frontend/tests/hosted-demo.test.ts` pins the picker behind the flag. Change the demo dataset and regenerate the bake in the same commit; `.github/workflows/pages.yml` runs the `--check` before it deploys.

## Before you open a PR — the six gates

These are exactly what CI enforces: the steps in `.github/workflows/ci.yml`, which triggers on pushes to `main` and on pull requests against it. Run them clean first:

```bash
npm run lint          # ESLint, zero warnings
npm run type-check    # tsc --noEmit across both packages
npm run test          # Vitest — 378 test files: 276 frontend, 102 backend (2026-12-13)
npm run build         # production build, both packages
npm run pack:check    # packed package installs and boots — the documented install path
```

A sixth check runs in CI: `node scripts/audit-gate.mjs`. It fails on every high or critical advisory except those explicitly accepted in the script with a reason and a re-check date — an accepted finding stays visible instead of being hidden behind a lowered threshold. An exception has to keep earning its place: past its re-check date, or behind a date that is not a real UTC calendar day, it stops counting and the finding fails; an entry that no finding carries any more is printed as one. An `npm audit` call that comes back broken — the registry answer can fail once while a build is running next to it — is measured again, up to three attempts 2 s and 5 s apart, and still exits 1 when no complete report arrives; `AUDIT_GATE_RETRY_MS` sets the backoff.

## Commit & PR conventions

- One logical change per commit. Conventional-style subjects: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`.
- Keep the diff to the smallest thing that works. No drive-by reformatting (Prettier runs via Husky + lint-staged on commit, so formatting is already free).
- New behavior needs a test. Non-trivial logic without a test does not merge.
- Reference an issue when one exists (`Fixes #NNN`).

## What will and will not be merged

- Merged: bug fixes, accessibility, clarity, performance, tests, docs.
- Discuss first: new dependencies, new top-level components, changes to the scanner adapters, anything touching the analyze pipeline caps (10,000 files / 150 MB).
- Not merged: telemetry, cloud analysis of local code, license or branding changes.

## License

By contributing, you agree your contributions are licensed under the project's Apache License 2.0 (see [LICENSE](./LICENSE)). No separate assignment, no CLA: the licence you contribute under is the licence the project ships.
