/**
 * B0.6 module J (R5, R13, R15): the buildable envelope over the plan, as the core gave it,
 * dashed, and orange with a mark when it used an unverified value. While a block is dragged,
 * the core checks it where the drag puts it, one question at a time, so the panel and the
 * figures card follow the drag; on release the change's own results replace that check.
 * A block outside the envelope is advice: it is kept as drawn (R5).
 */
import { useEffect, useRef, type CSSProperties } from "react";
import { EdgeNumbers } from "./EdgeNumbers.js";
import { layerShown } from "../shell/layers.js";
import { useShell } from "../shell/useShell.js";
import type { Moving, SiteCheck } from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";
import { useRules, useShownResults } from "./store.js";
import { answerOf, limitRows, outsideBlocks } from "./view.js";
import "./rules.css";

type Point = [number, number];

/** Asks the core's check for the latest drag position, never more than one question at once. */
function useLiveCheck(moving: Moving | null) {
  const tools = useModelTools();
  const asking = useRef(false);
  const dragging = useRef(false);
  /** Counts the drags, so an answer asked in one drag is never shown in the next. */
  const drag = useRef(0);
  const next = useRef<Moving | null>(null);
  useEffect(() => {
    const show = useRules.getState().showLive;
    if (tools === null) return;
    if (moving !== null && !dragging.current) drag.current += 1;
    dragging.current = moving !== null;
    if (moving === null) {
      next.current = null;
      show(null);
      return;
    }
    next.current = moving;
    if (asking.current) return;
    const ask = () => {
      const m = next.current;
      if (m === null) {
        asking.current = false;
        return;
      }
      next.current = null;
      asking.current = true;
      const asked = drag.current;
      tools.query<SiteCheck>("rules.check", { moving: m }).then(
        (check) => {
          // A drag that ended while the core answered keeps the change's own results, and a
          // later drag never shows this one's answer.
          if (dragging.current && asked === drag.current) show(check);
          ask();
        },
        () => {
          // The check of a drag position is advice; the change's own results follow on release.
          ask();
        },
      );
    };
    ask();
  }, [tools, moving]);
}

export function RulesLayer({
  selecting,
  ...p
}: {
  sp: (p: Point) => Point;
  moving: Moving | null;
  /** Select is the tool: a press on the plan is not a drawing tool's. */
  selecting: boolean;
}) {
  return (
    <>
      <EnvelopeLayer {...p} />
      <EdgeNumbers sp={p.sp} selecting={selecting} />
    </>
  );
}

function EnvelopeLayer({ sp, moving }: { sp: (p: Point) => Point; moving: Moving | null }) {
  const results = useShownResults();
  const shown = useShell((s) => layerShown(s.layers, "envelope"));
  useLiveCheck(results === null ? null : moving);
  const envelope = results?.envelope;
  if (results === null || envelope == null || !shown) return null;
  const marked = envelope.trace.unverified;
  const outside = outsideBlocks(results).length > 0;
  // Every result on the site that used an unverified value is named at the envelope (R15).
  const unverified = [
    ...(marked ? ["Envelope"] : []),
    ...limitRows(results)
      .filter((l) => l.marked)
      .map((l) => l.label),
  ];
  // And every one that rests on an answer of a person (B0.27 R13).
  const answered = [
    ...(answerOf(envelope.trace) === undefined ? [] : ["Envelope"]),
    ...limitRows(results)
      .filter((l) => l.answer !== undefined)
      .map((l) => l.label),
  ];
  const first = envelope.outlines[0]?.[0];
  const label = first === undefined ? null : sp([first[0], first[1]]);
  return (
    <div className="rules-layer" data-layer="envelope">
      <svg aria-label="Envelope" role="img">
        {envelope.outlines.map((outline, i) => (
          <polygon
            key={i}
            className={`rules-envelope${marked ? " is-unverified" : ""}`}
            data-envelope={i}
            data-unverified={marked || undefined}
            points={outline.map(([x, y]) => sp([x, y]).join(",")).join(" ")}
          />
        ))}
      </svg>
      {label !== null && (unverified.length > 0 || answered.length > 0 || outside) && (
        // Text of the page, so that it wraps, and stays clear of the panels.
        <p
          className="rules-note"
          data-envelope-label
          style={
            { "--x": `${String(label[0])}px`, "--y": `${String(label[1])}px` } as CSSProperties
          }
        >
          {[
            unverified.length > 0 ? `Unverified: ${unverified.join(", ")}` : null,
            outside ? "An element reaches outside" : null,
          ]
            .filter((t) => t !== null)
            .join(". ")}
          {answered.length > 0 && (
            <span className="rules-by-answer">By your answer: {answered.join(", ")}</span>
          )}
        </p>
      )}
    </div>
  );
}
