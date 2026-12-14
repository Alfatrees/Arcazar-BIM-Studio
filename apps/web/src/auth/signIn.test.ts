/** B0.5 T9 (D-048): the sign-in interface, its development provider and the named stub. */
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  chosenSignIn,
  developmentSignIn,
  identityPlatformSignIn,
  SessionKeeper,
} from "./signIn.js";

/** The channel open tabs share, as the application opens it. */
const channel = () => new BroadcastChannel("arcazar-session-test");

/** Every key and value of a storage, as one text. */
function everyValue(storage: Storage): string {
  const out: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i) ?? "";
    out.push(key, storage.getItem(key) ?? "");
  }
  return out.join("\n");
}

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

  test("a new tab is handed the session by an open tab, and the token never reaches local storage (B0.18 R19)", async () => {
    const local = memoryStorage();
    vi.stubGlobal("localStorage", local);
    const [one, two] = [channel(), channel()];
    try {
      const first = new SessionKeeper(memoryStorage(), one);
      const ada = { person: "ada", token: "t-secret", provider: "development" } as const;
      first.keep(ada);
      expect(everyValue(local)).not.toContain("t-secret");
      // A new tab with no session asks; the open tab answers; the new tab keeps it as its own.
      const ownStorage = memoryStorage();
      const second = new SessionKeeper(ownStorage, two);
      expect(second.current()).toBeNull();
      expect(await second.handOver(500)).toEqual(ada);
      expect(second.current()).toEqual(ada);
      expect(ownStorage.getItem("arcazar.session")).toContain("t-secret");
      expect(local.length).toBe(0);
      expect(everyValue(local)).not.toContain("t-secret");
    } finally {
      one.close();
      two.close();
      vi.unstubAllGlobals();
    }
  });

  test("with no open signed-in tab, the hand-over gives up within its wait and counts as signed out", async () => {
    const lonely = channel();
    try {
      const keeper = new SessionKeeper(memoryStorage(), lonely);
      const began = Date.now();
      expect(await keeper.handOver(200)).toBeNull();
      expect(Date.now() - began).toBeLessThan(1000);
    } finally {
      lonely.close();
    }
  });

  test("signing out in one tab ends the session in the other tabs", async () => {
    const [one, two] = [channel(), channel()];
    try {
      const ada = { person: "ada", token: "t-1", provider: "development" } as const;
      const firstStorage = memoryStorage();
      const secondStorage = memoryStorage();
      const first = new SessionKeeper(firstStorage, one);
      const second = new SessionKeeper(secondStorage, two);
      first.keep(ada);
      second.keep(ada);
      const told = new Promise<void>((done) => {
        second.onEnded(done);
      });
      first.end();
      await told;
      expect(first.current()).toBeNull();
      expect(second.current()).toBeNull();
      expect(secondStorage.getItem("arcazar.session")).toBeNull();
    } finally {
      one.close();
      two.close();
    }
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
