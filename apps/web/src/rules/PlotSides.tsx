/**
 * B0.27 (R1 to R4, R6, R8): the sides of the plot as the core gives them, by letter. A person
 * marks the front; every other role is worked out and says so, and can be corrected. Bends
 * near 5 degrees say how they were read. Every change is one published command.
 */
import { useEffect, useRef, useState } from "react";
import { Button, SegmentedControl } from "../design/controls.js";
import { FormRow, PlainButton, TextInput } from "../design/parts.js";
import { shellStore } from "../shell/useShell.js";
import type { PlotSide, PlotSides, Role } from "../state/generated/core-api.js";
import { useModelTools, type ModelTools } from "../state/modelContext.js";
import { parseQuantity, useMeasure, useUnits } from "../state/units.js";
import { showAmount } from "./shown.js";
import { useOneSide } from "./oneSide.js";
import { useRules } from "./store.js";

const say = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

export const sideName = (s: PlotSide) => `Side ${s.letter}`;

/** The side an edge of the outline belongs to. */
export const sideOf = (sides: PlotSides | null, edge: number): PlotSide | undefined =>
  sides?.sides.find((s) => s.edges.includes(edge));

const edgeOf = (s: PlotSide) => s.edges[0] ?? 0;

/** Marks the side as the front, with the road it faces where that is known. */
export const markFront = (tools: ModelTools, edge: number, road_width: number | null) =>
  tools.apply({ name: "site.set_front", version: 1, args: { edge, road_width } });

export function Side({ side, onChoose }: { side: PlotSide; onChoose?: () => void }) {
  const tools = useModelTools();
  const units = useUnits();
  const measure = useMeasure();
  const [typed, setTyped] = useState<string | null>(null);
  const width = side.road_width ?? null;
  const role = side.role ?? null;
  const shown = typed ?? (width === null ? "" : showAmount(width, "m", units));
  // What this row last sent, until the core's answer is drawn: a role chosen right after a width
  // was typed carries that width.
  const sent = useRef<{ role: Role | null; road: number | null; second: boolean } | null>(null);
  useEffect(() => {
    sent.current = null;
  }, [side]);
  const name = sideName(side);
  const edge = edgeOf(side);
  const set = (next: Role | null, road: number | null, second = false) => {
    if (tools === null) return;
    sent.current = { role: next, road, second };
    const done =
      next === "front" && role !== "front" && !second
        ? markFront(tools, edge, road)
        : tools.apply({
            name: "site.set_side",
            version: 1,
            args: { edge, role: next, road_width: road },
          });
    done.catch((e: unknown) => {
      sent.current = null;
      say(e);
    });
  };
  const send = () => {
    if (typed === null) return;
    const text = typed.trim();
    setTyped(null);
    const last = sent.current;
    const now = (last === null ? role : last.role) ?? "side";
    try {
      const read =
        text === "" ? null : units === null ? Number(text) : parseQuantity(text, "length", units);
      // A road of no width is no road.
      const road = read === 0 ? null : read;
      if (road === null && (last === null ? width : last.road) === null) return;
      if (road === null) {
        // Without its road a second front is what the front makes of it again.
        const second = last?.second ?? (now === "front" && side.letter !== "A" && side.by != null);
        set(second ? null : now, null, second);
        return;
      }
      // A road at the rear that was worked out: the plot has two fronts, and no rear.
      const second = last?.second ?? (now === "rear" && side.worked_out);
      set(second ? "front" : now, road, second);
    } catch (e) {
      say(e);
    }
  };
  return (
    <li className="rules-edge" data-edge={edge} data-side={side.letter}>
      <span>
        {onChoose === undefined ? (
          name
        ) : (
          <PlainButton className="link" aria-label={`Parameters of ${name}`} onClick={onChoose}>
            {name}
          </PlainButton>
        )}
        <span className="rules-edge-length">{measure.length(side.length, "m")}</span>
      </span>
      <SegmentedControl<Role | "unknown">
        label={`${name}: role`}
        value={role ?? "unknown"}
        segments={[
          { value: "front", label: "Front" },
          { value: "side", label: "Side" },
          { value: "rear", label: "Rear" },
        ]}
        onChange={(next) => {
          if (next !== "unknown") set(next, sent.current === null ? width : sent.current.road);
        }}
      />
      <p className="rules-side-note" data-worked-out={side.worked_out}>
        {role === null ? (
          "Not known. Is this the rear?"
        ) : side.worked_out ? (
          "Worked out from the front."
        ) : side.by != null && (role !== "front" || side.letter !== "A") ? (
          <>
            {role === "front" ? "A second front. " : "Set by a person. "}
            <PlainButton
              className="link"
              aria-label={`${name}: work it out again`}
              onClick={() => {
                tools
                  ?.apply({
                    name: "site.set_side",
                    version: 1,
                    args: { edge, role: null, road_width: null },
                  })
                  .catch(say);
              }}
            >
              Work it out again
            </PlainButton>
          </>
        ) : null}
      </p>
      <FormRow label={role === "front" || role === null ? "Road width" : "Second road, width"}>
        <TextInput
          aria-label={`${name}: road width`}
          value={shown}
          placeholder={role === "front" ? "" : "No road"}
          onChange={(e) => {
            setTyped(e.target.value);
          }}
          onBlur={send}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
            if (e.key === "Escape") setTyped(null);
          }}
        />
      </FormRow>
    </li>
  );
}

/** The bends near the limit: how each was read, and the other reading. */
function Bends({ sides }: { sides: PlotSides }) {
  const tools = useModelTools();
  const set = (vertex: number, joined: boolean | null) => () => {
    tools?.apply({ name: "site.set_bend", version: 1, args: { vertex, joined } }).catch(say);
  };
  const at = (vertex: number, joined: boolean) => {
    const after = sideOf(sides, vertex)?.letter ?? "";
    if (joined) return `side ${after}`;
    const count = sides.sides.reduce((n, s) => n + s.edges.length, 0);
    return `sides ${sideOf(sides, (vertex + count - 1) % count)?.letter ?? ""} and ${after}`;
  };
  return (
    <ul className="rules-bends" aria-label="Slight bends">
      {sides.bends.map((b) => (
        <li key={b.vertex} data-bend={b.vertex}>
          <span>
            {b.joined ? `One side: ${at(b.vertex, true)}` : `Two sides: ${at(b.vertex, false)}`}
            {b.degrees != null && `, a bend of ${b.degrees.toFixed(1)}°`}
            {b.by == null ? ". From 5° on a bend starts a new side." : ". Set by a person."}
          </span>
          <Button onClick={set(b.vertex, !b.joined)}>
            {b.joined ? "Split here" : "Join them"}
          </Button>
          {b.by != null && <Button onClick={set(b.vertex, null)}>By the rule</Button>}
        </li>
      ))}
    </ul>
  );
}

/** Once for a stored project whose buildable area the rule of 5 degrees changed (R8). */
export function OneSideNotice() {
  const measure = useMeasure();
  const change = useOneSide();
  if (change === null) return null;
  return (
    <div className="rules-proposal" role="group" aria-label="The buildable area changed">
      <p>
        {`A side that bends by less than 5° now counts as one side with one setback. The buildable area is ${measure.area(change.now)}; it was ${measure.area(change.before)}. Nothing you drew was moved.`}
      </p>
      <Button onClick={change.understood}>Understood</Button>
    </div>
  );
}

export function PlotSidesList({ shown }: { shown: boolean }) {
  const sides = useRules((s) => s.sides);
  const listEdges = useRules((s) => s.listEdges);
  useEffect(() => {
    listEdges(shown);
    return () => {
      listEdges(false);
    };
  }, [listEdges, shown]);
  if (sides === null || sides.sides.length === 0) return null;
  return (
    <section className="rules-section" aria-label="Sides of the plot">
      <h3>Sides of the plot</h3>
      {sides.front_needed ? (
        <p className="rules-ask">
          Which side is the front? Choose its letter on the plan, or Front below. The other sides
          follow from it.
        </p>
      ) : sides.rear_needed ? (
        <p className="rules-ask">The rear side is not clear on this plot. Mark it.</p>
      ) : (
        <p className="panel-note">A is the front. The letters go round anticlockwise.</p>
      )}
      <OneSideNotice />
      <ul className="rules-edges">
        {sides.sides.map((s) => (
          <Side
            key={edgeOf(s)}
            side={s}
            onChoose={() => {
              shellStore.getState().choose("site", sideName(s), edgeOf(s));
            }}
          />
        ))}
      </ul>
      {sides.bends.length > 0 && <Bends sides={sides} />}
    </section>
  );
}
