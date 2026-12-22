import type { Note } from "../state/generated/core-api.js";

/** A list of the sheet's own notes, each with its clause (D-147 item 5), folded so the
 * results stay in reach; none, nothing shown. */
export function Notes({ label, intro, notes }: { label: string; intro: string; notes: Note[] }) {
  if (notes.length === 0) return null;
  return (
    <section className="rules-notes" aria-label={label}>
      <details>
        <summary>
          {label} ({notes.length})
        </summary>
        <p className="panel-note">{intro}</p>
        <ul>
          {notes.map((n, i) => (
            // The sheet's own order; two notes may read the same.
            <li key={i}>
              <strong>{n.clause}</strong> {n.text}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
