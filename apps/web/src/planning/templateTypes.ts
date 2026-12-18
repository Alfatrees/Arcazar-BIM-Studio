/**
 * B0.18 R48: the room types of the library's standard templates, in their order, read from the
 * core once per core: the types a room drawn by hand can take when the programme has no row of
 * them. A read that fails gives no types and is not kept, so the next change asks again.
 */
import type { ProgrammeOut, TemplateInfo } from "../state/generated/core-api.js";
import type { ModelTools } from "../state/modelContext.js";
import type { TypeRow } from "./store.js";

const kept = new WeakMap<ModelTools, Promise<TypeRow[]>>();

export function templateTypes(tools: ModelTools): Promise<TypeRow[]> {
  const found = kept.get(tools);
  if (found !== undefined) return found;
  const reading = (async () => {
    const out: TypeRow[] = [];
    for (const t of await tools.query<TemplateInfo[]>("templates", {})) {
      const made = await tools.query<ProgrammeOut>("programme.from_template", {
        template: t.template,
      });
      for (const r of made.totals.rows)
        if (!out.some((x) => x.type === r.type)) out.push({ type: r.type, label: r.label });
    }
    return out;
  })().catch(() => {
    kept.delete(tools);
    return [];
  });
  kept.set(tools, reading);
  return reading;
}
