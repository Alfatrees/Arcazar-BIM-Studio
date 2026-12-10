/** B0.5 T9 (D-048): the sign-in interface, its development provider and the named stub. */
import { describe, expect, test } from "vitest";
import { developmentSignIn, identityPlatformSignIn, SessionKeeper } from "./signIn.js";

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
    const fetcher = () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            error: { code: "invalid_person", message: "A test person's name is 1 to 40 letters." },
          }),
          { status: 422 },
        ),
      );
    await expect(developmentSignIn(fetcher).signIn("Ada Lovelace")).rejects.toThrow(
      "A test person's name is 1 to 40 letters.",
    );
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

  test("a damaged session in storage counts as signed out", () => {
    const storage = memoryStorage();
    storage.setItem("arcazar.session", "{not json");
    expect(new SessionKeeper(storage).current()).toBeNull();
  });
});
