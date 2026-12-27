import { beforeEach, expect, test, vi } from "vitest";
import { useInvitation } from "./store.js";

/** What the server holds for the person. */
let holds = false;
let reached = true;
const kept = new Map<string, string>();
const it = () => useInvitation.getState();
const look = () => {
  it().heard(holds, it().changes);
};
const settled = () => new Promise((done) => setTimeout(done, 0));

beforeEach(() => {
  holds = false;
  reached = true;
  kept.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
    removeItem: (k: string) => kept.delete(k),
  });
  useInvitation.setState({
    person: null,
    answered: false,
    keep: (answered) => {
      if (!reached) return Promise.reject(new Error("not reached"));
      holds = answered;
      return Promise.resolve();
    },
  });
  it().signedIn("p1");
});

test("shown again in another browser: this one follows, and does not put it away again", async () => {
  it().answer();
  await settled();
  expect(holds).toBe(true);
  look();
  holds = false; // shown again elsewhere
  look();
  await settled();
  expect([holds, it().answered]).toEqual([false, false]);
});

test("an answer that did not reach the server is handed over with the next look", async () => {
  reached = false;
  it().answer();
  await settled();
  expect(it().answered).toBe(true);
  reached = true;
  look();
  await settled();
  expect([holds, it().answered]).toEqual([true, true]);
});

test("shown again only when the server has it so", async () => {
  it().answer();
  await settled();
  reached = false;
  expect(await it().again()).toBe(false);
  expect(it().answered).toBe(true);
  reached = true;
  expect(await it().again()).toBe(true);
  expect([holds, it().answered]).toEqual([false, false]);
});

test("an answer of the server asked for before a change is not heard", async () => {
  it().answer();
  await settled();
  const before = it().changes;
  await it().again();
  it().heard(true, before);
  expect(it().answered).toBe(false);
});

test("shown again in another tab of this browser: this one follows too", async () => {
  it().answer();
  await settled();
  kept.clear(); // the other tab took the mark away, and told the server
  holds = false;
  look();
  await settled();
  expect([holds, it().answered]).toEqual([false, false]);
});

test("where the browser keeps nothing, an answer still reaches the server", async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  });
  reached = false;
  it().answer();
  await settled();
  reached = true;
  look();
  await settled();
  expect([holds, it().answered]).toEqual([true, true]);
  holds = false; // shown again elsewhere
  look();
  await settled();
  expect([holds, it().answered]).toEqual([false, false]);
});
