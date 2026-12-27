/**
 * Tree: rows indented by depth, each with an open-or-shut arrow where it has children, the
 * chosen row in light green, an optional show-or-hide eye, and greyed rows with their phase.
 */
import { Fragment, type ReactNode } from "react";
import { Icon } from "./controls.js";
import { useOnScreen } from "./planned.js";
import { greyed } from "./Tooltip.js";

export interface TreeRow {
  id: string;
  label: string;
  depth: 0 | 1 | 2;
  /** Whether the row is open; undefined for a row with no children. */
  open?: boolean;
  chosen?: boolean;
  later?: string;
  /** A fact about the project, shown even while what it opens is only planned. */
  fact?: boolean;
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
  /** What stands below the chosen row. */
  more?: (id: string) => ReactNode;
}

export function Tree({ label, rows, onToggle, onChoose, onVisible, more }: TreeProps) {
  const onScreen = useOnScreen();
  return (
    <ul className="tree" aria-label={label}>
      {rows
        .filter((r) => r.fact === true || onScreen(r.later))
        .map((r) => (
          <Fragment key={r.id}>
            <li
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
                  {...(r.later === undefined
                    ? {}
                    : greyed(`${r.open ? "Collapse" : "Expand"} ${r.label}`, r.later))}
                  onClick={r.later === undefined ? () => onToggle?.(r.id) : undefined}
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
            {more !== undefined && r.chosen === true && <li className="tree-more">{more(r.id)}</li>}
          </Fragment>
        ))}
    </ul>
  );
}
