import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  for (const n of ["Area schedule", "Room list", "Area targets", "Adjacency matrix"]) { try { await L.concept(page, n); await wait(900); await shot("t10-" + n.replace(/ /g, "-").toLowerCase()); say(n, "::", (await text(L.left(page))).slice(0, 350)); } catch (e) { say("FAILED", n, String(e.message).slice(0, 200)); } }
};
