/**
 * How Parameters arranges the values of a thing (B0.24 point 12). The values, their names and
 * their order are the core's; only the heading each stands under is chosen here. One that no rule
 * names stands under "More", so a value the core gains later is never missing.
 */
import type { ShownProperty } from "../../state/generated/core-api.js";

const GROUPS: [title: string, holds: RegExp][] = [
  [
    "Size",
    /area$|area_category|far_|perimeter|width$|depth$|height$|floors$|basements|level\.elevation|base_level|size_preset|ground_coverage|radius/,
  ],
  ["Place", /^arc\.site\./],
  [
    "Use",
    /\.(use|type|occupancy_group|occupants|department|entrance_level|above_ground|principal_use)$/,
  ],
  ["Finishes", /finish$|skirting|colour/],
  ["Comfort and safety", /fire_rating|sprinklered|ventilation|illuminance|accessible|is_external/],
  [
    "Name and marks",
    /^arc\.(name|reference|status|description|comments|layer|classification|target_lod)$|\.number$|phase$/,
  ],
];
const REST = "More";

export interface Group {
  title: string;
  values: ShownProperty[];
}

/** The groups that hold something, in the order above, without the values in `apart`, which
 * stand elsewhere in the panel. */
export function grouped(values: ShownProperty[], apart: readonly string[]): Group[] {
  const of = (p: ShownProperty) => GROUPS.find(([, is]) => is.test(p.property))?.[0] ?? REST;
  const left = values.filter((p) => !apart.includes(p.property));
  return [...GROUPS.map(([title]) => title), REST]
    .map((title) => ({ title, values: left.filter((p) => of(p) === title) }))
    .filter((g) => g.values.length > 0);
}

/** Said beside a closed heading: how many of its values are set. */
export const setOf = (values: ShownProperty[]): string =>
  `${String(values.filter((p) => p.text !== "").length)} of ${String(values.length)}`;
