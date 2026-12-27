/** What a settings page does with the server, one thing at a time, and how it went, in words. */
import { useCallback, useRef, useState } from "react";

export const faultWords = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";

export interface Note {
  role: "alert" | "status";
  words: string;
}

export function useTask() {
  const [note, setNote] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  /** Tasks under way together, and whether one of them failed: that is not covered by a later
   * one that went well. */
  const now = useRef({ under: 0, failed: false });
  /**
   * Whether it was done. `said`: the words when it was, if any. `wanted`: whether anybody still
   * waits for it; how an outdated question went is not said.
   */
  const run = async (
    work: () => Promise<string | null>,
    wanted: () => boolean = () => true,
  ): Promise<boolean> => {
    if (now.current.under++ === 0) now.current.failed = false;
    setBusy(true);
    try {
      const said = await work();
      if (wanted() && !now.current.failed)
        setNote(said === null ? null : { role: "status", words: said });
      return true;
    } catch (e) {
      if (wanted()) {
        now.current.failed = true;
        setNote({ role: "alert", words: faultWords(e) });
      }
      return false;
    } finally {
      if (--now.current.under === 0) setBusy(false);
    }
  };
  return { note, busy, run };
}

/** One after the other, in the order they were asked for: a choice made while the one before is
 * still being saved is not lost, and does not overwrite it. */
export function useQueue() {
  const last = useRef<Promise<unknown>>(Promise.resolve());
  return useCallback(<T>(work: () => Promise<T>): Promise<T> => {
    const mine = last.current.then(work, work);
    last.current = mine;
    return mine;
  }, []);
}
