/**
 * Plot entry from a DXF drawing (B0.5 T15, R7). The core lists the drawing's closed outlines
 * with their layers and areas; the person picks one, confirms or sets the units (asked when the
 * drawing has none, never guessed), and may turn it. It is placed at the site pin. Text in the
 * drawing is never shown or acted on: only layer names, as data.
 *
 * The Concept tab's Import a DXF drawing uses the same form (`as="shape"`): the chosen outline
 * becomes a free shape of one 3 m floor, placed the same way, and is selected (B0.5 T24).
 */
import { useEffect, useRef, useState } from "react";
import { formatArea } from "../format.js";
import type { SourceUnits } from "../state/generated/core-api.js";
import { dxfPlotCommand, readDrawing, UNIT_NAMES, type DrawingRead } from "./dxf.js";
import { CoreError } from "./plot-core.js";
import { ApplyButton, Note, PlotPreview, Problem, TextBox } from "./parts.js";
import { newId } from "../concept-canvas/tools.js";
import { shellStore } from "../shell/useShell.js";
import { useSite } from "./site.js";

const UNITS = Object.keys(UNIT_NAMES) as SourceUnits[];

/** A new free shape's floor height, as the Free shape tool gives one, metres. */
const SHAPE_FLOOR_HEIGHT = 3;

export function DxfForm({ as = "plot" }: { as?: "plot" | "shape" }) {
  const site = useSite();
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [units, setUnits] = useState<SourceUnits | null>(null);
  const [rotationText, setRotationText] = useState("0");
  const [rotation, setRotation] = useState(0);
  const [read, setRead] = useState<DrawingRead | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const asked = useRef(0);
  const { setPreview } = site;

  useEffect(() => {
    if (file === null) return;
    const n = ++asked.current;
    void readDrawing(site.core, file.bytes, units, rotation).then((r) => {
      if (n !== asked.current) return;
      setRead(r);
      if (r.kind === "outlines" && r.answer.outlines.length === 1) setChosen(0);
    });
  }, [site.core, file, units, rotation]);

  const outlines = read?.kind === "outlines" ? read.answer : null;
  const outline = chosen === null ? undefined : outlines?.outlines[chosen];
  useEffect(() => {
    setPreview(outline?.outline ?? null);
  }, [outline, setPreview]);

  const commitRotation = () => {
    const degrees = Number(rotationText.trim());
    if (rotationText.trim() === "" || !Number.isFinite(degrees)) {
      setProblem("Type the rotation in degrees.");
      return;
    }
    setProblem(null);
    setRotation(degrees);
  };

  const unitsShown = read?.kind === "needs-units" ? "" : (outlines?.units ?? units ?? "");
  return (
    <div className="site-form">
      <label className="button tone-chip file-button">
        {file === null ? "Choose a DXF file" : "Choose another file"}
        <input
          type="file"
          accept=".dxf"
          aria-label="DXF file"
          className="file-input"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            if (f === undefined) return;
            void f.arrayBuffer().then((buffer) => {
              setUnits(null);
              setChosen(null);
              setRead(null);
              setFile({ name: f.name, bytes: new Uint8Array(buffer) });
            });
          }}
        />
      </label>
      {file === null && (
        <Note>
          {as === "plot"
            ? "A plain-text DXF drawing with the plot as a closed polyline. It is placed at the site pin."
            : "A plain-text DXF drawing with a closed polyline. It becomes a free shape, placed at the site pin."}
        </Note>
      )}
      {file !== null && <Note>{file.name}</Note>}

      {read?.kind === "unreadable" && <Problem text={read.message} />}
      {read?.kind === "needs-units" && (
        <p className="site-misclosure">
          This drawing does not say what unit it is in. Choose its unit; nothing is guessed.
        </p>
      )}
      {(read?.kind === "needs-units" || outlines !== null) && (
        <label className="site-field is-wide">
          <span className="site-field-label">Units of the drawing</span>
          <select
            className="site-input site-select"
            value={unitsShown}
            onChange={(e) => {
              setChosen(null);
              setUnits(e.currentTarget.value as SourceUnits);
            }}
          >
            {unitsShown === "" && <option value="">Choose a unit</option>}
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {UNIT_NAMES[u]}
              </option>
            ))}
          </select>
        </label>
      )}
      {outlines !== null && (
        <>
          <Note>
            Units: {UNIT_NAMES[outlines.units]},{" "}
            {units === null ? "from the drawing" : "as you chose"}
          </Note>
          <div className="outline-list" role="radiogroup" aria-label="Outlines in the drawing">
            {outlines.outlines.map((o, i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={chosen === i}
                className="outline-choice"
                onClick={() => {
                  setChosen(i);
                }}
              >
                <span className="outline-layer">{o.layer}</span>
                <span>{formatArea(o.area)}</span>
                {o.has_arcs && <span className="site-note">with arcs</span>}
              </button>
            ))}
          </div>
          {outlines.outlines.length === 0 && <Note>The drawing has no closed outline to use.</Note>}
          {outlines.skipped.length > 0 && (
            <Note>
              Left out: {outlines.skipped.map((s) => `${s.layer} (${s.reason})`).join("; ")}.
            </Note>
          )}
          <TextBox
            label="Rotation"
            value={rotationText}
            unit="°"
            onChange={setRotationText}
            onCommit={commitRotation}
          />
          <Note>Turned about the pin, counter-clockwise. 0 keeps the drawing&apos;s north up.</Note>
        </>
      )}
      {outline !== undefined && (
        <PlotPreview
          outline={outline.outline}
          area={outline.area}
          perimeter={outline.perimeter}
          edges={outline.edge_lengths}
          misclosure={0}
        />
      )}
      <Problem text={problem} />
      <ApplyButton
        ready={outline !== undefined && outlines !== null}
        onApply={() => {
          if (outline === undefined || outlines === null) return;
          if (as === "plot") {
            void site.setPlot(dxfPlotCommand(outline, outlines)).then(setProblem);
            return;
          }
          const id = newId();
          site.core
            .apply("sketch.add", {
              id,
              parent: "site",
              label: outline.layer,
              shape: { free: { outline: outline.outline, floor_height: SHAPE_FLOOR_HEIGHT } },
            })
            .then(() => {
              setProblem(null);
              shellStore.getState().select(id);
            })
            .catch((e: unknown) => {
              if (!(e instanceof CoreError)) throw e;
              setProblem(e.message);
            });
        }}
      />
    </div>
  );
}
