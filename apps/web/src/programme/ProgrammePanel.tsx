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
 * B0.15: a list is imported and saved in the Room list (`RoomList.tsx`, `ImportList.tsx`,
 * `RoomDetails.tsx`), and Area targets compares by department and storey too (`Targets.tsx`).
 *
 * Every figure comes from the core (`programme.totals`, `relations`, `templates`) and is shown by
 * the shared format functions; nothing here adds or measures. Each edit sends one
 * `programme.set` or `adjacency.set`, so undo and redo work as for any command.
 */
import { useRef, useState } from "react";
import { Button } from "../design/controls.js";
import { Select, Table } from "../design/parts.js";
import { planted } from "../panels/PanelBoundary.js";
import type { Programme, Relation } from "../state/generated/core-api.js";
import { useModelTools, type ModelTools } from "../state/modelContext.js";
import type { ProgrammeTab } from "../shell/store.js";
import { formatQuantity, useUnits, type ProjectUnits } from "../state/units.js";
import { shellStore } from "../shell/useShell.js";
import { Empty, rowName, tell, useProgramme, type Read, type SetProgramme } from "./read.js";
import { RoomList } from "./RoomList.js";
import { Targets } from "./Targets.js";
import "./programme.css";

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
  const setProgramme: SetProgramme = (programme, continues) =>
    once.apply({ name: "programme.set", version: 2, args: { programme, continues } });
  const body = () => {
    switch (tab) {
      case "schedule":
        return <Schedule tools={once} read={read} units={units} />;
      case "rooms":
        return <RoomList tools={once} read={read} units={units} onChange={setProgramme} />;
      case "targets":
        return <Targets tools={tools} read={read} units={units} />;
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

function Schedule({ tools, read, units }: { tools: ModelTools; read: Read; units: ProjectUnits }) {
  const [chosen, setChosen] = useState(read.programme?.template ?? "");
  const use = () => {
    void (async () => {
      const made = await tools.query<{ programme: Programme }>("programme.from_template", {
        template: chosen,
      });
      await tools.apply({ name: "programme.set", version: 2, args: { programme: made.programme } });
    })().catch(tell);
  };
  const empty = () => {
    const programme: Programme = { circulation: 0, rows: [] };
    tools.apply({ name: "programme.set", version: 2, args: { programme } }).catch(tell);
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
