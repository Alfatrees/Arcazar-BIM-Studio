/**
 * V3, V8 and V10 of B1.22: at least 50 closings, over an hour, with a change that could not be sent. Each time the change is
 * there at the next start, and is then sent; and no program of ours is left ten seconds after
 * the end of the closing. After all of it no file of the program's folder has changed.
 *
 *   node kept.mjs <program folder> <empty data folder> <evidence folder> [--rounds 50] [--minutes 60]
 */
import { mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { end, leftOver, make, open, server, until } from "./app.mjs";

const [program, data, evidence, ...rest] = process.argv.slice(2);
mkdirSync(evidence, { recursive: true });
const given = (name, usual) => {
  const at = rest.indexOf(name);
  return at < 0 ? usual : Number(rest[at + 1]);
};
const ROUNDS = given("--rounds", 50);
const UNTIL = Date.now() + given("--minutes", 60) * 60_000;
const found = {
  rounds: 0,
  kept: 0,
  sent: 0,
  left: 0,
  closings_s: [],
  faults: [],
};
/** Every file of the program's folder with its size and its date. */
const files = () =>
  new Map(
    readdirSync(program, { recursive: true })
      .map((name) => [name, statSync(join(program, name))])
      .filter(([, s]) => s.isFile())
      .map(([name, s]) => [name, `${s.size} ${s.mtimeMs}`]),
  );
const before = files();
const outline = [
  [0, 0, 0],
  [30, 0, 0],
  [30, 40, 0],
  [0, 40, 0],
];
const edges = Array(4).fill({ role: "side" });
const plot = { name: "site.set_plot", version: 1, args: { outline, edges } };

const first = await server(data);
const project = await make(first.address, "Kept", [plot]);
await first.stop();

const side = (page, role) =>
  page.locator('[data-side="C"]').getByRole("radio", { name: role });
const unsent = (page, n) =>
  page.locator(
    `[data-control="top-bar.top-bar.save-state"][data-unsent="${n}"]`,
  );

/** The project open with its sides shown. */
async function sides() {
  const app = await open(data);
  await app.page.goto(`${app.address}/projects/${project}`);
  await app.page
    .locator("[data-plan][data-ready]")
    .waitFor({ timeout: 60_000 });
  await app.page
    .locator(".rail")
    .getByRole("button", { name: /^Site/ })
    .click();
  await side(app.page, "Side").waitFor();
  return app;
}

let app = await sides();
for (let n = 1; n <= ROUNDS || Date.now() < UNTIL; n++) {
  found.rounds = n;
  const role = n % 2 === 1 ? "Rear" : "Side";
  await app.page.context().setOffline(true);
  await side(app.page, role).click();
  await unsent(app.page, 1).waitFor();
  found.closings_s.push((await app.close()) / 1000);
  if (leftOver() !== 0) found.left++;
  app = await sides();
  const isSo = () => side(app.page, role).isChecked();
  if (await until("the change", isSo, 15_000).catch(() => false)) found.kept++;
  else found.faults.push(`round ${n}: the change is not there`);
  const sent = unsent(app.page, 0);
  if (
    await sent.waitFor({ timeout: 15_000 }).then(
      () => true,
      () => false,
    )
  )
    found.sent++;
  else found.faults.push(`round ${n}: the change was not sent`);
}
await app.page.screenshot({ path: join(evidence, "kept.png") });
found.closings_s.push((await app.close()) / 1000);
if (leftOver() !== 0) found.left++;
const after = files();
found.files_of_the_program = before.size;
found.changed = [...new Set([...before.keys(), ...after.keys()])].filter(
  (name) => before.get(name) !== after.get(name),
);
const good =
  found.kept === found.rounds &&
  found.sent === found.rounds &&
  found.left === 0 &&
  found.changed.length === 0;
end(evidence, "kept.json", found, good);
