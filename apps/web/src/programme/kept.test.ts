/**
 * B0.15, review of the panel: what is open or half typed in the Room list belongs to a room, not
 * to its place. When rows above it come or go, it follows its room; when its room goes, it closes.
 */
import { describe, expect, it } from "vitest";
import type { Row2 } from "../state/generated/core-api.js";
import { keptRows } from "./kept.js";

const row = (name: string | null, more: Partial<Row2> = {}): Row2 => ({
  name,
  type: "store",
  count: 1,
  size: { area: 4 },
  ...more,
});
const [a, b, c, d] = [row("A"), row("B"), row("C"), row("D")] as [Row2, Row2, Row2, Row2];

describe("keptRows: for each row now, the row it was", () => {
  it("follows rows when one before them is removed or added", () => {
    expect(keptRows([a, b, c], [b, c])).toEqual([1, 2]);
    expect(keptRows([a, b, c], [d, a, b, c])).toEqual([null, 0, 1, 2]);
    expect(keptRows([a, b, c], [a, d, b, c])).toEqual([0, null, 1, 2]);
  });
  it("keeps a row whose values change", () => {
    const written = { ...b, notes: "Faces north" };
    expect(keptRows([a, b, c], [a, written, c])).toEqual([0, 1, 2]);
    expect(keptRows([a, b, c], [a, { ...b, name: "Larder" }, c])).toEqual([0, 1, 2]);
    expect(keptRows([row(null)], [row(null, { type: "kitchen" })])).toEqual([0]);
  });
  it("gives another room in the same place no past", () => {
    expect(keptRows([a, b], [a, row("Kitchen", { type: "kitchen", count: 2 })])).toEqual([0, null]);
    expect(keptRows([a, b, c], [a, c])).toEqual([0, 2]);
  });
  it("follows a row through another order", () => {
    expect(keptRows([a, b, c, d], [d, b, c, a])).toEqual([3, 1, 2, 0]);
  });
  it("gives each past row to one row only", () => {
    expect(keptRows([a], [a, a])).toEqual([0, null]);
    expect(keptRows([], [a])).toEqual([null]);
  });
});
