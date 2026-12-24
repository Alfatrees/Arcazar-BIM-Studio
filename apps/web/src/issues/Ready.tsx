/** B0.9 `web.issues`: Ready to submit: what is broken, missing and not checked, each with its
 * source. The list is the server's, made without an AI model, and is advice (R32). */
import { useEffect, useState } from "react";
import { Said } from "../agents/Said.js";
import { Notice } from "../design/parts.js";
import type { ReadyEntry, ReadyList } from "../state/server.js";
import type { IssuesServer } from "./issuesContext.js";
import { markOf, useIssues } from "./store.js";
import { plain, sourceWords } from "./words.js";

const PARTS = [
  ["broken", "Broken", "Nothing is broken."],
  ["missing", "Missing", "Nothing is missing."],
  ["not_checked", "Not checked", "Everything the application checks was checked."],
] as const;

function Entry({ entry }: { entry: ReadyEntry }) {
  return (
    <li>
      <Said>{plain(entry.words)}</Said>
      <span className="issues-quiet">{sourceWords(entry.source)}</span>
    </li>
  );
}

interface ReadyProps {
  server: IssuesServer;
  revision: unknown;
  /** Behind another tab the design is not worked through again at every change. */
  shown: boolean;
}

export function Ready({ server, revision, shown }: ReadyProps) {
  const [found, setFound] = useState<ReadyList | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const mark = useIssues((s) => markOf(s.list));
  useEffect(() => {
    if (!shown) return;
    let live = true;
    server.ready().then(
      (r) => {
        if (!live) return;
        setFound(r);
        setNote(null);
      },
      (e: unknown) => {
        if (live) setNote(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [server, mark, revision, shown]);
  if (note !== null) return <Notice role="alert">{note}</Notice>;
  if (found === null) return <p className="issues-quiet">Reading the design.</p>;
  return (
    <>
      <p className="issues-quiet">{found.advice}</p>
      {PARTS.map(([part, heading, none]) => (
        <section key={part} className="issues-part" data-ready={part}>
          <h3>{heading}</h3>
          {found[part].length === 0 ? (
            <p className="issues-quiet">{none}</p>
          ) : (
            <ul className="issues-entries">
              {found[part].map((e, i) => (
                // The server's own order; two entries may read the same.
                <Entry key={i} entry={e} />
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}
