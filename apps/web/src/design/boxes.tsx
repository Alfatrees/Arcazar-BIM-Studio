/**
 * The parts that only the new screen has (B0.24, design-system.md section 5): a tool with its
 * word, a box at the left edge, a switch that says "on", and a heading that opens. Their states
 * are in `new-look.css`; a planned tool is always in sight there and does nothing.
 */
import { useId, useState, type ReactNode } from "react";
import { Icon } from "./controls.js";
import type { IconName } from "./icons.js";
import { blocked, greyed } from "./Tooltip.js";

interface ToolBoxProps {
  icon: IconName;
  /** The word below the sign, on two lines where it holds a line break; `label` is the full name
   * when it is longer. */
  word: string;
  label?: string;
  control?: string;
  /** The tool in hand. */
  inHand?: boolean;
  /** What it shows is on, such as a panel or the envelope. */
  on?: boolean;
  /** For a tool that opens a list: whether the list is open. */
  expanded?: boolean;
  /** The phase it arrives in. */
  later?: string;
  /** Why it cannot be used at this moment. */
  why?: string;
  onClick: () => void;
}

/** A tool of the row at the top. */
export function ToolBox(p: ToolBoxProps) {
  const name = p.label ?? p.word;
  const works = p.later === undefined && p.why === undefined;
  return (
    <button
      type="button"
      className={`tool-box${p.on === true && p.inHand !== true ? " is-lit" : ""}`}
      aria-label={name}
      aria-pressed={works ? p.inHand === true || p.on : undefined}
      aria-expanded={p.expanded}
      data-control={p.control}
      {...(p.later === undefined && p.why !== undefined
        ? blocked(name, p.why)
        : greyed(name, p.later))}
      onClick={works ? p.onClick : undefined}
    >
      <Icon name={p.icon} size="lg" />
      {p.word}
    </button>
  );
}

interface RailBoxProps {
  icon: IconName;
  word: string;
  open: boolean;
  control?: string;
  /** Stands on the sign, such as the count of open issues. */
  badge?: ReactNode;
  onClick: () => void;
}

/** A box at the left edge that opens one panel. */
export function RailBox({ icon, word, open, control, badge, onClick }: RailBoxProps) {
  return (
    <button
      type="button"
      className="rail-box"
      aria-expanded={open}
      data-control={control}
      onClick={onClick}
    >
      <Icon name={icon} size="lg" />
      {word}
      {badge}
    </button>
  );
}

interface PlannedRowProps {
  icon: IconName;
  label: string;
  /** The phase it arrives in. */
  later: string;
  control?: string;
}

/** A line of a panel for what comes later: grey, with its phase, and without effect. */
export function PlannedRow({ icon, label, later, control }: PlannedRowProps) {
  return (
    <button type="button" className="planned-row" data-control={control} {...greyed(label, later)}>
      <Icon name={icon} />
      <span>{label}</span>
      <span>{later}</span>
    </button>
  );
}

interface SwitchButtonProps {
  icon?: IconName;
  word: string;
  on: boolean;
  control?: string;
  onClick: () => void;
}

/** A switch of the foot, such as "Snap on". */
export function SwitchButton({ icon, word, on, control, onClick }: SwitchButtonProps) {
  return (
    <button
      type="button"
      className="switch-button"
      aria-pressed={on}
      data-control={control}
      onClick={onClick}
    >
      {icon !== undefined && <Icon name={icon} />}
      {word} {on ? "on" : "off"}
    </button>
  );
}

interface FoldProps {
  title: string;
  /** Said at the right of the heading, also while it is closed: "2 open". */
  note?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** A heading that opens and closes what stands below it. Once opened, the contents stay behind a
 * closed heading, so that a value half typed there is not lost. */
export function Fold({ title, note, open, onToggle, children }: FoldProps) {
  const body = useId();
  const [was, setWas] = useState(open);
  if (open && !was) setWas(true);
  return (
    <section>
      <button
        type="button"
        className="fold-head"
        aria-expanded={open}
        aria-controls={open ? body : undefined}
        onClick={onToggle}
      >
        <Icon name="chevronRight" size="sm" />
        <span className="fold-title">{title}</span>
        {note !== undefined && <span className="fold-note">{note}</span>}
      </button>
      {was && (
        <div id={body} className="fold-body" hidden={!open}>
          {children}
        </div>
      )}
    </section>
  );
}
