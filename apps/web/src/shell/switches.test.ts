// B0.6 module J (R29): the operator's switches, as the server's `GET /switches` names them,
// turn a module off on the page, with its ribbon group; the session switch still works.
import { afterEach, expect, test } from "vitest";
import { groupOff, isOff, setServerOff } from "./switches.js";

afterEach(() => {
  setServerOff([]);
});

test("a module the operator switched off is off, with its ribbon group", () => {
  expect(isOff("web.rules")).toBe(false);
  setServerOff(["web.rules"]);
  expect(isOff("web.rules")).toBe(true);
  expect(groupOff("Site", "Rules")).toBe(true);
  expect(isOff("web.planning")).toBe(false);
});

test("switched back on, it returns", () => {
  setServerOff(["web.rules"]);
  setServerOff([]);
  expect(isOff("web.rules")).toBe(false);
  expect(groupOff("Site", "Rules")).toBe(false);
});
