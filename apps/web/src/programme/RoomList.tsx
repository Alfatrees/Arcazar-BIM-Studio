/**
 * The Programme panel's Room list. B0.18 (R13): "Add room", own rows edited in place. B0.15 (R10,
 * R12, R13, R16): a list read from a file or pasted, the list saved as a file, departments with
 * their totals, and every value of a row under its arrow.
 */
import { Fragment, useState } from "react";
import { Said } from "../agents/Said.js";
import { Button, IconButton } from "../design/controls.js";
import { Notice, Select, Table, TextInput } from "../design/parts.js";
import type {
  Programme,
  ProgrammeTable,
  Row2,
  RowTotal,
  TableFile,
} from "../state/generated/core-api.js";
import type { ModelTools } from "../state/modelContext.js";
import { save } from "../state/save.js";
import { formatQuantity, parseQuantity, type ProjectUnits } from "../state/units.js";
import { CellInput } from "./CellInput.js";
import { readCount } from "./count.js";
import { ImportList } from "./ImportList.js";
import { keptRows } from "./kept.js";
import { Empty, rowName, tell, words, type Read, type SetProgramme } from "./read.js";
import { RoomDetails } from "./RoomDetails.js";

const PRESETS = ["S", "M", "L"];
/** Rows drawn at once: a list of thousands, each with its choices, would hold the page up. */
const PAGE = 100;

/** A key for each row that stays with its room while rows come and go around it: what is open or
 * half typed never lands on another room. */
function useRowKeys(p: Programme | null): number[] {
  const rows = p?.rows ?? [];
  const [held, setHeld] = useState({ p, keys: rows.map((_, i) => i), next: rows.length });
  if (held.p === p) return held.keys;
  let { next } = held;
  const keys = keptRows(held.p?.rows ?? [], rows).map((i) =>
    i === null ? next++ : (held.keys[i] ?? next++),
  );
  setHeld({ p, keys, next });
  return keys;
}

/** The programme as a file, written on this computer. */
async function saveProgramme(tools: ModelTools, kind: TableFile): Promise<void> {
  const tables = await tools.query<ProgrammeTable>("programme.table", {});
  const bytes = await tools.writeTable({ kind, tables });
  save(new Blob([bytes as BlobPart]), `programme.${kind}`);
}

/** A row's department as the core writes it: "A/B" is "A / B". */
const department = (unit: string | null | undefined): string | null => {
  const parts = (unit ?? "").split("/").map((x) => x.trim());
  return parts.filter((x) => x !== "").join(" / ") || null;
};

/** A programme with one row more; an empty one is started when there is none (R13). */
const withRow = (p: Programme | null, row: Row2): Programme =>
  p === null ? { circulation: 0, rows: [row] } : { ...p, rows: [...p.rows, row] };

/** Each present row stays the row it is: rooms drawn for it follow it. */
const same = (p: Programme | null): (number | null)[] => p?.rows.map((_, i) => i) ?? [];

/** B0.18 (R13): "Add room": the architect's own room, a name, a space type, an area and a count. */
function AddRoom({
  read,
  units,
  onChange,
}: {
  read: Read;
  units: ProjectUnits;
  onChange: SetProgramme;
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
    onChange(withRow(read.programme, row), [...same(read.programme), null]).then(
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
          <Said>{error}</Said>
        </Notice>
      )}
    </div>
  );
}

export function RoomList({
  tools,
  read,
  units,
  onChange,
}: {
  tools: ModelTools;
  read: Read;
  units: ProjectUnits;
  onChange: SetProgramme;
}) {
  // A refusal belongs to the programme it was given for: once the programme changes (an Undo,
  // a removed row), it is no longer shown, so it never lands beside another room.
  const [refused, setRefused] = useState<{
    row: number;
    message: string;
    of: Programme | null;
  } | null>(null);
  /** The key of the row whose details are open. */
  const [open, setOpen] = useState<number | null>(null);
  /** A row on the page that is shown. */
  const [at, setAt] = useState(0);
  const [importing, setImporting] = useState(false);
  const p = read.programme;
  const keys = useRowKeys(p);
  const rows = read.totals?.totals.rows;
  if (importing)
    return (
      <ImportList
        tools={tools}
        read={read}
        units={units}
        onApply={onChange}
        onClose={() => {
          setImporting(false);
        }}
      />
    );
  const bar = (
    <div className="actions">
      <Button
        onClick={() => {
          setImporting(true);
        }}
      >
        Import a list
      </Button>
      {p !== null && (
        <>
          <Button
            onClick={() => {
              saveProgramme(tools, "xlsx").catch(tell);
            }}
          >
            Save as Excel
          </Button>
          <Button
            onClick={() => {
              saveProgramme(tools, "csv").catch(tell);
            }}
          >
            Save as CSV
          </Button>
        </>
      )}
    </div>
  );
  const form = (
    <AddRoom
      read={read}
      units={units}
      onChange={(programme, continues) =>
        onChange(programme, continues).then(() => {
          setAt(programme.rows.length - 1);
        })
      }
    />
  );
  if (p === null || rows === undefined)
    return (
      <div className="programme">
        {bar}
        <Empty />
        {form}
      </div>
    );
  const send = (i: number, next: Programme, continues: (number | null)[]) => {
    onChange(next, continues).then(
      () => {
        setRefused(null);
      },
      (e: unknown) => {
        setRefused({ row: i, message: words(e), of: p });
      },
    );
  };
  const change = (i: number, row: Partial<Row2>) => {
    const rows = p.rows.map((r, j) => (j === i ? { ...r, ...row } : r));
    send(i, { ...p, rows }, same(p));
  };
  const drawRow = (r: RowTotal, i: number) => {
    const size = p.rows[i]?.size;
    const name = rowName(r);
    const own = r.name != null;
    const key = keys[i] ?? i;
    return (
      <Fragment key={key}>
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
              icon={open === key ? "chevronDown" : "chevronRight"}
              label={`Details of ${name}`}
              pressed={open === key}
              onClick={() => {
                setOpen(open === key ? null : key);
              }}
            />
            <IconButton
              kind="head"
              size="sm"
              icon="close"
              label={`Remove ${name}`}
              onClick={() => {
                const others = (_: unknown, j: number) => j !== i;
                send(i, { ...p, rows: p.rows.filter(others) }, same(p).filter(others));
              }}
            />
          </td>
        </tr>
        {open === key && p.rows[i] !== undefined && (
          <tr>
            <td colSpan={5}>
              <RoomDetails
                name={name}
                row={p.rows[i]}
                figures={r}
                spaceTypes={read.spaceTypes}
                units={units}
                onChange={(next) => {
                  change(i, next);
                }}
                onRefused={(message) => {
                  setRefused({ row: i, message, of: p });
                }}
              />
            </td>
          </tr>
        )}
        {refused?.row === i && refused.of === p && (
          <tr>
            <td colSpan={5}>
              <Notice role="alert" data-room-error={i}>
                <Said>{refused.message}</Said>
              </Notice>
            </td>
          </tr>
        )}
      </Fragment>
    );
  };
  const list = rows.map((r, i) => [r, i] as const);
  // Rows of one department stand together under its name and total, wherever they were added.
  const departments = read.compared?.comparison.departments ?? [];
  const grouped = departments.some((d) => d.name != null);
  const groups = grouped
    ? departments.map((d) => ({
        d,
        rows: list.filter(([r]) => department(r.unit) === (d.name ?? null)),
      }))
    : [{ d: null, rows: list }];
  const order = groups.flatMap((g) => g.rows.map(([, i]) => i));
  const first = Math.floor(Math.max(0, order.indexOf(at)) / PAGE) * PAGE;
  const shown = new Set(order.slice(first, first + PAGE));
  const move = (to: number) => () => {
    setAt(order[to] ?? 0);
  };
  return (
    <div className="programme">
      {bar}
      <Table className="programme-table programme-rooms">
        <thead>
          <tr>
            <th scope="col">Space</th>
            <th scope="col">Count</th>
            <th scope="col">Size</th>
            <th scope="col">Required</th>
            <td />
          </tr>
        </thead>
        <tbody>
          {groups.map(({ d, rows }) => {
            const here = rows.filter(([, i]) => shown.has(i));
            if (d === null) return here.map(([r, i]) => drawRow(r, i));
            // A department of others only stands where they do; on one page all are shown.
            if (here.length === 0 && order.length > PAGE) return null;
            return (
              <Fragment key={d.name ?? ""}>
                <tr className="programme-department" data-department={d.name ?? ""}>
                  <th colSpan={3} scope="rowgroup" data-depth={d.depth}>
                    {d.name ?? "No department"}
                  </th>
                  <td data-department-total>{formatQuantity(d.area.target, "area", units)}</td>
                  <td />
                </tr>
                {here.map(([r, i]) => drawRow(r, i))}
              </Fragment>
            );
          })}
        </tbody>
      </Table>
      {order.length > PAGE && (
        <div className="actions" data-pages>
          <span className="programme-quiet">
            Rows {first + 1} to {Math.min(first + PAGE, order.length)} of {order.length}
          </span>
          {first > 0 && <Button onClick={move(first - PAGE)}>Rows before</Button>}
          {first + PAGE < order.length && <Button onClick={move(first + PAGE)}>Rows after</Button>}
        </div>
      )}
      {form}
    </div>
  );
}
