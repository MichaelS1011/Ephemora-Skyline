# Ephemora Skyline

**Your codebase as a city you can walk through: a folder is a district, a file is a tower, and every finding a scanner made burns on a roof.**

Skyline reads a folder on your machine and turns it into a 3D city in the browser. Taller towers are tangled files; red beacons are security findings, yellow lasers are copy-paste, red rings are circular imports. Click a tower for the file, the line, the rule and the fix.

Nothing is uploaded. No account, no login, no telemetry: scanner and city run on your machine, the server binds to `127.0.0.1`, and **your source is never uploaded and never sent to a third party**. English and German. Desktop browser; the 3D city is not built for phones.

[![A codebase as a 3D city: folders are districts, files are towers, red beacons sit on flagged files](docs/assets/demo-city-loop.gif)](docs/assets/demo-city.mp4)

**Clips** — [27-second city tour](docs/assets/demo-city.mp4) · [30-second skyline walk](docs/assets/captures/skyline.mp4) · [30-second Forge walk](docs/assets/captures/forge.mp4). Stills: [city](docs/assets/skyline-fresh.png) · [Forge](docs/assets/forge-fresh.png).

<p align="left">
  <a href="https://github.com/MichaelS1011/Ephemora-Skyline/blob/main/LICENSE"><img alt="Licence: Apache License 2.0" src="https://img.shields.io/badge/license-Apache--2.0-blue?style=flat"></a>
  <img alt="Six CI gates: lint, types, tests, build, pack, audit" src="https://img.shields.io/badge/gates-lint%20%C2%B7%20types%20%C2%B7%20tests%20%C2%B7%20build%20%C2%B7%20pack%20%C2%B7%20audit-2c2c29?style=flat&logo=githubactions&logocolor=white">
  <img alt="Local-only: 127.0.0.1, no telemetry" src="https://img.shields.io/badge/local--only-no%20telemetry%20%C2%B7%20127.0.0.1-29d398?style=flat">
  <img alt="Node 20.19+" src="https://img.shields.io/badge/node-20.19%2B-339933?style=flat&logo=nodedotjs&logocolor=white">
  <img alt="TypeScript 5.9" src="https://img.shields.io/badge/typescript-5.9-3178c2?style=flat&logo=typescript&logocolor=000">
  <img alt="React 19" src="https://img.shields.io/badge/react-19-61dafb?style=flat&logo=react&logocolor=000">
  <img alt="three.js r186" src="https://img.shields.io/badge/three.js-r186-000000?style=flat">
  <img alt="Dependabot weekly" src="https://img.shields.io/badge/deps-Dependabot%20weekly-4078c0?style=flat&logo=dependabot&logocolor=white">
</p>

## Start in one line

Needs **Node 20.19+ or 22.12+** (Node 21 unsupported) and **npm >= 10**:

```bash
git clone --depth 1 https://github.com/MichaelS1011/Ephemora-Skyline.git && cd Ephemora-Skyline && npm install && npm start
```

Open **http://127.0.0.1:4173**. The first screen asks what you want to do: **Explore software** opens the city screen, where **Explore demo** shows sample files with sample findings and **Choose project folder** scans your own; **Build software** opens [Forge](#forge). `npm run dev` is the coding loop (Vite :3010, API :4000) — see [`docs/GETTING_STARTED.md`](./docs/GETTING_STARTED.md).

No clone, no build: every release since v0.3.0 carries `ephemora-skyline-<version>.tgz` on [the releases page](https://github.com/MichaelS1011/Ephemora-Skyline/releases); unpack into an empty folder and run `npm install ./ephemora-skyline-<version>.tgz && node_modules/.bin/ephemora-skyline` (`--port`, `--no-open`). Optional on `PATH`: `gitleaks`, `semgrep`, `osv-scanner`, `ruff` — without them the city says which checks did not run.

Or just look: [the hosted demo city](https://michaels1011.github.io/Ephemora-Skyline/) is the app's own demo, baked into the page — `backend/tests/demo-city-baked.test.ts` compares those bytes with what the backend answers. No install, and nothing leaves the tab: measured 2026-12-11, the page contacted no host but its own. It cannot scan your folder — a hosted page has no backend to hand one to — so no picker is offered there and the city says what it is next to its name: "◈ Sample findings · no scan".

## What it is for

- **Code your agent wrote.** A repo that grew faster than anyone could review it: the shape in one screen, then a walk to the risky files.
- **Triage, not a dashboard.** Every red light is a rule that matched, on a line from your own copy; your verdict survives the next scan.
- **Teaching.** The scan grades a class exercise against an answer key — see [For schools](#for-schools-and-universities).

## What the city means

| What you see               | What it encodes                                                                   |
| -------------------------- | --------------------------------------------------------------------------------- |
| Building height            | Synthetic complexity: 45% cyclomatic, 30% import-count depth proxy, 25% file size |
| Red beacon, landmark tower | Security findings, weighted by risk                                               |
| Plot and district          | Folder, with its most at-risk files drawn                                         |
| Yellow lasers              | Copy-paste clones between files                                                   |
| Red rings                  | Circular imports                                                                  |
| Blue shield                | Test coverage, when an `lcov` report exists                                       |
| Grey `#6b6a63` "unscanned" | No engine looked here — not a claim of clean                                      |

## What you can do

- **Walk it.** One block per top-level folder, ten or ten thousand; click a block to open its district. District labels stay legible at any distance and never overlap.
- **See which files are too big.** Past 500 lines, 50 branches or a 300-character line, a file gets a note — deliberately **not** findings, so they do not bury the real queue.
- **Take the Security Tour.** The camera flies finding to finding, worst first, with a plain-word fix.
- **Ask a resident.** Press `C` and one walks you to the highest finding still needing a verdict. Off-screen findings show a pill with direction and distance.
- **Judge, not just read.** Every finding carries file, line, matched line with two lines either side, rule and fingerprint. Hold `X` over a tower for raw numbers; `/` or Cmd/Ctrl+K searches; one control hides every panel, `Esc` restores.
- **Post it.** The studio renders a PNG or a 16:9/1:1/9:16 clip — MP4/H.264 1080p, local, no caption row. SARIF 2.1.0 carries scan id and fingerprints.
- **Check for updates.** The ••• menu asks the published releases once: newer with a link, newest, nothing published, or could not check. An hourly check starts on first run; one click turns it off permanently.
- **See what changed.** The project card compares with the earlier scan of the same project: new, gone, moved, unchanged — or "not comparable".
- **Come back.** Reload and the district, selection and camera are where you left them.

## What it will not tell you

- **A finding is a rule that matched, not an exploit proven.** Every card names the scanner and the line so you can check it.
- **There is no accuracy number here, on purpose.** Precision and recall need an annotated corpus this repository does not have, so the honest scan to show is its own: the default profile over this checkout reported **58 findings**, and each one is surface we wrote so the rules have something to fire on — **22** rule fixtures, **16** rows in the teaching exercises, and **20** console calls the hygiene rule flags: **18** in our own command-line scripts, one in a frontend test, one `console.warn` in the backend's analysis store. **0 of them** landed on an `expect(...)` line. `npm run self-scan` is that scan with the fixtures, the exercises and that hygiene rule set aside; the exclusions are written out in `scripts/self-scan.mjs`, and the answer is **0**. Details in [`docs/LIMITS.md`](./docs/LIMITS.md) and [`docs/self-scan-findings.ndjson`](./docs/self-scan-findings.ndjson).
- **It does not run your code to analyse it.** No execution, fuzzing or reachability proof. **Run test file** runs your own test file with your user rights, not in a sandbox, only after you press it.
- **It does not write to your project.** The explanation layer has a voice and no pen.
- **A city outlives the process, not a backup.** The newest 20 runs are kept in `~/.ephemora-skyline/runs` (owner-only); export SARIF or PNG to keep one.
- **Nothing leaves the count without a number.** Grey files are counted by why they left; the summary adds them up. _Excluded folders_ on the entry screen stores your caps and reads them back.

## It says so when it cannot read

Every stored setting answers read, absent or **unreadable**. Unparseable bytes are parked under their own key and survive the next save; the screen says the difference in words. Covers verdicts, rule packs, excluded folders, opened cities, preferences, resident names, the figure's look, earlier scans, the scan profile and saved-name count — fourteen sentences, English and German. Colour never carries meaning alone: chips have a shape and a word; gold means only where your keyboard is.

## Privacy

The backend binds to `127.0.0.1`, and the fifteen routes that carry the origin guard check `Origin`/`Sec-Fetch-Site`. Ten of them can do something beyond answering a question: start a scan, fold a live delta into one, cancel one, run a folder's tests, purge staged copies, verify a scan, write a verdict, delete all verdicts, export a city, ask a local model about a line. The five reads of the local program: the demo, the city-mapped demo, rule packs, rule classes, disk footprint. Folder contents cross loopback and stop there. What leaves the machine are scanner lookups for rule and advisory data — names, never code:

| Host                   | Made by                | Leaves                                    | When                                                          |
| ---------------------- | ---------------------- | ----------------------------------------- | ------------------------------------------------------------- |
| `api.github.com`       | the app (update check) | anonymous request for newest tag          | hourly, on from the first run; one click in More turns it off |
| `semgrep.dev`          | `semgrep`              | rule pack name (`p/security-audit`)       | scan with no local pack                                       |
| `api.osv.dev`          | `osv-scanner`          | package names and versions from lockfiles | OSV check on                                                  |
| `api.deps.dev`         | `osv-scanner`          | same names, deps.dev index                | with `osv-scanner` installed                                  |
| `registry.npmjs.org`   | `npm audit`            | dependency names                          | dependency check, no `osv-scanner`                            |
| `pypi.org`             | `pip-audit`            | Python requirement names                  | OSV on, no `osv-scanner`                                      |
| `registry-1.docker.io` | Semgrep fallback       | image pull (`semgrep/semgrep:1.162.0`)    | no binary on `PATH`, Docker present                           |
| `registry.npmjs.org`   | in-city `npm ci`       | what your project's tests install         | only after **Run test file**                                  |

The entry screen renders this list from the same declaration the backend obeys. `SKYLINE_OFFLINE=1` switches off the update check, OSV, dependency checks, Semgrep (unless a local pack exists), pip-audit, the Docker pull and any `npm ci` — with it set, nothing above is reached. Limits: **10,000 files / 150 MB / 2 MB per file**, preview sample up to 2,000 files, `.gitignore` respected. Over this checkout, the browser reader's own decision counts **818** files the project calls source, and the scan's own single decision, `isScanCandidate`, then reads **779** of those; `backend/tests/claims-counts.test.ts` fails the moment this drifts.

**Telemetry: none.** The only request for itself is the anonymous release check — no code, no path, no identity, once an hour, one click ends it. Maintainers read adoption through [GitHub traffic](https://docs.github.com/en/rest/metrics/traffic) (`GH_TOKEN=*** node scripts/clone-stats.mjs`); those endpoints need a token with write access to this repository and report 14 days. The UI font ships inside the app. More: [`docs/PRIVACY.md`](./docs/PRIVACY.md); vulnerabilities: [SECURITY.md](./SECURITY.md).

## What it checks

Quick (heuristics, secrets, advisories, critical only) · Standard (regex, `gitleaks`, `semgrep`, dependency audit, OSV, `ruff`) · Deep (Standard + git-history secrets) · Custom (you choose categories, engines, rule pack). Nine switchable categories, up to 25 regex patterns each checked against a ReDoS canary. Rules: [`docs/SCANNERS.md`](./docs/SCANNERS.md).

## Forge

The second card on the first screen builds instead of walks. You place blocks on a table — a button, a product gallery, a cart, an order form, a chart — connect them, and the Test step runs the result: the demo shop arrives with products, a cart you can fill and an order form. Three starting points ship with it: a one-page site, that shop, and a dashboard.

The blocks are not drawings of components. Each one names the open-source project it adapts and the version it was taken from, and what reaches your machine is the React source those adapters write — MIT, ISC and Apache-2.0 upstreams like shadcn/ui, MUI, Recharts, React Hook Form, Lucide, TanStack Query, Zod and date-fns. No component code is downloaded, and the block code itself makes no network call.

Like what you see, press **Export**: it writes a standalone project — Vite, React 19, TypeScript, its own `package.json` — into a folder you pick, or as one ZIP when the browser has no folder picker. `npm install && npm run dev` in that folder, and it runs on its own with no Skyline in it.

[30-second Forge walk](docs/assets/captures/forge.mp4) · [the Test step, screenshot](docs/assets/forge-fresh.png)

## Screens

Shot from this build on the sample city. [The gallery, its measurements and the method live in `docs/UI_REVIEW.md`](./docs/UI_REVIEW.md): entry, settings, structure, security, findings, finding card, share, More menu, German and narrow views. The clip plays 27.2 s at 1600 × 1000 and 30 fps, 2,595 KB, one video stream and no audio track. The moving picture beside it is 7 seconds of that build, 70 frames at 640 × 400 and 10 fps, 3,227 KB. Measured between the two frames, no tolerance and no region mask: 1.07 % of the pixels differ, and on those the median colour sum falls from 344 to 287.

## For schools and universities

Put `.skyline-uebung.json` in a project and a scoreboard grades the scan: a finding counts when path, rule and line (± tolerance) match; missing items reveal nothing. Two exercises ship in [`teaching/uebungen/`](./teaching/uebungen/) — a Node webshop and a Python importer, each with planted flaws, worksheet and key ([`teaching/README.md`](./teaching/README.md)); remove the key for a blind run. Lesson plans (45/90 min, a lab via `/api/verify`, ten exam questions): [`SCHULE_UNI_GUIDE.md`](./docs/education/SCHULE_UNI_GUIDE.md) ([English](./docs/education/SCHOOL_UNI_GUIDE.md)). For administrators: [`IT_ADMIN_DATENSCHUTZ.md`](./docs/education/IT_ADMIN_DATENSCHUTZ.md) — 127.0.0.1, no telemetry, `SKYLINE_OFFLINE=1`, offline `.tgz` install.

## What's new

0.4.13 — 2026-11-23

- **The city arrives after you ask for it, not before you open the page.** — the eagerly loaded chain fell from **~511 KB gzip to ~244 KB gzip** — the entry itself is **125.65 KB gzip**

More in [CHANGELOG.md](./CHANGELOG.md).

## Documentation

[At a glance](./docs/AT_A_GLANCE.md) · [Getting started](./docs/GETTING_STARTED.md) · [Architecture](./docs/ARCHITECTURE.md) · [API](./docs/API.md) · [Privacy](./docs/PRIVACY.md) · [Limits](./docs/LIMITS.md) · [Scanners](./docs/SCANNERS.md) · [Agents](./docs/AGENTS.md) · [UI review](./docs/UI_REVIEW.md) · [Release review](./docs/RELEASE_REVIEW_2026-11-05.md)

## Contributing

**Apache License 2.0** — [LICENSE](./LICENSE), [NOTICE](./NOTICE); the name `Ephemora Skyline` is not granted (§6), no warranty (§7, §8). Conduct: [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md). `.github/workflows/ci.yml` runs six gates on every push to `main` and on every pull request:

```bash
npm run lint                  # ESLint, zero warnings
npm run type-check            # tsc --noEmit, both packages
npm run test                  # Vitest — 378 test files: 276 frontend, 102 backend (2026-12-13)
npm run build                 # production build, both packages
npm run pack:check            # packed package installs and boots — the documented install path
node scripts/audit-gate.mjs   # dependency audit
```

4,283 cases measured 2026-12-13 (3,206 frontend, 1,077 backend) — the same 378 files a clone carries. The audit gate fails on high/critical findings except those accepted in `scripts/audit-gate.mjs` with a dated re-check; the waiver list is empty. `npm audit` prints 0 findings (2026-12-04): three root `overrides` pin the advisory paths closed — `cross-spawn` 7.1.2, `minimatch` 11.0.10, `ws` 8.23.1, the versions `package-lock.json` holds. Self-scan: `npm run self-scan` ([policy](./docs/SELF_SCAN.md)). Gates and PR checklist: **[CONTRIBUTING.md](./CONTRIBUTING.md)**. Strings need English and German; 3D changes need a real-GPU screenshot.
