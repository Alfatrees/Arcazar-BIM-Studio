/**
 * B0.6 module J (R8, R15): the attached sheet's values. Each shows its status, with the orange
 * unverified mark; its details say where it came from and how sure it is. Confirming or
 * correcting a value is a command in the history, so it can be undone.
 */
import { FormRow, ListItem, TextInput } from "../design/parts.js";
import { useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import type { GoverningRule } from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { parseQuantity, useUnits } from "../state/units.js";
import { shellStore } from "../shell/useShell.js";
import { useRulesServer } from "./rulesContext.js";
import { Rows } from "./RuleRows.js";
import { showAmount, today } from "./shown.js";
import { useRules } from "./store.js";
import { allAnswered, oneAnswer, valueRows, type ValueRow } from "./view.js";

const failed = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

function Correct({ row, done }: { row: ValueRow; done: () => void }) {
  const tools = useModelTools();
  const person = useRulesServer()?.person ?? "";
  const units = useUnits();
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const save = () => {
    let value: number;
    try {
      value =
        units !== null && (row.unit === "m" || row.unit === "m2")
          ? parseQuantity(text, row.unit === "m" ? "length" : "area", units)
          : Number(text);
    } catch (e) {
      failed(e);
      return;
    }
    if (text.trim() === "" || !Number.isFinite(value)) {
      shellStore.getState().setStatus(`Type the corrected ${row.label.toLowerCase()} as a number.`);
      return;
    }
    tools
      ?.apply({
        name: "rules.correct",
        version: 1,
        args: {
          key: row.key,
          value,
          name: person,
          date: today(),
          ...(note.trim() === "" ? {} : { note: note.trim() }),
        },
      })
      .then(done, failed);
  };
  return (
    <div className="rules-correct">
      <FormRow label="Corrected value">
        {" "}
        <TextInput
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
        />
      </FormRow>
      <FormRow label="Note">
        {" "}
        <TextInput
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
          }}
        />
      </FormRow>
      <Button tone="accent" onClick={save}>
        Save correction
      </Button>
      <Button tone="quiet" onClick={done}>
        Cancel
      </Button>
    </div>
  );
}

function Value({ row, table }: { row: ValueRow; table: GoverningRule[] }) {
  const tools = useModelTools();
  const person = useRulesServer()?.person ?? "";
  const units = useUnits();
  const [open, setOpen] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const answer = oneAnswer(table);
  const answered = allAnswered(table);
  const amount =
    answered && row.amount !== null
      ? table[0]?.text
      : row.amount === null
        ? `a table of ${String(row.rows)} rows`
        : showAmount(row.amount, row.unit, units);
  const marked = row.marked && !answered;
  const confirm = () => {
    tools
      ?.apply({
        name: "rules.confirm",
        version: 1,
        args: { key: row.key, name: person, date: today() },
      })
      .catch(failed);
  };
  return (
    <li className="rules-value" data-value={row.key} data-unverified={marked || undefined}>
      <ListItem
        className="rules-value-head"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span className="rules-value-label">{row.label}</span>
        <span className="rules-value-amount">{amount}</span>
        <span className={`rules-status${marked ? " is-unverified" : ""}`}>
          {answered
            ? "By your answer"
            : !marked && table.some((t) => t.by_answer != null)
              ? `${row.status}, in part by your answer`
              : row.status}
        </span>
      </ListItem>
      {open && (
        <div className="rules-value-detail">
          {row.amount === null && <Rows rules={table} />}
          <dl>
            {!answered && (
              <>
                <dt>How sure</dt>
                <dd>{row.assurance}</dd>
              </>
            )}
            <dt>Clause</dt>
            <dd>
              {row.clause}
              {row.page !== null && `, page ${row.page}`}
            </dd>
            <dt>Source</dt>
            <dd>
              {row.source === null ? (
                "Not named"
              ) : row.source.url.startsWith("http") ? (
                <a href={row.source.url} target="_blank" rel="noreferrer noopener">
                  {row.source.title}
                </a>
              ) : (
                row.source.title
              )}
            </dd>
            <dt>Read</dt>
            <dd>{row.read}</dd>
            <dt>Read again by</dt>
            <dd>{row.recheck}</dd>
            {answer !== null && (
              <>
                <dt>By your answer</dt>
                <dd data-by-answer={answer.question}>{answer.source}</dd>
              </>
            )}
            {!answered && row.reviewed !== null && (
              <>
                <dt>Reviewed</dt>
                <dd data-reviewed>{row.reviewed}</dd>
              </>
            )}
            {row.note !== null && (
              <>
                <dt>Note</dt>
                <dd data-note>{row.note}</dd>
              </>
            )}
            {!answered && row.confirmed !== null && (
              <>
                <dt>Confirmed by</dt>
                <dd>{row.confirmed}</dd>
              </>
            )}
            {row.correction !== null && (
              <>
                <dt>Corrected</dt>
                <dd data-correction>
                  {showAmount(row.correction.before, row.unit, units)} to{" "}
                  {showAmount(row.correction.after, row.unit, units)}, by {row.correction.by},{" "}
                  {row.correction.on}
                </dd>
              </>
            )}
          </dl>
          {correcting ? (
            <Correct
              row={row}
              done={() => {
                setCorrecting(false);
              }}
            />
          ) : table.some((t) => t.by_answer != null) ? (
            // Both act on the sheet's own figure, which is not the one shown here.
            <p className="panel-note">
              To confirm or correct the figure of the sheet itself, undo your answer first.
            </p>
          ) : (
            <div className="actions">
              {row.confirmable && (
                <Button tone="accent" onClick={confirm}>
                  Confirm as read in the source
                </Button>
              )}
              {row.amount !== null && typeof row.amount === "number" && (
                <Button
                  onClick={() => {
                    setCorrecting(true);
                  }}
                >
                  Correct
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/** Every row of the sheet's tables, as the core words them (`rules.table`). */
function useTable(governed: boolean): GoverningRule[] {
  const tools = useModelTools();
  const revision = useSnapshot()?.revision;
  const [table, setTable] = useState<GoverningRule[]>([]);
  useEffect(() => {
    if (tools === null || revision === undefined || !governed) return;
    let live = true;
    tools.query<GoverningRule[]>("rules.table", {}).then((t) => {
      if (live) setTable(t);
    }, failed);
    return () => {
      live = false;
    };
  }, [tools, revision, governed]);
  return table;
}

export function ValueList() {
  const rules = useRules((s) => s.rules);
  const table = useTable(rules.attached != null);
  const rows = valueRows(rules);
  if (rows.length === 0) return null;
  const of = (key: string) => table.filter((t) => t.key === key);
  const marked = rows.filter((r) => r.marked && !allAnswered(of(r.key))).length;
  return (
    <section className="rules-section" aria-label="Values of the sheet">
      <h3>Values</h3>
      {marked > 0 && (
        <p className="panel-note rules-unverified-note" data-unverified-count={marked}>
          {marked === 1
            ? "1 value is unverified: check it against its source before relying on it."
            : `${String(marked)} values are unverified: check each against its source before relying on it.`}
        </p>
      )}
      <ul className="rules-values">
        {rows.map((r) => (
          <Value key={r.key} row={r} table={of(r.key)} />
        ))}
      </ul>
    </section>
  );
}
