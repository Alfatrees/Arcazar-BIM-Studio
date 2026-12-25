/**
 * B0.7 module D, `web.chat`: the Arcazar AI panel, alone at the bottom right (D-121). It asks,
 * watches, stops, keeps or discards; shows the team and its tools; and each agent's log. It
 * calls the server's agent routes only, and works no figure out.
 */
import { Notice } from "../design/parts.js";
import { useCallback, useEffect, useState } from "react";
import "./agents.css";
import { Tabs } from "../design/Tabs.js";
import { planted } from "../panels/PanelBoundary.js";
import { isOff } from "../shell/switches.js";
import { ServerError, type ModelInfo } from "../state/server.js";
import { useAgentsServer } from "./agentsContext.js";
import { Log } from "./Log.js";
import { useAi, type AiTab } from "./store.js";
import { Team } from "./Team.js";
import { Work } from "./Work.js";

const OFF = "agents.runtime.switched_off";

export function ArcazarAi() {
  if (planted("web.chat.panel")) throw new Error("A fault planted by a test.");
  const server = useAgentsServer();
  const chosen = useAi((s) => s.tab);
  // The new screen's chat has views of its own.
  const tab = chosen === "team" || chosen === "log" ? chosen : "work";
  const [model, setModel] = useState<ModelInfo | null>(null);
  const [off, setOff] = useState(isOff("web.chat"));
  const [note, setNote] = useState<string | null>(null);
  /** What went wrong, or null once something new is asked: the old words are then untrue. */
  const fault = useCallback((e: unknown) => {
    const words = e instanceof Error ? e.message : String(e);
    if (e instanceof ServerError && e.code === OFF) setOff(true);
    else setNote(e === null ? null : words);
  }, []);
  useEffect(() => {
    if (off) return;
    server?.model().then(setModel).catch(fault);
  }, [server, off, fault]);
  if (off)
    return (
      <p className="panel-note" data-ai-off>
        Arcazar AI is switched off for this account.
      </p>
    );
  return (
    <div className="ai-panel" data-ai-tab={tab}>
      <Tabs
        kind="body"
        label="Arcazar AI"
        selected={tab}
        onSelect={(id) => {
          setNote(null);
          useAi.getState().setTab(id as AiTab);
        }}
        items={[
          { id: "work", label: "Work" },
          { id: "team", label: "Team" },
          { id: "log", label: "Log" },
        ]}
      />
      {note !== null && <Notice role="alert">{note}</Notice>}
      {tab === "work" && model !== null && <Work model={model} onFault={fault} />}
      {tab === "team" && <Team onFault={fault} />}
      {tab === "log" && <Log onFault={fault} />}
    </div>
  );
}
