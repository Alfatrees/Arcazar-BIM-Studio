/**
 * B0.7 module D: one result of the agents: a picture of its option, its figures, what it breaks,
 * and Keep. The picture's lines and every figure are the core's (R7).
 */
import { useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import { formatNumber } from "../format.js";
import { useMeasure } from "../state/units.js";
import type { AgentTask, Picture } from "../state/server.js";
import { Findings } from "./Findings.js";
import { Said } from "./Said.js";

const path = (points: [number, number][]) => points.map((p) => p.join(",")).join(" ");

export function Drawing({ picture, label }: { picture: Picture; label: string }) {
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
export function usePicture(task: AgentTask, read: Props["read"]): Picture | null {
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

interface Props {
  task: AgentTask;
  read: (task: number) => Promise<Picture>;
  /** Undefined once nothing can be kept any more. */
  onKeep?: (task: number) => void;
}

export function OptionCard({ task, read, onKeep }: Props) {
  const picture = usePicture(task, read);
  const { number } = task;
  const measure = useMeasure();
  const result = task.result;
  const figures = result?.figures ?? null;
  return (
    <li className="ai-card" data-option-of={number} data-recommended={task.recommended}>
      <div className="ai-row">
        <h3>{task.title}</h3>
        {task.recommended && <span className="ai-mark">Recommended</span>}
      </div>
      {picture !== null && <Drawing picture={picture} label={`Massing of ${task.title}`} />}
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
    </li>
  );
}
