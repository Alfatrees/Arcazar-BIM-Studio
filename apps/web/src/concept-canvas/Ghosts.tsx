/**
 * B0.27 R17: a proposal of the agents as a ghost over what stands: each change by its outline and
 * its pattern as well as its colour, with a word beside it. Shapes and changes are the core's;
 * nothing of them is in the model.
 */
import { useId, useLayoutEffect, useRef } from "react";
import { useSheet } from "../annotations/sheetStore.js";
import { fitInsets } from "../shell/insets.js";
import { useShell } from "../shell/useShell.js";
import { CHANGE_WORDS, named, useDrawnProposal } from "../state/proposal.js";
import { settle, type OnScreen, type Rect } from "./sizePlaces.js";
import type { Point } from "./snap.js";
import "./ghosts.css";

/** The outlines on the plan. */
export function GhostShapes({ sp }: { sp: (p: Point) => Point }) {
  const shown = useDrawnProposal();
  const id = useId();
  if (shown === null) return null;
  return (
    <svg className="ghosts" aria-hidden="true" data-ghosts={shown.task}>
      <defs>
        {(["added", "changed", "removed"] as const).map((change) => (
          <pattern
            key={change}
            id={`${id}${change}`}
            className="ghost-pattern"
            data-change={change}
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <path d={PATTERN[change]} />
          </pattern>
        ))}
      </defs>
      {shown.difference.changes.map(({ change, element }) => (
        <path
          key={element.id}
          className="ghost"
          data-ghost={element.id}
          data-change={change}
          fillRule="evenodd"
          fill={`url(#${id}${change})`}
          d={element.rings.map((r) => `M${r.map((p) => sp(p).join(" ")).join("L")}Z`).join("")}
        />
      ))}
    </svg>
  );
}

/** Slanted lines for what is new, the other way for what changes, crosses for what goes. */
const PATTERN = {
  added: "M-2 2L2 -2M0 10L10 0M8 12L12 8",
  changed: "M-2 8L2 12M0 0L10 10M8 -2L12 2",
  removed: "M-2 2L2 -2M0 10L10 0M8 12L12 8M-2 8L2 12M0 0L10 10M8 -2L12 2",
};

/** What the words keep clear of, in the plan and in 3D. */
const TAKEN =
  ".plan-handle, .sheet-label, .plan-north, .view-box, .view3d-modes, .model-sizes-place";

const OVER = ".chat-box, .maplibregl-ctrl-attrib, .maplibregl-ctrl-group";

/** The word beside each ghost, in the plan and in 3D. */
export function GhostWords({ place }: { place: OnScreen }) {
  const shown = useDrawnProposal();
  // Placed again when the panels or the names change.
  useShell((s) => s.panels);
  useShell((s) => s.shelf);
  useShell((s) => s.screen);
  useSheet((s) => s.answer);
  const layer = useRef<HTMLDivElement>(null);
  const changes = shown === null ? [] : named(shown);
  useLayoutEffect(() => {
    const el = layer.current;
    const view = el?.parentElement;
    if (el === null || view == null || shown === null) return;
    const seen = view.getBoundingClientRect();
    const { left, right, top, bottom } = fitInsets(view);
    const edge = Number.parseFloat(getComputedStyle(view).getPropertyValue("--space-5"));
    const room: Rect = [
      left + edge,
      top + edge,
      view.clientWidth - right - edge,
      view.clientHeight - bottom - edge,
    ];
    const words = [...el.children] as HTMLElement[];
    const at = settle(
      words.map((w, i) => {
        const element = changes[i]?.element;
        // Below the ghost, where the names of the elements stand.
        const points = (element?.rings.flat() ?? [])
          .map((p) => place([p[0], p[1], element?.base ?? 0]))
          .filter((p) => p !== null);
        // Behind the eye in 3D: no word where there is no ghost.
        w.style.visibility = points.length === 0 ? "hidden" : "";
        if (points.length === 0) return { at: [0, 0], out: [0, 0], size: [0, 0] };
        const xs = points.map((p) => p[0]);
        const low = Math.max(...points.map((p) => p[1]));
        const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
        return {
          at: [middle, low],
          out: [0, 1],
          size: [w.offsetWidth, w.offsetHeight],
        };
      }),
      room,
      edge,
      // The folded chat, with the proposal's figures, stands over the drawing; so does the map's
      // credit.
      [...view.querySelectorAll(TAKEN), ...document.querySelectorAll(OVER)].map((e) => {
        const r = e.getBoundingClientRect();
        return [r.left - seen.left, r.top - seen.top, r.right - seen.left, r.bottom - seen.top];
      }),
    );
    words.forEach((w, i) => {
      const [x, y] = at[i] ?? [0, 0];
      w.style.transform = `translate(${String(Math.round(x))}px, ${String(Math.round(y))}px)`;
    });
  });
  if (shown === null) return null;
  return (
    <div ref={layer} className="ghost-words" role="group" aria-label={`Proposal: ${shown.title}`}>
      {changes.map(({ change, element }) => (
        <span key={element.id} data-ghost-word={element.id} data-change={change}>
          {element.name}: {CHANGE_WORDS[change]}
        </span>
      ))}
    </div>
  );
}
