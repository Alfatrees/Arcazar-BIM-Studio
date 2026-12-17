/**
 * B0.18 T22, review of the B5 repair: a Site panel text box (Rotation, Known length) sent its
 * value on Enter and again when it was then left. It now sends once, by the rule of the
 * Properties fields (pull request 111): Enter sends; leaving sends only what was typed since the
 * last send; leaving the window or tab sends nothing and keeps the text.
 */
import { expect, test } from "vitest";
import { boxSends } from "./parts.js";

test("Enter then leaving sends once", () => {
  // Typed, Enter: sent, and nothing is left unsent.
  expect(boxSends("enter", true)).toBe(true);
  // Then the box is left: nothing more.
  expect(boxSends("leave", false)).toBe(false);
});

test("typed and left by a click sends, as Enter does", () => {
  expect(boxSends("leave", true)).toBe(true);
});

test("left without typing sends nothing", () => {
  expect(boxSends("leave", false)).toBe(false);
});

test("leaving the window or tab sends nothing", () => {
  expect(boxSends("away", true)).toBe(false);
});
