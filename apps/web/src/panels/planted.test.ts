/**
 * B0.13 R27: in a production build `planted()` always answers false and never reads the session
 * setting; in a test build it plants the faults a browser test lists, as before.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { planted } from "./PanelBoundary.js";

function sessionWith(plant: string) {
  const getItem = vi.fn((key: string) => (key === "arcazar.plant" ? plant : null));
  vi.stubGlobal("sessionStorage", { getItem });
  return getItem;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("planted faults", () => {
  test("a production build never plants a fault and never reads the setting", () => {
    vi.stubEnv("MODE", "production");
    const getItem = sessionWith("web.properties.questions");
    expect(planted("web.properties.questions")).toBe(false);
    expect(getItem).not.toHaveBeenCalled();
  });

  test("a test build plants exactly the parts the setting lists", () => {
    vi.stubEnv("MODE", "testbuild");
    sessionWith("web.properties.questions,web.elements.table");
    expect(planted("web.properties.questions")).toBe(true);
    expect(planted("web.elements.table")).toBe(true);
    expect(planted("web.planning.view")).toBe(false);
  });
});
