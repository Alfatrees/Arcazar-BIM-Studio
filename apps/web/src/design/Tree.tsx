/**
 * Tree: rows indented by depth, each with an open-or-shut arrow where it has children, the
 * chosen row in light green, an optional show-or-hide eye, and greyed rows with their phase.
 */
import { Icon } from "./controls.js";
import { greyed } from "./Tooltip.js";

export interface TreeRow {
  id: string;
  label: string;
  depth: 0 | 1 | 2;
  /** Whether the row is open; undefined for a row with no children. */
  open?: boolean;
  chosen?: boolean;
  later?: string;
  note?: string;
  /** Whether the row's contents are shown; undefined for a row with no eye. */
  visible?: boolean;
  control?: string;
}

interface TreeProps {
  label: string;
  rows: TreeRow[];
  onToggle?: (id: string) => void;
  onChoose?: (id: string) => void;
  onVisible?: (id: string) => void;
}

export function Tree({ label, rows, onToggle, onChoose, onVisible }: TreeProps) {
  return (
    <ul className="tree" aria-label={label}>
      {rows.map((r) => (
        <li
          key={r.id}
          className={`tree-row depth-${String(r.depth)}${r.chosen === true ? " is-chosen" : ""}${r.later === undefined ? "" : " is-later"}`}
        >
          {r.open === undefined ? (
            <span className="tree-spacer" />
          ) : (
            <button
              type="button"
              className={`tree-arrow${r.open ? " is-open" : ""}`}
              aria-label={`${r.open ? "Collapse" : "Expand"} ${r.label}`}
              aria-expanded={r.open}
              onClick={() => onToggle?.(r.id)}
            >
              <Icon name="chevronRight" size="sm" />
            </button>
          )}
          <button
            type="button"
            className="tree-label"
            aria-current={r.chosen === true ? "true" : undefined}
            data-control={r.control}
            {...greyed(r.label, r.later)}
            onClick={r.later === undefined ? () => onChoose?.(r.id) : undefined}
          >
            <span className="tree-text">{r.label}</span>
            {r.note !== undefined && <span className="tree-note">{r.note}</span>}
          </button>
          {r.visible !== undefined && (
            <button
              type="button"
              className={`tree-eye${r.visible ? "" : " is-hidden"}`}
              aria-label={`Show ${r.label}`}
              aria-pressed={r.visible}
              {...(r.later === undefined ? {} : greyed(`Show ${r.label}`, r.later))}
              onClick={r.later === undefined ? () => onVisible?.(r.id) : undefined}
            >
              <Icon name="eye" size="sm" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
