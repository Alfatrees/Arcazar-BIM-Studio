/**
 * Plot entry by sides and angles, or by bearings and distances (B0.5 T14). One row per side,
 * Tab moves along the row and down; the outline is previewed live from the core's traverse;
 * the misclosure is always shown, and the person chooses how to close it.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { SegmentedControl } from "../design/controls.js";
import { planted } from "../panels/PanelBoundary.js";
import { useUnfinished } from "../shell/unfinished.js";
import type { PlotClosing } from "../state/generated/core-api.js";
import { readLength, useMeasure, useUnits } from "../state/units.js";
import { ApplyButton, Note, PlotPreview, Problem, TextBox } from "./parts.js";
import { useSite } from "./site.js";
import {
  ANGLE_NAME,
  misclosureWords,
  previewTyped,
  typedPlotCommand,
  type TypedInput,
  type TypedMethod,
  type TypedPreview,
  type TypedRow,
} from "./typed.js";

const CLOSINGS: { value: PlotClosing; label: string; words: string }[] = [
  {
    value: "none",
    label: "As typed",
    words: "The corners as typed. The outline closes from the last corner to the start.",
  },
  {
    value: "straight_edge",
    label: "Straight edge",
    words: "Adds a short edge from where the last side ends back to the start point.",
  },
  {
    value: "compass",
    label: "Spread the error",
    words:
      "Moves each corner a little, in proportion to the length along the sides, so the outline closes (the compass rule).",
  },
];

const EMPTY_ROW: TypedRow = { length: "", angle: "" };

/** How many values are typed in the form: each length, angle and bearing not left empty. */
function typedCount(input: TypedInput): number {
  const cells = [input.firstBearing, ...input.rows.flatMap((r) => [r.length, r.angle])];
  return cells.filter((v) => v.trim() !== "").length;
}

export function TypedForm({ method }: { method: TypedMethod }) {
  const site = useSite();
  const measure = useMeasure();
  const units = useUnits();
  // In a project in feet a length is read by the core, as 12' 6".
  const feet = useMemo(() => (units?.system === "imperial" ? readLength(units) : null), [units]);
  const empty = (): TypedInput => ({
    method,
    start: ["0", "0"],
    firstBearing: "",
    rows: [EMPTY_ROW, EMPTY_ROW, EMPTY_ROW, EMPTY_ROW],
  });
  const [input, setInput] = useState<TypedInput>(empty);
  // Values typed and not applied are unfinished work (B0.19 R9): another tool waits for Apply,
  // and Escape asks before they are dropped. `applied`: the input the plot was last set from.
  const [applied, setApplied] = useState<TypedInput | null>(null);
  if (planted("web.plot.form") && typedCount(input) > 0)
    throw new Error("A fault planted by a test.");
  const typed = applied === input ? 0 : typedCount(input);
  useUnfinished(
    "site.typed",
    typed > 0
      ? { count: typed, what: typed === 1 ? "typed value" : "typed values", finish: "Apply" }
      : null,
    () => {
      setInput(empty());
    },
  );
  const [closing, setClosing] = useState<PlotClosing>("none");
  const [result, setResult] = useState<TypedPreview | { problem: string } | null>(null);
  const [applyProblem, setApplyProblem] = useState<string | null>(null);
  const asked = useRef(0);
  const { setPreview } = site;

  useEffect(() => {
    const n = ++asked.current;
    void previewTyped(site.core, input, closing, feet).then((r) => {
      if (n !== asked.current) return;
      setResult(r);
      setPreview("problem" in r ? null : r.closed.outline);
    });
  }, [site.core, input, closing, feet, setPreview]);

  const setRow = (i: number, change: Partial<TypedRow>) => {
    setInput((s) => ({ ...s, rows: s.rows.map((r, j) => (j === i ? { ...r, ...change } : r)) }));
  };
  const angle = ANGLE_NAME[method];
  const unready = result === null || "problem" in result;
  return (
    <div className="site-form">
      <Note>
        {method === "sides_angles"
          ? "Type each side's length and the interior angle at its end, going round the plot counter-clockwise."
          : "Type each side's bearing, clockwise from north, and its length, going round the plot."}
      </Note>
      <div className="site-pair">
        <TextBox
          label="Start, east"
          value={input.start[0]}
          unit={feet === null ? "m" : undefined}
          onChange={(t) => {
            setInput((s) => ({ ...s, start: [t, s.start[1]] }));
          }}
        />
        <TextBox
          label="north"
          value={input.start[1]}
          unit={feet === null ? "m" : undefined}
          onChange={(t) => {
            setInput((s) => ({ ...s, start: [s.start[0], t] }));
          }}
        />
      </div>
      {method === "sides_angles" && (
        <TextBox
          label="Bearing of the first side"
          value={input.firstBearing}
          unit="°"
          wide
          onChange={(t) => {
            setInput((s) => ({ ...s, firstBearing: t }));
          }}
        />
      )}
      <table className="side-table">
        <thead>
          <tr>
            <th scope="col">Side</th>
            <th scope="col">{feet === null ? "Length, m" : "Length, ft and in"}</th>
            <th scope="col">{method === "sides_angles" ? "Angle at its end, °" : "Bearing, °"}</th>
          </tr>
        </thead>
        <tbody>
          {input.rows.map((row, i) => (
            <tr key={i} data-side-row>
              <th scope="row">{i + 1}</th>
              <td>
                <input
                  className="site-input"
                  aria-label={`Side ${String(i + 1)} length`}
                  inputMode="decimal"
                  value={row.length}
                  onChange={(e) => {
                    setRow(i, { length: e.currentTarget.value });
                  }}
                />
              </td>
              <td>
                <input
                  className="site-input"
                  aria-label={`Side ${String(i + 1)} ${angle}`}
                  inputMode="decimal"
                  value={row.angle}
                  onChange={(e) => {
                    setRow(i, { angle: e.currentTarget.value });
                  }}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="site-actions">
        <button
          type="button"
          className="button tone-quiet"
          onClick={() => {
            setInput((s) => ({ ...s, rows: [...s.rows, EMPTY_ROW] }));
          }}
        >
          Add a side
        </button>
        <button
          type="button"
          className="button tone-quiet"
          aria-disabled={input.rows.length <= 3}
          onClick={() => {
            setInput((s) => (s.rows.length <= 3 ? s : { ...s, rows: s.rows.slice(0, -1) }));
          }}
        >
          Remove the last side
        </button>
      </div>
      {result !== null && "problem" in result && <Note>{result.problem}</Note>}
      {result !== null && !("problem" in result) && (
        <PlotPreview
          outline={result.closed.outline}
          area={result.closed.area}
          perimeter={result.closed.perimeter}
          edges={result.closed.edge_lengths}
          misclosure={result.traverse.misclosure.length}
        >
          <p className="site-misclosure">{misclosureWords(result.traverse, measure.length)}</p>
          <SegmentedControl
            label="How to close the plot"
            value={closing}
            segments={CLOSINGS}
            onChange={setClosing}
          />
          <Note>{CLOSINGS.find((c) => c.value === closing)?.words}</Note>
        </PlotPreview>
      )}
      <Problem text={applyProblem} />
      <ApplyButton
        ready={!unready}
        onApply={() => {
          if (unready) return;
          const sent = input;
          void site.setPlot(typedPlotCommand(method, result, closing)).then((problem) => {
            setApplyProblem(problem);
            if (problem === null) setApplied(sent);
          });
        }}
      />
    </div>
  );
}
