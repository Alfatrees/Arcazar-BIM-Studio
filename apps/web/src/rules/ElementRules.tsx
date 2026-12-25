/**
 * B0.20 module D (R7): the rules that govern the element chosen, or the plot when none is. Asked
 * of the core on each change; nothing is worked out here.
 */
import { useEffect, useState } from "react";
import type { GoverningAnswer } from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { useShell } from "../shell/useShell.js";
import { RuleRows } from "./RuleRows.js";
import { useRules } from "./store.js";

type Found = { of: string; answer: GoverningAnswer | null; fault: string | null };

export function ElementRules() {
  const tools = useModelTools();
  const revision = useSnapshot()?.revision;
  const selection = useShell((s) => s.selection);
  const id = selection ?? "site";
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    if (tools === null || revision === undefined) return;
    let live = true;
    tools.query<GoverningAnswer>("rules.governing", { id }).then(
      (answer) => {
        if (live) setFound({ of: id, answer, fault: null });
      },
      (e: unknown) => {
        const fault = e instanceof Error ? e.message : String(e);
        if (live) setFound({ of: id, answer: null, fault });
      },
    );
    return () => {
      live = false;
    };
  }, [tools, revision, id]);
  const sheet = useRules((s) => s.rules.attached?.sheet);
  const title = selection === null ? "Rules for this plot" : "Rules for the chosen element";
  return (
    <section className="rules-section" aria-label="Rules that govern">
      <h3>{title}</h3>
      {found?.of === id && found.fault !== null && <p className="panel-note">{found.fault}</p>}
      {found?.of === id && found.answer !== null && (
        <>
          {found.answer.rules.length === 0 && (
            <p className="panel-note">No rule of this bye-law is about this element.</p>
          )}
          <RuleRows rules={found.answer.rules} values={sheet?.values ?? []} />
        </>
      )}
    </section>
  );
}
