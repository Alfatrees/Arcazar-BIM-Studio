/**
 * Plot entry from a DXF drawing (B0.5 T15, R7). The core lists the drawing's closed outlines
 * with their layers and areas; the person picks one, confirms or sets the units (asked when the
 * drawing has none, never guessed), and may turn it. It is placed at the site pin. Text in the
 * drawing is never shown or acted on: only layer names, as data.
 *
 * The Concept tab's Import a DXF drawing uses the same form (`as="shape"`): the chosen outline
 * becomes a free shape of one 3 m floor, placed the same way, and is selected (B0.5 T24).
 *
 * B0.18 (R24, R25): a plot drawn at the wrong scale is scaled by one dimension the person knows:
 * an edge picked from the edge list and its true length typed in the project's length unit. The
 * core reads the length and scales the outline. When a plot is already set, Apply first asks
 * before replacing it; Keep stores nothing.
 */
import { useEffect, useRef, useState } from "react";
import { formatArea } from "../format.js";
import type { DxfAnswer, SetPlot, SourceUnits } from "../state/generated/core-api.js";
import { parseQuantity, useUnits, type ProjectUnits } from "../state/units.js";
import { CoreRefusal } from "../state/worker/client.js";
import { dxfPlotCommand, edgeLabel, readDrawing, UNIT_NAMES, type DrawingRead } from "./dxf.js";
import { CoreError } from "./plot-core.js";
import { ApplyButton, Note, PlotPreview, Problem, TextBox } from "./parts.js";
import { newId } from "../concept-canvas/tools.js";
import { shellStore } from "../shell/useShell.js";
import { useSite } from "./site.js";
import { hasStoredPlot } from "./site-read.js";

const UNITS = Object.keys(UNIT_NAMES) as SourceUnits[];

/** A new free shape's floor height, as the Free shape tool gives one, metres. */
const SHAPE_FLOOR_HEIGHT = 3;

/** A known length typed in the project's unit, in metres as the core reads it; the core's words
 * when it cannot read it; null when nothing is typed. */
function knownLength(text: string, units: ProjectUnits | null): number | string | null {
  if (text.trim() === "") return null;
  if (units === null) return "The project's units have not arrived yet; try again in a moment.";
  try {
    return parseQuantity(text, "length", units);
  } catch (e) {
    if (e instanceof CoreRefusal) return e.message;
    throw e;
  }
}

/** The rotation typed, in degrees; the words to show when it is not a number. */
function rotationDegrees(text: string): number | string {
  const degrees = Number(text.trim());
  return text.trim() === "" || !Number.isFinite(degrees)
    ? "Type the rotation in degrees."
    : degrees;
}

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
  const projectUnits = useUnits();
  // Known dimension (R24): the edge picked, the length typed, and the length as last committed.
  const [knownEdge, setKnownEdge] = useState(0);
  const [knownText, setKnownText] = useState("");
  const [known, setKnown] = useState<number | null>(null);
  const [scaled, setScaled] = useState<DxfAnswer | null>(null);
  // R25: the plot waiting for Replace or Keep.
  const [pending, setPending] = useState<SetPlot | null>(null);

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
  const drawn = chosen === null ? undefined : outlines?.outlines[chosen];

  /** The drawing read again with the known edge at `length` metres: the core scales it. */
  const readScaled = async (length: number): Promise<DxfAnswer | string> => {
    if (file === null || chosen === null) return "Choose an outline first.";
    try {
      return await site.core.readDxf(file.bytes, {
        units,
        rotation_deg: rotation,
        known: { outline: chosen, edge: knownEdge, length },
      });
    } catch (e) {
      if (e instanceof CoreError) return e.message;
      throw e;
    }
  };

  useEffect(() => {
    setScaled(null);
    if (known === null || drawn === undefined) return;
    let live = true;
    void readScaled(known).then((a) => {
      if (!live) return;
      if (typeof a === "string") setProblem(a);
      else {
        setProblem(null);
        setScaled(a);
      }
    });
    return () => {
      live = false;
    };
    // `drawn` changes with the file, its units, the rotation and the outline chosen, which
    // `readScaled` reads.
  }, [known, knownEdge, drawn]);

  const outline = (chosen === null ? undefined : scaled?.outlines[chosen]) ?? drawn;

  // A question open about a plot worked out before any of these changed would store the old
  // one: it closes, and Apply asks again with what is shown now.
  useEffect(() => {
    setPending(null);
  }, [file, units, rotation, rotationText, chosen, knownEdge, knownText]);
  useEffect(() => {
    setPreview(outline?.outline ?? null);
  }, [outline, setPreview]);

  const commitKnown = () => {
    const length = knownLength(knownText, projectUnits);
    // An emptied box: the drawing's own size again, and no refusal of what was typed before.
    if (length === null) {
      setProblem(null);
      setKnown(null);
      return;
    }
    // The same length again (Enter, then leaving the box) changes nothing, and the message of
    // the core about it stays.
    if (length === known) return;
    if (typeof length === "string") {
      setProblem(length);
      setKnown(null);
      return;
    }
    setProblem(null);
    setKnown(length);
  };

  /** The plot as it is to be stored: the drawing read again by the core with the rotation and the
   * known length the boxes show now, so a value typed and not yet read in (Apply clicked straight
   * from the box) is never left out (B0.18 T22). */
  const plotToStore = async (): Promise<SetPlot | string | null> => {
    if (file === null || chosen === null) return null;
    const degrees = rotationDegrees(rotationText);
    if (typeof degrees === "string") return degrees;
    const length = knownLength(knownText, projectUnits);
    if (typeof length === "string") return length;
    let answer: DxfAnswer;
    try {
      answer = await site.core.readDxf(file.bytes, {
        units,
        rotation_deg: degrees,
        ...(length === null ? {} : { known: { outline: chosen, edge: knownEdge, length } }),
      });
    } catch (e) {
      if (e instanceof CoreError) return e.message;
      throw e;
    }
    const o = answer.outlines[chosen];
    return o === undefined ? null : dxfPlotCommand(o, answer);
  };

  const storePlot = (plot: SetPlot) => {
    setPending(null);
    void site.setPlot(plot).then(setProblem);
  };

  const commitRotation = () => {
    const degrees = rotationDegrees(rotationText);
    if (typeof degrees === "string") {
      setProblem(degrees);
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
              setKnownEdge(0);
              // A length typed for an edge of the old drawing means nothing for the new one's
              // edges: the box empties with it, so box, preview and Apply agree (B0.18 T22).
              setKnownText("");
              setKnown(null);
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
      {as === "plot" && drawn !== undefined && (
        <fieldset className="site-known">
          <legend className="site-field-label">Known dimension</legend>
          <label className="site-field is-wide">
            <span className="site-field-label">Known edge</span>
            <select
              className="site-input site-select"
              value={knownEdge}
              onChange={(e) => {
                setKnownEdge(Number(e.currentTarget.value));
              }}
            >
              {drawn.edge_lengths.map((length, i) => (
                <option key={i} value={i}>
                  {projectUnits !== null
                    ? edgeLabel(i, length, projectUnits)
                    : `Edge ${String(i + 1)}`}
                </option>
              ))}
            </select>
          </label>
          <TextBox
            label="Known length"
            value={knownText}
            unit={
              projectUnits === null || projectUnits.length === "ft_in"
                ? undefined
                : projectUnits.length
            }
            onChange={setKnownText}
            onCommit={commitKnown}
            wide
          />
          <Note>
            The edge&apos;s true length, in the project&apos;s unit. The plot is scaled about its
            first corner so that edge has that length. Leave it empty to keep the drawing&apos;s own
            size.
          </Note>
        </fieldset>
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
      {pending !== null && (
        <div className="site-question" role="alertdialog" aria-label="Replace the plot?">
          <p>This replaces the plot already set. Replace it?</p>
          <div className="site-actions">
            <button
              type="button"
              className="button tone-accent"
              onClick={() => {
                storePlot(pending);
              }}
            >
              Replace
            </button>
            <button
              type="button"
              className="button tone-chip"
              autoFocus
              onClick={() => {
                setPending(null);
              }}
            >
              Keep
            </button>
          </div>
        </div>
      )}
      <ApplyButton
        ready={outline !== undefined && outlines !== null}
        onApply={() => {
          if (outline === undefined || outlines === null) return;
          if (as === "plot") {
            void plotToStore().then((plot) => {
              if (plot === null) return;
              if (typeof plot === "string") {
                setProblem(plot);
                return;
              }
              void hasStoredPlot(site.core).then(
                (stored) => {
                  setProblem(null);
                  if (stored) setPending(plot);
                  else storePlot(plot);
                },
                (e: unknown) => {
                  if (!(e instanceof CoreError)) throw e;
                  setProblem(e.message);
                },
              );
            });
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
