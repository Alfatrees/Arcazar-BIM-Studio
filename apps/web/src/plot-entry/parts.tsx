/**
 * Small parts shared by the Site panel's forms: a labelled text box, a problem line, the Apply
 * button, and the preview of a plot as the core computed it.
 */
import type { ReactNode } from "react";
import { formatArea, formatLength } from "../format.js";
import type { VertexArr } from "./plot-core.js";

interface TextBoxProps {
  label: string;
  value: string;
  onChange: (text: string) => void;
  /** The unit shown after the box, such as "m" or "°". */
  unit?: string;
  /** Called with Enter, and when the box loses focus. */
  onCommit?: () => void;
  placeholder?: string;
  wide?: boolean;
}

/** A labelled text box for a typed value. */
export function TextBox(p: TextBoxProps) {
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
            p.onChange(e.currentTarget.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") p.onCommit?.();
          }}
          onBlur={p.onCommit}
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
          <dd>{formatArea(p.area)}</dd>
        </div>
        <div>
          <dt>Perimeter</dt>
          <dd>{formatLength(p.perimeter, "m")}</dd>
        </div>
      </dl>
      <ol className="edge-list" aria-label="Edges">
        {p.edges.map((length, i) => (
          <li key={i} data-edge>
            <span>Edge {i + 1}</span>
            <span>{formatLength(length)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
