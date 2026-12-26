/**
 * B0.27 R17: chooses the option whose ghost is drawn, reads its shapes from the server and asks
 * the core on this screen to set them beside the model, again after each change of the model. So
 * the ghost and its figures are always beside what stands now.
 */
import { useEffect, useRef, useState } from "react";
import type { ProposalDifference, ProposalShapes } from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { useProposal } from "../state/proposal.js";
import type { AgentRun, AgentTask } from "../state/server.js";
import type { AgentsServer } from "./agentsContext.js";
import { offered } from "./words.js";

/** The option set beside what stands: the one chosen, else the recommended, else the first. */
export function ghostOf(
  run: AgentRun | null,
  chosen: { run: string; task: number | null } | null,
): AgentTask | undefined {
  if (run?.state !== "waiting") return undefined;
  // Rows read from a brief change nothing that is drawn.
  const drawn = (run.tasks ?? []).filter((t) => offered(t) && t.result?.programme?.alone !== true);
  const own = chosen?.run === run.id && drawn.find((t) => t.number === chosen.task);
  if (own !== false && own !== undefined) return own;
  return drawn.find((t) => t.recommended) ?? drawn[0];
}

export function useGhost(
  server: AgentsServer | null,
  run: AgentRun | null,
  onFault: (e: unknown) => void,
) {
  const tools = useModelTools();
  const revision = useSnapshot()?.revision;
  const chosen = useProposal((s) => s.chosen);
  const task = ghostOf(run, chosen);
  const tries = useProposal((s) => s.tries);
  /** The option whose shapes are here: a new try does not read them twice. */
  const have = useRef<string | null>(null);
  const [read, setRead] = useState<{ of: string; shapes: ProposalShapes } | null>(null);
  const id = run?.id;
  const number = task?.number;
  const title = task?.title;
  const hidden = chosen?.run === id && chosen?.task === null;
  const of = id === undefined || number === undefined ? null : `${id}/${String(number)}`;

  useEffect(() => {
    if (server === null || id === undefined || number === undefined || of === null) return;
    if (have.current === of) return;
    let live = true;
    server
      .shapes(id, number)
      .then((shapes) => {
        if (!live) return;
        have.current = of;
        setRead({ of, shapes });
      })
      .catch((e: unknown) => {
        if (live) onFault(e);
      });
    return () => {
      live = false;
    };
  }, [server, id, number, of, tries, onFault]);

  const shapes = read !== null && read.of === of ? read.shapes : null;
  useEffect(() => {
    const { show } = useProposal.getState();
    if (
      tools === null ||
      shapes === null ||
      id === undefined ||
      number === undefined ||
      title === undefined ||
      revision === undefined
    ) {
      show(null);
      return;
    }
    let live = true;
    tools.query<ProposalDifference>("proposal.difference", { proposal: shapes }).then(
      (difference) => {
        if (live) show({ run: id, task: number, title, difference, hidden });
      },
      (e: unknown) => {
        if (!live) return;
        show(null);
        onFault(e);
      },
    );
    return () => {
      live = false;
    };
  }, [tools, shapes, id, number, title, revision, hidden, onFault]);
  useEffect(
    () => () => {
      useProposal.getState().show(null);
    },
    [],
  );
}
