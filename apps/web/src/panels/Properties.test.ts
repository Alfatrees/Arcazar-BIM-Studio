/**
 * B0.18 T22, review of the B5 repair: a field of the Properties panel belongs to one object. Its
 * key holds the object's identity and its label, so a change of selection gives every field a new
 * box: text typed for the old object is never shown over, or sent to, the new one. Text left by a
 * click away was sent to the old object first, by the field's own leaving; otherwise it is
 * dropped with the old box.
 */
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { expect, test } from "vitest";
import { Properties, type PropertyValue } from "./Properties.js";

const VALUES: PropertyValue[] = [
  { label: "Width", value: "10.000 m", editable: true },
  { label: "Depth", value: "10.000 m", editable: true },
];

/** The keys of the value boxes the panel draws for one object. */
function fieldKeys(object: string): (string | null)[] {
  const panel = Properties({ object, values: VALUES, onCommit: () => undefined });
  const shown = (panel as ReactElement<{ children: ReactNode[] }>).props.children[0];
  return (shown as ReactNode[]).filter(isValidElement).map((f) => f.key);
}

test("each field is keyed by its object and its label", () => {
  expect(fieldKeys("A")).toEqual(["A:Width", "A:Depth"]);
});

test("a change of selection gives every field a new box", () => {
  const a = fieldKeys("A");
  const b = fieldKeys("B");
  for (const key of b) expect(a).not.toContain(key);
});
