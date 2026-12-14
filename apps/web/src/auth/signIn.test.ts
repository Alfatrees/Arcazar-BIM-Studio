/** B0.5 T9 (D-048): the sign-in interface, its development provider and the named stub. */
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  chosenSignIn,
  developmentSignIn,
  identityPlatformSignIn,
  SessionKeeper,
} from "./signIn.js";

/** A stand-in for the browser's session storage. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => {
      items.clear();
    },
    getItem: (key) => items.get(key) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, value);
    },
  };
}

describe("sign-in", () => {
  test("the development provider asks the harness for a token and keeps the session", async () => {
    const asked: { url: string; body: string }[] = [];
    const fetcher = (url: string, init?: RequestInit) => {
      asked.push({ url, body: typeof init?.body === "string" ? init.body : "" });
      return Promise.resolve(new Response(JSON.stringify({ token: "t-1" }), { status: 200 }));
    };
    const keeper = new SessionKeeper(memoryStorage());
    const provider = developmentSignIn(fetcher);
    const session = await provider.signIn("ada");
    keeper.keep(session);
    expect(asked).toEqual([{ url: "/dev/sign-in", body: JSON.stringify({ person: "ada" }) }]);
    expect(keeper.current()).toEqual({ person: "ada", token: "t-1", provider: "development" });
    keeper.end();
    expect(keeper.current()).toBeNull();
  });

  test("a refused development sign-in says why in plain words", async () => {
    const REFUSED =
      'A test person\'s name is 1 to 40 characters: letters, digits, spaces and hyphens, not starting or ending with a space. "!" is not allowed.';
    const fetcher = () =>
      Promise.resolve(
        new Response(JSON.stringify({ error: { code: "invalid_person", message: REFUSED } }), {
          status: 422,
        }),
      );
    await expect(developmentSignIn(fetcher).signIn("Prakash!")).rejects.toThrow(REFUSED);
  });

  test("without the harness, the development provider says the server cannot be reached", async () => {
    const fetcher = () => Promise.reject(new TypeError("Failed to fetch"));
    await expect(developmentSignIn(fetcher).signIn("ada")).rejects.toThrow(/cannot be reached/);
  });

  test("the Identity Platform provider is named and says it arrives with the deployment", async () => {
    const provider = identityPlatformSignIn();
    expect(provider.name).toBe("identity-platform");
    await expect(provider.signIn("ada")).rejects.toThrow(/arrives with the deployment/);
  });

  test("a new tab starts with the browser's last sign-in, and signing out ends it in both (B0.18 R19)", () => {
    const shared = memoryStorage();
    const first = memoryStorage();
    const ada = { person: "ada", token: "t-1", provider: "development" } as const;
    new SessionKeeper(first, shared).keep(ada);
    const second = memoryStorage();
    expect(new SessionKeeper(second, shared).current()).toEqual(ada);
    // The tab keeps it as its own: a later sign-in elsewhere does not change who this tab is.
    new SessionKeeper(memoryStorage(), shared).keep({ ...ada, person: "bo", token: "t-2" });
    expect(new SessionKeeper(second, shared).current()).toEqual(ada);
    new SessionKeeper(first, shared).end();
    expect(new SessionKeeper(first, shared).current()).toBeNull();
    expect(new SessionKeeper(memoryStorage(), shared).current()).toBeNull();
  });

  test("a damaged session in storage counts as signed out", () => {
    const storage = memoryStorage();
    storage.setItem("arcazar.session", "{not json");
    expect(new SessionKeeper(storage).current()).toBeNull();
  });
});

describe("the provider a build uses (B0.5 review)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test("a build that names no provider uses the deployment's, and never the development route", async () => {
    vi.stubEnv("VITE_SIGN_IN", undefined);
    const asked: string[] = [];
    vi.stubGlobal("fetch", (url: string) => {
      asked.push(url);
      return Promise.resolve(new Response(JSON.stringify({ token: "t" })));
    });
    const provider = chosenSignIn();
    expect(provider.name).toBe("identity-platform");
    await expect(provider.signIn("ada")).rejects.toThrow(/arrives with the deployment/);
    expect(asked.filter((u) => u.includes("/dev/"))).toEqual([]);
  });

  test("only a build that names the development provider uses it", () => {
    vi.stubEnv("VITE_SIGN_IN", "development");
    expect(chosenSignIn().name).toBe("development");
    vi.stubEnv("VITE_SIGN_IN", "something else");
    expect(chosenSignIn().name).toBe("identity-platform");
  });
});
