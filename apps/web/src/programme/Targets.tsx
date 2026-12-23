/**
 * Area targets. B0.15 (R18 to R20, R28): what the programme asks for beside what is drawn, by
 * room, department and storey, each row's drawn area on its own storey (D-130). Every figure and
 * every judgement comes from the core (`programme.comparison`).
 */
import { useEffect, useMemo, useState } from "react";
import { Said } from "../agents/Said.js";
import { SegmentedControl } from "../design/controls.js";
import { FormRow, Notice, Select, Table } from "../design/parts.js";
import type {
  AreaType,
  Compared,
  ComparedGroup,
  ComparisonAnswer,
  ComparisonArgs,
  Stands,
} from "../state/generated/core-api.js";
import { formatNumber } from "../format.js";
import type { ModelTools } from "../state/modelContext.js";
import { formatQuantity, type ProjectUnits } from "../state/units.js";
import { CellInput } from "./CellInput.js";
import { COUNTS_AS, Empty, rowName, words, type Read } from "./read.js";

const STANDS: Record<Stands, string> = {
  not_drawn: "Not drawn",
  under: "Under",
  met: "Met",
  over: "Over",
};
const NOT_DONE = "Not done";

const tagsOf = (read: Read) => [
  ...new Set(
    (read.programme?.rows ?? []).flatMap((r) => (r.tags ?? []).map((t) => JSON.stringify(t))),
  ),
];
const names = (groups: ComparedGroup[]) =>
  groups.flatMap((g) => (g.name == null ? [] : [[g.name, g.name] as const]));

/** The filters that still name something: one whose department, storey or tag is gone is All. */
function live(asked: ComparisonArgs, read: Read): ComparisonArgs {
  const all = read.compared?.comparison;
  const among = (groups: ComparedGroup[] | undefined, x: string | null | undefined) =>
    groups?.some((g) => g.name === x) ? x : null;
  return {
    ...asked,
    level: among(all?.storeys, asked.level),
    department: among(all?.departments, asked.department),
    tag: asked.tag != null && tagsOf(read).includes(JSON.stringify(asked.tag)) ? asked.tag : null,
  };
}

type By = "rooms" | "departments" | "storeys";

export function Targets({
  tools,
  read,
  units,
}: {
  tools: ModelTools;
  read: Read;
  units: ProjectUnits;
}) {
  const [by, setBy] = useState<By>("rooms");
  const [within, setWithin] = useState("5");
  const [asked, setArgs] = useState<ComparisonArgs>({});
  const args = useMemo(() => live(asked, read), [asked, read]);
  const [answer, setAnswer] = useState<ComparisonAnswer | null>(read.compared);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (read.programme === null) return;
    let live = true;
    tools.query<ComparisonAnswer>("programme.comparison", args).then(
      (a) => {
        if (!live) return;
        setAnswer(a);
        setError(null);
      },
      (e: unknown) => {
        if (live) setError(words(e));
      },
    );
    return () => {
      live = false;
    };
  }, [tools, read, args]);
  const all = read.compared?.comparison;
  const totals = read.totals?.totals.rows;
  if (read.programme === null || all === undefined || answer === null || totals === undefined)
    return <Empty />;
  const { comparison } = answer;
  const tags = tagsOf(read);
  const choice = (
    label: string,
    value: string | null | undefined,
    options: (readonly [string, string])[],
    set: (value: string | null) => void,
  ) => (
    <FormRow label={label}>
      <Select
        aria-label={label}
        value={value ?? ""}
        onChange={(e) => {
          set(e.currentTarget.value || null);
        }}
      >
        <option value="">All</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </Select>
    </FormRow>
  );
  const area = (v: number) => formatQuantity(v, "area", units);
  const figures = (a: Compared, note?: string | null) => (
    <>
      <td data-target>{area(a.target)}</td>
      <td data-drawn>{note ?? area(a.drawn)}</td>
      <td data-difference>
        {a.stands === "not_drawn" ? "" : `${a.difference > 0 ? "+" : ""}${area(a.difference)}`}
      </td>
      <td data-stands={a.stands}>
        <span className={`badge is-${a.stands}`}>{STANDS[a.stands]}</span>
      </td>
    </>
  );
  const groups = by === "departments" ? comparison.departments : comparison.storeys;
  const ratio = (v: number | null | undefined) => (v == null ? NOT_DONE : formatNumber(v, 2));
  return (
    <div className="programme">
      <SegmentedControl
        label="Show by"
        value={by}
        onChange={setBy}
        segments={[
          { value: "rooms", label: "Rooms" },
          { value: "departments", label: "Departments" },
          { value: "storeys", label: "Storeys" },
        ]}
      />
      <div className="programme-grid">
        {choice("Storey", args.level, names(all.storeys), (level) => {
          setArgs({ ...args, level });
        })}
        {choice("Department", args.department, names(all.departments), (department) => {
          setArgs({ ...args, department });
        })}
        {choice("Counts as", args.area_type, Object.entries(COUNTS_AS), (t) => {
          setArgs({ ...args, area_type: t as AreaType | null });
        })}
        {choice(
          "Tag",
          args.tag == null ? null : JSON.stringify(args.tag),
          tags.map((t) => {
            const { category, value } = JSON.parse(t) as { category: string; value: string };
            return [t, `${category}: ${value}`] as const;
          }),
          (t) => {
            setArgs({ ...args, tag: t === null ? null : (JSON.parse(t) as ComparisonArgs["tag"]) });
          },
        )}
        <FormRow label="Met within, %">
          <CellInput
            look="box"
            name="Met within, %"
            numeric
            value={within}
            onCommit={(text) => {
              const percent = Number(text.replace("%", ""));
              if (text.trim() === "" || !Number.isFinite(percent))
                setError("Give a tolerance from 0% to 100%");
              else {
                // The core says whether it holds; the box and the figures change together, or not.
                const tolerance = percent / 100;
                tools.query("programme.comparison", { ...args, tolerance }).then(
                  () => {
                    setError(null);
                    setWithin(String(percent));
                    setArgs((now) => ({ ...now, tolerance }));
                  },
                  (e: unknown) => {
                    setError(words(e));
                  },
                );
              }
            }}
          />
        </FormRow>
      </div>
      {error !== null && (
        <Notice role="alert">
          <Said>{error}</Said>
        </Notice>
      )}
      <Table className="programme-table programme-targets">
        <thead>
          <tr>
            <th scope="col">
              {by === "rooms" ? "Space" : by === "departments" ? "Department" : "Storey"}
            </th>
            <th scope="col">Target</th>
            <th scope="col">Drawn</th>
            <th scope="col">Difference</th>
            <th scope="col">Stands</th>
          </tr>
        </thead>
        <tbody>
          {by === "rooms"
            ? comparison.rows.map((r) => {
                const t = totals[r.row];
                return (
                  <tr key={r.row} data-target-row={r.row}>
                    <th scope="row">{t === undefined ? r.name : rowName(t)}</th>
                    {figures(r.area, r.note)}
                  </tr>
                );
              })
            : groups.map((g) => (
                <tr key={g.name ?? ""} data-target-group={g.name ?? ""}>
                  <th scope="row" data-depth={g.depth}>
                    {g.name ?? (by === "departments" ? "No department" : "Any storey")}
                  </th>
                  {figures(g.area)}
                </tr>
              ))}
          <tr data-target-all>
            <th scope="row">All of these</th>
            {figures(comparison.all)}
          </tr>
        </tbody>
      </Table>
      <dl className="programme-totals">
        <dt>Efficiency of the programme, net of gross</dt>
        <dd data-efficiency>{ratio(comparison.efficiency)}</dd>
        <dt>Floor area ratio used</dt>
        <dd data-ratio="used">{ratio(answer.ratio_used)}</dd>
        <dt>Floor area ratio allowed</dt>
        <dd data-ratio="allowed">{ratio(answer.ratio_allowed)}</dd>
      </dl>
    </div>
  );
}
