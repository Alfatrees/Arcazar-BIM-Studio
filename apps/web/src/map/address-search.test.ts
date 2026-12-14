/**
 * B0.5 T13: the address search behind our own `AddressSearch` interface (D-044).
 * The Photon client is tested against a canned answer through an injected fetch: no test calls
 * the real service. The searcher keeps to the light-use rules: at least three letters, a pause
 * before each search, at most one request a second.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  createSearcher,
  fakeSearch,
  photonSearch,
  SEARCH_RULES,
  type AddressResult,
} from "./address-search.js";

const GOMTI: AddressResult = {
  label: "Gomti Nagar",
  detail: "Lucknow, Uttar Pradesh, India",
  place: { latitude: 26.8508, longitude: 80.9993 },
};
const VIBHUTI: AddressResult = {
  label: "Vibhuti Khand",
  detail: "Gomti Nagar, Lucknow, Uttar Pradesh, India",
  place: { latitude: 26.8633, longitude: 80.9893 },
};

describe("the fake search", () => {
  test("finds entries whose name or detail holds the words, ignoring case", async () => {
    const search = fakeSearch([GOMTI, VIBHUTI]);
    expect(await search.search("gomti")).toEqual([GOMTI, VIBHUTI]);
    expect(await search.search("Vibhuti")).toEqual([VIBHUTI]);
    expect(await search.search("Delhi")).toEqual([]);
  });
});

describe("the Photon client", () => {
  const answer = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [80.9993, 26.8508] },
        properties: {
          name: "Gomti Nagar",
          city: "Lucknow",
          state: "Uttar Pradesh",
          country: "India",
        },
      },
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [80.95, 26.85] },
        properties: { street: "Ashok Marg", housenumber: "12", city: "Lucknow", country: "India" },
      },
    ],
  };

  test("asks Photon with the words only, and reads its places", async () => {
    const calls: string[] = [];
    const fetchFn = (url: string, init?: RequestInit) => {
      calls.push(url);
      expect(init?.headers).toBeUndefined();
      return Promise.resolve(new Response(JSON.stringify(answer)));
    };
    const results = await photonSearch(fetchFn).search("Gomti Nagar");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0] ?? "");
    expect(url.origin + url.pathname).toBe("https://photon.komoot.io/api");
    expect(url.searchParams.get("q")).toBe("Gomti Nagar");
    // Nothing about the person: no position bias, no identifiers.
    expect([...url.searchParams.keys()].sort()).toEqual(["lang", "limit", "q"]);
    expect(results).toEqual([
      GOMTI,
      {
        label: "Ashok Marg 12",
        detail: "Lucknow, India",
        place: { latitude: 26.85, longitude: 80.95 },
      },
    ]);
  });

  test("a refused request is an error with plain words", async () => {
    const fetchFn = () => Promise.resolve(new Response("busy", { status: 429 }));
    await expect(photonSearch(fetchFn).search("Lucknow")).rejects.toThrow(
      "The address search did not answer",
    );
  });
});

describe("the searcher keeps to the light-use rules", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const counting = () => {
    const asked: string[] = [];
    const search = {
      search: (text: string) => {
        asked.push(text);
        return Promise.resolve([GOMTI]);
      },
    };
    return { asked, search };
  };

  test("fewer than three letters never asks", async () => {
    const { asked, search } = counting();
    const shown: AddressResult[][] = [];
    const s = createSearcher(search, (r) => shown.push(r));
    s.type("Go");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(asked).toEqual([]);
    expect(SEARCH_RULES.minLetters).toBe(3);
  });

  test("asks once, after a pause in typing", async () => {
    const { asked, search } = counting();
    const shown: AddressResult[][] = [];
    const s = createSearcher(search, (r) => shown.push(r));
    for (const text of ["Gom", "Gomt", "Gomti"]) {
      s.type(text);
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(asked).toEqual([]);
    await vi.advanceTimersByTimeAsync(SEARCH_RULES.pauseMs);
    expect(asked).toEqual(["Gomti"]);
    expect(shown.at(-1)).toEqual([GOMTI]);
  });

  test("at most one request a second", async () => {
    const { asked, search } = counting();
    const s = createSearcher(search, () => undefined);
    s.type("Gomti");
    await vi.advanceTimersByTimeAsync(SEARCH_RULES.pauseMs);
    const first = Date.now();
    s.type("Gomti Nagar");
    await vi.advanceTimersByTimeAsync(SEARCH_RULES.pauseMs);
    expect(asked).toEqual(["Gomti"]);
    await vi.advanceTimersByTimeAsync(SEARCH_RULES.minGapMs);
    expect(asked).toEqual(["Gomti", "Gomti Nagar"]);
    expect(SEARCH_RULES.minGapMs).toBeGreaterThanOrEqual(1000);
    expect(Date.now() - first).toBeGreaterThanOrEqual(SEARCH_RULES.minGapMs);
  });
});

describe("each distinct place once (B0.18 R27)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("a place answered twice, as a point and as an area, is listed once", async () => {
    // Photon often answers one place twice: its point and its outline, a few metres apart,
    // with the same name and the same district, city, state and country.
    const twice: AddressResult = { ...GOMTI, place: { latitude: 26.8511, longitude: 80.9989 } };
    const search = { search: () => Promise.resolve([GOMTI, twice, VIBHUTI]) };
    const shown: AddressResult[][] = [];
    const s = createSearcher(search, (r) => shown.push(r));
    s.type("Gomti");
    await vi.advanceTimersByTimeAsync(SEARCH_RULES.pauseMs);
    expect(shown.at(-1)).toEqual([GOMTI, VIBHUTI]);
  });

  test("two places with the same name in different towns are both listed", async () => {
    const elsewhere: AddressResult = { ...GOMTI, detail: "Kanpur, Uttar Pradesh, India" };
    const search = { search: () => Promise.resolve([GOMTI, elsewhere]) };
    const shown: AddressResult[][] = [];
    const s = createSearcher(search, (r) => shown.push(r));
    s.type("Gomti");
    await vi.advanceTimersByTimeAsync(SEARCH_RULES.pauseMs);
    expect(shown.at(-1)).toEqual([GOMTI, elsewhere]);
  });
});

describe("two places of the same name in one locality (review of pull request 96)", () => {
  const temple = (street: string, postcode: string) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [80.99, 26.85] },
    properties: {
      name: "Hanuman Mandir",
      street,
      postcode,
      district: "Gomti Nagar",
      city: "Lucknow",
      country: "India",
    },
  });

  test("their street and postcode tell them apart, and both are listed", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    try {
      const answer = {
        type: "FeatureCollection",
        features: [temple("Vipul Khand Road", "226010"), temple("Patrakarpuram Road", "226016")],
      };
      const fetchFn = () => Promise.resolve(new Response(JSON.stringify(answer)));
      const shown: AddressResult[][] = [];
      const s = createSearcher(photonSearch(fetchFn), (r) => shown.push(r));
      s.type("Hanuman Mandir");
      await vi.advanceTimersByTimeAsync(SEARCH_RULES.pauseMs);
      expect(shown.at(-1)?.map((r) => [r.label, r.detail])).toEqual([
        ["Hanuman Mandir", "Vipul Khand Road, 226010, Gomti Nagar, Lucknow, India"],
        ["Hanuman Mandir", "Patrakarpuram Road, 226016, Gomti Nagar, Lucknow, India"],
      ]);
    } finally {
      vi.useRealTimers();
    }
  });
});
