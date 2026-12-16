/** The four steps, once, for a reader who has not placed a block yet. */
import { FORGE_CATALOG } from "../catalog";
import { useStore } from "../../stores/useStore";
import { forgeCount, forgeText } from "../i18n";

const STEPS = ["place", "connect", "test", "export"] as const;

export function ForgeGuide({ onClose }: { onClose: () => void }) {
  const lang = useStore((state) => state.prefs.lang);
  const native = FORGE_CATALOG.filter((entry) => entry.implementation === "native").length;

  return (
    <section className="forge-guide" aria-labelledby="forge-guide-title" data-testid="forge-guide">
      <div className="forge-guide-head">
        <div>
          <span className="forge-panel-kicker">{forgeText(lang, "guide.kicker")}</span>
          <h2 id="forge-guide-title">{forgeText(lang, "guide.title")}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={forgeText(lang, "common.close")}
          data-testid="forge-guide-close"
        >
          ×
        </button>
      </div>
      <p>{forgeText(lang, "guide.body")}</p>
      <ol className="forge-guide-steps">
        {STEPS.map((step, index) => (
          <li key={step}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <strong>{forgeText(lang, `steps.${step}`)}</strong>
            <small>{forgeText(lang, `steps.${step}Hint`)}</small>
          </li>
        ))}
      </ol>
      <ul className="forge-guide-keys">
        <li>{forgeText(lang, "guide.move")}</li>
        <li>
          {forgeText(lang, "guide.blocks", {
            count: forgeCount(lang, FORGE_CATALOG.length),
            native: forgeCount(lang, native),
          })}
        </li>
        <li>{forgeText(lang, "guide.preview")}</li>
        <li>{forgeText(lang, "guide.inspector")}</li>
      </ul>
      <button
        type="button"
        className="forge-guide-done"
        onClick={onClose}
        data-testid="forge-guide-done"
      >
        {forgeText(lang, "guide.close")}
      </button>
    </section>
  );
}
