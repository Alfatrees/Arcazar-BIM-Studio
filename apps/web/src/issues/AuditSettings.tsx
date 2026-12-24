/** B0.9 `web.issues`: Settings, Notifications: the message for a new issue, kept on this browser,
 * and the self-audit of the person's account, kept on the server (R24, R26). */
import { useEffect, useState } from "react";
import { Checkbox, Notice } from "../design/parts.js";
import type { ServerClient } from "../state/server.js";
import { useIssues } from "./store.js";

type Switch = Awaited<ReturnType<ServerClient["auditSwitch"]>>;

export function AuditSettings({ server }: { server: ServerClient | undefined }) {
  const messages = useIssues((s) => s.messages);
  const [audit, setAudit] = useState<Switch | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const failed = (e: unknown) => {
    setNote(e instanceof Error ? e.message : String(e));
  };
  useEffect(() => {
    server?.auditSwitch().then(setAudit).catch(failed);
  }, [server]);
  return (
    <>
      <h1 className="settings-title">Notifications</h1>
      <p className="settings-lead">
        The self-audit looks for faults in your projects and in the application. What it finds is in
        Issues. It changes nothing.
      </p>
      <section className="settings-card" aria-labelledby="h-messages">
        <h2 id="h-messages">Messages</h2>
        <Checkbox checked={messages} onChange={useIssues.getState().setMessages}>
          Say so in the status bar when a new issue is found
        </Checkbox>
      </section>
      <section className="settings-card" aria-labelledby="h-audit">
        <h2 id="h-audit">Self-audit</h2>
        {audit?.by_operator === true ? (
          <p>The self-audit is switched off by the operator of this server.</p>
        ) : (
          audit !== null && (
            <Checkbox
              checked={audit.on}
              onChange={(on) => {
                setNote(null);
                server?.setAuditSwitch(on).then(setAudit).catch(failed);
              }}
            >
              Look for faults in my projects
            </Checkbox>
          )
        )}
        {note !== null && <Notice role="alert">{note}</Notice>}
      </section>
    </>
  );
}
