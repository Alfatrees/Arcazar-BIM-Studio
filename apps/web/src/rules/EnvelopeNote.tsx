/**
 * What the envelope rests on, in words beside it, in the plan and in 3D: the results that used an
 * unverified value (B0.6 R15), those that rest on a person's answer (B0.27 R13), an element that
 * reaches outside, and an area that the rule of 5 degrees changed (B0.27 R8).
 */
import type { CSSProperties } from "react";
import type { RuleResults } from "../state/generated/core-api.js";
import { useMeasure } from "../state/units.js";
import { useOneSide } from "./oneSide.js";
import { answerOf, limitRows, outsideBlocks } from "./view.js";
import "./rules.css";

export function EnvelopeNote({ results, x, y }: { results: RuleResults; x: string; y: string }) {
  const measure = useMeasure();
  const change = useOneSide();
  const envelope = results.envelope;
  if (envelope == null) return null;
  const rows = limitRows(results);
  // Every result on the site is named at the envelope.
  const unverified = [
    ...(envelope.trace.unverified ? ["Envelope"] : []),
    ...rows.filter((l) => l.marked).map((l) => l.label),
  ];
  const answered = [
    ...(answerOf(envelope.trace) === undefined ? [] : ["Envelope"]),
    ...rows.filter((l) => l.answer !== undefined).map((l) => l.label),
  ];
  const outside = outsideBlocks(results).length > 0;
  if (unverified.length === 0 && answered.length === 0 && !outside && change === null) return null;
  return (
    // Text of the page, so that it wraps, and stays clear of the panels.
    <p className="rules-note" data-envelope-label style={{ "--x": x, "--y": y } as CSSProperties}>
      {[
        unverified.length > 0 ? `Unverified: ${unverified.join(", ")}` : null,
        outside ? "An element reaches outside" : null,
      ]
        .filter((t) => t !== null)
        .join(". ")}
      {answered.length > 0 && (
        <span className="rules-by-answer">By your answer: {answered.join(", ")}</span>
      )}
      {change !== null && (
        <span className="rules-by-answer" data-area-changed>
          {`The buildable area is ${measure.area(change.now)}; it was ${measure.area(change.before)}. Site says why.`}
        </span>
      )}
    </p>
  );
}
