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
  /**
   * Whether it was done. `said`: the words when it was, if any. `wanted`: whether anybody still
   * waits for it; how an outdated question went is not said.
   */
  const run = async (
    work: () => Promise<string | null>,
    wanted: () => boolean = () => true,
  ): Promise<boolean> => {
    setBusy(true);
    try {
      const said = await work();
      if (wanted()) setNote(said === null ? null : { role: "status", words: said });
      return true;
    } catch (e) {
      if (wanted()) setNote({ role: "alert", words: faultWords(e) });
      return false;
    } finally {
      setBusy(false);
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
