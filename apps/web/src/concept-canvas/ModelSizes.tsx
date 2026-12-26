/**
 * B0.27 R16: the width, the depth, the floors and the floor height of the chosen element, written
 * beside it in the plan and in 3D and typed there. The core reads what is typed; one size is one
 * command and one undo. A refusal stands under its size, in the core's words.
 */
import { useLayoutEffect, useRef, useState } from "react";
import { useSheet } from "../annotations/sheetStore.js";
import { Field } from "../design/controls.js";
import { Notice } from "../design/parts.js";
import { formatNumber } from "../format.js";
import { plainRefusal } from "../panels/plain.js";
import { sendSize } from "../panels/typedSize.js";
import { fitInsets } from "../shell/insets.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { useModelTools } from "../state/modelContext.js";
import type { DrawnObject } from "../state/modelView.js";
import { formatQuantity, useUnits } from "../state/units.js";
import { shapeOf } from "./gestures.js";
import { settle, sizePlaces, type OnScreen, type SizeName } from "./sizePlaces.js";
import "./modelSizes.css";

/** The names of Parameters, by which the values are sent. */
const LABELS: Record<SizeName, string> = {
  width: "Width",
  depth: "Depth",
  floors: "Floors",
  floor_height: "Floor-to-floor height",
};

/** What the sizes keep clear of, in the plan and in 3D. */
const TAKEN = ".plan-handle, .sheet-label, .plan-north, .view-box, .view3d-modes";

/** The floors and the floor height of a sketch or an element; none for a bubble. */
function storeys(parameters: unknown): { floors?: number | null; floor_height?: number | null } {
  const p = parameters as {
    kind: string;
    shape?: Record<string, { floors?: number | null; floor_height?: number | null }>;
    floors?: number;
    floor_height?: number;
  };
  return p.kind === "block" ? p : (Object.values(p.shape ?? {})[0] ?? {});
}

export function ModelSizes({
  object: o,
  place,
  solid,
}: {
  object: DrawnObject;
  place: OnScreen;
  /** Whether the element is seen as a solid. */
  solid: boolean;
}) {
  const tools = useModelTools();
  const units = useUnits();
  // Measured again when a panel opens, closes or is resized.
  useShell((s) => s.panels);
  useShell((s) => s.shelf);
  useShell((s) => s.screen);
  useShell((s) => s.parametersWidth);
  // The names come a moment later.
  useSheet((s) => s.answer);
  const layer = useRef<HTMLDivElement>(null);
  const [refused, setRefused] = useState<Partial<Record<SizeName, string>>>({});

  const shape = o.answer === undefined ? null : shapeOf(o.answer.parameters);
  const places = shape === null ? [] : sizePlaces(shape, o.base, o.height, place, solid);
  const { floors, floor_height } = storeys(o.answer?.parameters ?? { kind: o.kind });
  const length = (v: number) =>
    units === null ? "–" : formatQuantity(v, "length", units, "field");
  const texts: Partial<Record<SizeName, string>> = {
    ...(shape?.type === "box" ? { width: length(shape.width), depth: length(shape.depth) } : {}),
    // A new sketch has none yet: they are typed here, as in Parameters.
    floors: floors == null ? "–" : formatNumber(floors, 0),
    floor_height: floor_height == null ? "–" : length(floor_height),
  };

  // Set in their places once their own sizes are known, after every drawing.
  useLayoutEffect(() => {
    const el = layer.current;
    const view = el?.parentElement;
    if (el === null || view == null) return;
    const boxes = [...el.children] as HTMLElement[];
    const { left, right, top, bottom } = fitInsets(view);
    const edge = Number.parseFloat(getComputedStyle(view).getPropertyValue("--space-7"));
    const { clientWidth: width, clientHeight: height } = view;
    const seen = view.getBoundingClientRect();
    const at = settle(
      boxes.map((b, i) => ({
        at: places[i]?.at ?? [0, 0],
        out: places[i]?.out ?? [0, 1],
        size: [b.offsetWidth, b.offsetHeight],
      })),
      [left + edge, top + edge, width - right - edge, height - bottom - edge],
      edge * 2,
      // Never over a handle, which would no longer be reached, nor over a name.
      [...view.querySelectorAll(TAKEN)].map((e) => {
        const r = e.getBoundingClientRect();
        return [r.left - seen.left, r.top - seen.top, r.right - seen.left, r.bottom - seen.top];
      }),
    );
    boxes.forEach((b, i) => {
      const [x, y] = at[i] ?? [0, 0];
      b.style.transform = `translate(${String(Math.round(x))}px, ${String(Math.round(y))}px)`;
    });
  });

  if (tools === null || units === null) return null;
  const size = (name: SizeName, word: string) => {
    const text = texts[name];
    if (text === undefined) return null;
    return (
      <div key={name} className="model-size" data-model-size={name}>
        <Field
          label={word}
          name={`${LABELS[name]} at the model`}
          value={text}
          onCommit={(typed) => {
            sendSize(tools, o.id, LABELS[name], typed).then(
              () => {
                setRefused({});
              },
              (e: unknown) => {
                const words = plainRefusal(e, LABELS[name], units);
                // Clicked away from the element: the sizes are gone, and the foot says it.
                if (layer.current === null) shellStore.getState().setStatus(words);
                else setRefused((r) => ({ ...r, [name]: words }));
              },
            );
          }}
        />
        {refused[name] !== undefined && <Notice role="alert">{refused[name]}</Notice>}
      </div>
    );
  };
  return (
    <div
      ref={layer}
      className="model-sizes"
      role="group"
      aria-label="Sizes of the chosen element"
      // What is typed or pressed here is not for the drawing beneath.
      onPointerDown={(e) => {
        e.stopPropagation();
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
      }}
    >
      {places.map((p) => (
        <div key={p.name} className="model-sizes-place">
          {p.name === "width" && size("width", "Width")}
          {p.name === "depth" && size("depth", "Depth")}
          {p.name === "floors" && (
            <>
              {size("floors", "Floors")}
              {size("floor_height", "Floor height")}
            </>
          )}
        </div>
      ))}
    </div>
  );
}
