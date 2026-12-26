/**
 * B0.27 R17: what is said beside a ghost: the figures as the model stands and as proposed, what
 * the proposal breaks first, and Keep, Discard and Compare. Every figure is the core's.
 */
import type { ReactNode } from "react";
import { Button } from "../design/controls.js";
import { Table } from "../design/parts.js";
import { formatNumber } from "../format.js";
import { showFigure } from "../rules/shown.js";
import { inNames } from "../rules/view.js";
import type { ProposalDifference, ProposalFigures } from "../state/generated/core-api.js";
import { CHANGE_WORDS, type ShownProposal } from "../state/proposal.js";
import { useMeasure, useUnits } from "../state/units.js";
import type { AgentTask } from "../state/server.js";
import { Said } from "./Said.js";
import { ON_AN_ANSWER, RUN_STATE } from "./words.js";

/** The figures shown, each with how it is written. */
function useFigures(): [
  word: string,
  key: keyof ProposalFigures,
  text: (f: ProposalFigures) => string,
][] {
  const measure = useMeasure();
  const units = useUnits();
  return [
    ["Elements", "elements", (f) => formatNumber(f.elements, 0)],
    ["Floor area", "floor_area", (f) => measure.area(f.floor_area)],
    [
      "Ground coverage",
      "coverage",
      (f) => (f.coverage == null ? "Not known" : measure.area(f.coverage)),
    ],
    ["Height", "height", (f) => showFigure(f.height, "length", units)],
  ];
}

type Result = NonNullable<AgentTask["result"]>;

/** What the checks found of it: what it breaks first, what nobody could check, and on what the
 * limits rest. The same record as the option's own card shows in full. */
export function Breaks({
  result,
  changedSince = false,
}: {
  result: Result | null;
  /** The option went on after its check: what was found then is not said of it now. */
  changedSince?: boolean;
}) {
  if (changedSince)
    return (
      <p className="ai-warn" data-changed-since>
        Changed since it was checked. Keep checks it again.
      </p>
    );
  // What was asked for and is not there stands last among the findings: it breaks no rule.
  const all = result?.findings ?? [];
  const broken = all.slice(0, all.length - (result?.unmet?.length ?? 0));
  const unchecked = (result?.unchecked ?? []).map((u) => u.replace(/\.$/, ""));
  const [first] = broken;
  const why = result?.reasons?.[0] ?? null;
  return (
    <>
      {result?.incomplete === true && <p className="ai-warn">Not finished.</p>}
      {first !== undefined && (
        <p className="ai-warn" data-breaks={broken.length}>
          Breaks first: <Said>{inNames(why === null ? first : `${first}: ${why}`)}</Said>
          {broken.length > 1 && `. ${formatNumber(broken.length - 1, 0)} more`}
        </p>
      )}
      {(result === null || unchecked.length > 0) && (
        <p className="ai-warn" data-unchecked>
          Not checked{unchecked.length > 0 && <Said>{inNames(`: ${unchecked.join(". ")}`)}</Said>}.
        </p>
      )}
      {first === undefined && result !== null && unchecked.length === 0 && (
        <p data-breaks="0">Keeps every rule that was checked.</p>
      )}
      {result?.unverified === true && (
        <p className="ai-quiet">Bye-law values used here are not verified yet.</p>
      )}
      {result?.by_answer === true && <p className="ai-quiet">{ON_AN_ANSWER}.</p>}
    </>
  );
}

/** The figures side by side, and what the marks on the drawing stand for. */
function ProposalFacts({
  difference,
  children,
}: {
  difference: ProposalDifference;
  children: ReactNode;
}) {
  const figures = useFigures();
  const counts = (["added", "changed", "removed"] as const)
    .map((c) => [c, difference.changes.filter((x) => x.change === c).length] as const)
    .filter(([, n]) => n > 0);
  return (
    <div className="proposal-facts">
      <Table className="ai-beside">
        <thead>
          <tr>
            <td />
            <th scope="col">As it stands</th>
            <th scope="col">Proposed</th>
          </tr>
        </thead>
        <tbody>
          {figures.map(([word, key, text]) => (
            <tr key={key} data-figure={key}>
              <th scope="row">{word}</th>
              <td data-value={difference.before[key] ?? undefined}>{text(difference.before)}</td>
              <td data-value={difference.after[key] ?? undefined}>{text(difference.after)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="proposal-says">
        <ul className="ghost-key" aria-label="On the drawing">
          {counts.length === 0 && <li>Nothing that is drawn changes.</li>}
          {counts.map(([change, n]) => (
            <li key={change} data-change={change}>
              <span className="ghost-swatch" aria-hidden="true" />
              {CHANGE_WORDS[change]}: {formatNumber(n, 0)}
            </li>
          ))}
        </ul>
        {children}
      </div>
    </div>
  );
}

/** Beside the ghost while the chat is folded. */
export function ProposalBar({
  proposal,
  result,
  changedSince,
  several,
  onKeep,
  onDiscard,
  onCompare,
  onLook,
}: {
  proposal: ShownProposal;
  /** What the checks found of it; null when it was not checked. */
  result: Result | null;
  changedSince: boolean;
  /** Whether other options wait beside it: they go with it. */
  several: boolean;
  /** Undefined while nothing can be kept. */
  onKeep: (() => void) | undefined;
  onDiscard: () => void;
  onCompare: () => void;
  onLook: () => void;
}) {
  return (
    <section className="proposal-bar" aria-label="Proposal" data-proposal={proposal.task}>
      <div className="ai-row" data-run-line="waiting">
        <h2>{proposal.title}</h2>
        <span className="ai-quiet">{RUN_STATE.waiting}</span>
      </div>
      <ProposalFacts difference={proposal.difference}>
        <Breaks result={result} changedSince={changedSince} />
        <div className="actions">
          {onKeep !== undefined && (
            <Button tone="accent" label={`Keep ${proposal.title}`} onClick={onKeep}>
              Keep
            </Button>
          )}
          <Button onClick={onDiscard}>{several ? "Discard all" : "Discard"}</Button>
          <Button onClick={onCompare}>Compare</Button>
          <Button onClick={onLook}>Look</Button>
        </div>
      </ProposalFacts>
    </section>
  );
}
