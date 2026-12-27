/**
 * B0.7 module D: Settings, Arcazar AI: which model the server has, and the limits every run
 * keeps. Both are set on the server; the screen shows them.
 */
import { Notice } from "../design/parts.js";
import { useEffect, useState } from "react";
import { formatNumber } from "../format.js";
import type { ModelInfo, ServerClient } from "../state/server.js";

export const MODEL: Record<ModelInfo["kind"], string> = {
  none: "No AI model is set up yet. The drawing, the rules and the reports work without one.",
  test: "The test model is set up. It follows a fixed script and does not understand words. The figures and the rule checks are real.",
  "own-plan":
    "Arcazar AI thinks with your own Claude plan, through Claude Code on this computer. No key is used and nothing is charged beyond the plan. When the plan reaches its limit, the run stops and says when to go on.",
  real: "Arcazar AI thinks with a model of Anthropic, by a key.",
};

/** The limits every run keeps, as the server gives them. */
export function Limits({ limits: l }: { limits: ModelInfo["limits"] }) {
  return (
    <ul>
      <li>
        One run: {formatNumber(l.run_tokens, 0)} tokens and ₹{formatNumber(l.run_rupees, 0)}, at
        most {l.tasks} tasks in {l.rounds} rounds.
      </li>
      <li>One task: at most {l.steps} steps.</li>
      <li>Side by side: {l.side_by_side} tasks.</li>
    </ul>
  );
}

export function ModelSettings({
  part,
  server,
}: {
  part: "model" | "limits";
  server: ServerClient | undefined;
}) {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  useEffect(() => {
    server
      ?.aiModel()
      .then(setInfo)
      .catch((e: unknown) => {
        setFault(e instanceof Error ? e.message : String(e));
      });
  }, [server]);
  const l = info?.limits;
  return (
    <>
      <h1 className="settings-title">{part === "model" ? "Model and keys" : "Limits and usage"}</h1>
      <p className="settings-lead">
        {part === "model"
          ? "The AI model that Arcazar AI works with."
          : "Every run stops at these limits and says so. What a run has used is shown with the run."}
      </p>
      {fault !== null && <Notice role="alert">{fault}</Notice>}
      {info !== null && l !== undefined && (
        <section className="settings-card" data-ai-settings={part}>
          {part === "model" ? (
            <>
              <p>{MODEL[info.kind]}</p>
              {info.kind !== "own-plan" && (
                <p>
                  The key is kept on the server only. It is never shown here, and never stored in a
                  project.
                </p>
              )}
            </>
          ) : (
            <Limits limits={l} />
          )}
        </section>
      )}
    </>
  );
}
