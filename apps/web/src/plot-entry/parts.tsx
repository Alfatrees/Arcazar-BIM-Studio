/**
 * Small parts shared by the Site panel's forms: a labelled text box, a problem line, the Apply
 * button, and the preview of a plot as the core computed it.
 */
import { useRef, type ReactNode } from "react";
import { fieldLeft, type FieldEnd } from "../design/controls.js";
import { useMeasure } from "../state/units.js";
import type { VertexArr } from "./plot-core.js";

interface TextBoxProps {
  label: string;
  value: string;
  onChange: (text: string) => void;
  /** The unit shown after the box, such as "m" or "°". */
  unit?: string;
  /** Called with Enter, and when the box is left with text typed since it last sent. */
  onCommit?: () => void;
  placeholder?: string;
  wide?: boolean;
}

/** Whether a text box sends when the person finishes with it, by the rule of the Properties
 * fields (B0.18 T22): Enter sends; leaving sends only text typed since the last send, so Enter
 * then leaving sends once; leaving the window or tab sends nothing and keeps the text. */
export function boxSends(end: FieldEnd, changed: boolean): boolean {
  return end === "enter" || (end === "leave" && changed);
}

/** A labelled text box for a typed value. */
export function TextBox(p: TextBoxProps) {
  const changed = useRef(false);
  const finish = (end: FieldEnd) => {
    if (!boxSends(end, changed.current)) return;
    changed.current = false;
    p.onCommit?.();
  };
  return (
    <label className={p.wide === true ? "site-field is-wide" : "site-field"}>
      <span className="site-field-label">{p.label}</span>
      <span className="site-field-box">
        <input
          className="site-input"
          value={p.value}
          inputMode="decimal"
          spellCheck={false}
          placeholder={p.placeholder}
          onChange={(e) => {
            changed.current = true;
            p.onChange(e.currentTarget.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") finish("enter");
          }}
          onBlur={() => {
            finish(fieldLeft(document.hasFocus()));
          }}
        />
        {p.unit !== undefined && <span className="site-unit">{p.unit}</span>}
      </span>
    </label>
  );
}

/** What is wrong, in plain words. */
export function Problem({ text }: { text: string | null }) {
  return text === null ? null : (
    <p className="site-problem" role="alert">
      {text}
    </p>
  );
}

/** A note in the muted colour. */
export function Note({ children }: { children: ReactNode }) {
  return <p className="site-note">{children}</p>;
}

/** The project's address, as stored (B0.18 R27). Nothing when none is stored. */
export function AddressLine({ address }: { address: string | null }) {
  return address === null ? null : (
    <p className="site-note" data-site-address>
      Address: {address}
    </p>
  );
}

/** The solid green button that stores the result. Marked unavailable until there is one. */
export function ApplyButton({ ready, onApply }: { ready: boolean; onApply: () => void }) {
  return (
    <button
      type="button"
      className="button tone-accent site-apply"
      aria-disabled={!ready}
      onClick={ready ? onApply : undefined}
    >
      Apply
    </button>
  );
}

interface PreviewProps {
  outline: VertexArr[];
  area: number;
  perimeter: number;
  edges: number[];
  misclosure: number;
  children?: ReactNode;
}

/**
 * The plot being entered, as the core computed it: area, perimeter and each edge's length.
 * The raw values are kept on the element, so a test reads exactly what the screen was given.
 */
export function PlotPreview(p: PreviewProps) {
  const measure = useMeasure();
  return (
    <div
      className="plot-preview"
      data-plot-preview
      data-area={String(p.area)}
      data-misclosure={String(p.misclosure)}
      data-outline={JSON.stringify(p.outline)}
      data-edges={JSON.stringify(p.edges)}
    >
      {p.children}
      <dl className="plot-figures">
        <div>
          <dt>Area</dt>
          <dd>{measure.plotArea(p.area)}</dd>
        </div>
        <div>
          <dt>Perimeter</dt>
          <dd>{measure.length(p.perimeter, "m")}</dd>
        </div>
      </dl>
      <ol className="edge-list" aria-label="Edges">
        {p.edges.map((length, i) => (
          <li key={i} data-edge>
            <span>Edge {i + 1}</span>
            <span>{measure.length(length)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
