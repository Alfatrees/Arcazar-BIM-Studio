// B0.24 point 12: every value the core gives has a place in Parameters, whatever its name.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { ShownProperty } from "../../state/generated/core-api.js";
import { grouped, setOf } from "./groups.js";

interface Catalogue {
  kinds?: { kind: string; properties: (string | { property?: string; id?: string })[] }[];
}
const read = JSON.parse(
  readFileSync(
    new URL("../../../../../crates/core-model/catalogue/kinds/model.json", import.meta.url),
    "utf8",
  ),
) as Catalogue | NonNullable<Catalogue["kinds"]>;
const kinds = Array.isArray(read) ? read : (read.kinds ?? []);
const line = (property: string, text = ""): ShownProperty => ({
  ...{ property, text, label: property, data_type: "text" },
  ...{ computed: false, proposed: false },
});

test("each value of each kind of the catalogue stands in one group, once", () => {
  expect(kinds.length).toBeGreaterThan(4);
  for (const { kind, properties } of kinds) {
    const ids = properties.map((p) => (typeof p === "string" ? p : (p.property ?? p.id ?? "")));
    const groups = grouped(
      ids.map((id) => line(id)),
      [],
    );
    expect(groups.flatMap((g) => g.values.map((v) => v.property)).sort(), kind).toEqual(
      [...ids].sort(),
    );
  }
});

test("a value the rules do not know stands under More; one shown elsewhere is left out", () => {
  const groups = grouped(
    [line("arc.new.thing"), line("arc.name"), line("arc.width")],
    ["arc.width"],
  );
  expect(groups.map((g) => [g.title, g.values.map((v) => v.property)])).toEqual([
    ["Name and marks", ["arc.name"]],
    ["More", ["arc.new.thing"]],
  ]);
  expect(setOf([line("arc.name", "House"), line("arc.reference")])).toBe("1 of 2");
});
