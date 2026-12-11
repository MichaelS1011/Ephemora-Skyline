/** What one placed block is: its upstream, its licence and the code that draws it. */
import { catalogById } from "../catalog";
import { adapterSource } from "../adapterSource";
import { useForgeStore } from "../store";
import { useStore } from "../../stores/useStore";
import { forgeText, nodeLabel, portName } from "../i18n";

export function ForgeInspector() {
  const graph = useForgeStore((state) => state.graph);
  const selectedNodeId = useForgeStore((state) => state.selectedNodeId);
  const selectNode = useForgeStore((state) => state.selectNode);
  const removeNode = useForgeStore((state) => state.removeNode);
  const lang = useStore((state) => state.prefs.lang);

  const node = graph.nodes.find((candidate) => candidate.id === selectedNodeId);
  if (!node) return null;
  const entry = catalogById(node.catalogId);
  const code = entry ? adapterSource(entry.renderer) : null;
  const links = graph.edges.filter((edge) => edge.from === node.id || edge.to === node.id).length;

  return (
    <aside
      className="forge-panel forge-inspector"
      data-testid="forge-inspector"
      aria-label={forgeText(lang, "inspector.title")}
    >
      <div className="forge-panel-head">
        <div>
          <span className="forge-panel-kicker">{forgeText(lang, "inspector.kicker")}</span>
          <h2>{entry?.name[lang] ?? nodeLabel(node, lang)}</h2>
        </div>
        <button
          type="button"
          onClick={() => selectNode(null)}
          aria-label={forgeText(lang, "common.close")}
          data-testid="forge-inspector-close"
        >
          ×
        </button>
      </div>

      <dl className="forge-inspector-facts">
        <div>
          <dt>{forgeText(lang, "inspector.type")}</dt>
          <dd>{node.id}</dd>
        </div>
        {entry && (
          <>
            <div>
              <dt>{forgeText(lang, "inspector.renderer")}</dt>
              <dd>
                {entry.implementation === "native"
                  ? forgeText(lang, "inventory.native")
                  : forgeText(lang, "inventory.adapter", { renderer: entry.renderer })}{" "}
                · {entry.renderer}
              </dd>
            </div>
            <div>
              <dt>{forgeText(lang, "inspector.version")}</dt>
              <dd>{entry.version}</dd>
            </div>
            <div>
              <dt>{forgeText(lang, "inspector.license")}</dt>
              <dd>{entry.license}</dd>
            </div>
            <div>
              <dt>{forgeText(lang, "inspector.upstream")}</dt>
              <dd>{entry.source}</dd>
            </div>
            <div>
              <dt>{forgeText(lang, "inspector.ports")}</dt>
              <dd>
                {entry.ports.length === 0
                  ? forgeText(lang, "inspector.noPorts")
                  : entry.ports
                      .map(
                        (port) =>
                          `${port.direction === "out" ? "→" : "←"} ${portName(lang, port.id)}${
                            port.required ? " *" : ""
                          }`,
                      )
                      .join(" · ")}
              </dd>
            </div>
            <div>
              <dt>{forgeText(lang, "connect.title")}</dt>
              <dd>{links}</dd>
            </div>
          </>
        )}
      </dl>

      <p className="forge-inspector-description">{entry?.description[lang] ?? node.label}</p>

      <div className="forge-inspector-code">
        <span className="forge-panel-kicker">{forgeText(lang, "inspector.code")}</span>
        {code ? (
          <>
            <pre data-testid="forge-inspector-code">{code}</pre>
            <small>{forgeText(lang, "inspector.codeNote")}</small>
          </>
        ) : (
          <small data-testid="forge-inspector-code-missing">
            {forgeText(lang, "inspector.codeMissing")}
          </small>
        )}
      </div>

      <div className="forge-inventory-foot">
        <button
          type="button"
          onClick={() => removeNode(node.id)}
          data-testid="forge-inspector-remove"
        >
          {forgeText(lang, "inspector.remove")}
        </button>
      </div>
    </aside>
  );
}
