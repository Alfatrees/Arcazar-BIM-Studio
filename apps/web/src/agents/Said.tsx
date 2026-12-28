/** A sentence of the core or the server with its lengths and areas in the project's units. */
import { useInUnits } from "../state/units.js";
import { opening } from "./words.js";

export function Said({ children }: { children: string }) {
  return <>{useInUnits()(children)}</>;
}

/** What an agent says: its first sentences, and the rest folded when it is long. */
export function SaidInShort({ children, before }: { children: string; before?: string }) {
  const [short, rest] = opening(children);
  return (
    <>
      <p>
        {before}
        <Said>{short}</Said>
      </p>
      {rest !== "" && (
        <details>
          <summary>Read all of it</summary>
          <p>
            <Said>{rest}</Said>
          </p>
        </details>
      )}
    </>
  );
}
