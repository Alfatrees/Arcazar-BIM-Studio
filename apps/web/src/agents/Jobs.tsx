/** B0.7 module D: the ready jobs of Arcazar AI, for the present panel and the new screen's chat. */
import { useState, type ReactNode } from "react";
import { Button } from "../design/controls.js";
import { useAi } from "./store.js";
import { Checkbox, FormRow, Notice, TextArea, TextInput } from "../design/parts.js";
import type { AgentTaskAsk } from "../state/server.js";

/** The longest request the server takes: a whole brief. */
export const LONGEST = 20_000;
export const TOO_LONG =
  "This is longer than 20,000 characters. Shorten it, or give it in two parts.";
const COUNTS = [1, 2, 3, 4, 5, 6];
const whole = (text: string): number | undefined =>
  /^\d+$/.test(text.trim()) ? Number(text.trim()) : undefined;

function MassingJob({ onStart }: { onStart: (request: string, tasks: AgentTaskAsk[]) => void }) {
  const [counts, setCounts] = useState<number[]>([1, 2]);
  const [floors, setFloors] = useState("4");
  const n = whole(floors);
  const ready = counts.length > 0 && n !== undefined && n >= 1 && n <= 100;
  return (
    <div className="ai-job" role="group" aria-label="Massing options">
      <fieldset>
        <legend>Elements on the site. Each number you tick becomes an option.</legend>
        <div className="ai-ticks">
          {COUNTS.map((c) => (
            <Checkbox
              key={c}
              checked={counts.includes(c)}
              onChange={(on) => {
                setCounts(
                  on ? [...counts, c].sort((a, b) => a - b) : counts.filter((x) => x !== c),
                );
              }}
            >
              {c}
            </Checkbox>
          ))}
        </div>
      </fieldset>
      <FormRow label="Floors">
        {" "}
        <TextInput
          inputMode="numeric"
          value={floors}
          onChange={(e) => {
            setFloors(e.target.value);
          }}
        />
      </FormRow>
      {!ready && <Notice role="alert">Tick at least one number, and give 1 to 100 floors.</Notice>}
      <Button
        tone="accent"
        onClick={() => {
          if (!ready) return;
          onStart(
            `Massing options with ${String(n)} floors`,
            counts.map((c) => ({
              agent: "massing-designer",
              title: `${String(c)} ${c === 1 ? "element" : "elements"}, ${String(n)} ${n === 1 ? "floor" : "floors"}`,
              text: "Use as much of the floor area allowed as fits.",
              asked: { blocks: c, floors: n },
            })),
          );
        }}
      >
        Make the options
      </Button>
    </div>
  );
}

/** B0.15 R21: a client's brief, read into rows of the programme. It needs no plot. */
function BriefJob({ onStart }: { onStart: (request: string, tasks: AgentTaskAsk[]) => void }) {
  const brief = useAi((s) => s.brief);
  const long = brief.trim().length > LONGEST;
  return (
    <div className="ai-job" role="group" aria-label="Programme from a brief">
      <FormRow label="Paste or type the brief. Only rooms it names are taken.">
        <TextArea
          rows={6}
          value={brief}
          onChange={(e) => {
            useAi.setState({ brief: e.target.value });
          }}
        />
      </FormRow>
      {long && <Notice role="alert">{TOO_LONG}</Notice>}
      <Button
        tone="accent"
        onClick={() => {
          if (long || brief.trim() === "") return;
          onStart(brief.trim(), [
            {
              agent: "brief-reader",
              title: "Programme from the brief",
              text: "Turn the brief into rows of the programme.",
            },
          ]);
        }}
      >
        Read the brief
      </Button>
    </div>
  );
}

type Start = (request: string, tasks: AgentTaskAsk[]) => void;

/** The jobs that need no words: each names its tasks itself, so no model plans it. */
export function ReadyJobs({ onStart, children }: { onStart: Start; children?: ReactNode }) {
  const job = useAi((s) => s.job);
  const setJob = (next: typeof job) => {
    useAi.setState({ job: next });
  };
  return (
    <>
      <div className="actions" role="group" aria-label="Ready jobs">
        <Button
          pressed={job === "massing"}
          onClick={() => {
            setJob(job === "massing" ? null : "massing");
          }}
        >
          Massing options
        </Button>
        <Button
          pressed={job === "brief"}
          onClick={() => {
            setJob(job === "brief" ? null : "brief");
          }}
        >
          Programme from a brief
        </Button>
        <Button
          onClick={() => {
            onStart("Explain the rules this option breaks, and try one fix", [
              {
                agent: "rule-adviser",
                title: "Broken rules explained",
                text: "Explain each broken rule and try one correction.",
              },
            ]);
          }}
        >
          Broken rules
        </Button>
        <Button
          onClick={() => {
            onStart("Make the feasibility report", [
              {
                agent: "report-maker",
                title: "Feasibility report",
                text: "Make the feasibility report of the model as it stands.",
              },
            ]);
          }}
        >
          Report
        </Button>
      </div>
      {children}
      {job === "massing" && <MassingJob onStart={onStart} />}
      {job === "brief" && <BriefJob onStart={onStart} />}
    </>
  );
}
