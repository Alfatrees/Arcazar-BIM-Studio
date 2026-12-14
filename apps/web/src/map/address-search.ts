/**
 * Address search behind our own interface (D-044). Photon on OpenStreetMap data now; the
 * provider can be changed here alone (a self-hosted Photon before release, backlog 31; Stadia
 * Maps as the fallback).
 *
 * The public Photon service is for light use. The searcher therefore waits for at least three
 * letters and a pause in typing, and sends at most one request a second. A request carries the
 * typed words only: no position, no account, no identifier. A browser does not let a page set
 * its own User-Agent, so the self-hosted service behind our server will name the application.
 */
import type { Place } from "../state/generated/core-api.js";

/** One place found. */
export interface AddressResult {
  /** The place's own name, or its street and number. */
  label: string;
  /** Where it is: district, city, state and country, as far as known. */
  detail: string;
  place: Place;
}

export interface AddressSearch {
  /** Places matching the words. Rejects with a plain-words error when the service fails. */
  search(text: string, signal?: AbortSignal): Promise<AddressResult[]>;
}

export const PHOTON_URL = "https://photon.komoot.io/api";

/** The light-use rules of D-044. */
export const SEARCH_RULES = { minLetters: 3, pauseMs: 400, minGapMs: 1000, limit: 8 } as const;

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | number | undefined>;
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** The Photon service. `fetchFn` is the browser's fetch, or a stand-in in tests. */
export function photonSearch(fetchFn: Fetch = (u, i) => fetch(u, i), base = PHOTON_URL) {
  return {
    async search(text: string, signal?: AbortSignal): Promise<AddressResult[]> {
      const url = new URL(base);
      url.searchParams.set("q", text);
      url.searchParams.set("limit", String(SEARCH_RULES.limit));
      url.searchParams.set("lang", "en");
      const response = await fetchFn(url.href, signal === undefined ? undefined : { signal });
      if (!response.ok) {
        throw new Error(
          `The address search did not answer (${String(response.status)}). Type the coordinates, or try again in a moment.`,
        );
      }
      const body = (await response.json()) as { features: PhotonFeature[] };
      return body.features.map(readFeature);
    },
  } satisfies AddressSearch;
}

function readFeature(f: PhotonFeature): AddressResult {
  const p = f.geometry.coordinates;
  const text = (key: string) => {
    const v = f.properties[key];
    return v === undefined ? undefined : String(v);
  };
  const street = [text("street"), text("housenumber")].filter(Boolean).join(" ");
  const label = text("name") ?? (street === "" ? "Unnamed place" : street);
  // The street and postcode come first, so two places of one name in one district can be told
  // apart, by the person and by the list (each distinct place once).
  const detail = [
    street === "" ? undefined : street,
    text("postcode"),
    text("district") ?? text("locality"),
    text("city"),
    text("state"),
    text("country"),
  ]
    .filter((part): part is string => part !== undefined && part !== label)
    .join(", ");
  return { label, detail, place: { latitude: p[1], longitude: p[0] } };
}

/** A search over a fixed list, for tests: matches the words in the name or the detail. */
export function fakeSearch(entries: AddressResult[]): AddressSearch {
  return {
    search: (text) => {
      const words = text.toLowerCase();
      return Promise.resolve(
        entries.filter((e) => `${e.label} ${e.detail}`.toLowerCase().includes(words)),
      );
    },
  };
}

/**
 * Each distinct place once (B0.18 R27): Photon often answers one place twice, as its point and
 * as its outline, a few metres apart, with different map identities. Two results with the same
 * name and the same "where it is" (street and number, postcode, district, city, state and
 * country) cannot be told apart by the person, so the first is kept and the later ones are left
 * out.
 */
function distinct(results: AddressResult[]): AddressResult[] {
  const seen = new Set<string>();
  return results.filter((r) => {
    const key = `${r.label}\n${r.detail}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export interface Searcher {
  /** The words in the box have changed. */
  type(text: string): void;
  /** Stops any search waiting or running. */
  cancel(): void;
}

/**
 * Keeps a search box to the light-use rules: results are given to `show` for the latest words
 * only, each distinct place once; an error is given to `fail`.
 */
export function createSearcher(
  search: AddressSearch,
  show: (results: AddressResult[]) => void,
  fail: (message: string) => void = () => undefined,
): Searcher {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: AbortController | undefined;
  let last = -Infinity;
  let latest = "";

  const run = () => {
    const wait = last + SEARCH_RULES.minGapMs - Date.now();
    if (wait > 0) {
      timer = setTimeout(run, wait);
      return;
    }
    last = Date.now();
    running?.abort();
    const controller = new AbortController();
    running = controller;
    const words = latest;
    search.search(words, controller.signal).then(
      (results) => {
        if (words === latest && !controller.signal.aborted) show(distinct(results));
      },
      (e: unknown) => {
        if (!controller.signal.aborted) fail(e instanceof Error ? e.message : String(e));
      },
    );
  };

  const cancel = () => {
    clearTimeout(timer);
    running?.abort();
  };

  return {
    type(text) {
      latest = text.trim();
      cancel();
      if (latest.length < SEARCH_RULES.minLetters) {
        show([]);
        return;
      }
      timer = setTimeout(run, SEARCH_RULES.pauseMs);
    },
    cancel,
  };
}
