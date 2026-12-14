/**
 * B0.18 check V19, scan part (R27, fault 11): no text on the Site screens names a control that
 * does not exist. Every file of `src/plot-entry/` is read with its comments left out; each
 * mention of a ribbon control, written "Tab > Name", "Tab, Name" or "use Name", must start with
 * the label of a control of the ribbon registry (`shell/commands.ts`), of that tab where one is
 * named. "Drop pin", named by V19, is out of date on these screens and must not appear.
 */
import { readdir, readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { controls, RIBBON_TABS } from "../shell/commands.js";

const folder = new URL("./", import.meta.url);

/** The source without its comments: what can reach the screen. */
const withoutComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^\s*\/\/.*$/gm, " ");

const known = (text: string, tab?: string) =>
  controls.some(
    (c) =>
      (tab === undefined || c.tab === tab) &&
      [c.label, c.name].some((l) => text.toLowerCase().startsWith(l.toLowerCase())),
  );

async function screenTexts(): Promise<[file: string, text: string][]> {
  const files = (await readdir(folder)).filter(
    (f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts") && !f.endsWith(".test.tsx"),
  );
  return Promise.all(
    files.map(
      async (f) =>
        [f, withoutComments(await readFile(new URL(f, folder), "utf8")).replace(/\s+/g, " ")] as [
          string,
          string,
        ],
    ),
  );
}

/** Every mention of a control that is not in the registry, as "file: words". */
function staleNames(texts: [file: string, text: string][]): string[] {
  const tabs = RIBBON_TABS.map((t) => t.name).join("|");
  const byTab = new RegExp(`\\b(${tabs})\\s*(?:>|,)\\s*([A-Z][^.;:"'<>{}()]*)`, "g");
  // "use" or "Use" at the start of a sentence; the name itself starts with a capital, as the
  // ribbon's names do, so ordinary words after "use" are not read as names.
  const byUse = /\b[Uu]se\s+([A-Z][^.;:"'<>{}()]*)/g;
  const found: string[] = [];
  for (const [file, text] of texts) {
    if (/drop pin/i.test(text)) found.push(`${file}: Drop pin`);
    for (const m of text.matchAll(byTab)) {
      const [, tab, name] = m;
      if (name !== undefined && !known(name, tab)) found.push(`${file}: ${tab ?? ""} > ${name}`);
    }
    for (const m of text.matchAll(byUse)) {
      const [, name] = m;
      if (name !== undefined && !known(name)) found.push(`${file}: use ${name}`);
    }
  }
  return found;
}

test("the scan finds a planted stale name, in each of its forms", () => {
  expect(
    staleNames([
      ["planted.tsx", "Choose a place, then use Drop pin to put the pin on the plot."],
      ["planted.tsx", "Open Site > Pin tool and click."],
      ["planted.tsx", "Then use Magic wand."],
      ["planted.tsx", "Use Drop pin. Use Magic lasso."],
      ["planted.tsx", "Open Site > Trace on the map, or use Coordinates."],
    ]),
  ).toEqual([
    "planted.tsx: Drop pin",
    "planted.tsx: Site > Pin tool and click",
    "planted.tsx: use Magic wand",
    "planted.tsx: Drop pin",
    "planted.tsx: use Magic lasso",
  ]);
});

test("no text on the Site screens names a control that does not exist", async () => {
  expect(staleNames(await screenTexts())).toEqual([]);
});
