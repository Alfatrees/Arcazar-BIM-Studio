/**
 * B0.7 module D: one result of the agents: a picture of its option, its figures, what it breaks,
 * and Keep. The picture's lines and every figure are the core's (R7).
 */
import { useEffect, useRef, useState } from "react";
import { Button } from "../design/controls.js";
import { formatNumber } from "../format.js";
import { useMeasure } from "../state/units.js";
import { useDrawnProposal, useProposal } from "../state/proposal.js";
import type { AgentTask, Picture } from "../state/server.js";
import { Findings } from "./Findings.js";
import { Said } from "./Said.js";

const path = (points: [number, number][]) => points.map((p) => p.join(",")).join(" ");

function Drawing({ picture, label }: { picture: Picture; label: string }) {
  const [width, height] = picture.frame_mm;
  return (
    <svg
      className="ai-picture"
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      role="img"
      aria-label={label}
    >
      {/* The core draws with y upwards, as on paper. */}
      <g transform={`matrix(1 0 0 -1 0 ${String(height)})`}>
        {picture.lines.map((l, i) => (
          <line
            key={i}
            data-layer={l.layer}
            x1={l.from[0]}
            y1={l.from[1]}
            x2={l.to[0]}
            y2={l.to[1]}
          />
        ))}
        {picture.faces.map((f, i) => (
          <polygon key={i} data-layer={f.layer} points={path(f.points)} />
        ))}
      </g>
    </svg>
  );
}

/** The picture of a task's option; null until it is here. Without it the figures still stand. */
function usePicture(task: AgentTask, read: Props["read"]): Picture | null {
  const [picture, setPicture] = useState<Picture | null>(null);
  const { number, option } = task;
  useEffect(() => {
    let live = true;
    read(number).then(
      (p) => {
        if (live) setPicture(p);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [read, number, option]);
  return picture;
}

export function Massing({ task, read }: Pick<Props, "task" | "read">) {
  const picture = usePicture(task, read);
  return picture === null ? null : <Drawing picture={picture} label={`Massing of ${task.title}`} />;
}

interface Props {
  task: AgentTask;
  read: (task: number) => Promise<Picture>;
  /** Undefined once nothing can be kept any more. */
  onKeep?: (task: number) => void;
  /** The run whose options can be drawn as ghosts over the model (B0.27 R17). */
  ghostOf?: string;
}

export function OptionCard({ task, read, onKeep, ghostOf }: Props) {
  const { number } = task;
  const shown = useDrawnProposal();
  const ghost = shown !== null && shown.run === ghostOf && shown.task === number;
  const measure = useMeasure();
  const actions = useRef<HTMLDivElement>(null);
  const result = task.result;
  // Rows read from a brief change nothing that is drawn: no picture, and no figures of a design.
  const drawn = result?.programme?.alone !== true;
  const figures = drawn ? (result?.figures ?? null) : null;
  return (
    <li className="ai-card" data-option-of={number} data-recommended={task.recommended}>
      <div className="ai-row">
        <h3>{task.title}</h3>
        {task.recommended && <span className="ai-mark">Recommended</span>}
      </div>
      {drawn && <Massing task={task} read={read} />}
      {figures !== null && (
        <dl className="ai-figures">
          <div>
            <dt>Elements</dt>
            <dd>{formatNumber(figures.elements, 0)}</dd>
          </div>
          <div>
            <dt>Floor area</dt>
            <dd>{measure.area(figures.floor_area)}</dd>
          </div>
          {figures.share !== null && (
            <div>
              <dt>Of the floor area allowed</dt>
              <dd>{formatNumber(figures.share * 100, 1)}%</dd>
            </div>
          )}
        </dl>
      )}
      {result?.incomplete === true && (
        <p className="ai-warn" data-incomplete>
          Not finished. <Said>{task.error?.message ?? ""}</Said>
        </p>
      )}
      {task.changed_since === true && (
        <p className="ai-warn" data-changed-since>
          Changed since it was checked. The figures here are of the earlier state
          {onKeep === undefined ? "." : "; Keep checks it again."}
        </p>
      )}
      {result !== null && <Findings result={result} />}
      {(onKeep !== undefined || (drawn && ghostOf !== undefined)) && (
        <div className="actions" ref={actions}>
          {onKeep !== undefined && (
            <Button
              tone={task.recommended ? "accent" : "chip"}
              label={`Keep ${task.title}`}
              onClick={() => {
                onKeep(number);
              }}
            >
              Keep this
            </Button>
          )}
          {drawn && ghostOf !== undefined && (
            <Button
              pressed={ghost}
              label={`Show on the drawing: ${task.title}`}
              onClick={() => {
                useProposal.getState().choose(ghostOf, ghost ? null : number);
                // The chat makes room for the drawing: this button stays in sight in it.
                requestAnimationFrame(() => {
                  actions.current?.scrollIntoView({ block: "nearest" });
                });
              }}
            >
              Show on the drawing
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
