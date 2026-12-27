/**
 * Plot entry by tracing on the map (B0.5 T16, R8). Corners are clicked on the map; the first
 * corner or Enter closes, Escape asks and a second Escape starts again (B0.19, D-152 item 3),
 * Backspace removes the last corner. The core turns
 * the clicked places into local metres and closes the outline; the panel says how far one
 * screen pixel reaches on the ground, so the person knows how closely the corners land.
 *
 * Every corner can be dragged, added and removed, before Apply and on the plot the project holds
 * (B0.27 R21). Without a site pin the first corner sets it.
 */
import { useEffect, useRef, useState } from "react";
import { useMeasure } from "../state/units.js";
import type { CloseAnswer, Place } from "../state/generated/core-api.js";
import { useUnfinished } from "../shell/unfinished.js";
import { Button } from "../design/controls.js";
import { ApplyButton, Note, PlotPreview, Problem } from "./parts.js";
import { useCorrectPlot } from "./correct.js";
import { CoreError } from "./plot-core.js";
import { TRACE_ZOOM, usePin, useSite } from "./site.js";
import {
  closeTrace,
  dropCorner,
  EMPTY_TRACE,
  stillHeld,
  traceFirstCorner,
  traceKey,
  tracePlotCommand,
} from "./trace.js";

export function TraceForm() {
  const site = useSite();
  const measure = useMeasure();
  const { map, trace, setTrace, setPreview, core } = site;
  const pin = usePin();
  const from = pin ?? trace.places[0] ?? null;
  const [pixel, setPixel] = useState<number | null>(null);
  const [made, setMade] = useState<{ of: Place[]; answer: CloseAnswer } | null>(null);
  const closed = made?.answer ?? null;
  const ready = made !== null && trace.untouched !== true;
  const [problem, setProblem] = useState<string | null>(null);
  // Corners clicked and not applied are unfinished work (B0.19): another tool waits for Apply,
  // and Escape asks before they are dropped. The held plot, not touched yet, is none.
  const corners = trace.untouched === true ? 0 : trace.places.length;
  useUnfinished(
    "site.trace",
    corners > 0
      ? { count: corners, what: corners === 1 ? "corner" : "corners", finish: "Apply" }
      : null,
    () => {
      setTrace(EMPTY_TRACE);
    },
  );

  // An undo, a new pin or another computer changed what is being corrected: what was corrected
  // belongs to the plot of before, and is not put over the new one.
  const plot = site.info?.plot ?? null;
  const correctPlot = useCorrectPlot();
  useEffect(() => {
    if (stillHeld(trace, plot, pin)) return;
    setTrace(EMPTY_TRACE);
    if (trace.untouched === true) void correctPlot();
    else
      setProblem(
        "The plot has changed meanwhile, so its correction was dropped. Correct it again.",
      );
  }, [trace, plot, pin, setTrace, correctPlot]);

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
    if (!trace.closed || from === null) {
      setMade(null);
      setPreview(null);
      return;
    }
    let current = true;
    closeTrace(core, from, trace.places, trace.held).then(
      (c) => {
        if (!current) return;
        setMade({ of: trace.places, answer: c });
        setPreview(c.outline);
        setProblem(null);
      },
      (e: unknown) => {
        if (!current) return;
        // Sides that cross make no plot: there is nothing to apply until a corner is moved back.
        setMade(null);
        setPreview(null);
        setProblem(
          !(e instanceof CoreError)
            ? String(e)
            : e.code === "InvalidGeometry"
              ? "Two sides cross or touch. Move a corner so that they do not."
              : e.message,
        );
      },
    );
    return () => {
      current = false;
    };
  }, [trace, core, from, setPreview]);

  const { places, chosen } = trace;
  // Read again with each move of the map, which also measures the pixel anew.
  const far = places.length === 0 && map !== null && map.zoom() < TRACE_ZOOM;
  const applying = useRef(false);
  const apply = async () => {
    // Pressed twice, the second would be read against the plot the first has just stored.
    if (!ready || from === null || applying.current) return;
    applying.current = true;
    try {
      // Until the core has read the last correction, the outline it made is one step behind.
      const outline =
        made.of === trace.places
          ? made.answer
          : await closeTrace(core, from, trace.places, trace.held).catch(() => null);
      // Corners that make no plot: the panel says why.
      if (outline === null) return;
      setProblem(
        (pin === null ? await site.setLocation(from, false) : null) ??
          (await site.setPlot(tracePlotCommand(outline, trace))),
      );
    } finally {
      applying.current = false;
    }
  };
  return (
    <div className="site-form">
      {trace.closed ? (
        <Note>
          Drag a corner to move it. Press a small mark on a side to add one. The arrow keys move the
          corner in hand by one screen pixel, or ten with Shift; Delete removes it.
        </Note>
      ) : (
        <Note>
          Click each corner of the plot on the map. Click the first corner, or press Enter, to
          close. Drag a corner to move it. Backspace removes the last corner; Escape twice starts
          again.
        </Note>
      )}
      {far && (
        <Note>
          The map is too far out to place corners. Click the place of the plot to come closer.
        </Note>
      )}
      {pin === null && <Note>There is no site pin yet: the first corner becomes the pin.</Note>}
      {places.length === 0 && pin !== null && site.info?.plot != null && (
        <Button
          onClick={() => {
            void correctPlot();
          }}
        >
          Correct the corners of the plot
        </Button>
      )}
      <p className="site-reading" data-trace-count={String(trace.places.length)}>
        {trace.closed ? "Closed" : "Corners"}: {trace.places.length}
      </p>
      {!trace.closed && places.length > 0 && (
        <div className="actions">
          <Button
            onClick={() => {
              setTrace(dropCorner(trace, places.length - 1));
            }}
          >
            Remove the last corner
          </Button>
          <Button
            ready={places.length >= 3}
            onClick={() => {
              setTrace(traceFirstCorner(trace));
            }}
          >
            Close the outline
          </Button>
        </div>
      )}
      {trace.closed && chosen !== undefined && (
        <div className="actions">
          <Button
            ready={places.length > 3}
            onClick={() => {
              setTrace(dropCorner(trace, chosen));
            }}
          >
            Remove corner {chosen + 1}
          </Button>
          {places.length <= 3 && <Note>A plot keeps three corners at least.</Note>}
        </div>
      )}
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
        ready={ready}
        onApply={() => {
          void apply();
        }}
      />
    </div>
  );
}
