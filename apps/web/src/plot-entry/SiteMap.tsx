/**
 * The map as the plan window's backdrop (D-040 reference screens), with the site pin, the
 * stored plot, the plot being entered and a trace in progress, and a small summary of what the
 * site holds. Clicks reach the Drop pin and Trace tools.
 */
import { useEffect, useRef } from "react";
import { formatPlace } from "../format.js";
import { useMeasure } from "../state/units.js";
import { MapView, type CornerStep, type MapHandle } from "../map/MapView.js";
import type { Place } from "../state/generated/core-api.js";
import { useShell } from "../shell/useShell.js";
import type { PlotCore, VertexArr } from "./plot-core.js";
import { SITE_ZOOM, TRACE_ZOOM, usePin, useSite } from "./site.js";
import { SITE_TOOLS } from "./tools.js";
import {
  addCorner,
  chooseCorner,
  dropCorner,
  moveCorner,
  traceClick,
  traceFirstCorner,
  type TraceState,
} from "./trace.js";

const METHOD_WORDS: Record<string, string> = {
  trace: "traced on the map",
  sides_angles: "by sides and angles",
  bearings: "by bearings and distances",
  dxf: "from a DXF drawing",
};

/** The outline after what a person did to one of its corners. */
function stepped(t: TraceState, s: CornerStep): TraceState {
  switch (s.does) {
    case "choose":
      return chooseCorner(t, s.corner);
    case "remove": {
      // The corner before it is in hand then, so that the keys go on from there.
      const next = dropCorner(t, s.corner);
      return next === t ? t : chooseCorner(next, Math.max(s.corner - 1, 0));
    }
    case "move":
      return moveCorner(t, s.corner, s.place);
    case "add":
      return addCorner(t, s.corner, s.place);
  }
}

/**
 * Draws an outline held in local metres on the map, placed by the core's `toGeo` at the pin.
 * Answers the effect's clean-up, which drops an answer that comes too late.
 */
function drawLocal(
  core: PlotCore,
  map: MapHandle | null,
  pin: Place | null,
  id: "plot" | "preview",
  outline: VertexArr[] | null,
) {
  if (map === null) return undefined;
  if (outline === null || pin === null) {
    map.setShape(id, null, true);
    return undefined;
  }
  let current = true;
  void core.toGeo({ pin, points: outline.map(([x, y]) => [x, y]) }).then((a) => {
    if (current) map.setShape(id, a.places, true);
  });
  return () => {
    current = false;
  };
}

export function SiteMap() {
  const measure = useMeasure();
  const site = useSite();
  const theme = useShell((s) => s.theme);
  // The new screen's plan draws the plot itself: drawn by the map too, it would stand there twice.
  const byPlan = useShell((s) => s.newScreen);
  const tool = SITE_TOOLS[useShell((s) => s.activeTool) ?? ""];
  const { map, info, totals, preview, trace, core } = site;
  const pin = usePin();
  // Without a site pin a trace is measured from its own first corner (B0.27 R21).
  const from = pin ?? trace.places[0] ?? null;
  const loaded = info !== null;
  const centred = useRef<MapHandle | null>(null);

  // The pin, and the map at the site the first time both are known. Kept per map: a plan window
  // opened again (One window, its tab chosen after the 3D view's) makes a new map, which opens at
  // the whole country until it is centred too (B0.18 T22, fault F6).
  useEffect(() => {
    if (map === null || !loaded) return;
    map.showPin(pin);
    if (centred.current !== map && pin !== null) map.setCentre(pin, SITE_ZOOM);
    centred.current = map;
  }, [map, loaded, pin]);

  const plotOutline = byPlan ? null : (info?.plot?.outline ?? null);
  useEffect(() => drawLocal(core, map, pin, "plot", plotOutline), [core, map, pin, plotOutline]);
  useEffect(() => drawLocal(core, map, from, "preview", preview), [core, map, from, preview]);

  useEffect(() => {
    if (map === null) return;
    map.setShape("trace", trace.closed ? null : trace.places, false);
    const { places, closed, chosen, held } = trace;
    // A corner is added on a straight side; a curved one would lose its curve.
    const sides = places.flatMap((_, i) =>
      (closed || i < places.length - 1) && (held?.[i]?.bulge ?? 0) === 0 ? [i] : [],
    );
    map.setCorners(places, { closed, chosen, sides });
  }, [map, trace]);

  const onClick = (place: Place) => {
    if (tool === "pin") void site.setLocation(place, false);
    else if (tool !== "trace" || map === null) return;
    else if (trace.places.length > 0 || map.zoom() >= TRACE_ZOOM)
      site.setTrace(traceClick(trace, place));
    else map.setCentre(place, Math.min(map.zoom() + 4, SITE_ZOOM));
  };

  const plotArea = totals.plot_area;
  const method = info?.plot?.entry?.method;
  return (
    <div className="site-map">
      <MapView
        theme={theme}
        label="Map of the site"
        picking={tool === "pin" || tool === "trace"}
        onReady={site.setMap}
        onClick={onClick}
        onFirstCorner={() => {
          site.setTrace(traceFirstCorner(trace));
        }}
        onCorner={(step) => {
          const next = stepped(trace, step);
          // While a corner is dragged the map alone shows the outline; let go, the core reads it.
          if ("done" in step && !step.done) map?.setShape("trace", next.places, next.closed);
          else site.setTrace(next);
        }}
      />
      <div className="site-chip" aria-live="polite">
        <span
          data-site-location
          {...(pin === null
            ? {}
            : { "data-latitude": String(pin.latitude), "data-longitude": String(pin.longitude) })}
        >
          {pin === null ? (
            "No site pin yet"
          ) : (
            <>
              Pin <strong>{formatPlace(pin)}</strong>
            </>
          )}
        </span>
        {info?.plot != null && plotArea !== undefined && (
          <span
            data-site-plot
            data-area={String(plotArea)}
            data-outline={JSON.stringify(info.plot.outline)}
            data-entry={JSON.stringify(info.plot.entry ?? null)}
          >
            Plot <strong>{measure.plotArea(plotArea)}</strong>
            {method === undefined ? "" : `, ${METHOD_WORDS[method] ?? method}`}
          </span>
        )}
      </div>
    </div>
  );
}
