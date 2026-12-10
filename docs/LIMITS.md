# What the tool cannot see

The README lists this in six bullets. This is the same honesty with its working shown: where the 58 default-profile self-scan findings sit, what a machine without the optional engines reports, and which picture-language weaknesses stay open on purpose.

## The self-scan, distributed

The README's accuracy bullet states the pair the delivered list counts: **58 findings**, **0 of them** on an `expect(...)` line. The distribution is the part worth reading before you judge the number.

- **22** are the intentional rule fixtures in `backend/tests/fixtures/regeln/`: four credential literals, four path traversals, four server-side XSS lines, three SQL injections, three SSRF calls, two CORS configurations and two weak-randomness lines. Their job is to make the rule tests fire; the policy gate excludes that exact folder.
- **16** are the two teaching exercises in `teaching/uebungen/`: the 11 planted flaws of the answer keys (six in the Node.js webshop, five in the Python importer — ten of them visible without the optional engines, the command injection in `api_client.py` needs `ruff`), four second-channel reports of the same lines from `ruff`, and one deliberate `CONSOLE_USAGE` line the worksheets use as a judgment item. Like the fixtures they teach rather than accuse; the policy gate excludes `teaching/` (see `docs/SELF_SCAN.md`), every normal scan still sees them.
- **20** are `CONSOLE_USAGE`: **18** in the CLI scripts, one in a frontend test, and one `console.warn` in `backend/src/server/analysis-store.ts` that names a misconfigured environment variable and the fallback it uses. These are code hygiene in a command-line and test surface plus one deliberate operator warning, not security findings; the policy gate disables this one rule.
- **0** are dependency advisories. Three root `overrides` — `cross-spawn` `^7.1.2`, `minimatch` `^11.0.8`, `ws` `^8.23.1` — close the last open paths, and `npm audit` printed 0/0/0/0/0 on 2026-12-04.
- **In `backend/src` and `frontend/src`: no security finding.** One line there is counted above, the `console.warn` that reports a bad environment variable; every other row in the list sits in a fixture, an exercise, a CLI script or a test.

The list was produced with `node scripts/self-scan.mjs --default-profile --write-findings docs/self-scan-findings.ndjson` on 2026-12-04, with `gitleaks` and `ruff` on `PATH` and no network; the script sets `SKYLINE_OFFLINE=1` unless you pass `--online`. The same checkout run with `--online` and `semgrep` on `PATH` reports two rows more, both second opinions on teaching lines this list already carries, so the shipped list is the offline one. A machine without the optional engines reports fewer, and it says which ones it skipped — of the 11 teaching items, ten fire from the built-in channels alone (nine regex rules and the shipped rule pack running in-process); the Python `os.system` line needs one optional engine — the rule pack via `semgrep`, or `ruff`, which reports the same line. The list ships as `docs/self-scan-findings.ndjson`, one finding per line, with path, line, rule, severity and CWE and no source text — so the total is a `wc -l` and the second number is the line each finding points at. `backend/tests/selbst23-two-numbers.test.ts` forms both from that file and fails if the README sentence drifts.

## The rules cannot see whole classes

The shipped rules are shape heuristics on a single file. They have no authorisation model, so **authorisation and IDOR**, **race conditions**, **SSRF**, **weak randomness**, **server-side response sinks** and **path traversal in credential literals** are not covered by a rule that fires; the project panel says this in the city itself rather than in a footnote. What the rules do catch is the obvious line, not the clever one.

## Colour: one weakness kept open, by number

The colour-blind switch repaints the alarm band itself — the pulsing windows take the blue alarm tone, the plot's kerb takes vermilion, and the legend changes its key along with them. Measured on the pixels the switch moves, the worst-case distance between an alarm window and a calm one rises from **10,50 to 30,74 ΔE00**. Measured with the switch off: **0 pixels** change over the whole city area, so the shipped picture is untouched.

Two things stay open and are stated rather than smoothed over:

1. In the default branch the pale alarm window still sits **6,12 ΔE00** from a calm one for a deuteranope.
2. The beacon's shape code — octahedron, box, cone per class — exists only in the switched branch.

Both are picture-language decisions: acting on them redraws every published frame and every screenshot in this repository, so they are listed instead of quietly changed. `frontend/tests/farbband-palette.test.ts` and the ΔE00 measurements behind them are recorded in `docs/UI_REVIEW.md`.

## C and C++: what the pass reads, and what it does not

C and C++ are separate visible kinds now: `.c` is **C**; `.cpp`/`.cc`/`.cxx`/`.hpp`/`.hh`/`.hxx`/`.ipp`/`.tpp`/`.cu`/`.cuh`/`.ino` are **C++**; the uppercase `.C`/`.H` spelling is **C++** too. The city has one tone for each. `.h` is the one ambiguous suffix; a header read with its content is classified **C++** only when it contains a C++-only construct (`namespace`, `template`, `class`, `typename`, `constexpr`, `nullptr`, `::`, …), otherwise it stays **C**. A header read by path alone stays **C**. This is a heuristic, not a compiler: a C++ header that uses only C-shaped declarations is drawn as C, and a C header with a C++ construct in a macro body can be drawn as C++. The language-scope filter exempts `.h` from the choice by admitting it under both `c` and `cpp`.

The structure pass names C `struct`s and C++ `class`/`struct` bodies and counts their members. It does not parse templates, namespaces, preprocessor branches, function-pointer declarations or macros, and it does not know a translation unit. Those are compiler facts, not regex facts.

The include graph reads `#include "local.h"` and `#include <project/header.hpp>`. Quoted includes are resolved relative to the file; angle includes are tried root-anchored, which matches a project whose headers sit at the repository root. It does not read `-I`/`-isystem` flags, CMake target include directories or vcpkg layouts, so a header found only through `-Iinclude` draws no edge. Every `#include` is read whether or not the preprocessor would take that branch, and a system header simply finds no scanned path.

Security depth is semgrep-only for C/C++. The built-in rule pack is a TypeScript parser and does not evaluate C/C++ source, so a scan with semgrep off says C/C++ was not deeply read rather than calling it clean. Dependency CVEs are read from `conan.lock` when OSV is available; **CMake and vcpkg are not parsed by OSV-Scanner**, so a CMake- or vcpkg-only C/C++ project has no dependency-CVE coverage in this tool. The limit is named here instead of being hidden behind a green scan.

## Other limits that are real

- **A metadata watch has a blind spot.** A file that changed without its size or mtime moving is invisible to the live delta; the full scan is the way to settle it.
- **A folder your `.gitignore` excludes is counted as that one folder**, not as the files inside it — the browser never lists them, so naming a file count there would be inventing one.
- **Headless CI cannot judge a WebGL scene.** Every render change needs a real-GPU screenshot; a green suite says nothing about the picture.
- **The offline switch is an environment variable**, not a UI control yet.
