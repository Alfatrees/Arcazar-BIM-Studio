/** B0.5 T9 (D-048): the sign-in interface, its development provider and the named stub. */
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  chosenSignIn,
  desktopSignIn,
  developmentSignIn,
  identityPlatformSignIn,
  NameNeeded,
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

  test("a busy tab's late answer still signs the asking tab in, and no other (B0.23)", async () => {
    // A busy tab, played by hand: it answers each ask when the test says so.
    const busy = channel();
    const asks: string[] = [];
    busy.addEventListener("message", (e: MessageEvent<{ kind: string; id?: string }>) => {
      if (e.data.kind === "ask") asks.push(e.data.id ?? "");
    });
    const channels = [channel(), channel(), channel()] as const;
    const [asking, other, left] = channels.map((c) => new SessionKeeper(memoryStorage(), c)) as [
      SessionKeeper,
      SessionKeeper,
      SessionKeeper,
    ];
    const late: string[] = [];
    const hear = (name: string) => () => late.push(name);
    const ada = { person: "ada", token: "t-1", provider: "development" } as const;
    const answer = (to: string | undefined) => {
      busy.postMessage({ kind: "session", session: ada, to });
    };
    const settle = () => new Promise((done) => setTimeout(done, 50));
    try {
      expect(await asking.handOver(20, hear("asking"))).toBeNull();
      expect(await other.handOver(20, hear("other"))).toBeNull();
      expect(await left.handOver(20, hear("left"))).toBeNull();
      await settle();
      expect(new Set(asks).size).toBe(3);
      answer(asks[0]);
      await settle();
      expect(late).toEqual(["asking"]);
      expect(asking.current()).toEqual(ada);
      expect(other.current()).toBeNull();
      // Someone signs in by hand while the answer is on its way: theirs stays.
      const bo = { person: "bo", token: "t-2", provider: "development" } as const;
      other.keep(bo);
      answer(asks[1]);
      // Everyone signs out before the answer comes: it signs nobody in.
      busy.postMessage({ kind: "end" });
      answer(asks[2]);
      await settle();
      expect(late).toEqual(["asking"]);
      expect(left.current()).toBeNull();
    } finally {
      for (const c of [busy, ...channels]) c.close();
    }
  });

  test("an answer that comes after this tab signed in and out again signs nobody in (B0.23)", async () => {
    // The busy tab wakes with the ask still waiting, and answers it before it hears the sign-out.
    const [busy, own] = [channel(), channel()];
    let id = "";
    busy.addEventListener("message", (e: MessageEvent<{ kind: string; id?: string }>) => {
      if (e.data.kind === "ask") id = e.data.id ?? "";
    });
    const settle = () => new Promise((done) => setTimeout(done, 50));
    try {
      const tab = new SessionKeeper(memoryStorage(), own);
      const late = vi.fn();
      expect(await tab.handOver(20, late)).toBeNull();
      await settle();
      expect(id).not.toBe("");
      tab.keep({ person: "bo", token: "t-2", provider: "development" });
      tab.end();
      const session = { person: "ada", token: "t-1", provider: "development" };
      busy.postMessage({ kind: "session", session, to: id });
      await settle();
      expect(late).not.toHaveBeenCalled();
      expect(tab.current()).toBeNull();
    } finally {
      busy.close();
      own.close();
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

describe("the installed application", () => {
  const shell = {
    sessionCode: () => Promise.resolve("code-1"),
    openOutside: () => Promise.resolve(),
    showFolder: () => Promise.resolve(),
    newWindow: () => Promise.resolve(),
    onClosing: () => undefined,
  };
  const answering = (status: number, body: unknown, asked: string[] = []) =>
    desktopSignIn(shell, (_, init) => {
      asked.push(typeof init?.body === "string" ? init.body : "");
      return Promise.resolve(new Response(JSON.stringify(body), { status }));
    });

  test("a window signs in with the shell's code, and a name goes along at the first start", async () => {
    const asked: string[] = [];
    const provider = answering(200, { token: "t", name: "प्रकाश" }, asked);
    expect(await provider.signIn("")).toEqual({
      person: "प्रकाश",
      key: "this-computer",
      token: "t",
      provider: "desktop",
    });
    await provider.signIn("Asha");
    expect(asked).toEqual(['{"code":"code-1"}', '{"code":"code-1","name":"Asha"}']);
  });

  test("the first start asks for the name, and a refusal is said in the server's words", async () => {
    const named = { error: { code: "server.accounts.name_needed", message: "What is your name?" } };
    await expect(answering(409, named).signIn("")).rejects.toBeInstanceOf(NameNeeded);
    const used = { error: { code: "server.accounts.code_refused", message: "Close it." } };
    await expect(answering(401, used).signIn("")).rejects.toThrow("Close it.");
  });

  test("it is chosen in the shell's window alone", () => {
    expect(chosenSignIn().name).not.toBe("desktop");
    vi.stubGlobal("arcazarShell", shell);
    expect(chosenSignIn().name).toBe("desktop");
    vi.unstubAllGlobals();
  });
});
