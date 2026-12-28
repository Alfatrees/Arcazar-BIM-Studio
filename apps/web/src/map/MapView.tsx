/**
 * `MapView`: our own map component (B0.5 T13). It is the only part of the application that
 * imports MapLibre (an ESLint rule enforces it). Everything else uses `MapHandle`:
 * set the centre, show the pin, convert between screen points and places, find two places one
 * pixel apart (the core measures the ground distance between them), fit to an outline, and draw
 * the plot, a preview and a trace as layers.
 *
 * The map is north up and does not turn, so the plan and the map agree. Tiles come from
 * OpenFreeMap in development, with its credit on the map (D-044); tests answer the style request
 * with a blank local style and never fetch tiles.
 */
import "maplibre-gl/dist/maplibre-gl.css";
import "./map.css";
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
  type MapMouseEvent,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { useEffect, useRef, useState } from "react";
import { NoGraphics } from "../viewport3d/NoGraphics.js";
import type { Place } from "../state/generated/core-api.js";

// MapLibre draws tiles in its own worker; the build copies the worker file beside the page.
setWorkerUrl(workerUrl);

/** A point on the map's own box, in CSS pixels from its top left corner. */
export interface ScreenPoint {
  x: number;
  y: number;
}

/** The outlines the map can draw: the stored plot, the plot being entered, and a trace. */
export type ShapeId = "plot" | "preview" | "trace";

export interface CornersLook {
  closed: boolean;
  chosen?: number | undefined;
  sides: number[];
}

/** What a person did to the corners. `done` is false while a corner is still being dragged. */
export type CornerStep =
  | { does: "choose" | "remove"; corner: number }
  | { does: "move" | "add"; corner: number; place: Place; done: boolean };

export type MapTheme = "dark" | "light" | "wireframe";

export interface MapHandle {
  /** Moves the map to a place, at a zoom if given. At once, with no animation. */
  setCentre(place: Place, zoom?: number): void;
  /** Shows the site pin at a place, or removes it. */
  showPin(place: Place | null): void;
  /** The screen point of a place. */
  project(place: Place): ScreenPoint;
  /** The place under a screen point. */
  unproject(point: ScreenPoint): Place;
  /** The present zoom. */
  zoom(): number;
  /** The places under the map's centre and one pixel to its right. */
  pixelAcross(): [Place, Place];
  /** Moves and zooms the map so that all these places show. */
  fitTo(places: Place[]): void;
  /** Whether all these places stand on the part of the map that is on the screen. */
  inView(places: Place[]): boolean;
  /** Draws an outline (closed) or a line through places; null removes it. */
  setShape(id: ShapeId, places: Place[] | null, closed: boolean): void;
  /** Marks the corners of an outline, each to be dragged, or moved by the arrow keys. While it is
   * open, the first closes it when clicked. `sides`: the corners after which one may be added. */
  setCorners(places: Place[], look?: CornersLook): void;
  /** Called whenever the map has moved or zoomed; answers a function that stops it. */
  onMove(listener: () => void): () => void;
  /** Moves what the map shows by (dx, dy) px, at once: the plan's pan (B0.5 T17). */
  panBy(dx: number, dy: number): void;
  /** Scales by `factor` about a screen point, which stays still, at once: the plan's zoom. */
  zoomAround(point: ScreenPoint, factor: number): void;
}

/** Map styles by theme: OpenFreeMap's dark and Positron styles. */
export const MAP_STYLES: Record<MapTheme, string> = {
  dark: "https://tiles.openfreemap.org/styles/dark",
  wireframe: "https://tiles.openfreemap.org/styles/dark",
  light: "https://tiles.openfreemap.org/styles/positron",
};

/** Letter for letter the credit the map service sends with its map: the map library shows two equal
 * credits once, and two that differ in a letter twice. */
const CREDIT =
  '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> ' +
  '<a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> ' +
  'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';

/** The closest the map comes: about 120 px to the metre in India, for the plan's sketching. */
const MAX_ZOOM = 24;

/** Where the map starts before a site is set: India. */
const START = { centre: [79, 22.5] as [number, number], zoom: 4 };

/** A map pin, its point at the bottom centre of a 20-unit box. */
const PIN_PATH = "M10 20C10 20 4 13 4 8a6 6 0 1 1 12 0c0 5-6 12-6 12z";

const SHAPES: ShapeId[] = ["plot", "preview", "trace"];

/** A design token's value, read from the page so the map follows the theme. */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** The arrow keys, as steps on the screen: right and down. */
const ARROWS: Record<string, [number, number] | undefined> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const at = (p: Place): [number, number] => [p.longitude, p.latitude];

interface MapViewProps {
  theme: MapTheme;
  /** A tool is waiting for clicks on the map: the pointer becomes a crosshair. */
  picking?: boolean;
  /** The accessible name of the map. */
  label: string;
  onReady: (handle: MapHandle) => void;
  /** A click on the map that did not land on a marker. */
  onClick?: (place: Place) => void;
  /** A click on the first corner of a trace. */
  onFirstCorner?: () => void;
  /** A corner chosen, moved, added after another, or removed. */
  onCorner?: (step: CornerStep) => void;
}

export function MapView(props: MapViewProps) {
  const { theme, label, picking, onReady, onClick, onFirstCorner, onCorner } = props;
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const styleUrl = useRef("");
  const click = useRef(onClick);
  const first = useRef(onFirstCorner);
  click.current = onClick;
  first.current = onFirstCorner;
  const step = useRef(onCorner);
  step.current = onCorner;
  const ready = useRef(onReady);
  ready.current = onReady;

  const [noGraphics, setNoGraphics] = useState(false);
  useEffect(() => {
    const element = box.current;
    if (element === null) return;
    const shapes = new Map<ShapeId, { places: Place[]; closed: boolean } | null>();
    let m: MapLibreMap;
    try {
      m = new MapLibreMap({
        container: element,
        style: MAP_STYLES[theme],
        center: START.centre,
        zoom: START.zoom,
        maxZoom: MAX_ZOOM,
        doubleClickZoom: false,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: { compact: false, customAttribution: CREDIT },
      });
    } catch {
      // No 3D graphics (WebGL 2) in this browser: the map says so (B0.5 T26).
      setNoGraphics(true);
      return;
    }
    m.touchZoomRotate.disableRotation();
    m.keyboard.disableRotation();
    m.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    map.current = m;

    const show = () => {
      const c = m.getCenter();
      element.dataset.zoom = String(m.getZoom());
      element.dataset.centre = `${String(c.lng)},${String(c.lat)}`;
    };
    m.on("move", show);
    show();

    const draw = (id: ShapeId) => {
      const shape = shapes.get(id) ?? null;
      const source = m.getSource<GeoJSONSource>(`shape-${id}`);
      if (source === undefined) return;
      const ring = shape === null ? [] : shape.places.map(at);
      const closedRing = ring.length > 0 ? [...ring, ring[0] ?? [0, 0]] : ring;
      void source.setData({
        type: "Feature",
        properties: {},
        geometry:
          shape?.closed === true && ring.length >= 3
            ? { type: "Polygon", coordinates: [closedRing] }
            : { type: "LineString", coordinates: ring },
      });
    };
    /** Adds the outline layers, again after every change of style. */
    const addLayers = () => {
      const line = Number(token("--map-line"));
      const colours: Record<ShapeId, { line: string; fill: string }> = {
        plot: { line: token("--plot"), fill: token("--chip") },
        preview: { line: token("--sel"), fill: token("--map-fill") },
        trace: { line: token("--sel"), fill: token("--map-fill") },
      };
      for (const id of SHAPES) {
        if (m.getSource(`shape-${id}`) !== undefined) continue;
        m.addSource(`shape-${id}`, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        m.addLayer({
          id: `shape-${id}-fill`,
          type: "fill",
          source: `shape-${id}`,
          filter: ["==", ["geometry-type"], "Polygon"],
          paint: { "fill-color": colours[id].fill },
        });
        m.addLayer({
          id: `shape-${id}-line`,
          type: "line",
          source: `shape-${id}`,
          paint: { "line-color": colours[id].line, "line-width": line },
        });
        draw(id);
      }
    };
    m.on("style.load", addLayers);
    m.once("load", () => {
      element.dataset.ready = "";
    });

    m.on("click", (e: MapMouseEvent) => {
      const target = e.originalEvent.target;
      if (target instanceof Element && target.closest(".maplibregl-marker") !== null) return;
      if (dragged) return;
      click.current?.({ latitude: e.lngLat.lat, longitude: e.lngLat.lng });
    });

    const pin = new Marker({ element: pinElement(), anchor: "bottom" });
    /** The last press dragged a corner: the click that ends it places none. */
    let dragged = false;
    element.addEventListener(
      "pointerdown",
      () => {
        dragged = false;
      },
      { capture: true },
    );
    /** A corner was used by the pointer or a key: the one then in hand takes the focus. */
    let used = false;
    /** One mark that can be dragged, chosen, and moved by the arrow keys; made once and moved
     * after that, so that it keeps the focus. */
    const mark = (
      known: Marker | undefined,
      i: number,
      place: Place,
      does: "move" | "add",
    ): Marker => {
      if (known !== undefined) return known.setLngLat(at(place));
      const e = document.createElement("button");
      e.type = "button";
      // The map library adds classes of its own that hold the mark in its place.
      e.className = "map-corner";
      const marker = new Marker({ element: e, draggable: true }).setLngLat(at(place)).addTo(m);
      const tell = (done: boolean) => {
        const { lat, lng } = marker.getLngLat();
        used = done;
        step.current?.({ does, corner: i, place: { latitude: lat, longitude: lng }, done });
      };
      marker.on("drag", () => {
        tell(false);
      });
      marker.on("dragend", () => {
        dragged = true;
        tell(true);
      });
      // Let go over a panel, the corner is dropped all the same.
      e.addEventListener("pointerdown", (ev) => {
        e.setPointerCapture(ev.pointerId);
      });
      e.addEventListener("click", (ev) => {
        ev.stopPropagation();
        // A press of a key is a click too, with a count of 0.
        if (dragged && ev.detail > 0) return;
        if (does === "add") tell(true);
        else if ("traceFirst" in e.dataset) first.current?.();
        else {
          used = true;
          step.current?.({ does: "choose", corner: i });
        }
      });
      e.addEventListener("keydown", (ev) => {
        const by = ARROWS[ev.key];
        const removes = does === "move" && (ev.key === "Delete" || ev.key === "Backspace");
        if (by === undefined && !removes) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (by === undefined) {
          used = true;
          step.current?.({ does: "remove", corner: i });
          return;
        }
        const reach = ev.shiftKey ? 10 : 1;
        const p = m.project(marker.getLngLat());
        marker.setLngLat(m.unproject([p.x + by[0] * reach, p.y + by[1] * reach]));
        tell(true);
      });
      return marker;
    };
    const corners: Marker[] = [];
    let plus: Marker[] = [];
    const handle: MapHandle = {
      setCentre: (place, zoom) => {
        m.jumpTo({ center: at(place), ...(zoom === undefined ? {} : { zoom }) });
      },
      showPin: (place) => {
        if (place === null) {
          pin.remove();
          return;
        }
        const e = pin.getElement();
        e.dataset.latitude = String(place.latitude);
        e.dataset.longitude = String(place.longitude);
        pin.setLngLat(at(place)).addTo(m);
      },
      project: (place) => m.project(at(place)),
      unproject: ({ x, y }) => {
        const p = m.unproject([x, y]);
        return { latitude: p.lat, longitude: p.lng };
      },
      zoom: () => m.getZoom(),
      pixelAcross: () => {
        const c = m.project(m.getCenter());
        return [handle.unproject(c), handle.unproject({ x: c.x + 1, y: c.y })];
      },
      fitTo: (places) => {
        if (places.length === 0) return;
        const bounds = new LngLatBounds();
        for (const p of places) bounds.extend(at(p));
        m.fitBounds(bounds, { padding: Number(token("--map-fit-padding")), animate: false });
      },
      inView: (places) => {
        const { width, height } = element.getBoundingClientRect();
        return places.every((place) => {
          const { x, y } = m.project(at(place));
          return x >= 0 && y >= 0 && x <= width && y <= height;
        });
      },
      setShape: (id, places, closed) => {
        shapes.set(id, places === null ? null : { places, closed });
        element.dataset.shapes = [...shapes].flatMap(([k, v]) => (v === null ? [] : [k])).join(" ");
        draw(id);
      },
      setCorners: (places, look = { closed: false, sides: [] }) => {
        for (const c of corners.splice(places.length)) c.remove();
        places.forEach((p, i) => {
          const marker = mark(corners[i], i, p, "move");
          corners[i] = marker;
          const e = marker.getElement();
          const closes = i === 0 && !look.closed;
          e.classList.toggle("is-first", closes);
          e.setAttribute(
            "aria-label",
            closes ? "First corner: close the outline" : `Corner ${String(i + 1)}`,
          );
          if (closes) e.dataset.traceFirst = "";
          else delete e.dataset.traceFirst;
          e.setAttribute("aria-pressed", String(look.chosen === i));
        });
        // A mark in the middle of each side, as it lies on the screen, to add a corner there.
        for (const c of plus) c.remove();
        plus = look.sides.flatMap((i) => {
          const [a, b] = [places[i], places[(i + 1) % places.length]];
          if (a === undefined || b === undefined) return [];
          const [p, q] = [m.project(at(a)), m.project(at(b))];
          const middle = handle.unproject({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
          const marker = mark(undefined, i, middle, "add");
          const e = marker.getElement();
          e.classList.add("is-new");
          e.setAttribute("aria-label", `Add a corner after corner ${String(i + 1)}`);
          return [marker];
        });
        if (used && look.chosen !== undefined)
          corners[look.chosen]?.getElement().focus({ preventScroll: true });
        used = false;
      },
      onMove: (listener) => {
        m.on("move", listener);
        return () => m.off("move", listener);
      },
      panBy: (dx, dy) => {
        m.panBy([-dx, -dy], { animate: false });
      },
      zoomAround: (point, factor) => {
        m.zoomTo(m.getZoom() + Math.log2(factor), {
          around: m.unproject([point.x, point.y]),
          animate: false,
        });
      },
    };
    styleUrl.current = MAP_STYLES[theme];
    ready.current(handle);
    return () => {
      m.remove();
      map.current = null;
    };
    // The map is made once; a change of theme only changes its style (below).
  }, []);

  useEffect(() => {
    const url = MAP_STYLES[theme];
    if (map.current === null || styleUrl.current === url) return;
    styleUrl.current = url;
    // A full reload, so that "style.load" adds the outline layers again in the new colours.
    // Until it is there the plain ground stands, not the map of the other theme (B0.26 F41).
    const el = box.current;
    el?.setAttribute("data-changing", "");
    map.current.once("style.load", () => el?.removeAttribute("data-changing"));
    map.current.setStyle(url, { diff: false });
  }, [theme]);

  return (
    <div
      ref={box}
      className={picking === true ? "map-view is-picking" : "map-view"}
      data-map
      role="region"
      aria-label={label}
    >
      {noGraphics && <NoGraphics what="map" />}
    </div>
  );
}

function pinElement(): HTMLElement {
  const e = document.createElement("div");
  e.className = "map-pin";
  e.dataset.pin = "";
  e.setAttribute("role", "img");
  e.setAttribute("aria-label", "Site pin");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", PIN_PATH);
  const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  dot.setAttribute("cx", "10");
  dot.setAttribute("cy", "8");
  dot.setAttribute("r", "2.2");
  svg.append(path, dot);
  e.append(svg);
  return e;
}
