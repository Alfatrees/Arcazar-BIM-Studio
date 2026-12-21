/**
 * Unfinished work (B0.19, D-152): a screen part says what it holds that is not yet a command,
 * so another tool asked for waits and Escape asks before the work is dropped.
 */
import { useEffect, useRef } from "react";
import type { Work } from "./store.js";
import { shellStore } from "./useShell.js";

/** Reports `work` (or `null` when the part holds none) under `owner`; `onDiscard` drops it on
 * the person's yes. The record goes when the part closes, so the queue never waits for it. */
export function useUnfinished(owner: string, work: Work | null, onDiscard: () => void): void {
  const drop = useRef(onDiscard);
  drop.current = onDiscard;
  const count = work?.count ?? 0;
  const what = work?.what ?? "";
  const finish = work?.finish;
  useEffect(() => {
    shellStore.getState().setWork(owner, count > 0 ? { count, what, finish } : null, () => {
      drop.current();
    });
  }, [owner, count, what, finish]);
  useEffect(
    () => () => {
      shellStore.getState().setWork(owner, null);
    },
    [owner],
  );
}
