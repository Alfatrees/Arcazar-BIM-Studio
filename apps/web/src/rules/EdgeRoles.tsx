/**
 * B0.6 module J (spec section 5, edge roles): each plot edge's role and road width, which the
 * setbacks follow. The core proposes the roles; the designer can change any. Each change is
 * the published command `site.set_edge`, so it can be undone and an agent can do the same.
 */
import { FormRow, PlainButton, TextInput } from "../design/parts.js";
import { useEffect, useRef, useState } from "react";
import type {
  EdgeData,
  MeasureAnswer,
  Plot,
  ProposedRole,
  Role,
} from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";
import { parseQuantity, useMeasure, useUnits } from "../state/units.js";
import { shellStore } from "../shell/useShell.js";
import { Button, SegmentedControl } from "../design/controls.js";
import { frontMissing, ROLE_WORDS, setRoles } from "./edges.js";
import { OneSideNotice } from "./PlotSides.js";
import { showAmount } from "./shown.js";
import { useRules } from "./store.js";

const say = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

/** The length of each edge, measured by the core; null until it has answered for this plot. */
export function useLengths(plot: Plot | null, wanted: boolean): number[] | null {
  const tools = useModelTools();
  const [found, setFound] = useState<{ plot: Plot; lengths: number[] } | null>(null);
  useEffect(() => {
    if (tools === null || plot === null || !wanted) return;
    let live = true;
    const points = [...plot.outline, ...plot.outline.slice(0, 1)].map(([x, y]) => [x, y]);
    tools.call<MeasureAnswer>("measure", { points }).then((a) => {
      if (live) setFound({ plot, lengths: a.lengths });
    }, say);
    return () => {
      live = false;
    };
  }, [tools, plot, wanted]);
  return found !== null && found.plot === plot ? found.lengths : null;
}

interface EdgeProps {
  edge: EdgeData;
  index: number;
  length?: number;
  /** Opens the side's Parameters from its name. */
  onChoose?: () => void;
}

export function Edge({ edge, index, length, onChoose }: EdgeProps) {
  const tools = useModelTools();
  const units = useUnits();
  const measure = useMeasure();
  const [typed, setTyped] = useState<string | null>(null);
  const width = edge.road_width ?? null;
  const shown = typed ?? (width === null ? "" : showAmount(width, "m", units));
  // What this row last sent, until the core's answer is drawn: a role chosen right after a width
  // was typed (or the other way round) carries the other value as sent, not as last drawn.
  const sent = useRef<{ role: Role; road_width: number | null } | null>(null);
  useEffect(() => {
    sent.current = null;
  }, [edge.role, edge.road_width]);
  const set = (role: Role, road_width: number | null) => {
    sent.current = { role, road_width };
    tools
      ?.apply({ name: "site.set_edge", version: 1, args: { index, role, road_width } })
      .catch((e: unknown) => {
        // Refused: what was sent is not the edge, so the next change starts from the drawn one.
        sent.current = null;
        say(e);
      });
  };
  const send = () => {
    if (typed === null) return;
    const text = typed.trim();
    setTyped(null);
    const role = sent.current?.role ?? edge.role;
    if (text === "") {
      set(role, null);
      return;
    }
    try {
      set(role, units === null ? Number(text) : parseQuantity(text, "length", units));
    } catch (e) {
      say(e);
    }
  };
  const name = `Edge ${String(index + 1)}`;
  return (
    <li className="rules-edge" data-edge={index}>
      <span>
        {onChoose === undefined ? (
          name
        ) : (
          <PlainButton className="link" aria-label={`Parameters of ${name}`} onClick={onChoose}>
            {name}
          </PlainButton>
        )}
        {length !== undefined && (
          <span className="rules-edge-length">{measure.length(length, "m")}</span>
        )}
      </span>
      <SegmentedControl<Role>
        label={`${name}: role`}
        value={edge.role}
        segments={[
          { value: "front", label: "Front" },
          { value: "side", label: "Side" },
          { value: "rear", label: "Rear" },
        ]}
        onChange={(role) => {
          set(role, sent.current === null ? width : sent.current.road_width);
        }}
      />
      <FormRow label="Road width">
        <TextInput
          aria-label={`${name}: road width`}
          value={shown}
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

/** The roles the core proposes, until the person accepts them or marks the edges otherwise. */
function Proposal({ plot, proposed }: { plot: Plot; proposed: ProposedRole[] }) {
  const tools = useModelTools();
  const busy = useRef(false);
  return (
    <div className="rules-proposal" role="group" aria-label="Proposed roles">
      <p>
        {proposed
          .map(
            ({ index, role }) =>
              `Edge ${String(index + 1)} looks like the ${ROLE_WORDS[role]}${
                role === "front" ? ", since it has a road" : ""
              }.`,
          )
          .join(" ")}
      </p>
      <Button
        onClick={() => {
          if (tools === null || busy.current) return;
          busy.current = true;
          setRoles(tools, plot, proposed)
            .catch(say)
            .finally(() => {
              busy.current = false;
            });
        }}
      >
        Use these roles
      </Button>
    </div>
  );
}

interface EdgeRolesProps {
  /** False while it stands behind another panel: the plan does not number the edges. */
  shown?: boolean;
  /** Each edge says its length, as in the panel Site of the new screen. */
  measured?: boolean;
}

export function EdgeRoles({ shown = true, measured = false }: EdgeRolesProps) {
  const plot = useRules((s) => s.plot);
  const proposed = useRules((s) => s.results?.proposed_roles) ?? [];
  const listEdges = useRules((s) => s.listEdges);
  const lengths = useLengths(plot, measured);
  useEffect(() => {
    listEdges(shown);
    return () => {
      listEdges(false);
    };
  }, [listEdges, shown]);
  if (plot === null) return null;
  return (
    <section className="rules-section" aria-label="Plot edges">
      <h3>Plot edges</h3>
      {frontMissing(plot.edges) ? (
        <p className="rules-ask">
          Which edge faces the road? Choose its number on the plan, or Front below. A corner plot
          can have two.
        </p>
      ) : (
        <p className="panel-note">The edges are numbered on the plan.</p>
      )}
      <OneSideNotice />
      {proposed.length > 0 && <Proposal plot={plot} proposed={proposed} />}
      <ul className="rules-edges">
        {plot.edges.map((e, i) => (
          <Edge
            key={i}
            edge={e}
            index={i}
            {...(measured
              ? {
                  onChoose: () => {
                    shellStore.getState().choose("site", `Edge ${String(i + 1)}`, i);
                  },
                }
              : {})}
            {...(lengths?.[i] === undefined ? {} : { length: lengths[i] })}
          />
        ))}
      </ul>
    </section>
  );
}
