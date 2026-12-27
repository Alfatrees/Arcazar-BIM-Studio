/** B0.27 step 5: the address of the agents of a project, and the way there from its drawing. */
const PAGE = /^\/projects\/([^/]+)\/agents(?:\/([^/]+))?$/;

export function agentsPageOf(path: string): { project: string; agent: string | null } | null {
  const [, project, agent] = PAGE.exec(path) ?? [];
  return project === undefined ? null : { project, agent: agent ?? null };
}

/** Opens the workspaces of a project's agents, at the first of them. */
export function openAgents(project: string): void {
  history.pushState(null, "", `/projects/${project}/agents`);
  dispatchEvent(new PopStateEvent("popstate"));
}

/** Opens an agent's workspace from the project on screen, or from another agent's. */
export function openAgent(agent: string): void {
  const project = location.pathname.split("/")[2] ?? "";
  history.pushState(null, "", `/projects/${project}/agents/${agent}`);
  dispatchEvent(new PopStateEvent("popstate"));
}
