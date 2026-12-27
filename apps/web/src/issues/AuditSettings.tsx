/** B0.9 `web.issues`: Settings, Notifications: the message for a new issue, kept on this browser,
 * and the self-audit of the person's account, kept on the server (R24, R26). */
import { useEffect, useState } from "react";
import { Checkbox, Notice } from "../design/parts.js";
import { Setting } from "../shell/Setting.js";
import { useShell } from "../shell/useShell.js";
import type { ServerClient } from "../state/server.js";
import { useIssues } from "./store.js";

type Switch = Awaited<ReturnType<ServerClient["auditSwitch"]>>;

export function AuditSettings({ server }: { server: ServerClient | undefined }) {
  const messages = useIssues((s) => s.messages);
  const newScreen = useShell((s) => s.newScreen);
  const [audit, setAudit] = useState<Switch | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const failed = (e: unknown) => {
    setNote(e instanceof Error ? e.message : String(e));
  };
  useEffect(() => {
    server?.auditSwitch().then(setAudit).catch(failed);
  }, [server]);
  const turn = async (on: boolean) => {
    setNote(null);
    await server?.setAuditSwitch(on).then(setAudit).catch(failed);
  };
  return (
    <>
      <h1 className="settings-title">Notifications</h1>
      <p className="settings-lead">
        The self-audit looks for faults in your projects and in the application. What it finds is in
        Issues. It changes nothing.
      </p>
      <Setting
        id="messages"
        title="Messages"
        changed={newScreen && !messages}
        onBack={() => {
          useIssues.getState().setMessages(true);
        }}
      >
        <Checkbox checked={messages} onChange={useIssues.getState().setMessages}>
          Say so in the status bar when a new issue is found
        </Checkbox>
      </Setting>
      <Setting
        id="audit"
        title="Self-audit"
        changed={newScreen && audit?.on === false && !audit.by_operator}
        onBack={() => turn(true)}
      >
        {audit?.by_operator === true ? (
          <p>The self-audit is switched off by the operator of this server.</p>
        ) : (
          audit !== null && (
            <Checkbox checked={audit.on} onChange={(on) => void turn(on)}>
              Look for faults in my projects
            </Checkbox>
          )
        )}
        {note !== null && <Notice role="alert">{note}</Notice>}
      </Setting>
    </>
  );
}
