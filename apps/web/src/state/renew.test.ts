/** B1.22 R22: the page goes on when the server has been started again and knows no old token. */
import { expect, test } from "vitest";
import { ServerClient } from "./server.js";

function server(good: () => string) {
  const asked: string[] = [];
  const fetcher = (_: string, init?: RequestInit) => {
    const token = new Headers(init?.headers).get("Authorization") ?? "";
    asked.push(token);
    return Promise.resolve(
      token === `Bearer ${good()}`
        ? new Response(JSON.stringify({ projects: [] }), { status: 200 })
        : new Response(JSON.stringify({ error: { code: "not_signed_in", message: "no" } }), {
            status: 401,
          }),
    );
  };
  return { asked, fetcher };
}

test("requests that are refused at once get one new token, and are asked again", async () => {
  const { asked, fetcher } = server(() => "new");
  let renewed = 0;
  const client = new ServerClient("old", fetcher, undefined, () => {
    renewed += 1;
    return Promise.resolve("new");
  });
  expect(await Promise.all([client.projects(), client.projects()])).toEqual([[], []]);
  expect(renewed).toBe(1);
  expect(asked).toHaveLength(4);
  await client.projects();
  expect(asked).toHaveLength(5);
});

test("a server that refuses the new token too is asked twice and no more", async () => {
  const { asked, fetcher } = server(() => "never");
  const client = new ServerClient("old", fetcher, undefined, () => Promise.resolve("new"));
  await expect(client.projects()).rejects.toMatchObject({ signedOut: true });
  expect(asked).toHaveLength(2);
});

test("where a person signs in, the token is not renewed", async () => {
  const { asked, fetcher } = server(() => "new");
  await expect(new ServerClient("old", fetcher).projects()).rejects.toMatchObject({
    signedOut: true,
  });
  expect(asked).toHaveLength(1);
});
