/**
 * The parts of the status bar: the message, plain readings (level, snap, units), a divider, and
 * the open views as tabs, each with its own close button.
 */
import type { ReactNode } from "react";
import { Icon } from "./controls.js";

/** The message or prompt at the left of the status bar. */
export function StatusMessage({ children }: { children: ReactNode }) {
  return (
    <span className="status-message" data-status-message role="status">
      {children}
    </span>
  );
}

/** A plain reading, such as the level or the units. */
export function StatusReading({ children }: { children: ReactNode }) {
  return <span className="status-reading">{children}</span>;
}

export function StatusDivider() {
  return <span className="status-divider" aria-hidden="true" />;
}

export interface ViewTab {
  id: string;
  label: string;
}

interface ViewTabsProps {
  views: ViewTab[];
  active: string | null;
  onChoose: (id: string) => void;
  onClose: (id: string) => void;
  children?: ReactNode;
}

/** The open views as tabs. A view's tab and its window appear and disappear together. */
export function ViewTabs({ views, active, onChoose, onClose, children }: ViewTabsProps) {
  return (
    <div role="tablist" aria-label="Open views" className="view-tabs">
      {views.map((v) => (
        <span key={v.id} className={`view-tab${v.id === active ? " is-chosen" : ""}`}>
          <button
            type="button"
            role="tab"
            aria-selected={v.id === active}
            className="view-tab-label"
            onClick={() => {
              onChoose(v.id);
            }}
          >
            {v.label}
          </button>
          <button
            type="button"
            className="view-tab-close"
            aria-label={`Close ${v.label}`}
            onClick={() => {
              onClose(v.id);
            }}
          >
            <Icon name="close" size="xs" />
          </button>
        </span>
      ))}
      {children}
    </div>
  );
}
