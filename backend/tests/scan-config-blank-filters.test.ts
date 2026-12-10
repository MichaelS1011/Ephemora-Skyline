import { describe, it, expect } from "vitest";
import { RegexAdapter } from "../src/services/security/adapters/regex-adapter.js";
import { SecurityScanner } from "../src/services/security/scanner.js";
import { resolveConfig } from "../src/services/security/scan-config.js";
import { isExcludedPath } from "../src/services/analyzer/orchestrator.js";
import { enginesFor } from "./helpers/scanners.js";
import type { ResolvedScanConfig } from "../src/services/security/scan-config.js";

/**
 * A blank entry in a filter list must never be honoured.
 *
 * The rule is written down twice already and enforced once. `isExcludedPath()`
 * (orchestrator.ts) ignores empty needles because `path.includes("")` is true for
 * every file — "an accidental blank entry would silently empty the city" — and the
 * UI's `normalizeExcludes()` drops them for the same reason. An empty field is the
 * absence of a filter, which is also why `"".split(",")` answers `[""]`. The config
 * boundary itself was the missing guard: `strArray()` filtered non-strings and kept
 * `""`, and the security filter then honoured it.
 *
 * The difference is what the reader sees. `excludePaths: ["", "vendor/"]` and
 * `enabledFindingTypes: [""]` both pass validation with no error, the files are
 * still analyzed (so the city renders, the metrics fill, the churn bars draw),
 * and every security finding in the folder is dropped — a folder with a
 * credential on line 1 answers "0 findings". A cleanliness claim the user cannot
 * see was made by a character they did not mean to type.
 *
 * Every case below calls the shipped filter through the real `SecurityScanner`
 * with the shipped `RegexAdapter`, so it judges the boundary and its consumer,
 * not a re-built guard. No engine is reached: the engines are injected as absent.
 */

const SECRET_FILE = "src/checkout.js";
/** Fires the shipped credential rule: a credential-shaped name and a shaped value. */
const SECRET_CONTENT = 'const API_TOKEN = "ghp_ABCDEFGHIJKLMNOPQRSTUVWXyz0123";\n';

/** The real facade, the real regex catalogue, no engine process. */
function realScanner(config: ResolvedScanConfig): SecurityScanner {
  return new SecurityScanner(
    [new RegexAdapter()],
    config,
    enginesFor({
      gitleaks: null,
      semgrep: null,
      dependency: null,
      osv: null,
      ruff: null,
    }),
  );
}

const securityTypes = async (
  scanner: SecurityScanner,
  path = SECRET_FILE,
  content = SECRET_CONTENT,
) => (await scanner.scanFile(path, content)).map((i) => i.type);

describe("a blank filter entry is ignored, never honoured", () => {
  it("control: unfiltered, this very file and content do produce the finding", async () => {
    // Without this the cases below could pass on a fixture that finds nothing.
    const findings = await securityTypes(realScanner(resolveConfig({ profile: "custom" }).config));
    expect(findings).toContain("HARDCODED_SECRET");
  });

  it("the analyzer's own rule stands: a blank needle excludes nothing", () => {
    expect(isExcludedPath("src/a.js", ["", "vendor/"])).toBe(false);
  });

  it("a blank excludePath does not silence the security scan", async () => {
    const { config, errors } = resolveConfig({
      profile: "custom",
      excludePaths: ["", "vendor/"],
    });
    expect(errors).toEqual([]); // the OTHER entries are valid; only the blank is the problem
    const findings = await securityTypes(realScanner(config));
    expect(findings).toContain("HARDCODED_SECRET");
  });

  it("the consumer ignores a blank needle even when a config is built by hand", async () => {
    const base = resolveConfig({ profile: "custom" }).config;
    const findings = await securityTypes(realScanner({ ...base, excludePaths: ["", "vendor/"] }));
    expect(findings).toContain("HARDCODED_SECRET");
  });

  it("a blank needle still excludes the folder it names", async () => {
    const base = resolveConfig({ profile: "custom" }).config;
    const scanner = realScanner({ ...base, excludePaths: ["", "src/"] });
    expect(await securityTypes(scanner)).toEqual([]);
  });

  it("an allow-list of nothing but a blank entry means no filter, not no findings", async () => {
    const { config, errors } = resolveConfig({
      profile: "custom",
      enabledFindingTypes: [""],
    });
    expect(errors).toEqual([]);
    expect(config.enabledFindingTypes).toEqual([]);
    const findings = await securityTypes(realScanner(config));
    expect(findings).toContain("HARDCODED_SECRET");
  });

  it("a blank entry does not remove the entries typed beside it", () => {
    const { config } = resolveConfig({
      profile: "custom",
      enabledFindingTypes: ["", " SQL_INJECTION ", ""],
      excludePaths: ["", "vendor/", "  "],
    });
    expect(config.enabledFindingTypes).toEqual(["SQL_INJECTION"]);
    expect(config.excludePaths).toEqual(["vendor/"]);
  });

  it("a whitespace-only excludePath is not an exclude rule", () => {
    const { config } = resolveConfig({ profile: "custom", excludePaths: ["  "] });
    expect(config.excludePaths).toEqual([]);
  });

  it("a blank entry does not cost a profile its own denylist", () => {
    // The preset only merges when the user's list is EMPTY, so a list that holds
    // nothing but a blank silently replaces `quick`'s denylist with itself.
    expect(resolveConfig({ profile: "quick", disabledFindingTypes: [""] }).config).toEqual(
      resolveConfig({ profile: "quick" }).config,
    );
  });
});
