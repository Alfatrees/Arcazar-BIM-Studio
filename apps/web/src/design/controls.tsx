/**
 * The small controls of the design system: Icon, Brand, Button, IconButton, Field and
 * SegmentedControl. A control of a later phase ("greyed") is marked disabled for assistive
 * technology, says its phase on hover and focus, and does nothing when used (D-040).
 */
import {
  Component,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ICONS, type IconName } from "./icons.js";
import { useOnScreen } from "./planned.js";
import { greyed } from "./Tooltip.js";

export type IconSize = "xs" | "sm" | "md" | "lg";

/** One icon of our set, hidden from assistive technology: its control carries the name. */
export function Icon({ name, size = "md" }: { name: IconName; size?: IconSize }) {
  return (
    <svg className={`icon icon-${size}`} viewBox="0 0 20 20" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** The Arcazar mark and name. */
export function Brand({ name = "Arcazar" }: { name?: string }) {
  return (
    <span className="brand">
      <svg className="icon icon-brand" viewBox="0 0 20 20" aria-hidden="true">
        <path d={ICONS.brand} />
        <path className="brand-bar" d="M6.5 11.5h7" />
      </svg>
      {name}
    </span>
  );
}

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  /** The phase the control arrives in, if it is greyed until then. */
  later?: string;
  /** `quiet` has no fill; `chip` a light fill; `accent` is solid green. */
  tone?: "quiet" | "chip" | "accent";
  pressed?: boolean;
  label?: string;
  control?: string;
  className?: string;
  /** `submit` sends the form it stands in, as Enter in a field does. */
  type?: "button" | "submit";
  /** False while there is nothing it could do yet: it stays in place, faint, and does nothing. */
  ready?: boolean;
  autoFocus?: boolean;
}

/** A text button. */
export function Button(p: ButtonProps) {
  const name = p.label ?? (typeof p.children === "string" ? p.children : "");
  const works = p.later === undefined && p.ready !== false;
  if (!useOnScreen()(p.later)) return null;
  return (
    <button
      type={works ? (p.type ?? "button") : "button"}
      autoFocus={p.autoFocus}
      aria-disabled={p.ready === false ? true : undefined}
      className={`button tone-${p.tone ?? "chip"} ${p.className ?? ""}`}
      aria-pressed={p.pressed}
      aria-label={p.label}
      data-control={p.control}
      {...(p.later === undefined ? {} : greyed(name, p.later))}
      onClick={works ? p.onClick : undefined}
    >
      {p.children}
    </button>
  );
}

interface IconButtonProps {
  icon: IconName;
  label: string;
  onClick?: () => void;
  later?: string;
  /** `tool` for the ribbon, `head` for panel headings, `bar` for the top and status bars. */
  kind?: "tool" | "head" | "bar" | "panel";
  size?: IconSize;
  pressed?: boolean;
  /** Solid green: the active tool. */
  active?: boolean;
  control?: string;
  tip?: string;
  /** False while there is nothing it could do: it stays in place, grey, and does nothing. */
  ready?: boolean;
  children?: ReactNode;
}

/** An icon-only button. Its name shows on hover and focus, and is its accessible name. */
export function IconButton(p: IconButtonProps) {
  if (!useOnScreen()(p.later)) return null;
  const works = p.later === undefined && p.ready !== false;
  return (
    <button
      type="button"
      aria-disabled={p.ready === false ? true : undefined}
      className={`icon-button kind-${p.kind ?? "bar"}${p.active === true ? " is-active" : ""}`}
      aria-label={p.label}
      aria-pressed={p.pressed}
      data-control={p.control}
      {...greyed(p.label, p.later, p.tip)}
      onClick={works ? p.onClick : undefined}
    >
      <Icon name={p.icon} size={p.size ?? "md"} />
      {p.children}
    </button>
  );
}

interface FieldProps {
  label: string;
  /** The accessible name, when it says more than the label shown (a table's "Block A: Width"). */
  name?: string;
  value: string;
  /** Called with the typed text when the value is confirmed with a change, by Enter or by
   * leaving the box. Without it the box is read-only. The value as shown sends nothing. */
  onCommit?: (text: string) => void;
}

/** How the person finishes with a field: Enter, Escape, or leaving it (a click or Tab away).
 * `away` is the window or browser tab losing focus: not an end, the typed text stays. */
export type FieldEnd = "enter" | "escape" | "leave" | "away";

/** What a field's blur is: leaving the field, or only leaving the window or tab. */
export function fieldLeft(windowFocused: boolean): FieldEnd {
  return windowFocused ? "leave" : "away";
}

/** The text a field sends when the person finishes with it, or null: Enter and leaving send what
 * was typed when it differs from the value shown; Escape sends nothing. The typed text is then
 * dropped, and the box shows the value again until the change lands. */
export function fieldSends(end: FieldEnd, typed: string | null, shown: string): string | null {
  if (end === "escape" || end === "away" || typed === null || typed === shown) return null;
  return typed;
}

/** A labelled value in a small box, editable where the core allows. What the person types is
 * kept until Enter or leaving the box sends it (B0.18 T22), or Escape drops it, even when the
 * value shown changes meanwhile (B0.5 T26); leaving the window or tab keeps it unsent. Otherwise
 * the box follows the value. */
type InputProps = InputHTMLAttributes<HTMLInputElement> & { value: string };

/** An input whose whole-text selection survives a change of its value: what is typed next
 * replaces the new value, as it would have the old (pipeline runs 48690365237, 48700326553).
 * The selection is read from the page just before the value changes, so it does not wait on
 * the browser's selection events, which can arrive after the change. */
class KeptSelectionInput extends Component<InputProps> {
  private input: HTMLInputElement | null = null;

  override getSnapshotBeforeUpdate(before: InputProps): boolean {
    const el = this.input;
    return (
      el !== null &&
      before.value !== this.props.value &&
      document.activeElement === el &&
      el.value.length > 0 &&
      el.selectionStart === 0 &&
      el.selectionEnd === el.value.length
    );
  }

  override componentDidUpdate(_before: InputProps, _state: unknown, whole: boolean): void {
    if (whole) this.input?.select();
  }

  override render(): ReactNode {
    return (
      <input
        {...this.props}
        ref={(el) => {
          this.input = el;
        }}
      />
    );
  }
}

export function Field({ label, name, value, onCommit }: FieldProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const finish = (end: FieldEnd, text: string | null) => {
    if (end !== "away") setTyped(null);
    const sent = fieldSends(end, text, value);
    if (onCommit && sent !== null) onCommit(sent);
  };
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <KeptSelectionInput
        className={onCommit === undefined ? "field-value is-readonly" : "field-value"}
        aria-label={name}
        value={typed ?? value}
        readOnly={onCommit === undefined}
        onChange={(e) => {
          setTyped(e.currentTarget.value);
        }}
        onBlur={() => {
          finish(fieldLeft(document.hasFocus()), typed);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") finish("enter", e.currentTarget.value);
          if (e.key === "Escape") finish("escape", typed);
        }}
      />
    </label>
  );
}

export interface Segment<T extends string> {
  value: T;
  label: string;
  later?: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  segments: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** A choice of one among a few, as a row of segments (a radio group). */
export function SegmentedControl<T extends string>(p: SegmentedProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const open = p.segments.filter((s) => s.later === undefined);
  // One stop for the Tab key: the chosen segment, or the first when none is chosen yet.
  const stop = open.find((s) => s.value === p.value) ?? open[0];
  const move = (e: KeyboardEvent, step: number) => {
    e.preventDefault();
    const at = open.findIndex((s) => s.value === p.value);
    // With nothing chosen the focus is on the first: the arrows start there.
    const next = open[(Math.max(at, 0) + step + open.length) % open.length];
    if (next === undefined) return;
    p.onChange(next.value);
    refs.current[p.segments.indexOf(next)]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={p.label} className="segmented">
      {p.segments.map((s, i) => (
        <button
          key={s.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={s.value === p.value}
          tabIndex={s === stop ? 0 : -1}
          className="segment"
          {...(s.later === undefined ? {} : greyed(s.label, s.later))}
          onClick={
            s.later === undefined
              ? () => {
                  p.onChange(s.value);
                }
              : undefined
          }
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") move(e, 1);
            if (e.key === "ArrowLeft" || e.key === "ArrowUp") move(e, -1);
          }}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
