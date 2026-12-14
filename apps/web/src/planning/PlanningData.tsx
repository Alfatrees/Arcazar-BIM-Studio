/**
 * B0.12 module F (R17, R18): reads the rooms, grids, conflicts and findings from the core after
 * every change of the model, into the planning store. The room types are the programme's, then
 * those of the standard templates, so a room can be drawn with no programme (B0.18 R48). Draws nothing. When `layout.check` or
 * `planning.conflicts` fails, the rest is still read and shown, and the checks panel says so.
 */
import { useEffect } from "react";
import { planted } from "../panels/PanelBoundary.js";
import type {
  ChildInfo,
  Conflict,
  Finding,
  GridAnswer,
  ObjectAnswer,
  ProgrammeOut,
  ProjectInfo,
  SpaceInfo,
  TemplateInfo,
  TotalsAnswer,
} from "../state/generated/core-api.js";
import { useModelTools, useSnapshot, type ModelTools } from "../state/modelContext.js";
import { shellStore } from "../shell/useShell.js";
import { usePlanning, type GridRow, type LevelRow, type SpaceRow, type TypeRow } from "./store.js";

const nameOf = (o: ObjectAnswer) =>
  (o.parameters as { name?: unknown } | null)?.name?.toString() ?? o.kind;

/**
 * The room types of the library's standard templates, in their order, read once per core: the
 * types a room drawn by hand can take when the programme has no row of them (B0.18 R48).
 */
const libraryTypes = new WeakMap<ModelTools, Promise<TypeRow[]>>();
function templateTypes(tools: ModelTools): Promise<TypeRow[]> {
  let found = libraryTypes.get(tools);
  if (found === undefined) {
    found = (async () => {
      const out: TypeRow[] = [];
      for (const t of await tools.query<TemplateInfo[]>("templates", {})) {
        const made = await tools.query<ProgrammeOut>("programme.from_template", {
          template: t.template,
        });
        for (const r of made.totals.rows)
          if (!out.some((x) => x.type === r.type)) out.push({ type: r.type, label: r.label });
      }
      return out;
    })();
    libraryTypes.set(tools, found);
  }
  return found;
}

async function read(tools: ModelTools) {
  const children = (id: string) => tools.query<ChildInfo[]>("children", { id });
  const levels: LevelRow[] = [];
  const spaces: SpaceRow[] = [];
  const grids: GridRow[] = [];
  // Blocks stand on the site or in a zone; levels and grids are a block's, rooms a level's.
  const walk = async (id: string, block: ObjectAnswer | null): Promise<void> => {
    for (const c of await children(id)) {
      if (c.kind === "zone") await walk(c.id, null);
      else if (c.kind === "block")
        await walk(c.id, await tools.query<ObjectAnswer>("object", { id: c.id }));
      else if (c.kind === "level" && block !== null) {
        const level = await tools.query<ObjectAnswer>("object", { id: c.id });
        const elevation = Number((level.parameters as { elevation?: unknown }).elevation ?? 0);
        levels.push({
          id: c.id,
          block: block.id,
          label: `${nameOf(block)}, ${nameOf(level)}`,
          elevation,
        });
        await walk(c.id, block);
      } else if (c.kind === "grid" && block !== null)
        grids.push({
          id: c.id,
          block: block.id,
          ...(await tools.query<GridAnswer>("grid", { id: c.id })),
        });
      else if (c.kind === "space")
        spaces.push({ id: c.id, ...(await tools.query<SpaceInfo>("space", { id: c.id })) });
    }
  };
  await walk("site", null);
  // The Level list in the order of the blocks, each block's floors from the lowest up (R10).
  const blocks = [...new Set(levels.map((l) => l.block))];
  levels.sort(
    (a, b) => blocks.indexOf(a.block) - blocks.indexOf(b.block) || a.elevation - b.elevation,
  );
  const project = await tools.query<ProjectInfo>("project", {});
  const types: TypeRow[] = [];
  if (project.programme != null)
    for (const r of (await tools.query<TotalsAnswer>("programme.totals", {})).totals.rows)
      if (!types.some((t) => t.type === r.type)) types.push({ type: r.type, label: r.label });
  for (const t of await templateTypes(tools))
    if (!types.some((x) => x.type === t.type)) types.push(t);

  const conflicts: Conflict[] = [];
  const findings: Finding[] = [];
  let checksFailed: string | null = null;
  const withRooms = levels.filter((l) => spaces.some((s) => s.level === l.id));
  try {
    if (planted("core.planning.check"))
      throw new Error("core.planning.check_failed: a fault planted by a test.");
    for (const l of withRooms) {
      findings.push(...(await tools.query<Finding[]>("layout.check", { layout: l.id })));
      for (const g of grids.filter((x) => x.block === l.block))
        conflicts.push(
          ...(await tools.query<Conflict[]>("planning.conflicts", { layout: l.id, grid: g.id })),
        );
    }
  } catch (e) {
    checksFailed = e instanceof Error ? e.message : String(e);
  }
  return { levels, types, spaces, grids, conflicts, findings, checksFailed };
}

export function PlanningData() {
  const tools = useModelTools();
  const hash = useSnapshot()?.hash;
  useEffect(() => {
    // Only once the project is open and drawn: before that the core has nothing to answer.
    if (tools === null || hash === undefined) return;
    let live = true;
    read(tools).then(
      (r) => {
        if (live) usePlanning.getState().show(r);
      },
      (e: unknown) => {
        shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [tools, hash]);
  return null;
}
