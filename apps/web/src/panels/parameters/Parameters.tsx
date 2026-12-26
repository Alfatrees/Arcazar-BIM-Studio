/**
 * Parameters (B0.24 point 12, R35): every value the core has for what is chosen, at the right
 * edge of the new screen, only while something is chosen. The plot, a level, an element, a
 * sketch and a room come from one question of the core, `element_properties`; a side of the plot
 * and a grid, which it does not describe, have a form of their own. A value is read by the core
 * and sent as one command; a refusal stands below its value.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Fold } from "../../design/boxes.js";
import { Icon, IconButton } from "../../design/controls.js";
import type { IconName } from "../../design/icons.js";
import { ListItem, PlainButton } from "../../design/parts.js";
import { SidePanel } from "../../design/SidePanel.js";
import { PropertyCell, readable, useSpaceTypes } from "../../elements/PropertyCell.js";
import { usePlanning } from "../../planning/store.js";
import { useSite } from "../../plot-entry/site.js";
import { Edge, useLengths } from "../../rules/EdgeRoles.js";
import { control, laterOf } from "../../shell/commands.js";
import { docksShown, LEAST_SIDE, PANEL_LIMITS, parametersShown } from "../../shell/store.js";
import { isOff } from "../../shell/switches.js";
import { shellStore, useShell } from "../../shell/useShell.js";
import type {
  ElementPropertiesAnswer,
  Readiness,
  ShownProperty,
  ValueAnswer,
} from "../../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../../state/modelContext.js";
import { formatQuantity, useMeasure, useUnits } from "../../state/units.js";
import { ElementQuestions } from "../ElementQuestions.js";
import { PanelBoundary } from "../PanelBoundary.js";
import { plainRefusal } from "../plain.js";
import { askAi, SelectionProperties } from "../SelectionProperties.js";
import { GridBays } from "./GridBays.js";
import { grouped, setOf } from "./groups.js";

const tell = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

interface Kind {
  word: string;
  icon: IconName;
  /** The values that stand large at the head. */
  big: string[];
  /** Values that stand among the sizes drawn on the plan (`SelectionProperties`). */
  sized: string[];
}

const SITE: Kind = { word: "Plot", icon: "location", big: ["arc.site.plot_area"], sized: [] };
const KINDS: Record<string, Kind> = {
  site: SITE,
  level: { word: "Level", icon: "level", big: ["arc.level.elevation"], sized: [] },
  space: { word: "Room", icon: "room", big: [], sized: [] },
  grid: { word: "Grid", icon: "grid", big: [], sized: [] },
  block: {
    word: "Element",
    icon: "block",
    big: ["arc.built_up_area", "arc.footprint_area"],
    sized: [
      "arc.name",
      "arc.width",
      "arc.depth",
      "arc.block.floors",
      "arc.block.floor_height",
      "arc.overall_height",
      "arc.footprint_area",
      "arc.built_up_area",
    ],
  },
  sketch: {
    word: "Sketch, not yet an element",
    icon: "free",
    big: ["arc.area"],
    sized: ["arc.area", "arc.sketch.radius"],
  },
};

interface Found {
  id: string;
  kind: string;
  name: string;
  position: number;
  open: number;
  values: ShownProperty[];
}

/** What the core knows of the thing; null until it answers, `gone` when it has none of it. */
function useFound(id: string): Found | "gone" | null {
  const tools = useModelTools();
  const revision = useSnapshot()?.revision;
  const [found, setFound] = useState<{ id: string; is: Found | "gone" } | null>(null);
  useEffect(() => {
    if (tools === null) return;
    let live = true;
    const say = (is: Found | "gone") => {
      if (live) setFound({ id, is });
    };
    void (async () => {
      const [ready] = await tools.query<Readiness[]>("readiness", { element: id });
      if (ready === undefined) {
        say("gone");
        return;
      }
      const shown =
        ready.kind === "grid"
          ? { position: 0, properties: [] }
          : await tools.query<ElementPropertiesAnswer>("element_properties", { element: id });
      say({
        ...{ id, kind: ready.kind, name: ready.name, position: shown.position },
        ...{ open: ready.missing.length + ready.proposed.length },
        values: shown.properties.map(readable),
      });
    })().catch(() => {
      say("gone");
    });
    return () => {
      live = false;
    };
  }, [tools, id, revision]);
  return found?.id === id ? found.is : null;
}

/** The names of what holds this thing, each chosen by a press. */
function Path({ of }: { of: { id: string; name: string }[] }) {
  return (
    <p className="parameters-path">
      {of.map((o) => (
        <PlainButton
          key={o.id}
          className="link"
          aria-label={`Parameters of ${o.name}`}
          onClick={() => {
            shellStore.getState().choose(o.id, o.name);
          }}
        >
          {o.name}
        </PlainButton>
      ))}
    </p>
  );
}

interface HeadProps {
  kind: Kind;
  name: string;
  path?: { id: string; name: string }[];
  big?: { label: string; text: string }[];
}

function Head({ kind, name, path = [], big = [] }: HeadProps) {
  return (
    <>
      <div className="parameters-head">
        <Icon name={kind.icon} />
        <div>
          <h3 data-parameters-name>{name}</h3>
          <p>{kind.word}</p>
          {path.length > 0 && <Path of={path} />}
        </div>
      </div>
      {big.length > 0 && (
        <dl className="parameters-big">
          {big.map((b) => (
            <div key={b.label}>
              <dd>{b.text}</dd>
              <dt>{b.label}</dt>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

/** Tools that act on a thing drawn as an element or sketch; a room and a grid can be deleted. */
const DRAWN = [
  "home.modify.move",
  "home.modify.rotate",
  "home.modify.stretch",
  "concept.shape.move-a-corner",
  "home.modify.copy-on-the-canvas",
  "home.modify.mirror",
  "home.modify.array",
  "home.modify.delete",
];
const TOOLS: Record<string, string[]> = {
  block: DRAWN,
  sketch: DRAWN,
  space: ["home.modify.delete"],
  grid: ["home.modify.delete"],
};

function Tools({ kind, name }: { kind: string; name: string }) {
  const hand = useShell((s) => s.activeTool);
  const ai = control("panels.properties.change-with-ai");
  return (
    <div className="parameters-tools" role="toolbar" aria-label="Tools for what is chosen">
      {(TOOLS[kind] ?? []).map((id) => {
        const c = control(id);
        const later = laterOf(c);
        return (
          <IconButton
            key={id}
            icon={c.icon}
            label={c.label}
            control={id}
            active={hand === id}
            pressed={hand === id}
            {...(later === undefined
              ? {
                  onClick: () => {
                    shellStore.getState().use(c);
                  },
                }
              : { later })}
          />
        );
      })}
      {!isOff("web.chat") && (
        <IconButton
          icon="ai"
          label={ai.label}
          control={ai.id}
          onClick={() => {
            askAi(name);
          }}
        />
      )}
    </div>
  );
}

interface GroupProps {
  title: string;
  note?: string;
  first?: boolean;
  children: ReactNode;
}

function Part({ title, note, first = false, children }: GroupProps) {
  const [open, setOpen] = useState(first);
  return (
    <Fold
      title={title}
      {...(note === undefined ? {} : { note })}
      open={open}
      onToggle={() => {
        setOpen(!open);
      }}
    >
      {children}
    </Fold>
  );
}

/** Rows that lead on to what stands in this thing. */
function Inside({ title, rows }: { title: string; rows: { id: string; name: string }[] }) {
  if (rows.length === 0) return null;
  return (
    <Part title={title} note={String(rows.length)}>
      {rows.map((r) => (
        <ListItem
          key={r.id}
          className="shelf-row"
          onClick={() => {
            shellStore.getState().choose(r.id, r.name);
          }}
        >
          {r.name}
        </ListItem>
      ))}
    </Part>
  );
}

function Thing({ found }: { found: Found }) {
  const { id, name, values, position } = found;
  const tools = useModelTools();
  const units = useUnits();
  const spaceTypes = useSpaceTypes();
  const [refused, setRefused] = useState<Record<string, string>>({});
  const levels = usePlanning((p) => p.levels);
  const spaces = usePlanning((p) => p.spaces);
  const grids = usePlanning((p) => p.grids);
  const blocks = useSnapshot()?.objects ?? [];
  const kind = KINDS[found.kind] ?? {
    word: found.kind,
    icon: "block" as const,
    big: [],
    sized: [],
  };

  const nameOf = (block: string) => {
    const p = blocks.find((o) => o.id === block)?.answer?.parameters as
      { name?: string } | undefined;
    return p?.name ?? "Element";
  };
  const room = spaces.find((s) => s.id === id);
  const level = levels.find((l) => l.id === (room?.level ?? id));
  const block = level?.block ?? grids.find((g) => g.id === id)?.block;
  const path = [
    ...(found.kind === "site" || block !== undefined ? [] : [{ id: "site", name: "Plot" }]),
    ...(block === undefined ? [] : [{ id: block, name: nameOf(block) }]),
    ...(room === undefined || level === undefined ? [] : [{ id: level.id, name: level.label }]),
  ];
  const big = kind.big.flatMap((property) => {
    const p = values.find((v) => v.property === property);
    return p === undefined || p.text === "" ? [] : [{ label: p.label, text: p.text }];
  });
  if (room !== undefined && units !== null)
    big.push({ label: "Area", text: formatQuantity(room.area, "area", units) });

  const send = (p: ShownProperty, text: string) => {
    if (tools === null) return;
    void (async () => {
      const read = await tools.query<ValueAnswer>("read_property", {
        ...{ element: id, property: p.property, text },
      });
      await tools.apply({
        name: "object.set_properties",
        version: 1,
        args: {
          lines: [{ element: id, property: p.property, value: read.value, seen_at: position }],
        },
      });
      setRefused((all) =>
        Object.fromEntries(Object.entries(all).filter(([k]) => k !== p.property)),
      );
    })().catch((e: unknown) => {
      setRefused((all) => ({ ...all, [p.property]: plainRefusal(e, p.label, units) }));
    });
  };
  const confirm = (property: string) => {
    tools
      ?.apply({
        name: "property.confirm",
        version: 1,
        args: { lines: [{ element: id, property }] },
      })
      .catch(tell);
  };
  const groups = grouped(values, kind.sized);
  return (
    <>
      <Head kind={kind} name={name} path={path} big={big} />
      <Tools kind={found.kind} name={name} />
      {kind.sized.length > 0 && (
        <Part title="Sizes on the drawing" first>
          <SelectionProperties bare />
        </Part>
      )}
      {found.kind === "grid" && (
        <Part title="Bays" first>
          <GridBays id={id} />
        </Part>
      )}
      {found.kind === "block" && (
        <Part title="Questions about it" note={found.open === 0 ? "none" : String(found.open)}>
          <PanelBoundary code="web.properties.failed">
            <ElementQuestions element={id} />
          </PanelBoundary>
        </Part>
      )}
      {groups.map((g, i) => (
        <Part
          key={g.title}
          title={g.title === "Size" && kind.sized.length > 0 ? "More sizes" : g.title}
          note={setOf(g.values)}
          first={i === 0 && kind.sized.length === 0}
        >
          {g.values.map((p) => (
            <PropertyCell
              key={p.property}
              shown={p}
              name={p.label}
              spaceTypes={spaceTypes}
              refused={refused[p.property]}
              onSend={(text) => {
                send(p, text);
              }}
              onConfirm={() => {
                confirm(p.property);
              }}
            />
          ))}
        </Part>
      ))}
      {found.kind === "site" && <Sides />}
      <Inside
        title="Levels"
        rows={levels.filter((l) => l.block === id).map((l) => ({ id: l.id, name: l.label }))}
      />
      <Inside
        title="Rooms"
        rows={spaces.filter((s) => s.level === id).map((s) => ({ id: s.id, name: s.name }))}
      />
      <Inside
        title="Grid"
        rows={grids.filter((g) => g.block === id).map((g) => ({ id: g.id, name: "Grid" }))}
      />
    </>
  );
}

const sideName = (i: number) => `Edge ${String(i + 1)}`;

function Sides() {
  const plot = useSite().info?.plot ?? null;
  const lengths = useLengths(plot, true);
  const measure = useMeasure();
  if (plot === null) return null;
  return (
    <Part title="Sides" note={String(plot.edges.length)}>
      {plot.edges.map((_, i) => (
        <ListItem
          key={i}
          className="shelf-row"
          onClick={() => {
            shellStore.getState().choose("site", sideName(i), i);
          }}
        >
          {sideName(i)}
          <strong>{lengths?.[i] === undefined ? "–" : measure.length(lengths[i], "m")}</strong>
        </ListItem>
      ))}
    </Part>
  );
}

function Side({ index }: { index: number }) {
  const plot = useSite().info?.plot ?? null;
  const lengths = useLengths(plot, true);
  const measure = useMeasure();
  const edge = plot?.edges[index];
  if (edge === undefined) return <Gone />;
  const length = lengths?.[index];
  return (
    <>
      <Head
        kind={{ ...SITE, word: "Side of the plot" }}
        name={sideName(index)}
        path={[{ id: "site", name: "Plot" }]}
        big={[{ label: "Length", text: length === undefined ? "–" : measure.length(length, "m") }]}
      />
      <ul className="rules-edges">
        <Edge key={index} edge={edge} index={index} />
      </ul>
      <p className="panel-note">
        The length follows from the plot as it was entered. To change it, enter the plot again in
        Site.
      </p>
    </>
  );
}

const Gone = () => <p className="panel-note">This is no longer in the design.</p>;

function Chosen({ id }: { id: string }) {
  const side = useShell((s) => s.plotSide);
  const found = useFound(id);
  if (id === "site" && side !== null) return <Side key={side} index={side} />;
  if (found === null) return <p className="panel-note">Reading its values…</p>;
  if (found === "gone") return <Gone />;
  return <Thing key={id} found={found} />;
}

export function Parameters() {
  const id = useShell((s) => s.selection);
  const open = useShell((s) => docksShown(s) && parametersShown(s));
  const width = useShell((s) => s.parametersWidth);
  const clear = () => {
    shellStore.getState().select(null);
    document.querySelector<HTMLElement>("[data-plan]")?.focus();
  };
  return (
    <SidePanel
      id="parameters"
      side="right"
      title="Parameters"
      open={open}
      width={width}
      least={LEAST_SIDE}
      most={PANEL_LIMITS.maxWidth}
      onWidth={(w) => {
        shellStore.getState().setParametersWidth(w);
      }}
      onClose={clear}
      onEscape={clear}
    >
      <div className="shelf-body">
        <PanelBoundary code="web.properties.failed" message="This panel stopped working." showError>
          {id !== null && <Chosen id={id} />}
        </PanelBoundary>
      </div>
    </SidePanel>
  );
}
