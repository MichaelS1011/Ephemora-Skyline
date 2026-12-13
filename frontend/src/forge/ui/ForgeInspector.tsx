/** What one placed block is: its upstream, its licence and the code that draws it. */
import { useEffect, useState } from "react";
import { catalogById } from "../catalog";
import { adapterSource } from "../adapterSource";
import { useForgeStore } from "../store";
import { useStore } from "../../stores/useStore";
import { forgeText, nodeLabel, portName } from "../i18n";

/** The ten block colors of catalog.ts's PALETTE, which is not exported there. */
const BLOCK_PALETTE = [
  "#7AA2F7",
  "#E0AF68",
  "#9ECE6A",
  "#F7768E",
  "#BB9AF7",
  "#7DCFFF",
  "#89DDFF",
  "#FF9E64",
  "#73DACA",
  "#EFA6A6",
] as const;

export function ForgeInspector() {
  const graph = useForgeStore((state) => state.graph);
  const selectedNodeId = useForgeStore((state) => state.selectedNodeId);
  const selectNode = useForgeStore((state) => state.selectNode);
  const removeNode = useForgeStore((state) => state.removeNode);
  const updateNode = useForgeStore((state) => state.updateNode);
  const lang = useStore((state) => state.prefs.lang);
  const [labelDraft, setLabelDraft] = useState("");

  const node = graph.nodes.find((candidate) => candidate.id === selectedNodeId);
  const nodeId = node?.id ?? null;
  const currentLabel = node?.label ?? "";
  // The draft keeps typing out of the undo history; one blur or Enter commits
  // the whole rename as a single undoable step.
  useEffect(() => {
    if (nodeId) setLabelDraft(currentLabel);
  }, [nodeId, currentLabel]);
  if (!node) return null;
  const entry = catalogById(node.catalogId);
  const code = entry ? adapterSource(entry.renderer) : null;
  const links = graph.edges.filter((edge) => edge.from === node.id || edge.to === node.id).length;

  const commitLabel = () => {
    const next = labelDraft.trim().slice(0, 80);
    if (next && next !== node.label) updateNode(node.id, { label: next });
    setLabelDraft(node.label);
  };
  const cancelLabel = () => setLabelDraft(node.label);

  return (
    <aside
      className="forge-panel forge-inspector"
      data-testid="forge-inspector"
      aria-label={forgeText(lang, "inspector.title")}
    >
      <div className="forge-panel-head">
        <div>
          <span className="forge-panel-kicker">{forgeText(lang, "inspector.kicker")}</span>
          <h2>{nodeLabel(node, lang, entry?.name)}</h2>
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

      <div className="forge-inspector-edit">
        <label className="forge-field">
          {forgeText(lang, "inspector.rename")}
          <input
            value={labelDraft}
            maxLength={80}
            onChange={(event) => setLabelDraft(event.target.value)}
            onBlur={commitLabel}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitLabel();
              if (event.key === "Escape") cancelLabel();
            }}
            data-testid="forge-inspector-label"
          />
        </label>
        <div className="forge-field">
          {forgeText(lang, "inspector.colorHint")}
          <div
            className="forge-inspector-swatches"
            role="group"
            aria-label={forgeText(lang, "inspector.colorHint")}
          >
            {BLOCK_PALETTE.map((color) => (
              <button
                key={color}
                type="button"
                className="forge-inspector-swatch"
                style={{ background: color }}
                aria-pressed={node.color.toLowerCase() === color.toLowerCase()}
                aria-label={color}
                title={color}
                onClick={() => updateNode(node.id, { color })}
                data-testid={`forge-inspector-swatch-${color.slice(1).toLowerCase()}`}
              />
            ))}
          </div>
        </div>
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
