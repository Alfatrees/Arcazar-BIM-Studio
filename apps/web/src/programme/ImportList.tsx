/**
 * B0.15 (R2, R3, R5 to R10): a list of rooms from a CSV or Excel file, or pasted. The core reads it
 * on this computer (`readTable`, `programme.read_table`); no file is sent. What the core is not
 * sure of waits here with its question, and nothing changes before Apply, which is one command.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Said } from "../agents/Said.js";
import { Button } from "../design/controls.js";
import {
  FileButton,
  FormRow,
  ListItem,
  Notice,
  Select,
  Table,
  TextArea,
  TextInput,
} from "../design/parts.js";
import { shellStore } from "../shell/useShell.js";
import type {
  Asks,
  Column,
  Difference,
  ReadRow,
  ReadTable,
  ReadTableArgs,
  Row2,
  RowAnswer,
  TableAnswer,
  Why,
} from "../state/generated/core-api.js";
import { useSnapshot, type ModelTools } from "../state/modelContext.js";
import { formatQuantity, parseQuantity, type ProjectUnits } from "../state/units.js";
import { readCount } from "./count.js";
import { sizeWords, words, type Read, type SetProgramme } from "./read.js";

const COLUMNS: Record<Column, string> = {
  name: "Name",
  type: "Space type",
  count: "Count",
  area: "Area of one",
  total_area: "Total area",
  width: "Width",
  depth: "Depth",
  size: "Size",
  height: "Clear height wanted",
  level: "Storey",
  department: "Department",
  sub_department: "Department inside it",
  area_type: "Counts as",
  notes: "Notes",
  tag: "Tag",
  skip: "Not read",
};
const ASKS: Record<Asks, string> = {
  name: "It has no name.",
  type: "No space type has this name.",
  count: "Its count is blank or not a whole number.",
  size: "It has no size that can be read.",
  another: "An earlier row has this name, space type, department and storey.",
};
const WHY: Record<Why, string> = {
  formula: "holds a formula without a saved value",
  error: "holds an error",
  date: "holds a date",
};
/** The most the core reads, and one byte more, so that it refuses a longer file by itself. */
const MOST_BYTES = 5 * 1024 * 1024 + 1;
/** Rows drawn at first: a list of thousands would hold the page up. */
const SHOWN = 200;

/** A share as it is read: 0.125 is 12.5%. */
const share = (v: number) => `${String(Number((v * 100).toFixed(2)))}%`;

/** A column's letter, as a spreadsheet names it: 0 is A, 26 is AA. */
const letter = (i: number): string =>
  (i >= 26 ? letter(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const plural = (n: number, one: string) => `${String(n)} ${one}${n === 1 ? "" : "s"}`;

interface Source {
  name: string;
  bytes: Uint8Array;
  file: TableAnswer;
}
type Choices = Pick<ReadTableArgs, "header" | "columns" | "answers">;

interface Props {
  tools: ModelTools;
  read: Read;
  units: ProjectUnits;
  onApply: SetProgramme;
  onClose: () => void;
}

export function ImportList({ tools, read, units, onApply, onClose }: Props) {
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState<string | null>(null);
  const from = async (name: string, bytes: Uint8Array, sheet?: string) => {
    try {
      setSource({ name, bytes, file: await tools.readTable(bytes, { sheet: sheet ?? null }) });
      setError(null);
    } catch (e) {
      setError(words(e));
    }
  };
  return (
    <div className="programme" role="group" aria-label="Import a list">
      {error !== null && (
        <Notice role="alert" data-import-error>
          {error}
        </Notice>
      )}
      {source === null ? (
        <Choose from={from} onClose={onClose} />
      ) : (
        <Look
          // Another file or sheet starts afresh.
          key={`${source.name} ${source.file.sheet ?? ""}`}
          tools={tools}
          read={read}
          units={units}
          source={source}
          onSheet={(sheet) => void from(source.name, source.bytes, sheet)}
          onAnother={() => {
            setSource(null);
          }}
          onApply={onApply}
          onClose={onClose}
        />
      )}
    </div>
  );
}

function Choose({
  from,
  onClose,
}: {
  from: (name: string, bytes: Uint8Array) => Promise<void>;
  onClose: () => void;
}) {
  const [pasted, setPasted] = useState("");
  return (
    <>
      <p className="panel-note">
        A CSV or Excel file, or cells copied from a spreadsheet. It is read on this computer and is
        not sent anywhere.
      </p>
      <FormRow label="Paste cells here">
        <TextArea
          rows={6}
          value={pasted}
          onChange={(e) => {
            setPasted(e.currentTarget.value);
          }}
        />
      </FormRow>
      <div className="actions">
        <Button
          tone={pasted.trim() === "" ? "chip" : "accent"}
          ready={pasted.trim() !== ""}
          onClick={() => void from("Pasted cells", new TextEncoder().encode(pasted))}
        >
          Read these cells
        </Button>
        <FileButton
          accept=".csv,.txt,.tsv,.xlsx"
          onFile={(file) => {
            void file
              .slice(0, MOST_BYTES)
              .arrayBuffer()
              .then((b) => from(file.name, new Uint8Array(b)));
          }}
        >
          Choose a file
        </FileButton>
        <Button onClick={onClose}>Cancel</Button>
      </div>
    </>
  );
}

interface LookProps extends Props {
  source: Source;
  onSheet: (sheet: string) => void;
  onAnother: () => void;
}

function Look({ tools, read, units, source, onSheet, onAnother, onApply, onClose }: LookProps) {
  const revision = useSnapshot()?.revision;
  const { table, settings, sheets, sheet } = source.file;
  const [choices, setChoices] = useState<Choices>({});
  const [found, setFound] = useState<{
    list: ReadTable;
    changes: Difference;
    /** The choices it was read with. */
    of: Choices;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const waitingList = useRef<HTMLUListElement>(null);
  const { query } = tools;
  const look = useCallback(async () => {
    const args: ReadTableArgs = { table, settings: settings ?? null, ...choices };
    const list = await query<ReadTable>("programme.read_table", args);
    const { programme } = list;
    const changes = await query<Difference>("programme.difference", { programme });
    return { list, changes, of: choices };
  }, [query, table, settings, choices]);
  useEffect(() => {
    let live = true;
    look().then(
      (f) => {
        if (!live) return;
        setFound(f);
        setError(null);
      },
      (e: unknown) => {
        if (!live) return;
        setFound(null);
        setError(words(e));
      },
    );
    return () => {
      live = false;
    };
  }, [look, revision]);

  const list = found?.list;
  const answers = choices.answers ?? [];
  const answer = (at: number, said: Partial<RowAnswer>) => {
    const before = answers.find((a) => a.at === at);
    const others = answers.filter((a) => a.at !== at);
    setChoices({ ...choices, answers: [...others, { ...before, ...said, at }] });
  };
  // Without headings the columns are still there to be chosen.
  const width = Math.max(0, ...table.rows.slice(0, SHOWN).map((r) => r.length));
  const columns =
    list?.columns ??
    Array.from({ length: width }, (_, i) => ({
      column: choices.columns?.[i] ?? ("skip" as const),
      heading: "",
    }));
  const header = list === undefined ? choices.header : list.header;
  const waiting = list?.rows.filter((r) => (r.asks ?? []).length > 0) ?? [];
  const read_ = list?.rows ?? [];
  const leftOut = read_.filter((r) =>
    answers.some((a) => a.at === r.at && a.read_as === "left_out"),
  );
  const shown = read_.filter((r) => r.read_as === "room" || r.read_as === "heading");
  const rows = list?.programme.rows.length ?? 0;
  const apply = () => {
    if (found === null) return;
    if (found.of !== choices) {
      // Never an older reading than the choices on screen.
      shellStore.getState().setStatus("The list is being read again. Apply it then.");
      return;
    }
    if (waiting.length > 0) {
      const first = waitingList.current;
      first?.scrollIntoView({ block: "nearest" });
      first?.querySelector<HTMLElement>("select, input")?.focus();
      shellStore
        .getState()
        .setStatus(`${plural(waiting.length, "row")} still to answer or leave out.`);
      return;
    }
    const send = async () => {
      // The project may have changed since this was read, here or by another person: what is
      // applied is what the screen says, on the programme as it stands.
      const now = await look();
      if (JSON.stringify(now) !== JSON.stringify(found)) {
        setFound(now);
        shellStore
          .getState()
          .setStatus("The project has changed. Look at what changes now, then apply.");
        return;
      }
      await onApply(found.list.programme, found.changes.continues);
      shellStore.getState().setStatus(`${plural(rows, "row")} applied from ${source.name}.`);
      onClose();
    };
    send().catch((e: unknown) => {
      setError(words(e));
    });
  };
  return (
    <>
      <div className="programme-head">
        <p className="panel-note">
          {source.name}, read on this computer. Nothing changes until you apply it.
        </p>
        <div className="actions">
          <Button onClick={onAnother}>Another list</Button>
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="accent" ready={found !== null && rows > 0} onClick={apply}>
            {`Apply ${plural(rows, "row")}`}
          </Button>
        </div>
      </div>
      {error !== null && (
        <Notice role="alert" data-import-error>
          <Said>{error}</Said>
        </Notice>
      )}
      <div className="programme-grid">
        {sheets.length > 1 && (
          <FormRow label="Sheet">
            <Select
              aria-label="Sheet"
              value={sheet ?? ""}
              onChange={(e) => {
                onSheet(e.currentTarget.value);
              }}
            >
              {sheets.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </FormRow>
        )}
        <FormRow label="Headings are in">
          <Select
            aria-label="Headings are in"
            value={header ?? ""}
            onChange={(e) => {
              const row = e.currentTarget.value;
              // Another row of headings names the columns anew.
              setChoices(
                row === ""
                  ? { answers, columns: columns.map((c) => c.column) }
                  : { answers, header: Number(row) },
              );
            }}
          >
            <option value="">No row</option>
            {table.rows.slice(0, 30).map((_, i) => (
              <option key={i} value={i}>
                Row {i + 1}
              </option>
            ))}
          </Select>
        </FormRow>
      </div>
      <h3 className="programme-title">Columns</h3>
      <div className="programme-grid">
        {columns.map((c, i) => (
          <FormRow key={i} label={c.heading || `Column ${letter(i)}`}>
            <Select
              data-import-column={i}
              aria-label={c.heading || `Column ${letter(i)}`}
              value={c.column}
              onChange={(e) => {
                const next = columns.map((x) => x.column);
                next[i] = e.currentTarget.value as Column;
                setChoices({ answers, columns: next, header: header ?? null });
              }}
            >
              {Object.entries(COLUMNS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </FormRow>
        ))}
      </div>
      {waiting.length > 0 && (
        <section aria-label="Rows that wait">
          <h3 className="programme-title">
            {waiting.length === 1
              ? "1 row waits for you"
              : `${String(waiting.length)} rows wait for you`}
          </h3>
          <ul className="programme-asks" ref={waitingList}>
            {waiting.slice(0, SHOWN).map((r) => (
              <Waiting key={r.at} row={r} read={read} units={units} onAnswer={answer} />
            ))}
          </ul>
        </section>
      )}
      {found !== null && (
        <>
          <h3 className="programme-title">What changes</h3>
          <Changes read={read} units={units} list={found.list} changes={found.changes} />
          <h3 className="programme-title">{plural(rows, "row")} read</h3>
          <Table className="programme-table programme-read">
            <thead>
              <tr>
                <th scope="col">Row</th>
                <th scope="col">Room</th>
                <th scope="col">Space type</th>
                <th scope="col">Count</th>
                <th scope="col">Each</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, all ? undefined : SHOWN).map((r) => (
                <ReadLine
                  key={r.at}
                  row={r}
                  read={read}
                  units={units}
                  hidden={found.list.hidden.includes(r.at)}
                  onRoom={() => {
                    answer(r.at, { read_as: "room" });
                  }}
                />
              ))}
            </tbody>
          </Table>
          {!all && shown.length > SHOWN && (
            <Button
              onClick={() => {
                setAll(true);
              }}
            >
              {`Show all ${String(shown.length)}`}
            </Button>
          )}
          <Also
            list={found.list}
            units={units}
            onRoom={(at) => {
              answer(at, { read_as: "room" });
            }}
          />
          {leftOut.length > 0 && (
            <>
              <h3 className="programme-title">{plural(leftOut.length, "row")} left out</h3>
              <ul className="list">
                {leftOut.map((r) => (
                  <li key={r.at}>
                    <ListItem
                      onClick={() => {
                        setChoices({ ...choices, answers: answers.filter((a) => a.at !== r.at) });
                      }}
                    >
                      <span>
                        Row {r.at + 1}, {r.name || "without a name"}
                      </span>
                      <span className="programme-quiet">Put back</span>
                    </ListItem>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  );
}

/** A row that waits: its questions, and a way to leave it out. */
function Waiting({
  row,
  read,
  units,
  onAnswer,
}: {
  row: ReadRow;
  read: Read;
  units: ProjectUnits;
  onAnswer: (at: number, said: Partial<RowAnswer>) => void;
}) {
  const [name, setName] = useState("");
  const [count, setCount] = useState("");
  const [area, setArea] = useState("");
  const [error, setError] = useState<string | null>(null);
  const asks = row.asks ?? [];
  const closest = row.closest ?? [];
  const where = `Row ${String(row.at + 1)}`;
  const box = (label: string, value: string, set: (v: string) => void, numeric = false) => (
    <FormRow label={label}>
      <TextInput
        aria-label={`${where}: ${label.toLowerCase()}`}
        inputMode={numeric ? "numeric" : undefined}
        value={value}
        onChange={(e) => {
          set(e.currentTarget.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") give();
        }}
      />
    </FormRow>
  );
  const give = () => {
    const said: Partial<RowAnswer> = {};
    try {
      if (name.trim() !== "") said.name = name.trim();
      if (area.trim() !== "") said.size = { area: parseQuantity(area, "area", units) };
    } catch (e) {
      setError(words(e));
      return;
    }
    if (count.trim() !== "") {
      const n = readCount(count);
      if (typeof n !== "number") {
        setError(n.refused);
        return;
      }
      said.count = n;
    }
    setError(null);
    onAnswer(row.at, said);
  };
  const typed = asks.some((a) => a !== "type");
  return (
    <li className="programme-ask" data-waiting={row.at + 1}>
      <div>
        <strong>{row.name || "Without a name"}</strong>
        <p className="panel-note">
          {where}. {asks.map((a) => ASKS[a]).join(" ")}
        </p>
        <Notes row={row} />
      </div>
      <div className="programme-grid">
        {asks.includes("type") && (
          <FormRow label="Space type">
            <Select
              aria-label={`${where}: space type`}
              value=""
              onChange={(e) => {
                onAnswer(row.at, { type: e.currentTarget.value });
              }}
            >
              <option value="">Choose</option>
              {closest.map((t) => (
                <option key={t.type} value={t.type}>
                  {t.label} (close)
                </option>
              ))}
              {read.spaceTypes
                .filter((t) => !closest.some((c) => c.type === t.type))
                .map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.label}
                  </option>
                ))}
            </Select>
          </FormRow>
        )}
        {(asks.includes("name") || asks.includes("another")) &&
          box(asks.includes("another") ? "Another name" : "Name", name, setName)}
        {asks.includes("count") && box("Count", count, setCount, true)}
        {asks.includes("size") && box("Area of one", area, setArea)}
      </div>
      <div className="actions">
        {typed && <Button onClick={give}>Use</Button>}
        <Button
          label={`Leave out row ${String(row.at + 1)}`}
          onClick={() => {
            onAnswer(row.at, { read_as: "left_out" });
          }}
        >
          Leave out
        </Button>
      </div>
      {error !== null && <Notice role="alert">{error}</Notice>}
    </li>
  );
}

function Notes({ row }: { row: ReadRow }) {
  return (row.notes ?? []).map((n, i) => (
    <p key={i} className="panel-note" data-about={n.about}>
      <Said>{n.text}</Said>
    </p>
  ));
}

function ReadLine({
  row,
  read,
  units,
  hidden,
  onRoom,
}: {
  row: ReadRow;
  read: Read;
  units: ProjectUnits;
  hidden: boolean;
  onRoom: () => void;
}) {
  if (row.read_as === "heading")
    return (
      <tr data-read-row={row.at + 1} data-read-as="heading">
        <th scope="row">{row.at + 1}</th>
        <td colSpan={4}>
          <strong>{row.name}</strong>
        </td>
        <td>
          <Button label={`${row.name} is a room`} onClick={onRoom}>
            It is a room
          </Button>
          <Notes row={row} />
        </td>
      </tr>
    );
  const r = row.row;
  return (
    <tr data-read-row={row.at + 1} data-read-as="room">
      <th scope="row">{row.at + 1}</th>
      <td>{row.name}</td>
      <td>{read.spaceTypes.find((t) => t.type === r?.type)?.label ?? "Waits"}</td>
      <td>{r?.count}</td>
      <td>{r == null ? "" : sizeWords(r.size, units)}</td>
      <td>
        {hidden && <p className="panel-note">Hidden in the sheet</p>}
        {r != null && <Notes row={row} />}
      </td>
    </tr>
  );
}

/** What Apply would do to the present programme (R10). */
function Changes({
  read,
  units,
  list,
  changes,
}: {
  read: Read;
  units: ProjectUnits;
  list: ReadTable;
  changes: Difference;
}) {
  const label = (r: Row2) =>
    [r.name ?? read.spaceTypes.find((t) => t.type === r.type)?.label ?? r.type, r.unit, r.level]
      .filter((x) => x != null)
      .join(", ");
  const names = (rows: (Row2 | undefined)[]) => {
    const said = rows.flatMap((r) => (r === undefined ? [] : [label(r)]));
    const more = said.length - 12;
    return said.slice(0, 12).join("; ") + (more > 0 ? `; and ${String(more)} more` : "");
  };
  const of = (r: Row2) => `${String(r.count)} of ${sizeWords(r.size, units)}`;
  const rows = list.programme.rows;
  const { circulation, template } = list.programme;
  const before = read.programme;
  const templateName = (id: string | null | undefined) =>
    id == null ? "none" : (read.templates.find((t) => t.template === id)?.label ?? id);
  const { added, changed, removed, same, rooms_let_go, rooms_kept } = changes;
  return (
    <ul className="programme-plain" data-changes>
      {added.length > 0 && (
        <li data-change="added">
          {plural(added.length, "row")} added: {names(added.map((i) => rows[i]))}
        </li>
      )}
      {changed.slice(0, SHOWN).map((c) => {
        const now = rows[c.row];
        if (now === undefined) return null;
        const [was, is] = [of(c.was), of(now)];
        return (
          <li key={c.row} data-change="changed">
            {label(now)} changed: {was === is ? "its other values" : `${was} becomes ${is}`}
          </li>
        );
      })}
      {changed.length > SHOWN && (
        <li data-change="more">And {plural(changed.length - SHOWN, "more row")} changed</li>
      )}
      {circulation !== (before?.circulation ?? 0) && (
        <li data-change="circulation">
          Circulation {share(before?.circulation ?? 0)} becomes {share(circulation)}
        </li>
      )}
      {(template ?? null) !== (before?.template ?? null) && (
        <li data-change="template">
          Template {templateName(before?.template)} becomes {templateName(template)}
        </li>
      )}
      {removed.length > 0 && (
        <li data-change="removed">
          {plural(removed.length, "row")} removed: {names(removed)}
        </li>
      )}
      {same > 0 && <li data-change="same">{plural(same, "row")} as before</li>}
      {rooms_kept > 0 && (
        <li data-change="kept">{plural(rooms_kept, "drawn room")} stay with their rows</li>
      )}
      {rooms_let_go.length > 0 && (
        <li data-change="let-go">
          {plural(rooms_let_go.length, "drawn room")} no longer in the programme:{" "}
          {rooms_let_go.join(", ")}
        </li>
      )}
    </ul>
  );
}

/** The rest of the report: totals held against their rows, notes, and cells not read. */
function Also({
  list,
  units,
  onRoom,
}: {
  list: ReadTable;
  units: ProjectUnits;
  onRoom: (at: number) => void;
}) {
  const area = (v: number) => formatQuantity(v, "area", units);
  // Every row read as a total is named, also one without a figure: it may be a room.
  const totals = list.rows.filter((r) => r.read_as === "total");
  if (totals.length + list.notes.length + list.unread.length === 0) return null;
  return (
    <>
      <h3 className="programme-title">Also in the list</h3>
      <ul className="programme-plain" data-also>
        {totals.map((r) => {
          const t = list.totals.find((x) => x.at === r.at);
          return (
            <li key={`t${String(r.at)}`} data-total-row={r.at + 1} data-differs={t?.differs}>
              Row {r.at + 1}, {r.name},{" "}
              {t === undefined
                ? "is read as a total and gives no area."
                : `says ${area(t.said)}. ${
                    t.differs
                      ? `Its rows add up to ${area(t.sum)}. Nothing was corrected.`
                      : t.without_area > 0
                        ? `Not compared: ${plural(t.without_area, "row")} above it had no area.`
                        : "Its rows agree."
                  }`}{" "}
              <Button
                label={`It is a room: row ${String(r.at + 1)}, ${r.name}`}
                onClick={() => {
                  onRoom(r.at);
                }}
              >
                It is a room
              </Button>
              <Notes row={r} />
            </li>
          );
        })}
        {list.notes.map((n, i) => (
          <li key={`n${String(i)}`} data-about={n.about}>
            <Said>{n.text}</Said>
          </li>
        ))}
        {list.unread.slice(0, SHOWN).map((u) => (
          <li key={`u${String(u.row)}-${String(u.column)}`} data-unread>
            Cell {letter(u.column)}
            {u.row + 1} {WHY[u.why]}. It was not read.
          </li>
        ))}
      </ul>
    </>
  );
}
