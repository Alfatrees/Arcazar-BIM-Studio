/**
 * B0.5 T18: the Properties panel for the selected object. Each value is the core's: its
 * parameters and values from the `object` question, its height from the display index, and its
 * rotation in degrees from the core's `angle` function. A typed value becomes one command.
 */
import { useEffect, useMemo, useState } from "react";
import { shapeOf } from "../concept-canvas/gestures.js";
import { formatAngle, formatArea, formatLength, formatNumber } from "../format.js";
import type { AngleAnswer, QuantityAnswer, QuantityKind } from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { Properties, type PropertyValue } from "./Properties.js";
import { committer } from "./propertyCommits.js";

const KIND_NAMES: Record<string, string> = {
  box: "Box",
  bubble: "Bubble",
  free: "Free shape",
  block: "Block",
};

/** Which command parameter each editable label sets. */
const NAMES: Record<string, string> = {
  Width: "width",
  Depth: "depth",
  Rotation: "rotation",
  Floors: "floors",
  "Floor height": "floor_height",
  Area: "area",
};

/** The labels whose typed text is a length or an area, read by the core (B0.5 review). */
const QUANTITIES: Record<string, QuantityKind> = {
  Width: "length",
  Depth: "length",
  "Floor height": "length",
  Area: "area",
};

const failure = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function SelectionProperties() {
  const snapshot = useSnapshot();
  const tools = useModelTools();
  const selection = useShell((s) => s.selection);
  const o = snapshot?.objects.find((x) => x.id === selection);
  const shape = o?.answer === undefined ? null : shapeOf(o.answer.parameters);
  const rotation = shape?.type === "box" ? shape.rotation : null;
  const [degrees, setDegrees] = useState<{ radians: number; degrees: number } | null>(null);
  /** Typed values go to the core one at a time, each built from the object as it then is. */
  const commitInOrder = useMemo(() => (tools === null ? null : committer(tools)), [tools]);

  useEffect(() => {
    if (rotation === null || tools === null) return;
    let live = true;
    void tools.call<AngleAnswer>("angle", { radians: rotation }).then((a) => {
      if (live) setDegrees({ radians: rotation, degrees: a.degrees });
    });
    return () => {
      live = false;
    };
  }, [rotation, tools]);

  if (o === undefined || o.answer === undefined || shape === null) return <Properties />;
  const a = o.answer;
  const p = a.parameters as {
    kind: string;
    shape?: Record<string, { floors?: number | null; floor_height?: number | null }>;
    floors?: number;
    floor_height?: number;
  };
  const sketchShape = p.shape === undefined ? undefined : Object.values(p.shape)[0];
  const floors = p.kind === "block" ? p.floors : sketchShape?.floors;
  const floorHeight = p.kind === "block" ? p.floor_height : sketchShape?.floor_height;
  const row = (label: string, value: string, editable: boolean): PropertyValue => ({
    label,
    value,
    editable,
  });
  const kind = KIND_NAMES[o.kind] ?? o.kind;
  const values: PropertyValue[] = [row("Kind", kind, false)];
  if (shape.type === "box") {
    values.push(
      row("Width", formatLength(shape.width, "m"), true),
      row("Depth", formatLength(shape.depth, "m"), true),
      row(
        "Rotation",
        degrees !== null && degrees.radians === shape.rotation ? formatAngle(degrees.degrees) : "–",
        true,
      ),
    );
  }
  if (shape.type === "bubble") {
    values.push(
      row("Area", formatArea(a.values.area ?? 0), true),
      row("Radius", formatLength(a.values.radius ?? 0, "m"), false),
    );
  } else {
    values.push(
      row("Floors", floors == null ? "–" : formatNumber(floors, 0), true),
      row("Floor height", floorHeight == null ? "–" : formatLength(floorHeight, "m"), true),
      row("Height", formatLength(o.height, "m"), false),
    );
    if (o.kind === "block") {
      values.push(
        row("Footprint", formatArea(a.values.footprint_area ?? 0), false),
        row("Built-up area", formatArea(a.values.built_up_area ?? 0), false),
      );
    } else values.push(row("Area", formatArea(a.values.area ?? 0), false));
  }

  const commit = (label: string, text: string) => {
    const name = NAMES[label];
    if (name === undefined || tools === null || commitInOrder === null) return;
    const kind = QUANTITIES[label];
    const read = async (): Promise<number> => {
      if (kind !== undefined) {
        // A length or an area is read by the core, as the field shows it (units, commas).
        try {
          const r = await tools.call<QuantityAnswer>("readQuantity", {
            text,
            kind,
            display_units: "m",
          });
          return r.value;
        } catch (e) {
          throw new Error(`${label}: ${failure(e)}`, { cause: e });
        }
      }
      const value = Number.parseFloat(text);
      if (!Number.isFinite(value)) throw new Error(`${label}: type a number.`);
      if (name !== "rotation") return value;
      return (await tools.call<AngleAnswer>("angle", { degrees: value })).radians;
    };
    commitInOrder(o.id, name, read).catch((e: unknown) => {
      shellStore.getState().setStatus(failure(e));
    });
  };

  return <Properties values={values} onCommit={commit} />;
}
