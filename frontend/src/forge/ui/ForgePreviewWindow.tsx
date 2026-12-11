/** The build, running over the world while the reader keeps placing blocks. */
import { ForgeRuntime } from "../runtime";
import { useForgeStore } from "../store";
import { useStore } from "../../stores/useStore";
import { forgeText } from "../i18n";

export function ForgePreviewWindow() {
  const graph = useForgeStore((state) => state.graph);
  const project = useForgeStore((state) => state.project);
  const previewOpen = useForgeStore((state) => state.previewOpen);
  const phase = useForgeStore((state) => state.phase);
  const setPreviewOpen = useForgeStore((state) => state.setPreviewOpen);
  const lang = useStore((state) => state.prefs.lang);

  if (!previewOpen || phase === "test" || graph.nodes.length === 0) return null;

  return (
    <section className="forge-preview-window" aria-label={forgeText(lang, "preview.kicker")}>
      <div className="forge-preview-head">
        <div>
          <span className="forge-panel-kicker">{forgeText(lang, "preview.kicker")}</span>
          <strong>{project.name || forgeText(lang, "common.unnamed")}</strong>
        </div>
        <button
          type="button"
          onClick={() => setPreviewOpen(false)}
          aria-label={forgeText(lang, "preview.close")}
          data-testid="forge-preview-close"
        >
          ×
        </button>
      </div>
      <div className="forge-preview-body" data-testid="forge-world-preview">
        <ForgeRuntime graph={graph} project={project} lang={lang} />
      </div>
      <p className="forge-preview-foot">{forgeText(lang, "preview.hint")}</p>
    </section>
  );
}
