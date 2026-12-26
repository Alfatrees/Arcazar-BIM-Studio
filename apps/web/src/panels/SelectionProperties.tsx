/**
 * B0.5 T18: the Properties panel for the selected object. Each value is the core's: its
 * parameters and values from the `object` question, its height from the display index, and its
 * rotation in degrees from the core's `angle` function. A typed value becomes one command.
 * B0.11 D1 (D-097): lengths and areas are shown and read in the project's units by the core
 * (`show`, `read`), and the element's levels and questions follow in their own error boundary.
 * B0.18 T14: a block's Name is typed here (D-129 item 5); the floor height is labelled as the
 * catalogue names it, "Floor-to-floor height", and its refusal is written in the project's units.
 */
import { useEffect, useMemo, useState } from "react";
import { shapeOf } from "../concept-canvas/gestures.js";
import { formatAngle, formatNumber } from "../format.js";
import type {
  AngleAnswer,
  ElementPropertiesAnswer,
  QuantityAnswer,
  QuantityKind,
  ShowAnswer,
  ShowItem,
} from "../state/generated/core-api.js";
import type { DrawnObject } from "../state/modelView.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { useUnits } from "../state/units.js";
import { control } from "../shell/commands.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { useAi } from "../agents/store.js";
import { RoomProperties } from "./RoomProperties.js";
import { Properties, type PropertyValue } from "./Properties.js";
import { ElementQuestions } from "./ElementQuestions.js";
import { PanelBoundary } from "./PanelBoundary.js";
import { committer } from "./propertyCommits.js";
import { plainRefusal } from "./plain.js";

const KIND_NAMES: Record<string, string> = {
  box: "Box",
  bubble: "Bubble",
  free: "Free shape",
  block: "Element",
};

/** Which command parameter each editable label sets. */
const NAMES: Record<string, string> = {
  Width: "width",
  Depth: "depth",
  Rotation: "rotation",
  Floors: "floors",
  "Floor-to-floor height": "floor_height",
  Area: "area",
};

/** The labels whose typed text is a length or an area, read by the core (B0.5 review). */
const QUANTITIES: Record<string, QuantityKind> = {
  Width: "length",
  Depth: "length",
  "Floor-to-floor height": "length",
  Area: "area",
};

const failure = (e: unknown) => (e instanceof Error ? e.message : String(e));
const tell = (e: unknown) => {
  shellStore.getState().setStatus(failure(e));
};

/** Change with AI: the box of Arcazar AI, with the chosen object named in it (B0.7). */
export function askAi(name: string | undefined): void {
  useAi.getState().setAsk(name === undefined ? "" : `Change "${name}": `);
  shellStore.getState().use(control("panels.properties.change-with-ai"));
}

/** With `bare`, the values alone: Parameters has the questions and the tools apart. */
export function SelectionProperties({ bare = false }: { bare?: boolean }) {
  const snapshot = useSnapshot();
  const tools = useModelTools();
  const selection = useShell((s) => s.selection);
  const units = useUnits();
  const o = snapshot?.objects.find((x) => x.id === selection);
  const shape = o?.answer === undefined ? null : shapeOf(o.answer.parameters);
  const rotation = shape?.type === "box" ? shape.rotation : null;
  const [degrees, setDegrees] = useState<{ radians: number; degrees: number } | null>(null);
  /** The core's texts for `asked`, in the project's units, with the object and measures they
   * are of. */
  const [texts, setTexts] = useState<{ of: string; texts: string[] } | null>(null);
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

  const asked = o?.answer === undefined || shape === null ? {} : measures(o, shape);
  const askedText = JSON.stringify(Object.values(asked));
  /** The object and the names of its measures: texts of an earlier answer for the same stay
   * shown until the new answer arrives, so the panel never blanks (pipeline run 48690365237). */
  const measured = `${o?.id ?? ""}:${Object.keys(asked).join(",")}`;
  const revision = snapshot?.revision;
  useEffect(() => {
    const items = JSON.parse(askedText) as ShowItem[];
    if (tools === null || items.length === 0) return;
    let live = true;
    void tools.query<ShowAnswer>("show", { values: items }).then((a) => {
      if (live) setTexts({ of: measured, texts: a.texts });
    }, tell);
    return () => {
      live = false;
    };
  }, [askedText, revision, tools, measured]);

  // A room is not drawn by the model: its own panel reads it from the core (B0.18 R48).
  if (o === undefined && selection !== null) return <RoomProperties id={selection} />;
  if (o === undefined || o.answer === undefined || shape === null)
    return <Properties onAskAi={askAi} />;
  const fresh = texts !== null && texts.of === measured;
  const labels = Object.keys(asked);
  /** The core's text for a length or an area of `label`: the latest answer for this object,
   * or "–" until the core has first answered. */
  const shown = (label: string) => {
    const i = labels.indexOf(label);
    return fresh && i >= 0 ? (texts.texts[i] ?? "–") : "–";
  };
  const a = o.answer;
  const p = a.parameters as {
    kind: string;
    name?: string;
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
  // A block's name is typed here (D-129 item 5); it is one `object.set_properties` of `arc.name`.
  if (o.kind === "block") values.push(row("Name", p.name ?? "", true));
  if (shape.type === "box") {
    values.push(
      row("Width", shown("Width"), true),
      row("Depth", shown("Depth"), true),
      row(
        "Rotation",
        degrees !== null && degrees.radians === shape.rotation ? formatAngle(degrees.degrees) : "–",
        true,
      ),
    );
  }
  if (shape.type === "bubble") {
    values.push(row("Area", shown("Area"), true), row("Radius", shown("Radius"), false));
  } else {
    values.push(
      row("Floors", floors == null ? "–" : formatNumber(floors, 0), true),
      row(
        "Floor-to-floor height",
        floorHeight == null ? "–" : shown("Floor-to-floor height"),
        true,
      ),
      row("Height", shown("Height"), false),
    );
    if (o.kind === "block") {
      values.push(
        row("Footprint", shown("Footprint"), false),
        row("Built-up area", shown("Built-up area"), false),
      );
    } else values.push(row("Area", shown("Area"), false));
  }

  // In the same queue as the other fields, so a name entered after a size waits for it.
  const rename = (text: string) => {
    if (tools === null || commitInOrder === null) return;
    commitInOrder
      .command(async () => {
        const seen = await tools.query<ElementPropertiesAnswer>("element_properties", {
          element: o.id,
        });
        return {
          name: "object.set_properties",
          version: 1,
          args: {
            lines: [
              { element: o.id, property: "arc.name", value: text.trim(), seen_at: seen.position },
            ],
          },
        };
      })
      .catch((e: unknown) => {
        shellStore.getState().setStatus(`Name: ${failure(e)}`);
      });
  };

  const commit = (label: string, text: string) => {
    if (label === "Name") {
      rename(text);
      return;
    }
    const name = NAMES[label];
    if (name === undefined || tools === null || commitInOrder === null) return;
    const kind = QUANTITIES[label];
    const read = async (): Promise<number> => {
      if (kind !== undefined) {
        // A length or an area is read by the core, as the field shows it (units, commas).
        try {
          const r = await tools.query<QuantityAnswer>("read", { text, quantity: kind });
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
    // A refusal's numbers are written in the project's units (R5).
    commitInOrder(o.id, name, read).catch((e: unknown) => {
      shellStore.getState().setStatus(plainRefusal(e, label, units));
    });
  };

  return (
    <Properties object={o.id} values={values} onCommit={commit} onAskAi={askAi} bare={bare}>
      {!bare && (
        <PanelBoundary key={o.id} code="web.properties.failed">
          <ElementQuestions element={o.id} />
        </PanelBoundary>
      )}
    </Properties>
  );
}

type Shape = NonNullable<ReturnType<typeof shapeOf>>;

/** The lengths and areas the panel shows for the object, by label, for the core to show in the
 * project's units: lengths as in a field being edited, areas to 0.01 of their unit (D-097). */
function measures(o: DrawnObject, shape: Shape): Record<string, ShowItem> {
  const a = o.answer;
  if (a === undefined) return {};
  const length = (value: number): ShowItem => ({ value, quantity: "length", context: "field" });
  const area = (value: number): ShowItem => ({ value, quantity: "area", context: "drawing" });
  const p = a.parameters as {
    kind: string;
    shape?: Record<string, { floor_height?: number | null }>;
    floor_height?: number;
  };
  const sketchShape = p.shape === undefined ? undefined : Object.values(p.shape)[0];
  const floorHeight = p.kind === "block" ? p.floor_height : sketchShape?.floor_height;
  const out: Record<string, ShowItem> = {};
  if (shape.type === "box") {
    out.Width = length(shape.width);
    out.Depth = length(shape.depth);
  }
  if (shape.type === "bubble") {
    out.Area = area(a.values.area ?? 0);
    out.Radius = length(a.values.radius ?? 0);
    return out;
  }
  if (floorHeight != null) out["Floor-to-floor height"] = length(floorHeight);
  out.Height = length(o.height);
  if (o.kind === "block") {
    out.Footprint = area(a.values.footprint_area ?? 0);
    out["Built-up area"] = area(a.values.built_up_area ?? 0);
  } else out.Area = area(a.values.area ?? 0);
  return out;
}
