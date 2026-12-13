/**
 * B0.13 R24, R28 and check V23 (unit part): the open project's page link is held by `web.state`
 * and read by in-app code without `window`. The plan and 3D windows add their hooks through it,
 * whether they open before or after the project's link is set.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  addHook,
  isTestBuild,
  onPageLink,
  pageLink,
  setPageLink,
  type PageLink,
  type PlanHook,
} from "./pageLink.js";

function fakeLink(project: string): PageLink {
  const refused = () => Promise.reject(new Error("not in this test"));
  return {
    project,
    apply: refused,
    undo: refused,
    redo: refused,
    query: refused,
    stateHash: () => Promise.resolve("hash"),
    worker: () => Promise.resolve(null),
    selection: () => null,
    select: () => undefined,
  };
}

const plan: PlanHook = {
  toScreen: (x, y) => ({ x, y }),
  camera: () => ({ cx: 0, cy: 0, ppm: 1 }),
  drawingBytes: () => 0,
};

afterEach(() => {
  setPageLink(null);
  vi.unstubAllEnvs();
});

describe("the page link of web.state", () => {
  test("in-app code gets the open project's link without window", () => {
    expect(pageLink()).toBeNull();
    setPageLink(fakeLink("p1"));
    expect(pageLink()?.project).toBe("p1");
    expect(typeof window).toBe("undefined");
    setPageLink(null);
    expect(pageLink()).toBeNull();
  });

  test("a listener hears a link set later, and stops hearing once it stops", () => {
    const heard: (string | null)[] = [];
    const stop = onPageLink((link) => heard.push(link?.project ?? null));
    setPageLink(fakeLink("p1"));
    setPageLink(null);
    stop();
    setPageLink(fakeLink("p2"));
    expect(heard).toEqual(["p1", null]);
  });

  test("a hook added before the link is set is on the link, and leaves it when removed", () => {
    const remove = addHook("plan", plan);
    const link = fakeLink("p1");
    setPageLink(link);
    expect(pageLink()?.plan).toBe(plan);
    remove();
    expect(link.plan).toBeUndefined();
  });

  test("a hook added after the link is set is on it, and on the next project's link too", () => {
    setPageLink(fakeLink("p1"));
    const remove = addHook("plan", plan);
    expect(pageLink()?.plan).toBe(plan);
    const next = fakeLink("p2");
    setPageLink(next);
    expect(next.plan).toBe(plan);
    remove();
    expect(next.plan).toBeUndefined();
  });

  test("only a test build is a test build", () => {
    vi.stubEnv("MODE", "production");
    expect(isTestBuild()).toBe(false);
    vi.stubEnv("MODE", "testbuild");
    expect(isTestBuild()).toBe(true);
  });
});
