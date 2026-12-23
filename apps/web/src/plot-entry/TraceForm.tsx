/**
 * Plot entry by tracing on the map (B0.5 T16, R8). Corners are clicked on the map; the first
 * corner or Enter closes, Escape asks and a second Escape starts again (B0.19, D-152 item 3),
 * Backspace removes the last corner. The core turns
 * the clicked places into local metres and closes the outline; the panel says how far one
 * screen pixel reaches on the ground, so the person knows how closely the corners land.
 */
import { useEffect, useState } from "react";
import { useMeasure } from "../state/units.js";
import type { CloseAnswer } from "../state/generated/core-api.js";
import { useUnfinished } from "../shell/unfinished.js";
import { ApplyButton, Note, PlotPreview, Problem } from "./parts.js";
import { CoreError } from "./plot-core.js";
import { usePin, useSite } from "./site.js";
import { closeTrace, EMPTY_TRACE, traceKey, tracePlotCommand, type TraceState } from "./trace.js";

export function TraceForm() {
  const site = useSite();
  const measure = useMeasure();
  const { map, trace, setTrace, setPreview, core } = site;
  const pin = usePin();
  const [pixel, setPixel] = useState<number | null>(null);
  const [closed, setClosed] = useState<CloseAnswer | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // Corners clicked and not applied are unfinished work (B0.19): another tool waits for Apply,
  // and Escape asks before they are dropped. `applied`: the trace the plot was last set from.
  const [applied, setApplied] = useState<TraceState | null>(null);
  const corners = applied === trace ? 0 : trace.places.length;
  useUnfinished(
    "site.trace",
    corners > 0
      ? { count: corners, what: corners === 1 ? "corner" : "corners", finish: "Apply" }
      : null,
    () => {
      setTrace(EMPTY_TRACE);
    },
  );

  // The ground distance of one pixel at the map's centre, measured by the core.
  useEffect(() => {
    if (map === null) return;
    let current = true;
    const measure = () => {
      const [a, b] = map.pixelAcross();
      void core.toLocal({ pin: a, places: [b] }).then(({ points }) => {
        // The two places are one pixel apart east-west on a north-up map: the distance is x.
        if (current) setPixel(Math.abs(points[0]?.[0] ?? NaN));
      });
    };
    measure();
    const stop = map.onMove(measure);
    return () => {
      current = false;
      stop();
    };
  }, [map, core]);

  // Enter, Escape and Backspace while tracing, unless typing in a box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLElement && t.closest("input, textarea, select") !== null) return;
      if (!["Enter", "Escape", "Backspace"].includes(e.key)) return;
      // Escape with corners clicked goes to the shell, which asks first (D-152 item 3).
      if (e.key === "Escape" && corners > 0) return;
      if (e.key === "Enter" && t instanceof HTMLElement && t.closest("button") !== null) return;
      e.preventDefault();
      setTrace(traceKey(trace, e.key));
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [trace, setTrace, corners]);

  // Once closed, the core makes the outline.
  useEffect(() => {
    if (!trace.closed || pin === null) {
      setClosed(null);
      setPreview(null);
      return;
    }
    let current = true;
    closeTrace(core, pin, trace.places).then(
      (c) => {
        if (!current) return;
        setClosed(c);
        setPreview(c.outline);
        setProblem(null);
      },
      (e: unknown) => {
        if (!current) return;
        setProblem(e instanceof CoreError ? e.message : String(e));
      },
    );
    return () => {
      current = false;
    };
  }, [trace, core, pin, setPreview]);

  if (pin === null) {
    return (
      <div className="site-form">
        <Note>Set the site pin first: the traced corners are measured from it.</Note>
      </div>
    );
  }
  return (
    <div className="site-form">
      <Note>
        Click each corner of the plot on the map. Click the first corner, or press Enter, to close.
        Backspace removes the last corner; Escape twice starts again.
      </Note>
      <p className="site-reading" data-trace-count={String(trace.places.length)}>
        {trace.closed ? "Closed" : "Corners"}: {trace.places.length}
      </p>
      {pixel !== null && (
        <p className="site-note" data-ground-pixel={String(pixel)}>
          One screen pixel is {measure.length(pixel)} on the ground here. Zoom in to place corners
          more closely.
        </p>
      )}
      {closed !== null && (
        <PlotPreview
          outline={closed.outline}
          area={closed.area}
          perimeter={closed.perimeter}
          edges={closed.edge_lengths}
          misclosure={closed.misclosure.length}
        />
      )}
      <Problem text={problem} />
      <ApplyButton
        ready={closed !== null}
        onApply={() => {
          if (closed === null) return;
          const sent = trace;
          void site.setPlot(tracePlotCommand(closed)).then((p) => {
            setProblem(p);
            if (p === null) setApplied(sent);
          });
        }}
      />
    </div>
  );
}
