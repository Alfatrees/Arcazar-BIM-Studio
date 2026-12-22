/**
 * B0.11 module D2 (`web.elements`; R12, R25; D-098): the Elements table, the Properties panel's
 * second heading tab. It reads the open option's stored register from the server, again whenever
 * the model changes or the server has taken every change. The table sits in its own error
 * boundary; when the register is switched off, the table is hidden and says editing goes on.
 */
import { useEffect, useState } from "react";
import { PanelBoundary } from "../panels/PanelBoundary.js";
import { useSnapshot } from "../state/modelContext.js";
import { ServerError, type ElementsPage } from "../state/server.js";
import { useShell } from "../shell/useShell.js";
import { ElementsTable } from "./ElementsTable.js";
import { useRegister } from "./registerContext.js";

type Read = { page: ElementsPage } | { off: string } | { failed: string } | null;

export function ElementsPanel() {
  const register = useRegister();
  const revision = useSnapshot()?.revision;
  const link = useShell((s) => s.link);
  const settled = link.connection === "online" && link.unsent === 0;
  const [needsInput, setNeedsInput] = useState(false);
  const [read, setRead] = useState<Read>(null);

  useEffect(() => {
    if (register === null || !settled) return;
    let live = true;
    register.rows(needsInput).then(
      (page) => {
        if (live) setRead({ page });
      },
      (e: unknown) => {
        if (!live) return;
        if (e instanceof ServerError && e.code === "server.register.unavailable")
          setRead({ off: e.message });
        else setRead({ failed: e instanceof Error ? e.message : String(e) });
      },
    );
    return () => {
      live = false;
    };
  }, [register, revision, settled, needsInput]);

  if (register === null) return <p className="panel-note">Open a project to see its elements.</p>;
  if (read !== null && "off" in read)
    return (
      <p className="panel-note" data-elements-off>
        {read.off}
      </p>
    );
  return (
    <section data-elements aria-label="Elements">
      <label className="elements-filter">
        <input
          type="checkbox"
          checked={needsInput}
          onChange={(e) => {
            setNeedsInput(e.currentTarget.checked);
          }}
        />
        Needs input
      </label>
      {read === null && <p className="panel-note">Reading the elements…</p>}
      {read !== null && "failed" in read && <p className="panel-note">{read.failed}</p>}
      {read !== null && "page" in read && (
        <PanelBoundary code="web.elements.failed" message="This panel stopped working." showError>
          {read.page.problem !== undefined && (
            <p className="panel-note">{read.page.problem.message}</p>
          )}
          <ElementsTable rows={read.page.rows} />
        </PanelBoundary>
      )}
    </section>
  );
}
