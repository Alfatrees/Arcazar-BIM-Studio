/**
 * B0.29 section 2, Approvals: what always needs a person, and the two checkers. Both are locked:
 * they are the server's rules, read from its own table, and no choice here loosens them.
 */
import { useEffect, useState } from "react";
import { Fold, PlannedRow } from "../design/boxes.js";
import { Button, Icon } from "../design/controls.js";
import { Notice } from "../design/parts.js";
import type { PermissionTable, ServerClient } from "../state/server.js";
import { useTask } from "./useTask.js";
import { toolWords } from "./words.js";

const ALWAYS: [string, string][] = [
  [
    "Keeping a proposal",
    "What an agent makes stands on an option of its own until you press Keep. You can take it back.",
  ],
  ["A bye-law value", "Only you confirm or correct one. Until then it says “unverified”."],
  ["A repair the self-audit proposes", "It is made after you agree, never by itself."],
  ["A new agent", "One that an agent proposes stays switched off until you switch it on."],
  ["A tool of a tool server", "You allow it and each field that may be sent, for each agent."],
  ["Money", "No answer that a key pays for is asked before you confirm the caps."],
];

export function Approvals({ server, project }: { server: ServerClient; project: string | null }) {
  const [table, setTable] = useState<PermissionTable | null>(null);
  const [open, setOpen] = useState(false);
  const { note, run } = useTask();
  const look = () =>
    run(async () => {
      if (project !== null) setTable(await server.agentPermissions(project));
      return null;
    });
  useEffect(() => void look(), [server, project]);
  const person = table?.tools.filter((t) => t.label === "person") ?? [];
  return (
    <>
      <section className="settings-card" aria-labelledby="approvals-always">
        <h2 id="approvals-always">What always needs you</h2>
        <ul className="locks">
          {ALWAYS.map(([what, why]) => (
            <li key={what}>
              <Icon name="lock" />
              <span>
                <strong>{what}.</strong> {why}
              </span>
            </li>
          ))}
        </ul>
        {person.length > 0 && (
          <Fold
            title="Steps that no agent can take"
            note={String(person.length)}
            open={open}
            onToggle={() => {
              setOpen(!open);
            }}
          >
            <ul>
              {person.map((t) => (
                <li key={t.name}>{toolWords(t.name)}</li>
              ))}
            </ul>
          </Fold>
        )}
        {note !== null && (
          <Notice role={note.role}>
            {note.words} <Button onClick={() => void look()}>Try again</Button>
          </Notice>
        )}
      </section>
      <section className="settings-card" aria-labelledby="approvals-checkers">
        <h2 id="approvals-checkers">The two checkers</h2>
        <ul className="locks">
          <li>
            <Icon name="lock" />
            <span>
              <strong>Rule verifier, always on.</strong> Compares every proposal with the bye-law of
              the project.
            </span>
          </li>
          <li>
            <Icon name="lock" />
            <span>
              <strong>Quality checker, always on.</strong> Compares every proposal with what you
              asked for.
            </span>
          </li>
        </ul>
        <p>
          They are part of the application and not an AI: the same question always has the same
          answer. They cannot be switched off or changed.
        </p>
      </section>
      <section className="settings-card" aria-label="What is still to come">
        <PlannedRow icon="agent" label="Suggest or Propose: how far an agent goes" later="B1" />
      </section>
    </>
  );
}
