/**
 * The map as the plan window's backdrop (D-040 reference screens), with the site pin, the
 * stored plot, the plot being entered and a trace in progress, and a small summary of what the
 * site holds. Clicks reach the Drop pin and Trace tools.
 */
import { useEffect, useRef } from "react";
import { formatPlace } from "../format.js";
import { useMeasure } from "../state/units.js";
import { MapView, type MapHandle } from "../map/MapView.js";
import type { Place } from "../state/generated/core-api.js";
import { useShell } from "../shell/useShell.js";
import type { PlotCore, VertexArr } from "./plot-core.js";
import { SITE_ZOOM, usePin, useSite } from "./site.js";
import { SITE_TOOLS } from "./tools.js";
import { traceClick, traceFirstCorner } from "./trace.js";

const METHOD_WORDS: Record<string, string> = {
  trace: "traced on the map",
  sides_angles: "by sides and angles",
  bearings: "by bearings and distances",
  dxf: "from a DXF drawing",
};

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
  useEffect(() => drawLocal(core, map, pin, "preview", preview), [core, map, pin, preview]);

  useEffect(() => {
    if (map === null) return;
    map.setShape("trace", trace.closed ? null : trace.places, false);
    map.setCorners(trace.closed ? [] : trace.places);
  }, [map, trace]);

  const onClick = (place: Place) => {
    if (tool === "pin") void site.setLocation(place, false);
    else if (tool === "trace" && pin !== null) site.setTrace(traceClick(trace, place));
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
