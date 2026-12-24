/** B0.9 `web.issues`: what is read beside the list of issues: read again when `mark` changes, and
 * once more a little later when it could not be read. */
import { useEffect, useState } from "react";

const AGAIN_MS = 5_000;

/** `read` is null while there is nothing to ask. It must be the same function between draws. */
export function useAnswer<A>(
  read: (() => Promise<A>) | null,
  mark: unknown,
): { answer: A | null; fault: string | null } {
  const [answer, setAnswer] = useState<A | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (read === null) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    read().then(
      (a) => {
        if (!live) return;
        setAnswer(a);
        setFault(null);
      },
      (e: unknown) => {
        if (!live) return;
        setFault(e instanceof Error ? e.message : String(e));
        timer = setTimeout(() => {
          setTries((n) => n + 1);
        }, AGAIN_MS);
      },
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [read, mark, tries]);
  return { answer, fault };
}
