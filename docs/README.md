# Index of docs/

Every document in this folder, one line each: what it is, and whether it is
current or dated. **Current** means the document is kept in step with the tree;
**dated** means it is the snapshot of one day, kept as the record of that day —
it does not track the code, and the numbers and states it names belong to its
date, not to this checkout. A new document belongs in this index.

## Current

| Document                                   | What it is                                                                                                                                                                    |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ARCHITECTURE.md](./ARCHITECTURE.md)       | Reference for the code: the monorepo layout, the backend routes and services, the frontend structure, and where each behavior lives.                                          |
| [API.md](./API.md)                         | Reference for the local HTTP surface: every route of the loopback backend, the origin guard, and the classroom-mode contract.                                                 |
| [GETTING_STARTED.md](./GETTING_STARTED.md) | Guide from clone to first city: install, first scan, live mode, configuration, scan profiles, and deployment.                                                                 |
| [PRIVACY.md](./PRIVACY.md)                 | The detail behind the README's privacy section: the staged copy, what a saved city carries, how a finding is named, retention, the one model request, the offline switch.     |
| [SCANNERS.md](./SCANNERS.md)               | Where the scan rules come from: the nine categories, own patterns, the shipped rule pack and its licence boundary, and what happens when an engine is missing.                |
| [LIMITS.md](./LIMITS.md)                   | What the tool cannot see: the delivered self-scan list with its distribution, the vulnerability classes no shipped rule covers, the C/C++ pass, and the weaknesses kept open. |
| [SELF_SCAN.md](./SELF_SCAN.md)             | Policy of the self-scan gate: the profile it runs, its exclusions, and the disposition of every finding the default profile reports.                                          |
| [AGENTS.md](./AGENTS.md)                   | The coding-agent channel: the handoff, verify and verdict endpoints, the payload shape, and what an agent may read and may not do.                                            |
| [AT_A_GLANCE.md](./AT_A_GLANCE.md)         | The product in one screen, for the reader deciding whether to install: what it is, what it can do, and what it cannot.                                                        |
| [UI_REVIEW.md](./UI_REVIEW.md)             | The UI review of 1 October 2026 with its second pass of 9–10 October: changes, verification runs, browser checks, and the stated limits.                                      |

## Dated and archived

Point-in-time records. Each one describes the day in its title or its opening
line; the release reviews name the commit and tag they examined. Three of them
are not tracked — `.gitignore` holds them out of the repository, so a fresh
clone does not carry them; they live on the machine that wrote them. They are
marked † below.

| Document                                                       | What it is                                                                                                                                                                               |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RELEASE_REVIEW_2026-10-11.md` †                               | Pre-publication review of 11 October 2026 (German): the fixes of that pass, the evidence run, and the checks still open before a first local release. Superseded by the November review. |
| [RELEASE_REVIEW_2026-11-05.md](./RELEASE_REVIEW_2026-11-05.md) | Release review of 0.4.5, 5 November 2026 (German): the verified release state, the evidence, and the checks still open before an unrestricted release.                                   |
| `WORKING_BACKWARDS_2026.md` †                                  | Strategy memo, October 2026 (German): the desired customer voice, the press-release draft as a promise bound to gates, the jobs to be done, and three product stages.                    |
| `WORLD_EXPERIENCE_ACCEPTANCE.md` †                             | Acceptance protocol of 8 October 2026 (German) for the city as a readable world: work packages, the spatial contract, and acceptance criteria.                                           |
| [BACKLOG-2026-12.md](./BACKLOG-2026-12.md)                     | Working backlog as measured 10–11 December 2026 (German): operator decisions, work packages with checkable acceptance criteria, critical path, and retracted claims.                     |

## Also in this folder

- `education/` — three classroom documents: the German and English school and
  university guides (`SCHULE_UNI_GUIDE.md`, `SCHOOL_UNI_GUIDE.md`) and the
  data-protection one-pager for IT administration
  (`IT_ADMIN_DATENSCHUTZ.md`).
- `self-scan-findings.ndjson` — the delivered default-profile self-scan list,
  one finding per line, no source text;
  `backend/tests/selbst23-two-numbers.test.ts` derives the README's two numbers
  from it.
- `assets/` — the screenshots and clips the documents link.
