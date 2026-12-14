# Ephemora Skyline — Arbeitsbacklog, Stichtag 2026-12-10, Produktforward nachgemessen 2026-12-11

Dieses Dokument ist die Liste aus der Nachprüfung der eigenen Produktbefunde. Es ist
kein Ausführungsstand: keine Zeile hier ist bereits erledigt, außer was §2.1 und §3 ausdrücklich
als erledigt ausweisen — und §6 nennt die Meilensteine, von denen zwei erreicht sind.

Zwei Messdaten, und sie sind nicht verwechselbar: §1–§3 und §6–§9 stammen vom
**2026-12-10**, §4 (Produktforward), §5 (Kritischer Pfad) und die Korrekturen an D1 und D4
wurden am **2026-12-11** am gleichen Baum nachgemessen. Wo eine Zahl aus dem älteren Lauf
kommt, steht das Datum dabei. Am **2026-12-14** kam das Dokument in das Repo und wurde gegen
`main` (`5e4f426`) nachgemessen; die Korrekturen dieses Datums tragen es in D1, WP-21, WP-22,
§4.3, §5, §6 und §9.

**Leseregeln, an denen das Dokument selbst gemessen wird:**

1. Jedes Abnahmekriterium ist eine Zahl oder ein Artefakt mit Prüfkommando.
   „Test reparieren“ ist kein Kriterium. „`grep -c 'for (let' frontend/tests/live-rescan-hardening.test.ts` = 0“ ist eines.
2. Jede Zeile nennt Quelle mit Datei und Zeile. Ohne Zeile steht sie nicht hier.
3. Zurückgezogene Behauptungen stehen in §8 mit ihrem Grund, damit sie nicht als
   Aufgabe zurückkehren.
4. Eine eigene Zahl, die ein Zähllauf nicht trägt, fällt in §8 — sie wird nicht
   stillschweigend durch die gemessene ersetzt (§4.3 nennt zwei solche Fälle).

---

## 1. D-Track — Entscheidungen des Betreibers

Sieben Dinge sind offen. Sie stehen vor allen Arbeitssträngen, weil ein Agent sie nicht
entscheiden darf: D1 und D2 halten je eine Arbeitszeile auf, D4 und D7 halten §4 zurück,
D3 und D5 halten nichts auf, und D6 entscheidet, ob §4 einen zehnten Posten bekommt.

| ID   | Entscheidung                                                                                                             | Warum sie zuerst kommt                                                                                                                                                                                                                                            | Bleibt sie offen                                                                                                                                                       |
| ---- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1   | Den README-Link auf die gehostete Stadt **committen und pushen**?                                                          | **Korrigiert 2026-12-11 — die Frage war nicht mehr offen.** Am Stichtag stand hier „0 Treffer im README, `homepageUrl` liefert `""`". Gemessen am 2026-12-11: `gh repo view --json homepageUrl` liefert `https://michaels1011.github.io/Ephemora-Skyline/`, und `git show HEAD:README.md \| grep -c github.io` = **0** gegen **1** im Arbeitsbaum. Die Arbeit ist getan; was fehlt, ist der Commit, und der ist ein öffentlicher Schritt. **Erledigt 2026-12-14 — der Commit ist gefallen:** `e5bfd97` (2026-12-11) bringt den Absatz „Or just look" auf `main`; frisch gemessen: `git show HEAD:README.md \| grep -c github.io` = **1**, `homepageUrl` weiterhin die Pages-URL.              | Nein: der Link steht seit `e5bfd97` (2026-12-11) auf `main`, die URL ist als `homepageUrl` gesetzt (nachgemessen 2026-12-14). Reichweite steht bei **10** Stars, **0** Forks (nachgemessen 2026-12-14, unverändert). [`docs/WORKING_BACKWARDS_2026.md:54`](./WORKING_BACKWARDS_2026.md) macht die erreichbare Repo-Seite zur Bedingung für den öffentlichen Share-Link. |
| D2   | PR [#9](https://github.com/MichaelS1011/Ephemora-Skyline/pull/9) (`upload-pages-artifact`): reparieren oder schließen?    | `MERGEABLE`, aber `Test` ist rot auf **drei** Node-Versionen (20.19.0, 22.12.0, 24). Die Ursache ist nach Auslegung kein Action-Bump, sondern der 10 Tage alte Lauf, dessen roter Test dieselbe Wartekonstruktion enthält, die S1 beschreibt. **Das ist eine Deutung, kein Messergebnis** — geprüft wird sie in WP-14. | Ein Dependabot-PR blockiert nichts. Der Action-Stand bleibt, wo er ist.                                                                                                |
| D3   | PR [#10](https://github.com/MichaelS1011/Ephemora-Skyline/pull/10) (`deploy-pages` 4 → 5): mergen oder schließen?        | `MERGEABLE`, **0** fehlende Checks (`gh pr list --json statusCheckRollup`).                                                                                                                                                                                        | Bleibt offen.                                                                                                                                                          |
| D4   | [Issue #8](https://github.com/MichaelS1011/Ephemora-Skyline/issues/8) (C/C++ für Vela Desktop): **schließen als geliefert, oder offen lassen bis @BrandoDev zurückgemeldet hat?** | **Korrigiert 2026-12-11 — „priorisieren oder verwerfen" war falsch, die Arbeit ist im Baum.** Alle sechs Punkte aus „Smallest useful change" liegen im Arbeitsbaum: 13 C/C++-Endungen in der Allowlist ([`orchestrator.ts:107`](../backend/src/services/analyzer/orchestrator.ts#L107)), C und C++ als zwei Arten mit inhaltsabhängigem `.h` ([`metrics.ts:66-68`](../backend/src/services/analyzer/metrics.ts#L66)), `"C"` und `"Cpp"` in der Semgrep-Menge ([`scan-depth.ts:23-44`](../backend/src/services/security/scan-depth.ts#L23)), der gemeinsame Strukturpfad ([`metrics.ts:26`](../backend/src/services/analyzer/metrics.ts#L26)), Tests ([`scan-surface.test.ts:34,42,103`](../backend/tests/scan-surface.test.ts#L34)) und Doku ([`LIMITS.md:34,40`](./LIMITS.md#L34), [`SCANNERS.md:29`](./SCANNERS.md#L29)). Der Issue steht auf `OPEN` mit zwei Kommentaren; die Rückfrage an @BrandoDev (Vela-Checkout gegen `main`, Fehlklassifizierte Header) datiert vom **2026-11-08** und ist seit **33 Tagen** unbeantwortet.         | Der Issue bleibt offen, obwohl das Repo die Frage beantwortet hat. Offen bleiben nur die zwei dokumentierten Grenzen: CMake/vcpkg haben keine CVE-Abdeckung, die Tiefe ist semgrep-only ([`LIMITS.md:40`](./LIMITS.md#L40)). WP-23 trägt den Rest. |
| D5   | Reichweite messen oder nicht?                                                                                             | [`README.md:7`](../README.md) verspricht „No telemetry“. [`docs/WORKING_BACKWARDS_2026.md:72`](./WORKING_BACKWARDS_2026.md) lässt nur freiwillige, aggregierte Rückmeldungen zu. Gemessen: 18 Repo-Views bei 58 unique Klonen, Referrer `github.com` 8 und `reddit.com` 5. Pages-Besuche sind über die API **nicht** messbar. | Kein Wert. Optionen: (a) nichts messen, (b) Traffic-API nur manuell und gelegentlich lesen — keine Produktänderung, (c) etwas ins Produkt — widerspricht README:7. |
| D6   | Eine GitHub Action (`action.yml`) bauen oder nicht?                                                                       | **Das ist eine Entscheidung, kein Baupost, und sie steht zuerst, weil sie die größte Fläche öffnet.** Gemessen 2026-12-11: `action.yml` fehlt im Repo, `.github/workflows/` trägt drei Dateien (`ci.yml`, `codeql.yml`, `pages.yml`), keine davon ist eine wiederverwendbare Action. Die Idee — sein eigenes Repo bei jedem Push scannen, SARIF als Annotation — wäre die stärkste Vertriebsfläche, die ein lokales Werkzeug haben kann. Sie steht in Spannung zu [`README.md:7`](../README.md): „Nothing is uploaded … your source is never uploaded and never sent to a third party". Eine Action, die auf einem fremden Runner läuft und Funde als Annotationen an die Code-Hosting-Plattform postet, ist genau dieser Satz nicht. | Keine Action. Und README:7 bleibt, wie es ist — was heißt, dass die Vertriebsfläche unbenutzt bleibt. |
| D7   | Stufe 2 der Endungen (`.toml`, `.md`, `.txt`, `.xml`, `.csv`, `.conf`, `.ini`, `.properties`) gescannt oder bewusst draußen? | **Gemessen 2026-12-11: das ist eine dokumentierte Haltung, kein vergessener Eintrag.** `.md` ist pinisiert — [`scan-surface.test.ts:75`](../backend/tests/scan-surface.test.ts#L75) behauptet `isScannedPath("README.md") === false`. Acht dieser acht Namen stehen in [`useLocalAnalysis.ts:116`](../frontend/src/hooks/useLocalAnalysis.ts#L116) in `TEST_SUPPORT_EXTENSIONS`: sie reisen mit dem Projekt, werden aber ausdrücklich nicht als analysierter Quelltext behandelt. WP-22 fasst sie nicht an. | Stufe 2 bleibt draußen und WP-22 bleibt bei Stufe 1. Würde der Betreiber umkehren, wird aus WP-22 eine Zeile mit acht zusätzlichen Endungen, einem Pin-Test, der rot wird, und zwei neuen README-Zahlen. |

---

## 2. S1 — Testzuverlässigkeit im Live-Rescan

### Befund, gemessen am 2026-12-10

- **9** Testdateien in `frontend/tests` nutzen `vi.advanceTimersByTimeAsync`.
- Genau **eine** davon trägt feste Rundenschleifen:
  [`frontend/tests/live-rescan-hardening.test.ts:205`](../frontend/tests/live-rescan-hardening.test.ts) (`i < 10`) und
  [:241](../frontend/tests/live-rescan-hardening.test.ts) (`i < 30`). Beide brechen bei einer
  Bedingung ab — aber die Obergrenze ist eine Zahl, und keine Runde gibt dem Runner eine
  echte Event-Loop-Turn.
- [`frontend/tests/live-rescan-teardown.test.ts:44-49`](../frontend/tests/live-rescan-teardown.test.ts)
  (`advanceUntil`) tut es: sie wartet auf die Bedingung und gibt pro Runde mit
  `realSetTimeout(resolve, 0)` einen echten Turn. Ihr Kopf (:36-43) erklärt den Mechanismus
  und misst ihn („0 von 10 Aufrufen“).
- Der Fall bei [`live-rescan-hardening.test.ts:219`](../frontend/tests/live-rescan-hardening.test.ts)
  lief am 30.11. mit **20 009 ms** in ein Timeout. Heute ist `main` grün. Damit ist der Fall
  **intermittierend, nicht repariert** — genau die Klasse von Fehler, die ein Backlog
  festhalten muss, statt ihn über einen grünen Lauf zu vergessen.
- **7** der 9 Dateien sind in dieser Prüfung noch nicht im Detail angeschaut.
  *(Diese Zeile ist der Messstand vom Morgen. Alle neun sind inzwischen angeschaut — §2.1.)*

### 2.1 Erledigt am 2026-12-10 — M1 erreicht

Alle drei Arbeitspakete unten liefen auf demselben Arbeitsbaum (Branch `main`, HEAD `2a470dd`,
vier unvercommittede Dateien). Kein Lauf war auf einem anderen Stand.

| ID    | Aufgabe                                                                                                | Nachweis: Zahl und Prüfkommando                                                                                                                                                                                                                                                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WP-11 | Die zwei festen Schleifen in `live-rescan-hardening.test.ts` durch die zustandsgetriebene Wartung ersetzen. | `grep -c "for (let" frontend/tests/live-rescan-hardening.test.ts` = **0**; dito `live-rescan-teardown.test.ts` = **0**; die Zahl-Aussage des 16.-Falls bleibt: `grep -c "expect(statusCalls).toBe(16)"` = **1**; Suite grün: **271** Dateien / **3137** Tests in **23,30 s**; `npx tsc --noEmit` und `npx eslint tests src` je Exit **0**.                                                  |
| WP-12 | Die übrigen **7** Dateien auf dieselbe Anfälligkeit prüfen.                                             | **9 von 9** Dateien mit je genau einem Satz in der Tabelle darunter, **0** unerklärte Dateien.                                                                                                                                                                                                                                                                                                      |
| WP-13 | Zeitnachweis unter Last.                                                                                | **180/180** grüne Läufe über alle **9** Dateien (je 20), **0** Treffer für `Timeout` im Log. Last: 6 CPU-Burner, `vm.loadavg` zwischen **2,86** und **4,54**. Das Kriterium nennt eine Datei; gemessen wurden neun, weil die Aussage sonst nur für die eine Datei gelten würde. **Wie „kein Fall über 10 s" belegt ist:** die sieben übrigen Dateien tragen kein eigenes `testTimeout` (`grep -c testTimeout frontend/vite.config.ts` = **0**, also greift der Framework-Default), und der ist gemessen, nicht erinnert: ein Wegwerf-Test mit einer sechs Sekunden schlafenden Assertion lief mit `Error: Test timed out in 5000ms.` und Exit **1** an (Datei nach dem Lauf gelöscht). Damit heißt `pass=20/20` in der Tabelle bereits: kein Einzelfall erreichte die 5 000 ms. Für die zwei Rescan-Dateien, deren Timeout **20 000 ms** ist, wurde die Dauer zusätzlich gemessen: max. **51 ms** (hardening) bzw. **29 ms** (teardown).                                                                       |

**Der Biss-Nachweis zu WP-11.** Ein grünes Gate ohne Biss beweist nichts. Zwei Mutationen,
je zurückgenommen:

- Die Wartung in Teardown-Fall 5 auf **10 feste Runden** verkürzt → `expect(statusRequested).toBe(true)`
  wird **rot** (Zeile 351). Die Datei wartet also wirklich auf die Bedingung und nicht auf Uhrschläge.
- Die Wartung im Hardening-File auf **5 feste Runden** verkürzt → erzeugt **genau** den
  Timeout-Modus vom 30.11. (**20,01 s**). Damit ist nachgewiesen, dass die Mutation den alten
  Fehler reproduziert und das Gate nicht Vakuum grün ist.

**Die neun Dateien, je ein Satz** (Stand nach WP-11; der Direkt-Grep findet deshalb **7**
Testdateien plus den Helper, weil zwei die Wartung jetzt importieren):

| Datei                              | Wartekonstruktion                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `live-rescan-hardening.test.ts`    | **konditionsgetrieben** (WP-11): `advanceUntil` auf `analysisId === NEW_ID` bzw. `live.status === "error"`.                                                                                                                                                                                                                                                                             |
| `live-rescan-teardown.test.ts`     | **konditionsgetrieben**: `advanceUntil` auf `cityRequested` / `statusRequested`, jetzt aus `frontend/tests/helpers/timers.ts` importiert.                                                                                                                                                                                                                                                       |
| `live-watch.test.tsx`              | Der Uhrensprung verschiebt nur in den Debounce; jede Positive-Aussage hinter echtem I/O (Ordnerlauf, sha256, fetch) steht hinter `vi.waitFor` (:199, :247, :262). Der eine ungesicherte Sprung (:226-229) assertiert **negativ** — es darf nichts gesendet werden — und kann daher nicht intermittierend rot werden.                                                                    |
| `picker-timeout.test.ts`           | Die feste Zahl **ist** die geprüfte Schwelle (800/801/4500 ms Gracenster), kein Warten auf etwas. Dahinter liegt kein echter I/O: `fetch` und `showDirectoryPicker` sind synchron gestubbt, jede Asynchroneität ist eine Microtask, die `await act(...)` leert.                                                                                                                         |
| `sprachwechsel-heat.test.tsx`      | Der einzige echte I/O unter den neun Dateien — das lazy geladene three.js-Chunk — wartet bereits konditionsgetrieben mit **echten** Uhren: `settleLazy` (`frontend/tests/helpers/lazyChunk.ts:35-47`, Budget 5 000 ms, Schritt 10 ms). Der Sprung bei :174 (100 ms) leert nur React-Zustand nach einem synchronen `setPref`.                                                                                  |
| `city-retry.test.ts`               | 6 Sprünge, **0** Real-I/O-Marker: der Retry-Backoff ist reiner Timer-Zustand, und `advanceTimersByTimeAsync` leert die Microtask-Warteschlange zwischen je fälligen Timern.                                                                                                                                                                                                            |
| `forge-export.test.ts`             | 2 Sprünge, beide leeren den `revokeObjectURL`-Timer; die Aussage ist, **dass** der Timer gefeuert hat — genau das tut der Sprung. Einzige echte API in der Nähe ist das gestubbt `createObjectURL`.                                                                                                                                                                                    |
| `stall-nudge.test.ts`              | 4 Sprünge, **0** Real-I/O-Marker: der 10-Minuten-Nudge-Timer ist der Mechanismus, dahinter liegt kein I/O.                                                                                                                                                                                                                                                                             |
| `testRunner.test.tsx`              | 2 Sprünge, **0** Real-I/O-Marker.                                                                                                                                                                                                                                                                                                                                                      |

**Messfall, der beim eigenen Nachmessen auffiel** (betrifft jeden künftigen WP-13-/WP-14-Nachlauf):
vitest färbt seine Zusammenfassung ein. Ein Prüfkommando, das die Ausgabe per grep liest,
muss erst die Escape-Sequenzen entfernen — `sed 's/\x1b\[[0-9;]*m//g'` — sonst trifft das
Muster nie und meldet **Rot für einen grünen Lauf**. Der erste Lastlauf dieser Prüfung lief
genau so in `pass=0 fail=20` für zwei Dateien, die 20/20 grün waren. Verlässliches Urteil ist
der **Exit-Code** von `npx vitest run`, nicht die stdout-Zusammenfassung.

### Offene Aufgabe aus S1

| ID    | Aufgabe                                                                                                              | Abnahmekriterium (Zahl)                                                                                    | Quelle                                                                                            | Abhängig | Aufwand |
| ----- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------- | ------- |
| WP-14 | PR #9 auf den Stand von `main` nachziehen und die drei `Test`-Läufe erneut fahren — erst danach ist D2 entscheidbar. | PR #9 mit **0** fehlenden Checks auf allen drei Node-Versionen, oder PR geschlossen.                       | `gh pr list --json statusCheckRollup` (Stand 2026-12-10: rot auf 20.19.0, 22.12.0, 24)            | Betreiberfreigabe | 0,25 Tag |

WP-14 ist die einzige offene Arbeitszeile **in S1**, und sie ändert etwas auf GitHub (einen
fremden Dependabot-PR). Sie braucht deshalb eine ausdrückliche Freigabe, nicht nur eine
Entscheidung. Seit §4 gilt diese Aussage nur für diesen Strang: S3 trägt neun weitere Zeilen.

---

## 3. S2 — Öffentlicher Auftritt

Ein Posten, und er ist der günstigste im ganzen Dokument.

| ID              | Aufgabe                                                                                                                     | Abnahmekriterium (Zahl)                                                                                                                                     | Quelle                                                                                                                                                            | Abhängig | Aufwand   |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------- |
| WP-21           | Die gehostete Stadt öffentlich verlinken: ein Link im README **und** `homepageUrl` im Repo.                                  | README hat **≥ 1** Treffer für `github.io`; `gh repo view --json homepageUrl` liefert die Pages-URL statt `""`.                                              | **Korrigiert 2026-12-11: die halbe Seite ist getan.** Am Stichtag stand hier „0 Treffer im README, `homepageUrl: ""`". Gemessen: `gh repo view --json homepageUrl` = `https://michaels1011.github.io/Ephemora-Skyline/`, `git show HEAD:README.md \| grep -c github.io` = **0** gegen **1** im Arbeitsbaum. Blieb der zweite Teil: `frontend/index.html:17` (`og:image` zeigt auf `frontend/public/og-hero.png`). **Erledigt 2026-12-14:** der Commit ist `e5bfd97` (2026-12-11) — beide Hälften des Kriteriums messbar erfüllt (`github.io` = **1** in HEAD, `homepageUrl` = die Pages-URL, frisch via `gh`). | D1       | 0,25 Tag (nur Commit)  |

Der Rest des öffentlichen Auftritts ist nach dem Messstand **schon geschlossen**: Repo-Beschreibung
gesetzt, 14 Topics gesetzt, `openGraphImageUrl` gefüllt, Issues aktiv. Von den zwei Hälften des
Auftragstexts ist die erste seit `e5bfd97` (2026-12-11) auf `main`, die zweite live — WP-21 ist
damit erledigt (nachgemessen 2026-12-14).

---

## 4. S3 — Produktforward

Gemessen am **2026-12-11**. Vierzehn Punkte wurden geprüft, neun davon brauchen eine Zeile.
Die Matrix unten sagt für jeden Punkt, was mit ihm passiert — damit A1–A7 nicht doppelt zu
den Zeilen in §2 und §3 laufen.

### 4.1 Abdeckungsmatrix

| Punkt | Was geprüft wurde                                                                | Status                                          | Wo                                    |
| ----- | --------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------- |
| A1    | Die Allowlist sieht 38 Endungen und lässt Deploy-Orte raus.                        | **neu**, mit korrigierter Zahl (§4.3)          | WP-22, Entscheidung D7               |
| A2    | C/C++ für den, der es gefragt hat: Gebäude stehen, Tiefe ist semgrep-only.        | **erweitert** — D4 war falsch notiert           | WP-23, Entscheidung D4               |
| A3    | Der Offline-Schalter ist eine Env-Variable, kein Regler.                           | **neu**                                         | WP-24                                 |
| A4    | Stufe B ist seit 9. Oktober nicht abgenommen.                                      | **neu**                                         | WP-25                                 |
| A5    | Teilen quer über drei Browsern ist nie geprüft.                                    | **neu**                                         | WP-26                                 |
| A6    | Der Agentenkanal hat eine erfüllte Vorbedingung.                                   | **neu**                                         | WP-27                                 |
| A7    | Straßenblick und Avatar.                                                           | **keine Aufgabe** — Lane-Entscheidung, kein Befund (§7) | —                              |
| B1    | D1 → WP-21 fertigstellen.                                                           | **abgedeckt** — erledigt: seit `e5bfd97` (2026-12-11) auf `main` (§3)           | WP-21 (§3), Entscheidung D1          |
| B2    | Discussions sind an und kommen im Repo 0 Mal vor.                                  | **neu**                                         | WP-28                                 |
| B3    | Eine GitHub Action gibt es nicht.                                                  | **Entscheidung, kein Baupost**                  | D6 (§1)                               |
| C1    | WP-14 und D2 — PR #9 ist erneut gemessen rot.                                      | **abgedeckt**                                   | WP-14 (§2), Entscheidung D2          |
| C2    | D3 — PR #10 hat acht SUCCESS-Checks.                                               | **abgedeckt**                                   | Entscheidung D3 (§1)                  |
| C3    | Trefferqualität an fremden Repos.                                                  | **neu**                                         | WP-29                                 |
| C4    | Usability-Runden.                                                                  | **neu**                                         | WP-30                                 |

### 4.2 Die neun Arbeitszeilen

| ID    | Aufgabe                                                                                                              | Abnahmekriterium (Zahl)                                                                                                                                                    | Quelle                                                                                                                                                                       | Abhängig                          | Aufwand   |
| ----- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- | --------- |
| WP-22 | **Stufe 1 der Endungen admissionsfähig machen:** die 18 fehlenden in Backend- und Frontend-Set, je ein `langMap`-Eintrag, und `Dockerfile`/`Makefile`/`CMakeLists.txt` über eine Namensregel wie `ENV_FILE`. | Backend-Set und Frontend-Set je **56** und identisch (gemessen 38 + 18, §4.3); ein Scan-Test zeigt `Dockerfile` und `Makefile` als Gebäude; kein Turm vom Typ `Other`; `claims-counts` und `scan-surface` grün; die zwei öffentlichen README-Zahlen neu gemessen. | [`orchestrator.ts:107`](../backend/src/services/analyzer/orchestrator.ts#L107) (38), [`useLocalAnalysis.ts:36`](../frontend/src/hooks/useLocalAnalysis.ts#L36) (38, identisch), [`metrics.ts:80`](../backend/src/services/analyzer/metrics.ts#L80) (`\|\| "Other"`), [`metrics.ts:91,101`](../backend/src/services/analyzer/metrics.ts#L91) (`DATA_LANGUAGES`), [`metrics.ts:16`](../backend/src/services/analyzer/metrics.ts#L16) (`ENV_FILE`), [`useLocalAnalysis.ts:93`](../frontend/src/hooks/useLocalAnalysis.ts#L93) (14 Manifeste), [`scan-surface.test.ts:51-60,82-88`](../backend/tests/scan-surface.test.ts#L51), [`README.md:96`](../README.md#L96) (799/763 am 2026-12-11; **811/774** seit der Forge-Integration, gemessen 2026-12-13 in `84f40a5`), [`claims-counts.test.ts:224-240`](../backend/tests/claims-counts.test.ts#L224) | D7 (Stufe 2 bleibt draußen)      | **1–1,5 Tag** |
| WP-23 | **Den C/C++-Rest schließen:** Issue #8 mit der Out-of-Scope-Aussage antworten und schließen, oder `CMakeLists.txt` als Manifest in den OSV-Pfad bringen. | Issue #8 `state: CLOSED` mit einem Kommentar, der beide Grenzen benennt — oder ein Manifest-Pfad, der CMake liest. Gemessen ist heute: OSV liest `conan.lock`, CMake und vcpkg nicht. | [`LIMITS.md:40`](./LIMITS.md#L40), [`SCANNERS.md:29`](./SCANNERS.md#L29), Issue #8 (gemessen `OPEN`, 2 Kommentare), [`scan-depth.ts:23-44`](../backend/src/services/security/scan-depth.ts#L23), [`scan-surface.test.ts:34,42,103`](../backend/tests/scan-surface.test.ts#L34) | D4                                | 0,25 Tag (schließen) bzw. 1 Tag (Manifest) |
| WP-24 | **Den Offline-Schalter in die Oberfläche holen:** ein Regler, dessen Zustand dieselbe Wirkung hat wie `SKYLINE_OFFLINE=1`. | Mit dem Regler gesetzt werden **0** der acht Hosts in [`README.md:85-94`](../README.md#L85) erreicht; der Test zählt die Aufrufe und nennt die Zahl, er prüft nicht die Absicht. Gemessen ist die Wirkung bereits — erreicht fehlt nur der Regler. | [`LIMITS.md:47`](./LIMITS.md#L47) („The offline switch is an environment variable, not a UI control yet"), [`README.md:96`](../README.md#L96), [`PRIVACY.md:37`](./PRIVACY.md#L37), [`GETTING_STARTED.md:132`](./GETTING_STARTED.md#L132), [`network-policy.ts:13`](../backend/src/services/security/network-policy.ts#L13), [`Landing.tsx:1179`](../frontend/src/components/Landing.tsx#L1179) (die Oberfläche druckt den Befehl, sie bietet keinen Regler) | —                                 | 1 Tag     |
| WP-25 | **Die Stufe-B-Abnahme als Serie fahren:** feste Kameraposen, 2/73/236/1000 Dateien, beide Grafikprofile, echte GPU. | Die Serie liegt vor und **jede** der fünf Stufen hat eine Zahl: Silhouette, Ephe-Sichtbarkeit bei ~30 px, fps. Ein Einzelbild genügt nicht — die Abnahme ist eine Serie. | [`WORKING_BACKWARDS_2026.md:80`](./WORKING_BACKWARDS_2026.md#L80) („ausdrücklich **noch nicht abgenommen**"), [:83](./WORKING_BACKWARDS_2026.md#L83) („Nächster visueller Schnitt"), [`worldSurface.ts:13-14`](../frontend/src/city/worldSurface.ts#L13) (`flatExtent` 45 / `globeExtent` 180), [`LIMITS.md:46`](./LIMITS.md#L46) | echte GPU (Betreiber)             | 2–3 Tage  |
| WP-26 | **Teilen quer über drei Browsern prüfen:** PNG und Clip auf Chrome, Safari und Firefox, Mac und Windows. | **12** Zellen (3 Browser × 2 Systeme × 2 Formate) mit je drei Zahlen — Zuschnitt, Dateigröße, Abspielbarkeit — oder eine benannte Lücke pro nicht erreichbar geprüfter Zelle. | [`WORKING_BACKWARDS_2026.md:53`](./WORKING_BACKWARDS_2026.md#L53) („Herunterladen ist nötig"); gemessen 2026-12-11: keine Browser-Matrix-Datei im Repo, `.github/workflows/` trägt `ci.yml`, `codeql.yml`, `pages.yml` | —                                 | 1 Tag     |
| WP-27 | **Den MCP-Server über die zwei Read-Endpunkte bauen,** mit demselben Vertrag: keine Schreibrechte. | Ein Test liefert die 643-Byte-Zeile **byte-identisch**; ein zweiter Test zeigt, dass der Server keinen der Schreib-Endpunkte exposes. | [`AGENTS.md:129`](./AGENTS.md#L129) („A server is worth it once verification and persistence exist"), [`AGENTS.md:17`](./AGENTS.md#L17) (643 bytes, 322 mit den vier Reasoning-Feldern) | —                                 | 1 Tag     |
| WP-28 | **Discussions als öffentlichen Fragen- und Feature-Kanal nennen.** | README hat **≥ 1** Nennung mit Link, [`GETTING_STARTED.md`](./GETTING_STARTED.md) eine. Gemessen 2026-12-11: `grep -rio discussion README.md docs/*.md \| wc -l` = **0**, `gh repo view --json hasDiscussionsEnabled` = `true`. | Repo-Metadaten (gemessen 2026-12-11), README und `docs/*.md` (gemessen 0 Treffer) | —                                 | 0,25 Tag  |
| WP-29 | **Trefferqualität blind prüfen:** eine P0/P1-Stichprobe aus mehreren fremden realen Repos. | **≥ 3** Repos, je dokumentiert: bestätigte Fälle, Fehlalarme, Grund, Scannerprofil. Das Ergebnis steht in [`README.md:71`](../README.md#L71) oder [`LIMITS.md`](./LIMITS.md) — auch wenn es eine schlechte Zahl ist. | [`WORKING_BACKWARDS_2026.md:67`](./WORKING_BACKWARDS_2026.md#L67), [`README.md:71`](../README.md#L71) („There is no accuracy number here, on purpose") | Betreiberzeit und Fremdrepos; **nicht durch Arbeit in diesem Repo schließbar** | 2 Tage + Fremdzeiten |
| WP-30 | **Usability-Runden fahren.** | **≥ 5** Desktop-Sessions mit Protokoll (Ordner öffnen, Fund erklären, am Code finden, Urteil abgeben, nach Fix erneut prüfen) und je einer Zahl, z. B. Zeit bis zum ersten Urteil. | [`WORKING_BACKWARDS_2026.md:68`](./WORKING_BACKWARDS_2026.md#L68) (5–8 Sessions pro Runde); gemessen 2026-12-11: im Backlog stand keine | externe Personen (Betreiber)      | 1–2 Tage + Fremdzeiten |

### 4.3 WP-22 im Detail — die drei Stufen und die zwei Zahlen, die nicht überlebten

Die eigene Lückenliste vom 2026-12-10 („die Allowlist lässt 17 Endungen aus") war in zwei
Stücken falsch und ist am Baum nachgemessen. Sie teilt sich in drei Stufen:

| Stufe                                   | Was dazugehört                                                                                                                                  | Zahl  | Behandlung                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ------------------------------------------------------ |
| **1 — echt nirgends**                   | `.vue .svelte .proto .ps1 .bat .dart .ipynb .mm .lua .zig .ex .erl .scala .r .nix .bzl` plus `.m` und `.gradle`                                  | **18** | WP-22, admissionsfähig                                 |
| **2 — reist mit, wird nie gescannt**    | `.toml .md .txt .xml .csv .conf .ini .properties` — bewusst, pinisiert in [`scan-surface.test.ts:75`](../backend/tests/scan-surface.test.ts#L75) | **8** | Entscheidung D7, WP-22 fasst sie nicht an              |
| **3 — ohne Endung, also nie auffindbar** | `Dockerfile`, `Makefile`, `CMakeLists.txt` — es gibt genau eine Namensregel, `ENV_FILE` ([`metrics.ts:16`](../backend/src/services/analyzer/metrics.ts#L16)) | **3** | WP-22 über eine Namensregel wie `ENV_FILE`             |

Zwei eigene Zahlen fallen dabei in §8: die Schätzung „38 → ≥ 45" (Fassung vom Morgen) und
„38 → ≥ 43" (Korrektur am selben Tag). Gemessen ist **38 + 18 = 56**. Der Zähllauf, der die
56 liefert, ist der gleiche, der die Parität prüft: Backend-Set und Frontend-Set stehen heute
auf je **38** und sind identisch, gehalten von
[`scan-surface.test.ts:51-60`](../backend/tests/scan-surface.test.ts#L51).

**Warum der Aufwand 1–1,5 Tag und nicht 0,5 ist:** die Endung selbst ist der trivialste Teil.
Fünf Stellen halten die Zahl fest, nicht eine — das Backend-Set
([`orchestrator.ts:107`](../backend/src/services/analyzer/orchestrator.ts#L107)), das
Frontend-Mirror ([`useLocalAnalysis.ts:36`](../frontend/src/hooks/useLocalAnalysis.ts#L36)),
das Paritätstest ([`scan-surface.test.ts:51-60`](../backend/tests/scan-surface.test.ts#L51)),
die Meldung „was ich lese"
([`orchestrator.ts:274`](../backend/src/services/analyzer/orchestrator.ts#L274), Test :82-88) —
und die zwei öffentlichen Zahlen aus [`README.md:96`](../README.md#L96) (**799** admitted /
**763** analysiert am 2026-12-11; **korrigiert 2026-12-14: 811/774**, gemessen 2026-12-13 nach
der Forge-Integration in `84f40a5`), die
[`claims-counts.test.ts:224-240`](../backend/tests/claims-counts.test.ts#L224) über einen
echten Walk prüft. Jede neue Endung verschiebt beide.

**Und warum eine Endung allein nicht reicht:** [`metrics.ts:80`](../backend/src/services/analyzer/metrics.ts#L80)
lässt eine Datei ohne `langMap`-Eintrag auf `"Other"` fallen, und ob ihre Zeilen als
Quelltext zählen, entscheiden `DATA_LANGUAGES` (:91) und `DATA_LINE_LANGUAGES` (:101).
`.vue` allein in die Allowlist legt also einen Turm vom Typ „Other" an, dessen Zeilen
möglicherweise nicht mitgezählt werden. Jede Stufe-1-Endung braucht deshalb einen
Spracheintrag, nicht nur einen Allowlist-Eintrag.

---

## 5. Kritischer Pfad

Drei Stränge, keiner blockiert einen anderen. S1 und S2 sind kurz und warten auf eine
Entscheidung oder Freigabe; S3 hat keine harte Wartezeit im Repo, sondern braucht Betreiberzeit
für die vier Zeilen, die an externe Menschen oder eine echte GPU gebunden sind.

```
Reichweite:    D1 ──────────────> WP-21                       (erledigt — Commit `e5bfd97`, 2026-12-11)
CI-Ruhe:       Freigabe ──> WP-14 ──> D2 ─────────────────────> (Freigabe, dann 0,25 Tag, dann Entscheidung)
Produktforward: D7 ──> WP-22 ──┐                              (Entscheidung, dann 1–1,5 Tag)
                D4 ──> WP-23 ──┼──> M5                        (0,25 bzw. 1 Tag)
                —  ──> WP-24 ──┘                              (1 Tag, keine Vorbedingung)
                —  ──> WP-25/26/29/30                         (echte GPU, Browser, Fremdrepos, externe Personen)
```

**Reihenfolge, wenn nur eine Entscheidung geht:** D1 ist gefallen (2026-12-11, `e5bfd97` — der
Link steht auf `main`, `homepageUrl` ist live gesetzt, nachgemessen 2026-12-14). Die gehostete
Stadt liefert 8/8 Assets mit 200 (§7). **Nächste** Entscheidung ist D7,
weil sie WP-22 freischaltet und WP-22 der einzige Posten in §4 ist, der ohne externe Personen
oder eine GPU fertig wird. D6 kommt danach: sie öffnet die größte Fläche, ist aber die einzige,
bei der eine Antwort „nein" eine gültige Antwort ist.

---

## 6. Meilensteine

| Meilenstein | Inhalt                          | Erreicht, wenn                                                                                                                                                                        |
| ----------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1          | Testzuverlässigkeit             | **erreicht 2026-12-10** (§2.1): 0 feste Schleifen, 9/9 Dateien erklärt, 180/180 grüne Läufe unter Last.                                                                                  |
| M2          | CI-Ruhe                         | WP-14 erfüllt und D2 entschieden: kein roter `Test`-Lauf in einem offenen PR.                                                                                                            |
| M3          | Öffentlicher Auftritt           | **erreicht 2026-12-11** (§3): der README-Link ist mit `e5bfd97` auf `main`, `homepageUrl` ist gesetzt (nachgemessen 2026-12-14). |
| M4          | Sprach- und Endungsfläche       | **korrigiert 2026-12-11 — stand als „Produktforward (nur nach D4)".** WP-22 und WP-23 erfüllt: beide Endungssets auf **56** und identisch, kein Turm vom Typ `Other`, Issue #8 geschlossen. |
| M5          | Produktforward vollständig      | WP-24, WP-26, WP-27, WP-28 erfüllt **und** für WP-25, WP-29, WP-30 je eine Zahl oder eine benannte Lücke — die drei Zeilen sind an echte GPU, Fremdrepos und externe Personen gebunden. |

M1 und M3 sind erreicht (M3: der Commit `e5bfd97` ist am 2026-12-11 gefallen, nachgemessen
2026-12-14). **M4 war falsch benannt und ist das, was §4.3 beschreibt:** es hängt an D7
für die Endungen und an D4 nur noch für die CMake-Frage, nicht mehr an „D4" als Ganzem. M5 hat
keinen Termin, weil drei seiner sieben Zeilen Betreiberzeit brauchen, die in diesem Repo nicht
herzustellen ist. M2 hängt an WP-14, und WP-14 hängt an einer Freigabe, nicht an Arbeit.

---

## 7. Geprüft und keine Aufgabe

Diese Punkte sind am Stichtag geprüft und brauchen **keine** Zeile in einem Arbeitsstrang.

| Geprüft                          | Messergebnis am 2026-12-10                                                                                                                                                                                                                                                                      |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Straßenblick und Avatar (A7)     | **2026-12-11 geprüft: keine Aufgabe, sondern eine Lane-Entscheidung.** Beide haben bereits eine zuständige Lane — die Kamera- und Silhouette-Seite ist der `skyline-world-engineer`-Pfad, der Bewohner der `skyline-ephe-designer`-Pfad. Der Punkt steht in §4.1 nur der Vollständigkeit halber. |
| Repo-Hygiene                     | `LICENSE` (Apache-2.0, wie der Badge in `README.md:14`), `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, Issue- und PR-Vorlagen, drei Workflows — alle vorhanden und vollständig.                                                                                                            |
| Demo-Ehrlichkeit                 | [`scripts/demo-city.mjs:44`](../scripts/demo-city.mjs) schreibt exakt `mapResultToCityData(getDemoResult())`, nichts wird nachgebaut oder randomisiert; `--check` (:50-60) und `backend/tests/demo-city-baked.test.ts` (:14-15) halten den Stand. `frontend/public/demo/city.json` hat sha256 `916cf5eb…` und ist byte-identisch zum Artefakt. |
| Dependency-Lage                  | Dependabot: **8** Alerts, alle `state=fixed`. `npm audit`: `total=0`. Jeder Lockfile-Stand liegt über der jeweiligen Patch-Version.                                                                                                                                                                 |
| Öffentliche Claims               | `docs/self-scan-findings.ndjson` hat genau **58** Zeilen, so viele das README nennt. Alle **8** Assets der liveen Seite liefern 200.                                                                                                                                                                |
| Hosted-Build                     | PR #10 (`deploy-pages` 4 → 5) ist auf allen Läufen SUCCESS und mergebar — es fehlt nur die Entscheidung D3.                                                                                                                                                                                        |

---

## 8. Zurückgezogene Behauptungen

Drei eigene Befunde dieser Nachprüfung haben sich als haltlos erwiesen. Sie stehen hier, damit
sie nicht als Aufgabe zurückkehren.

| Behauptung                                 | Warum sie fällt                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| „Die Demo untertreibt das Produkt.“        | [`scripts/demo-city.mjs`](../scripts/demo-city.mjs) schreibt per Design exakt die lokalen Bytes von `getDemoResult()`. Es gibt keine zweite, schwächere Demo.                                                                                                                                                                                                                                              |
| „Im Bake sollten die Engines aktiviert werden.“ | Eine statische GitHub-Pages-Seite kann keine `gitleaks`- oder `semgrep`-Binärdateien ausführen. [`README.md:34`](../README.md) veröffentlicht bereits die Wahrheit: „without them the city says which checks did not run“.                                                                                                                                                                                  |
| „Die Dependabot-Entwarnung ist berechtigt.“ | 8/8 Alerts `state=fixed`, `npm audit total=0`. Es gibt keine offene Warnung.                                                                                                                                                                                                                                                                                                                                |

Ergänzend zwei Berichtigungen, die kein zurückgezogener Befund sind, aber eine Umdeutung:

- **PR #9** war als „Action v5 kaputt“ notiert. Richtig ist: der Lauf ist 10 Tage alt und sein
  roter Test enthält die Wartekonstruktion aus S1. Diese Lesart ist in **WP-14** geprüft, nicht
  angenommen. *(Ursprünglich stand hier „WP-12“ — falscher Querverweis: WP-12 maß die sieben
  übrigen Testdateien, nicht den PR. WP-14 ist der Lauf, der die Aussage prüft.)*
- **Zwei eigene Endungsschätzungen fallen hierher, nicht in §4** (Leseregel 4). Die erste Fassung vom
  2026-12-10 nannte **17** fehlende Endungen und eine Zielgröße „38 → ≥ 45"; die Korrektur am
  2026-12-11 nannte 18 Endungen und „38 → ≥ 43". Gemessen ist beides nicht: die Allowlist trägt
  **38** Einträge ([`orchestrator.ts:107`](../backend/src/services/analyzer/orchestrator.ts#L107)),
  die Lücke zerfällt in **18** echte, **8** bewusst-pinisierte und **3** ohne Endung (§4.3), und
  Zielgröße ist **56**, nicht 43 oder 45. Beide Schätzzahlen stehen nur noch hier.
- **D1 und D4 waren als offene Entscheidungen notiert, sind aber im Baum erledigt.** Beide
  Zeilen in §1 tragen die Korrektur mit dem Messdatum, statt stillschweigend umgeschrieben zu
  werden: D1 fehlte nur der Commit, D4 lag vollständig im Arbeitsbaum. Wer das Dokument aus dem
  2026-12-10 kennt, sieht sonst zwei Fragen, die niemand mehr stellt.

---

## 9. Änderungsprotokoll

| Datum      | Änderung                                                                                                                                                                                                                                       |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-10 | Erste Fassung. Alle Zahlen am selben Tag gemessen (Repo, Pages, Dependabot, `npm audit`, Testbaseline, Demo-Digest). Drei eigene Behauptungen zurückgezogen (§8). D1–D5 als Betreiberentscheidungen vorangestellt, weil zwei Stränge daran hängen. |
| 2026-12-10 | **WP-11, WP-12, WP-13 erledigt — M1 erreicht** (§2.1): zwei feste Schleifen durch `advanceUntil` ersetzt, alle neun Dateien mit je einem Satz erklärt, 180/180 Läufe unter Last grün, Biss durch zwei Mutationen nachgewiesen. Zwei eigene Messfehler mitprotokolliert: ein grep über ANSI-gefärbte vitest-Ausgabe (falsches Rot) und ein falscher Querverweis D2→WP-12 statt →WP-14. WP-14 braucht zusätzlich eine Betreiberfreigabe, weil er einen fremden PR ändert. |
| 2026-12-10 | Die **5 000 ms** in WP-13 vom Framework-Default aus der Doku auf einen eigenen Messwert umgestellt: Wegwerf-Test mit sechs Sekunden Schlaf → `Test timed out in 5000ms.`, Exit 1, Datei gelöscht. Damit steht die Zahl, auf der das Argument „`pass=20/20` schließt einen Fall über 10 s aus" ruht, auf einem Lauf statt auf einer Dokuseite. |
| 2026-12-10 | Der README-Absatz „Or just look" (D1/WP-21) hat zwei Zeilen vor die Zitatanker geschoben: `baum-hygiene` (1 Test) und `beleg-07-doc-citations` (2 Tests) wurden rot. **30** README-Zeitanker in **11** Beatei-Dateien um +2 nachgesetzt; die drei Artefaktpfade in diesem Dokument repo-relativ geschrieben, weil der Hygiene-Guard Relativpfade gegen `docs/` auflöst. Der README-Fallzähler stand auf 4 211 (3 136 Frontend), gemessen sind **4 212** (3 137 Frontend, 1 075 Backend) — die Differenz stammt aus `2a470dd`, das einen Fall ergänzt hat; zwei Läufe je 271 Dateien / 3 137 Tests. Alle fünf Tore danach grün: lint 0, type-check 0, beide Suiten, build 0, audit 0 Befunde. |
| 2026-12-11 | **§4 (S3 — Produktforward) ergänzt und die Nummerierung dahinter um eins verschoben** (alt §4–§8 → §5–§9), samt allen Querverweisen im Kopf und in §4, §5 und §8. Der Abschnitt prüft **14** Befundpunkte aus der Produktforward-Nachprüfung; die Matrix in §4.1 sagt für jeden, was mit ihm wird: **3** abgedeckt (B1, C1, C2 — sie stehen schon in §2 und §3), **9** als Arbeitszeile (WP-22 bis WP-30 aus A1–A6, B2, C3, C4), **1** Entscheidung ohne Baupost (B3 → D6) und **1** ohne Aufgabe (A7 → Lane). Zwei eigene Entscheidungen kamen dabei heraus: D6 (die Action steht in Spannung zu `README.md:7`) und D7 (Stufe 2 der Endungen ist pinisiert, [`scan-surface.test.ts:75`](../backend/tests/scan-surface.test.ts#L75)). |
| 2026-12-11 | **Zwei Messfehler korrigiert, beide stehen in §1 als „Korrigiert" statt stillschweigend umgeschrieben** (Leseregel 4): die Endungsschätzung fiel von „17 fehlend / Ziel ≥ 45" auf gemessen **38 + 18 = 56** über drei Stufen (§4.3), und D4 war nicht „offen zu entscheiden", sondern im Arbeitsbaum vollständig erledigt. M4 war als „Produktforward (nur nach D4)" benannt und ist jetzt die Sprach- und Endungsfläche; M5 trägt den Rest von §4. Drei Zeilen in §4 (WP-25, WP-29, WP-30) sind an echte GPU, Fremdrepos und externe Personen gebunden und haben deshalb keinen Termin. **Kein Produkt-File angefasst, keine Suite neu laufen lassen:** die fünf Tore stammen vom 2026-12-10, und seitdem wurde nur dieses Dokument geändert. |
| 2026-12-14 | **Dokument in das Repo geholt (`docs/BACKLOG-2026-12.md`) und gegen `main` (`5e4f426`) gesichtet.** D1/WP-21/M3: der fehlende Commit ist `e5bfd97` (2026-12-11) — `github.io` = **1** Treffer in HEAD, `homepageUrl` = die Pages-URL, Stars/Forks unverändert **10/0**; D2, D3 und D4 frisch geprüft und unverändert (PR #9 `OPEN` mit denselben drei roten Node-Läufen vom 30.11., PR #10 SUCCESS, Issue #8 `OPEN` mit zwei Kommentaren). Die zwei öffentlichen README-Zahlen in WP-22 und §4.3 auf **811/774** nachgesetzt (Forge-Integration, `84f40a5`, gemessen 2026-12-13). Kein Produkt-File angefasst; die Zeilenanker der offenen Items halten am Baum (`Landing.tsx:1179`, `network-policy.ts:13`, `LIMITS.md:47`, `scan-surface.test.ts:75`, `useLocalAnalysis.ts:116`, Allowlist **38/38**). Alle fünf Tore dieses Commits grün: lint 0 Warnings, type-check 0, **102 Dateien / 1 077** backend und **276 Dateien / 3 206** frontend, build 0, audit 0 Befunde; das Orakel `claims-counts` zählt `.md` nicht — die neue Datei verschiebt keinen gepinnten Zähler. |