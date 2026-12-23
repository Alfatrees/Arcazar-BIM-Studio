/**
 * B0.12 module E (R15): the Programme panel, one tab per Program tool. Area schedule: a template
 * picker and the programme's totals. Room list: each row's count and size, editable. Area
 * targets: each row's target beside the area drawn for it, on its own storey (D-130). Adjacency
 * matrix: the relationship of each pair of space types in the programme.
 *
 * B0.18 (R13): the programme can start empty as well as from a template, and the Room list
 * offers "Add room" (a name, a space type, an area and a count): the architect's own room. An
 * own row's name, type, area and count can be edited, and the row removed. The core's refusal
 * is shown beside the row or the form. Every length and area typed and shown here (the
 * schedule, the room list, the targets and the totals) goes through the one units function
 * (`state/units.ts`), in the project's units (B0.18 R14).
 *
 * Every figure comes from the core (`programme.totals`, `relations`, `templates`) and is shown by
 * the shared format functions; nothing here adds or measures. Each edit sends one
 * `programme.set` or `adjacency.set`, so undo and redo work as for any command.
 */
import { Notice, Select, Table, TextInput } from "../design/parts.js";
import { Fragment, useEffect, useRef, useState } from "react";
import { Button, fieldLeft, fieldSends, IconButton, type FieldEnd } from "../design/controls.js";
import { planted } from "../panels/PanelBoundary.js";
import { readCount } from "./count.js";
import type {
  PairRule,
  Programme,
  ProjectInfo,
  Relation,
  Row2,
  RowTotal,
  SpaceTypeInfo,
  TemplateInfo,
  TotalsAnswer,
} from "../state/generated/core-api.js";
import { useModelTools, useSnapshot, type ModelTools } from "../state/modelContext.js";
import type { ProgrammeTab } from "../shell/store.js";
import { formatQuantity, parseQuantity, useUnits, type ProjectUnits } from "../state/units.js";
import { shellStore } from "../shell/useShell.js";
import "./programme.css";

const tell = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

/** What the panel reads from the core, again after every change of the model. */
interface Read {
  programme: Programme | null;
  totals: TotalsAnswer | null;
  relations: PairRule[];
  templates: TemplateInfo[];
  spaceTypes: SpaceTypeInfo[];
}

function useProgramme(tools: ModelTools | null): Read | null {
  const revision = useSnapshot()?.revision;
  const [read, setRead] = useState<Read | null>(null);
  useEffect(() => {
    if (tools === null) return;
    let live = true;
    const load = async (): Promise<Read> => {
      const project = await tools.query<ProjectInfo>("project", {});
      const programme = project.programme ?? null;
      const [totals, relations, templates, spaceTypes] = await Promise.all([
        programme === null
          ? Promise.resolve(null)
          : tools.query<TotalsAnswer>("programme.totals", {}),
        tools.query<PairRule[]>("relations", {}),
        tools.query<TemplateInfo[]>("templates", {}),
        tools.query<SpaceTypeInfo[]>("space_types", {}),
      ]);
      return { programme, totals, relations, templates, spaceTypes };
    };
    load().then((r) => {
      if (live) setRead(r);
    }, tell);
    return () => {
      live = false;
    };
  }, [tools, revision]);
  return read;
}

/** A row's name: an own room's name (B0.18); otherwise its type's label, and its level when the
 * programme gives one. */
const rowName = (r: RowTotal) => r.name ?? (r.level == null ? r.label : `${r.label}, ${r.level}`);

export function ProgrammePanel({ tab }: { tab: ProgrammeTab }) {
  if (planted("web.programme.panel")) throw new Error("A fault planted by a test.");
  const tools = useModelTools();
  const read = useProgramme(tools);
  const units = useUnits();
  // B0.18 T10 review: a change is built from the programme on screen. While one is on its way,
  // the panel's controls are disabled and a further change is ignored, until the programme
  // read after it arrives; so two quick changes never build on the same, stale programme.
  const sending = useRef<Read | null>(null);
  const [sentFrom, setSentFrom] = useState<Read | null>(null);
  if (tools === null || read === null || units === null)
    return <p className="panel-note">Reading the programme…</p>;
  const busy = sentFrom !== null && sentFrom === read;
  const once: ModelTools = {
    ...tools,
    apply: (command) => {
      if (sending.current !== null && sending.current === read) return new Promise(() => {});
      sending.current = read;
      setSentFrom(read);
      return tools.apply(command).catch((e: unknown) => {
        sending.current = null;
        setSentFrom(null);
        throw e;
      });
    },
  };
  const setProgramme = (programme: Programme) =>
    once.apply({ name: "programme.set", version: 1, args: { programme } });
  const body = () => {
    switch (tab) {
      case "schedule":
        return <Schedule tools={once} read={read} units={units} />;
      case "rooms":
        return <RoomList read={read} units={units} onChange={setProgramme} />;
      case "targets":
        return <Targets read={read} units={units} />;
      case "matrix":
        return <Matrix tools={once} read={read} />;
    }
  };
  return (
    <fieldset className="programme-sending" disabled={busy} aria-busy={busy}>
      {body()}
    </fieldset>
  );
}

function Empty() {
  return (
    <p className="panel-note" data-programme-empty>
      No programme yet. In Area schedule, use a template or start empty; or add a room in Room list.
    </p>
  );
}

function Schedule({ tools, read, units }: { tools: ModelTools; read: Read; units: ProjectUnits }) {
  const [chosen, setChosen] = useState(read.programme?.template ?? "");
  const use = () => {
    void (async () => {
      const made = await tools.query<{ programme: Programme }>("programme.from_template", {
        template: chosen,
      });
      await tools.apply({ name: "programme.set", version: 1, args: { programme: made.programme } });
    })().catch(tell);
  };
  const empty = () => {
    const programme: Programme = { circulation: 0, rows: [] };
    tools.apply({ name: "programme.set", version: 1, args: { programme } }).catch(tell);
  };
  const t = read.totals?.totals;
  return (
    <div className="programme">
      <div className="programme-pick">
        <label className="field">
          <span className="field-label">Template</span>
          <Select
            look="row"
            value={chosen}
            onChange={(e) => {
              setChosen(e.currentTarget.value);
            }}
          >
            {chosen === "" && <option value="">Choose a template</option>}
            {read.templates.map((x) => (
              <option key={x.template} value={x.template}>
                {x.label}
              </option>
            ))}
          </Select>
        </label>
        <div className="actions">
          <Button
            tone="accent"
            onClick={() => {
              if (chosen === "") shellStore.getState().setStatus("Choose a template first.");
              else use();
            }}
          >
            Use template
          </Button>
          <Button onClick={empty}>Start empty</Button>
        </div>
      </div>
      {t === undefined ? (
        <Empty />
      ) : (
        <>
          <Table className="programme-table">
            <thead>
              <tr>
                <th scope="col">Space</th>
                <th scope="col">Count</th>
                <th scope="col">Area</th>
              </tr>
            </thead>
            <tbody>
              {t.rows.map((r, i) => (
                <tr
                  key={i}
                  className={r.outdoor ? "is-outdoor" : undefined}
                  data-schedule-row={rowName(r)}
                >
                  <th scope="row">{rowName(r)}</th>
                  <td>{r.count}</td>
                  <td data-row-area>{formatQuantity(r.area, "area", units)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <dl className="programme-totals">
            <dt>Carpet area</dt>
            <dd data-total="carpet">{formatQuantity(t.carpet, "area", units)}</dd>
            <dt>Circulation</dt>
            <dd data-total="circulation">{formatQuantity(t.circulation, "area", units)}</dd>
            <dt>Gross area</dt>
            <dd data-total="gross">{formatQuantity(t.gross, "area", units)}</dd>
            <dt>Outdoor, not counted</dt>
            <dd data-total="outdoor">{formatQuantity(t.outdoor, "area", units)}</dd>
          </dl>
        </>
      )}
    </div>
  );
}

const PRESETS = ["S", "M", "L"];

/** A value typed in place: Enter or leaving the box sends it, Escape puts the shown one back;
 * leaving the window or tab keeps it unsent. The same rule as the Properties fields (B0.18 T22). */
function CellInput({
  name,
  value,
  className,
  numeric = false,
  onCommit,
}: {
  name: string;
  value: string;
  className: string;
  numeric?: boolean;
  onCommit: (text: string) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const finish = (end: FieldEnd, text: string | null) => {
    if (end !== "away") setTyped(null);
    const sent = fieldSends(end, text, value);
    if (sent !== null) onCommit(sent);
  };
  return (
    <TextInput
      look="row"
      className={className}
      aria-label={name}
      inputMode={numeric ? "numeric" : undefined}
      value={typed ?? value}
      onChange={(e) => {
        setTyped(e.currentTarget.value);
      }}
      onBlur={() => {
        finish(fieldLeft(document.hasFocus()), typed);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish("enter", e.currentTarget.value);
        if (e.key === "Escape") finish("escape", typed);
      }}
    />
  );
}

/** The core's words for a refusal. */
const words = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** A programme with one row more; an empty one is started when there is none (R13). */
const withRow = (p: Programme | null, row: Row2): Programme =>
  p === null ? { circulation: 0, rows: [row] } : { ...p, rows: [...p.rows, row] };

/** B0.18 (R13): "Add room": the architect's own room, a name, a space type, an area and a count. */
function AddRoom({
  read,
  units,
  onChange,
}: {
  read: Read;
  units: ProjectUnits;
  onChange: (p: Programme) => Promise<unknown>;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState(read.spaceTypes[0]?.type ?? "");
  const [area, setArea] = useState("");
  const [count, setCount] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const add = () => {
    let size: number;
    try {
      size = parseQuantity(area, "area", units);
    } catch (e) {
      setError(words(e));
      return;
    }
    const n = readCount(count);
    if (typeof n !== "number") {
      setError(n.refused);
      return;
    }
    const row: Row2 = { name, type, count: n, size: { area: size } };
    onChange(withRow(read.programme, row)).then(
      () => {
        setError(null);
        setName("");
        setArea("");
        setCount("1");
      },
      (e: unknown) => {
        setError(words(e));
      },
    );
  };
  return (
    <div className="programme-add" role="group" aria-label="New room">
      <label className="field">
        <span className="field-label">Name</span>
        <TextInput
          look="row"
          aria-label="New room: name"
          value={name}
          onChange={(e) => {
            setName(e.currentTarget.value);
          }}
        />
      </label>
      <label className="field">
        <span className="field-label">Space type</span>
        <Select
          look="row"
          aria-label="New room: space type"
          value={type}
          onChange={(e) => {
            setType(e.currentTarget.value);
          }}
        >
          {read.spaceTypes.map((t) => (
            <option key={t.type} value={t.type}>
              {t.label}
            </option>
          ))}
        </Select>
      </label>
      <label className="field">
        <span className="field-label">Area</span>
        <TextInput
          look="row"
          aria-label="New room: area"
          value={area}
          onChange={(e) => {
            setArea(e.currentTarget.value);
          }}
        />
      </label>
      <label className="field">
        <span className="field-label">Count</span>
        <TextInput
          look="row"
          aria-label="New room: count"
          inputMode="numeric"
          value={count}
          onChange={(e) => {
            setCount(e.currentTarget.value);
          }}
        />
      </label>
      <Button tone="accent" onClick={add}>
        Add room
      </Button>
      {error !== null && (
        <Notice role="alert" data-room-error="new">
          {error}
        </Notice>
      )}
    </div>
  );
}

function RoomList({
  read,
  units,
  onChange,
}: {
  read: Read;
  units: ProjectUnits;
  onChange: (p: Programme) => Promise<unknown>;
}) {
  // A refusal belongs to the programme it was given for: once the programme changes (an Undo,
  // a removed row), it is no longer shown, so it never lands beside another room.
  const [refused, setRefused] = useState<{
    row: number;
    message: string;
    of: Programme | null;
  } | null>(null);
  const p = read.programme;
  const rows = read.totals?.totals.rows;
  const form = <AddRoom read={read} units={units} onChange={onChange} />;
  if (p === null || rows === undefined)
    return (
      <div className="programme">
        <Empty />
        {form}
      </div>
    );
  const send = (i: number, next: Programme) => {
    onChange(next).then(
      () => {
        setRefused(null);
      },
      (e: unknown) => {
        setRefused({ row: i, message: words(e), of: p });
      },
    );
  };
  const change = (i: number, row: Partial<Row2>) => {
    send(i, { ...p, rows: p.rows.map((r, j) => (j === i ? { ...r, ...row } : r)) });
  };
  return (
    <div className="programme">
      <Table className="programme-table programme-rooms">
        <thead>
          <tr>
            <th scope="col">Space</th>
            <th scope="col">Count</th>
            <th scope="col">Size</th>
            <th scope="col">Required</th>
            <th scope="col" aria-label="Remove" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const size = p.rows[i]?.size;
            const name = rowName(r);
            const own = r.name != null;
            return (
              <Fragment key={i}>
                <tr data-room-row={i} data-own-row={own ? name : undefined}>
                  <th scope="row">
                    {own ? (
                      <div className="programme-own">
                        <CellInput
                          name={`${name}: name`}
                          className="programme-name"
                          value={name}
                          onCommit={(text) => {
                            change(i, { name: text });
                          }}
                        />
                        <Select
                          look="bare"
                          className="programme-cell"
                          aria-label={`${name}: space type`}
                          value={r.type}
                          onChange={(e) => {
                            change(i, { type: e.currentTarget.value });
                          }}
                        >
                          {read.spaceTypes.map((t) => (
                            <option key={t.type} value={t.type}>
                              {t.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    ) : (
                      name
                    )}
                  </th>
                  <td>
                    <CellInput
                      name={`${name}: count`}
                      className="programme-count"
                      numeric
                      value={String(r.count)}
                      onCommit={(text) => {
                        const n = readCount(text);
                        if (typeof n === "number") change(i, { count: n });
                        else setRefused({ row: i, message: n.refused, of: p });
                      }}
                    />
                  </td>
                  <td>
                    {typeof size === "string" ? (
                      <Select
                        look="bare"
                        className="programme-cell"
                        aria-label={`${name}: size`}
                        value={size}
                        onChange={(e) => {
                          change(i, { size: e.currentTarget.value });
                        }}
                      >
                        {PRESETS.map((x) => (
                          <option key={x} value={x}>
                            {x}
                          </option>
                        ))}
                      </Select>
                    ) : size !== undefined && !Array.isArray(size) ? (
                      <CellInput
                        name={`${name}: area`}
                        className="programme-area"
                        value={formatQuantity(size.area, "area", units, "field")}
                        onCommit={(text) => {
                          try {
                            change(i, { size: { area: parseQuantity(text, "area", units) } });
                          } catch (e) {
                            setRefused({ row: i, message: words(e), of: p });
                          }
                        }}
                      />
                    ) : (
                      <span aria-label={`${name}: size`}>
                        {formatQuantity(r.width, "length", units, "field")} by{" "}
                        {formatQuantity(r.depth, "length", units, "field")}
                      </span>
                    )}
                  </td>
                  <td data-required>{formatQuantity(r.area, "area", units)}</td>
                  <td>
                    <IconButton
                      kind="head"
                      size="sm"
                      icon="close"
                      label={`Remove ${name}`}
                      onClick={() => {
                        send(i, { ...p, rows: p.rows.filter((_, j) => j !== i) });
                      }}
                    />
                  </td>
                </tr>
                {refused?.row === i && refused.of === p && (
                  <tr>
                    <td colSpan={5}>
                      <Notice role="alert" data-room-error={i}>
                        {refused.message}
                      </Notice>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </Table>
      {form}
    </div>
  );
}

function Targets({ read, units }: { read: Read; units: ProjectUnits }) {
  const rows = read.totals?.totals.rows;
  if (rows === undefined) return <Empty />;
  // Each row's drawn area on its own storey, or why there is none (D-130), from the core.
  const placed = read.totals?.placed_rows ?? [];
  return (
    <Table className="programme-table">
      <thead>
        <tr>
          <th scope="col">Space</th>
          <th scope="col">Target</th>
          <th scope="col">Drawn, this type and floor</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => {
          const drawn = placed[i];
          return (
            <tr key={i} data-target-row={i}>
              <th scope="row">{rowName(r)}</th>
              <td data-target>{formatQuantity(r.area, "area", units)}</td>
              <td data-drawn>{drawn?.note ?? formatQuantity(drawn?.placed ?? 0, "area", units)}</td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

const RELATIONS: Relation[] = ["adjacent", "near", "apart", "not_from", "none"];
/** Each relationship's mark in a cell, and its words for the legend, the name and the hover. */
const RELATION_MARKS: Record<Relation, { mark: string; words: string }> = {
  adjacent: { mark: "A", words: "Adjacent: a shared wall with a door" },
  near: { mark: "N", words: "Near: one space between" },
  apart: { mark: "X", words: "Apart: no shared wall" },
  not_from: { mark: "F", words: "Not from: no door between" },
  none: { mark: "–", words: "None" },
};

function Matrix({ tools, read }: { tools: ModelTools; read: Read }) {
  const rows = read.totals?.totals.rows;
  if (rows === undefined) return <Empty />;
  // Each type once, in the programme's order.
  const types = rows.filter((r, i) => rows.findIndex((x) => x.type === r.type) === i);
  const relation = (a: string, b: string): Relation =>
    read.relations.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a))?.relation ??
    "none";
  const set = (a: string, b: string, value: Relation) => {
    tools.apply({ name: "adjacency.set", version: 1, args: { a, b, relation: value } }).catch(tell);
  };
  return (
    <div className="programme">
      <div className="programme-matrix-wrap">
        <Table className="programme-matrix">
          <thead>
            <tr>
              <th scope="col">Space</th>
              {types.slice(1).map((c, j) => (
                <th key={c.type} scope="col" title={c.label}>
                  {j + 2}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {types.slice(0, -1).map((r, i) => (
              <tr key={r.type}>
                <th scope="row">
                  {i + 1}. {r.label}
                </th>
                {types.slice(1).map((c, j) => {
                  if (j < i) return <td key={c.type} />;
                  const value = relation(r.type, c.type);
                  return (
                    <td key={c.type}>
                      <Select
                        look="bare"
                        className={`programme-mark is-${value}`}
                        aria-label={`${r.label} and ${c.label}`}
                        title={`${r.label} and ${c.label}: ${RELATION_MARKS[value].words}`}
                        value={value}
                        onChange={(e) => {
                          set(r.type, c.type, e.currentTarget.value as Relation);
                        }}
                      >
                        {RELATIONS.map((x) => (
                          <option key={x} value={x}>
                            {RELATION_MARKS[x].mark}
                          </option>
                        ))}
                      </Select>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <dl className="programme-legend">
        {RELATIONS.map((x) => (
          <div key={x}>
            <dt>{RELATION_MARKS[x].mark}</dt>
            <dd>{RELATION_MARKS[x].words}</dd>
          </div>
        ))}
      </dl>
      <p className="panel-note">Columns are numbered as the rows.</p>
    </div>
  );
}
