/** What a settings page does with the server, one thing at a time, and how it went, in words. */
import { useState } from "react";

export const faultWords = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";

export interface Note {
  role: "alert" | "status";
  words: string;
}

export function useTask() {
  const [note, setNote] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  /** Whether it was done. `said`: the words when it was, if any. */
  const run = async (work: () => Promise<string | null>): Promise<boolean> => {
    setBusy(true);
    try {
      const said = await work();
      setNote(said === null ? null : { role: "status", words: said });
      return true;
    } catch (e) {
      setNote({ role: "alert", words: faultWords(e) });
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { note, busy, run };
}
