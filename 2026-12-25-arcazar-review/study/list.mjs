import { controls, laterOf } from "file:///C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App/apps/web/src/shell/commands.ts";
const work = controls.filter((c) => !laterOf(c));
console.log(controls.length, work.length, controls.length - work.length);
const by = {}; for (const c of controls) { const k = c.tab; by[k] ??= [0, 0]; by[k][laterOf(c) ? 1 : 0]++; } console.log(by);
for (const c of work) console.log(c.id, "|", c.label, "|", c.shown);
