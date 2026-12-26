/** The boxes at the left edge; on a phone they are a list in the foot. */
import { RailBox } from "../../design/boxes.js";
import { IssuesBadge } from "../../issues/IssuesBadge.js";
import { PanelBoundary } from "../../panels/PanelBoundary.js";
import { shellStore, useShell } from "../useShell.js";
import { escapeShelf, isOpen, panelBoxes } from "./panels.js";

export function Rail() {
  const state = useShell((s) => s);
  return (
    <nav
      className="rail"
      aria-label="Panels"
      data-bar="rail"
      onKeyDown={(e) => {
        if (e.key === "Escape") escapeShelf();
      }}
    >
      {panelBoxes().map((b) => (
        <RailBox
          key={b.id}
          icon={b.icon}
          word={b.word}
          open={isOpen(state, b.id)}
          {...(b.control === undefined ? {} : { control: b.control })}
          {...(b.id === "issues"
            ? {
                badge: (
                  <PanelBoundary code="web.issues.badge_failed" quiet>
                    <IssuesBadge />
                  </PanelBoundary>
                ),
              }
            : {})}
          onClick={() => {
            shellStore.getState().pressShelf(b.id);
          }}
        />
      ))}
    </nav>
  );
}
