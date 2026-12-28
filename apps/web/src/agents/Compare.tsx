/**
 * B0.23 R15: the options of one run side by side, with the same rows, and Keep under each. It
 * stands where the left panels and the plan's middle are, beside Arcazar AI, until it is closed.
 * Every figure is the core's; this only sets them beside each other.
 */
import { Fragment, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design/controls.js";
import { Panel } from "../design/Panel.js";
import { Table } from "../design/parts.js";
import { formatNumber } from "../format.js";
import { inNames } from "../rules/view.js";
import type { ProposalFigures } from "../state/generated/core-api.js";
import type { AgentTask, Picture } from "../state/server.js";
import { formatQuantity, useUnits } from "../state/units.js";
import { Massing } from "./OptionCard.js";
import { useAi } from "./store.js";
import { Said } from "./Said.js";
import { ON_AN_ANSWER } from "./words.js";

type Result = NonNullable<AgentTask["result"]>;
type Read = (task: number) => Promise<Picture>;

/** Several sentences in one cell, each on a line of its own; `none` where there is none. */
function lines(words: string[], none: string): ReactNode {
  return words.length === 0
    ? none
    : words.map((w) => (
        <p key={w}>
          <Said>{w}</Said>
        </p>
      ));
}

/** What the rules say of an option: what it breaks, with why, and what nobody could check. */
export function rules(r: Result): ReactNode {
  if (r.programme?.alone === true) return "Not checked: it changes the programme alone";
  const broken = (r.findings ?? []).slice(0, (r.findings ?? []).length - (r.unmet ?? []).length);
  const unchecked = r.unchecked ?? [];
  return (
    <>
      {broken.map((f, i) => (
        <p key={`${String(i)}:${f}`} className="ai-warn">
          <Said>{inNames(r.reasons?.[i] == null ? f : `${f}: ${r.reasons[i]}`)}</Said>
        </p>
      ))}
      {unchecked.map((u) => (
        <p key={u}>
          Not checked. <Said>{inNames(u)}</Said>
        </p>
      ))}
      {broken.length + unchecked.length === 0 && "Keeps every rule that was checked"}
    </>
  );
}

/** What a person should look at before keeping it. */
function notice(t: AgentTask, r: Result): string[] {
  return [
    ...(r.incomplete === true ? [`Not finished. ${t.error?.message ?? ""}`.trim()] : []),
    ...(t.changed_since === true
      ? ["Changed since it was checked. The figures here are of the earlier state"]
      : []),
    ...(r.odd ?? []),
    ...(r.notes ?? []),
    ...(r.unverified === true ? ["Bye-law values used here are not verified yet"] : []),
    ...(r.by_answer === true ? [ON_AN_ANSWER] : []),
  ];
}

interface Props {
  tasks: AgentTask[];
  read: Read;
  /** The figures of the model as it stands, for a column of their own; none when not known. */
  stands: ProposalFigures | null;
  /** The floor area ratio as a number: the new screen; the earlier one stays as approved (D-207). */
  ratios: boolean;
  /** Undefined while nothing can be kept. */
  onKeep: ((task: number) => void) | undefined;
  onClose: () => void;
}

export function Compare({ tasks, read, stands, ratios, onKeep, onClose }: Props) {
  const place = useAi((s) => s.place);
  const units = useUnits();
  if (place === null) return null;
  // Written as the Rules panel writes them.
  const say = (v: number, quantity: "area" | "length") =>
    units === null ? formatNumber(v, 2) : formatQuantity(v, quantity, units);
  const limit = (name: "coverage" | "far" | "height") => (r: Result) => {
    const l = r.limits?.[name];
    if (l == null) return "Not known";
    const quantity = name === "height" ? "length" : "area";
    return (
      <span
        className={l.outcome === "fail" ? "ai-warn" : undefined}
        data-used={l.used}
        data-limit={l.limit ?? undefined}
      >
        {ratios && l.ratio != null && (
          <>
            FAR {formatNumber(l.ratio, 2)}
            {l.base_ratio != null && ` of ${formatNumber(l.base_ratio, 2)}`}
            <br />
          </>
        )}
        {say(l.used, quantity)}
        {l.limit != null && ` of ${say(l.limit, quantity)}`}
      </span>
    );
  };
  /** What stands, in the rows that have a figure of it. */
  const now: Record<string, string> =
    stands === null
      ? {}
      : {
          "Ground coverage": stands.coverage == null ? "Not known" : say(stands.coverage, "area"),
          "Built-up area": say(stands.floor_area, "area"),
          Height: say(stands.height, "length"),
          Elements: formatNumber(stands.elements, 0),
        };
  const rows: [title: string, cell: (r: Result, t: AgentTask) => ReactNode][] = [
    ["Rules", rules],
    ["Asked for", (r) => lines(r.unmet ?? [], r.met === false ? "Not met" : "Met")],
    ["Ground coverage", limit("coverage")],
    ["Built-up area", limit("far")],
    ["Height", limit("height")],
    ["Elements", (r) => (r.figures == null ? "Not known" : formatNumber(r.figures.elements, 0))],
    [
      "Floors",
      (r) => {
        const kinds = r.figures?.floors ?? [];
        return lines(
          kinds.map((k) => {
            const each = k.floor_height === null ? "" : `, each ${say(k.floor_height, "length")}`;
            const whose =
              kinds.length === 1
                ? ""
                : `${formatNumber(k.elements, 0)} ${k.elements === 1 ? "element" : "elements"}: `;
            return `${whose}${formatNumber(k.floors, 0)}${each}`;
          }),
          "Not known",
        );
      },
    ],
    ["Look at this", (r, t) => lines(notice(t, r), "Nothing unusual")],
  ];
  return createPortal(
    <Panel
      id="compare"
      title="Compare options"
      className="dock-compare"
      minimised={false}
      onClose={onClose}
    >
      <Table className="ai-compare">
        <thead>
          <tr>
            <td />
            {stands !== null && <td />}
            {tasks.map((t) => (
              <td key={t.number}>
                <Massing task={t} read={read} />
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Option</th>
            {stands !== null && <th scope="col">As it stands</th>}
            {tasks.map((t) => (
              <th key={t.number} scope="col" data-compared={t.number}>
                {t.title}
                {t.recommended && (
                  <Fragment>
                    {" "}
                    <span className="ai-mark">Recommended</span>
                  </Fragment>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([title, cell]) => (
            <tr key={title} data-row={title}>
              <th scope="row">{title}</th>
              {stands !== null && <td data-stands={title}>{now[title] ?? "–"}</td>}
              {tasks.map((t) => (
                <td key={t.number}>{t.result === null ? "Not known" : cell(t.result, t)}</td>
              ))}
            </tr>
          ))}
          {onKeep !== undefined && (
            <tr data-row="Keep">
              <td />
              {stands !== null && <td />}
              {tasks.map((t) => (
                <td key={t.number}>
                  <Button
                    tone={t.recommended ? "accent" : "chip"}
                    label={`Keep ${t.title}`}
                    onClick={() => {
                      onKeep(t.number);
                    }}
                  >
                    Keep this
                  </Button>
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </Table>
    </Panel>,
    place,
  );
}
