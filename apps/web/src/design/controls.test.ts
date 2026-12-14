/**
 * B0.18 T22, fault B5 (script B step 5, script D step 2): a value typed into a field and left by
 * a click away is kept, as Enter keeps it. Escape still cancels, and a field left unchanged, or
 * left after Enter has sent its text, sends nothing. Leaving the window or the browser tab is not
 * leaving the field: a half-typed value is kept and not sent.
 */
import { describe, expect, test } from "vitest";
import { fieldLeft, fieldSends } from "./controls.js";

describe("what a field sends when the person finishes with it", () => {
  test("leaving sends the typed text exactly as Enter does", () => {
    expect(fieldSends("enter", "House A", "Block 1")).toBe("House A");
    expect(fieldSends("leave", "House A", "Block 1")).toBe("House A");
  });

  test("leaving with the value as shown sends nothing, as Enter does", () => {
    expect(fieldSends("enter", "Block 1", "Block 1")).toBeNull();
    expect(fieldSends("leave", "Block 1", "Block 1")).toBeNull();
  });

  test("leaving without typing, or after Enter or Escape dropped the text, sends nothing", () => {
    expect(fieldSends("leave", null, "Block 1")).toBeNull();
  });

  test("leaving the window or tab, not the field, keeps the typed text and sends nothing", () => {
    expect(fieldLeft(false)).toBe("away");
    expect(fieldSends("away", "House A", "Block 1")).toBeNull();
    // Back in the window, leaving the field sends it.
    expect(fieldLeft(true)).toBe("leave");
    expect(fieldSends(fieldLeft(true), "House A", "Block 1")).toBe("House A");
  });

  test("Escape cancels: nothing is sent", () => {
    expect(fieldSends("escape", "House A", "Block 1")).toBeNull();
    expect(fieldSends("escape", null, "Block 1")).toBeNull();
  });
});
