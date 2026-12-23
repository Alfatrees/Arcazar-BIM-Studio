import { describe, expect, it } from "vitest";
import { control } from "./commands.js";
import { HISTORY, historyKey } from "./keys.js";

const press = (
  key: string,
  held: Partial<Record<"ctrlKey" | "metaKey" | "altKey" | "shiftKey", true>>,
) => historyKey({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...held });

describe("B0.23 V3: undo and redo from the keyboard", () => {
  it("reads the usual keys and no others", () => {
    expect(press("z", { ctrlKey: true })).toBe("undo");
    expect(press("Z", { ctrlKey: true, shiftKey: true })).toBe("redo");
    expect(press("y", { ctrlKey: true })).toBe("redo");
    expect(press("z", { metaKey: true })).toBe("undo");
    expect(press("z", {})).toBeNull();
    expect(press("z", { ctrlKey: true, altKey: true })).toBeNull();
    expect(press("x", { ctrlKey: true })).toBeNull();
  });
  it("names two controls that exist", () => {
    expect(control(HISTORY.undo).binding).toEqual({ core: "undo" });
    expect(control(HISTORY.redo).binding).toEqual({ core: "redo" });
  });
});
