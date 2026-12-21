/**
 * B0.8 module E, from the review of Claude's try-out fixes: the Reports panel reads its list on
 * each saved change, so two reads can overlap; an older answer that arrives last must not put
 * back a state the newer one has replaced ("Ready" over "Out of date").
 */
import { describe, expect, it } from "vitest";
import { latestOnly } from "./latestOnly.js";

describe("latestOnly", () => {
  it("drops an older answer that arrives after a newer one", async () => {
    const answers: ((s: string) => void)[] = [];
    const taken: string[] = [];
    const read = latestOnly(
      () => new Promise<string>((resolve) => answers.push(resolve)),
      (s) => taken.push(s),
    );
    const first = read();
    const second = read();
    answers[1]?.("out of date");
    await second;
    answers[0]?.("done");
    await first;
    expect(taken).toEqual(["out of date"]);
  });

  it("passes on each answer when the reads do not overlap", async () => {
    const taken: number[] = [];
    let n = 0;
    const read = latestOnly(
      () => Promise.resolve(++n),
      (v) => taken.push(v),
    );
    await read();
    await read();
    expect(taken).toEqual([1, 2]);
  });
});
