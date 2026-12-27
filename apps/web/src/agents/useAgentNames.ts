/** The names of a project's agents, for lines that hold only their identities. */
import { useEffect, useState } from "react";
import type { ServerClient } from "../state/server.js";

const OTHERS: Record<string, string> = {
  supervisor: "Arcazar AI",
  "outside-assistant": "Your own assistant",
  research: "Bye-law research",
};

/** Without a project the built-in agents are named by what they are called everywhere. */
export function useAgentNames(
  server: ServerClient,
  project: string | null,
): (agent: string) => string {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    if (project === null) return;
    server.agentTeam(project).then(
      (team) => {
        setNames(Object.fromEntries(team.agents.map((a) => [a.id, a.name])));
      },
      () => {
        // The identities can be read too; what the page shows fails with words of its own.
      },
    );
  }, [server, project]);
  return (agent) => names[agent] ?? OTHERS[agent] ?? agent.replaceAll("-", " ");
}
