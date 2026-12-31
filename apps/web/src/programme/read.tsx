/** What every tab of the Programme panel reads from the core, and its shared words. */
import { useEffect, useState } from "react";
import type {
  ComparisonAnswer,
  PairRule,
  Programme,
  ProjectInfo,
  RowTotal,
  Size,
  SpaceTypeInfo,
  TemplateInfo,
  TotalsAnswer,
} from "../state/generated/core-api.js";
import { useSnapshot, type ModelTools } from "../state/modelContext.js";
import { formatQuantity, type ProjectUnits } from "../state/units.js";
import { shellStore } from "../shell/useShell.js";

export const tell = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

/** What the panel reads from the core, again after every change of the model. */
export interface Read {
  programme: Programme | null;
  totals: TotalsAnswer | null;
  /** The programme beside the design, all rows. */
  compared: ComparisonAnswer | null;
  relations: PairRule[];
  templates: TemplateInfo[];
  spaceTypes: SpaceTypeInfo[];
}

export function useProgramme(tools: ModelTools | null): Read | null {
  const revision = useSnapshot()?.revision;
  const [read, setRead] = useState<Read | null>(null);
  useEffect(() => {
    if (tools === null) return;
    let live = true;
    const load = async (): Promise<Read> => {
      const project = await tools.query<ProjectInfo>("project", {});
      const programme = project.programme ?? null;
      const [totals, compared, relations, templates, spaceTypes] = await Promise.all([
        programme === null
          ? Promise.resolve(null)
          : tools.query<TotalsAnswer>("programme.totals", {}),
        programme === null
          ? Promise.resolve(null)
          : tools.query<ComparisonAnswer>("programme.comparison", {}),
        tools.query<PairRule[]>("relations", {}),
        tools.query<TemplateInfo[]>("templates", {}),
        tools.query<SpaceTypeInfo[]>("space_types", {}),
      ]);
      // A building is never called a block on the screen; the catalogue takes the name with its
      // next version (backlog 179).
      for (const t of templates) t.label = t.label.replace(/\bblock\b/, "building");
      return { programme, totals, compared, relations, templates, spaceTypes };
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
export const rowName = (r: RowTotal) =>
  r.name ?? (r.level == null ? r.label : `${r.label}, ${r.level}`);

/** The core's words for a refusal. */
export const words = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function Empty() {
  return (
    <p className="panel-note" data-programme-empty>
      Not done: there is no programme yet. In Area schedule, use a template or start empty; or add a
      room in Room list.
    </p>
  );
}

/** The storeys the core knows by their word. */
export const STOREYS = [
  "basement",
  "ground",
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
];

/** How a row's area counts, in words. */
export const COUNTS_AS = {
  net: "In carpet",
  gross: "In gross only",
  excluded: "Not counted",
} as const;

/** The size of one, as it was given. */
export function sizeWords(size: Size, units: ProjectUnits): string {
  if (typeof size === "string") return `Size ${size}`;
  if (!Array.isArray(size)) return formatQuantity(size.area, "area", units);
  const side = (v: number) => formatQuantity(v, "length", units);
  return `${side(size[0])} by ${side(size[1])}`;
}

/** Sends the programme; `continues` names, for each of its rows, the present row it stays. */
export type SetProgramme = (p: Programme, continues: (number | null)[]) => Promise<unknown>;
