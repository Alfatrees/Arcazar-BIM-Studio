/**
 * A project whose design does not open: why, a way to try again, and its issues in place of the
 * drawing (B0.9 R34), where a fault can be repaired or the design opened as it was before it.
 */
import { useEffect } from "react";
import { Button } from "../design/controls.js";
import { Notice } from "../design/parts.js";
import { IssuesData } from "../issues/IssuesData.js";
import { useIssuesServer } from "../issues/issuesContext.js";
import { IssuesPanel } from "../issues/IssuesPanel.js";
import { useIssues } from "../issues/store.js";
import { PanelBoundary } from "../panels/PanelBoundary.js";

export interface Failure {
  message: string;
  reload: boolean;
  retry: () => void;
}

export function FailedProject({ failed }: { failed: Failure }) {
  const server = useIssuesServer();
  useEffect(() => {
    // Nothing is saved here that would start an audit, so it is asked for once. If it cannot
    // be, the panel says why.
    server?.audit().then(useIssues.getState().readAgain, () => undefined);
  }, [server]);
  return (
    <main className="entry" data-page="failed">
      <section className="entry-card">
        <Notice role="alert">{failed.message}</Notice>
        <Button
          tone="chip"
          onClick={
            failed.reload
              ? () => {
                  window.location.reload();
                }
              : failed.retry
          }
        >
          {failed.reload ? "Reload" : "Try again"}
        </Button>
        <PanelBoundary
          code="web.issues.panel_failed"
          message="This panel stopped working."
          showError
        >
          <IssuesData />
          <IssuesPanel drawn={false} />
        </PanelBoundary>
      </section>
    </main>
  );
}
