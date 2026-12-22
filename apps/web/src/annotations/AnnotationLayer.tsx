/**
 * B0.21 (R1 to R8): the plan's annotations. When the view, the model or the settings have been
 * at rest for a moment, the core is asked where each label goes; this layer measures the texts
 * as they are drawn, says what on the screen a label must keep clear of, and draws the answer.
 * While the plan is panned the labels move with it; while it is zoomed, or an item is dragged,
 * they wait. Nothing is worked out here: every figure and every place is the core's.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { toScreen, type PlanCamera } from "../concept-canvas/camera.js";
import { planted } from "../panels/PanelBoundary.js";
import { shellStore } from "../shell/useShell.js";
import type { PlanLabels, PlanLabelsArgs, PlanLabelsShown } from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";
import { useAnnotations } from "./store.js";
import "./annotations.css";

/** How long the view rests before the labels are placed, ms. */
const REST = 120;

/** What stands on the plan already: the work in hand, the grid's letters, the panels over it. */
const TAKEN = [
  "[data-handle]",
  "[data-room-handle]",
  ".planning-label:not(.is-hidden)",
  "[data-room-side]:not(.is-hidden)",
  "[data-measure]",
  "[data-grid-bubble] circle",
  "[data-conflict] circle",
  "[data-envelope-label]",
  ".plan-north",
  ".plan-options",
  ".site-chip",
].join(",");

type Box = [number, number, number, number];
interface Placed extends PlanLabels {
  revision: number;
  ppm: number;
  centre: [number, number];
  /** The height kept clear for the key, px. */
  keyHeight: number;
}

/** The lines of the key: one an entry, and two for what has no room at all. */
const rowsOf = (a: PlanLabels) => a.key.length + (a.left_out > 0 ? 2 : 0);

export function AnnotationLayer({
  camera,
  revision,
  elements,
  rooms,
  plot,
  envelope,
}: {
  camera: PlanCamera;
  /** The state of the model drawn. */
  revision: number;
  /** The elements and the rooms to label. */
  elements: string[];
  rooms: string[];
  /** Whether the plot's layer shows. */
  plot: boolean;
  /** Whether the envelope is drawn. */
  envelope: boolean;
}) {
  if (planted("web.annotations.view")) throw new Error("A fault planted by a test.");
  const tools = useModelTools();
  const { size, shown } = useAnnotations();
  const layer = useRef<HTMLDivElement>(null);
  const key = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const widths = useRef<Record<string, number>>({});
  const asked = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);

  // Rooms first: a small room's only space is its own, and an element has room about it.
  const items = [...rooms, ...elements];
  const show: PlanLabelsShown = {
    ...shown,
    plot: shown.plot && plot,
    sides: shown.sides && plot,
    envelope: shown.envelope && envelope,
    setbacks: shown.setbacks && envelope,
  };

  const place = async () => {
    const el = layer.current;
    const plan = el?.closest<HTMLElement>("[data-plan]");
    if (tools === null || el === null || plan == null || camera.width <= 1) return;
    const at = plan.getBoundingClientRect();
    const boxOf = (e: Element): Box => {
      const r = e.getBoundingClientRect();
      return [r.left - at.left, r.top - at.top, r.right - at.left, r.bottom - at.top];
    };
    // The key stands just above the window's bar, which has two lines in a narrow window.
    const bar = document.querySelector('[data-window="plan"] .window-bar');
    if (bar !== null && key.current !== null)
      key.current.style.setProperty(
        "--key-lift",
        `${String(Math.max(0, at.bottom - bar.getBoundingClientRect().top))}px`,
      );
    // The window's bar and the floating panels lie over the plan.
    const over = document.querySelectorAll('[data-window="plan"] .window-bar, [data-panel]');
    const taken = [...plan.querySelectorAll(TAKEN), ...over]
      .map(boxOf)
      .filter((b) => b[2] > 0 && b[3] > 0 && b[0] < at.width && b[1] < at.height && b[2] > b[0]);
    const line = parseFloat(getComputedStyle(el).lineHeight);
    const args: Omit<PlanLabelsArgs, "widths"> = {
      frame: [at.width, at.height],
      centre: [camera.cx, camera.cy],
      px_per_m: camera.ppm,
      line,
      taken,
      items,
      show,
    };
    const question = JSON.stringify([revision, size, args]);
    if (question === asked.current) return;
    asked.current = question;
    const live = () => alive.current && asked.current === question;
    /** The core's answer, once each text it names is measured as it is drawn. */
    const ask = async (keep: Box[]): Promise<PlanLabels> => {
      for (;;) {
        const answer = await tools.query<PlanLabels>("annotations.plan", {
          ...args,
          taken: [...taken, ...keep],
          widths: widths.current,
        });
        if (answer.unmeasured.length === 0 || !live()) return answer;
        Object.assign(widths.current, measured(el, answer.unmeasured));
      }
    };
    try {
      let answer = await ask([]);
      // The key needs a place of its own: the labels are placed again, clear of it, until it
      // has its height. A key longer than its place scrolls.
      let rows = 0;
      for (let i = 0; i < 4 && live() && rowsOf(answer) > rows && key.current !== null; i++) {
        rows = rowsOf(answer);
        const [left, top, right, bottom] = boxOf(key.current);
        answer = await ask([
          [left, Math.max(top, bottom - (rows + 1) * line * 1.3), right, bottom],
        ]);
      }
      if (live())
        setPlaced({
          ...answer,
          revision,
          ppm: camera.ppm,
          centre: [camera.cx, camera.cy],
          keyHeight: (rows + 1) * line * 1.3,
        });
    } catch (e) {
      if (!live()) return;
      setPlaced(null);
      shellStore
        .getState()
        .setStatus(
          `The annotations could not be placed: ${e instanceof Error ? e.message : String(e)}`,
        );
    }
  };
  const latest = useRef(place);
  useEffect(() => {
    latest.current = place;
  });
  const rest = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      // The texts are measured in the typeface they are drawn in.
      void document.fonts.ready.then(() => (alive.current ? latest.current() : undefined));
    }, REST);
  }, []);
  // Asked again after each drawing of the plan; the same question is not asked twice.
  useEffect(rest);
  useEffect(() => {
    alive.current = true;
    const el = layer.current;
    const plan = el?.closest("[data-plan]");
    if (el === null || plan == null) return;
    // What stands on the plan changes by itself too: a side's length arrives, a tool opens.
    const watch = new MutationObserver((changes) => {
      if (changes.some((c) => !el.contains(c.target))) rest();
    });
    watch.observe(plan, { subtree: true, childList: true, attributes: true });
    return () => {
      alive.current = false;
      watch.disconnect();
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [rest]);
  // Another text size: every text is measured again.
  useEffect(() => {
    widths.current = {};
  }, [size]);

  const drawn = placed !== null && placed.revision === revision && placed.ppm === camera.ppm;
  const [x, y] = placed === null ? [0, 0] : toScreen(camera, placed.centre);
  const by = [x - camera.width / 2, y - camera.height / 2];
  const here = new Set(items);
  return (
    <div ref={layer} className={`annotations is-${size}`} data-annotations={drawn ? "placed" : ""}>
      {drawn && (
        <div
          className="annotations-moved"
          style={{ transform: `translate(${String(by[0])}px, ${String(by[1])}px)` }}
        >
          {placed.labels
            .filter((l) => !IDENTITY.test(l.item) || here.has(l.item))
            .map((l) => {
              const [left, top, right, bottom] = l.box;
              return (
                <div
                  key={l.item}
                  className={`annotation${l.marker == null ? "" : " is-marker"}`}
                  data-annotation={l.item}
                  {...(rooms.includes(l.item) && l.marker == null
                    ? { "data-space-label": l.item }
                    : {})}
                  style={{ left, top, width: right - left, height: bottom - top }}
                >
                  {l.marker != null ? (
                    <span>{l.marker}</span>
                  ) : (
                    <Words name={l.name ?? null} figure={l.figure} item={l.item} />
                  )}
                </div>
              );
            })}
        </div>
      )}
      <div ref={key} className="annotation-key-place">
        {drawn && (placed.key.length > 0 || placed.left_out > 0) && (
          <div
            className="annotation-key"
            role="group"
            aria-label="Annotation key"
            tabIndex={0}
            style={{ maxHeight: `min(100%, ${String(placed.keyHeight)}px)` }}
          >
            <ol>
              {placed.key.map((k) => (
                <li key={k.item} data-annotation-key={k.item}>
                  <span className="annotation-number">{k.marker}</span>
                  <span>
                    <Words name={k.name ?? null} figure={k.figure} item={k.item} />
                  </span>
                </li>
              ))}
            </ol>
            {placed.left_out > 0 && (
              <p data-annotations-left-out>
                {placed.left_out === 1
                  ? "1 label has no room here. Zoom in to see it."
                  : `${String(placed.left_out)} labels have no room here. Zoom in to see them.`}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** An element's or a room's identity; the plot, a setback and a ratio have a word instead. */
const IDENTITY = /^[0-9a-f-]{32,36}$/;

/** A name in capitals and its figure, one under the other. */
function Words({ name, figure, item }: { name: string | null; figure: string; item: string }) {
  return (
    <>
      {name !== null && <span className="annotation-name">{name}</span>}
      {figure !== "" && (
        <span
          className="annotation-figure"
          {...(IDENTITY.test(item) ? { "data-label-for": item } : {})}
        >
          {figure}
        </span>
      )}
    </>
  );
}

/** The width of each text as drawn, px, with the space at its sides. The core asks for names in
 * capitals, so a text with a small letter is a figure; any other may be either, and is as wide
 * as the wider. */
function measured(layer: HTMLElement, texts: string[]): Record<string, number> {
  const probe = document.createElement("div");
  probe.className = "annotation is-probe";
  const spans = texts.map((t) =>
    (t === t.toUpperCase() ? ["annotation-name", "annotation-figure"] : ["annotation-figure"]).map(
      (c) => {
        const s = document.createElement("span");
        s.className = c;
        s.textContent = t;
        probe.append(s);
        return s;
      },
    ),
  );
  layer.append(probe);
  const widths = texts.map((t, i): [string, number] => [
    t,
    Math.ceil(Math.max(...(spans[i] ?? []).map((s) => s.getBoundingClientRect().width))),
  ]);
  probe.remove();
  return Object.fromEntries(widths);
}
