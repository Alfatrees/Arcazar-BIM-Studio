/**
 * B0.29 section 2, Knowledge: the bye-law that the agents work with in this project, how much of it
 * a person confirmed, and the way to its values and its open questions. Nothing is decided here.
 */
import { useEffect, useState } from "react";
import { PlannedRow } from "../design/boxes.js";
import { Button } from "../design/controls.js";
import { Notice } from "../design/parts.js";
import { openByeLaws } from "../rules/byeLawsPage.js";
import { buildingUse } from "../rules/view.js";
import type { Governing, ServerClient } from "../state/server.js";
import { useTask } from "./useTask.js";

export function Knowledge({ server, project }: { server: ServerClient; project: string | null }) {
  const [found, setFound] = useState<Governing | null>(null);
  const { note, run } = useTask();
  const look = () =>
    run(async () => {
      if (project !== null) setFound(await server.governing(project));
      return null;
    });
  useEffect(() => void look(), [server, project]);
  const now = found?.governing ?? null;
  return (
    <>
      <section className="settings-card" aria-labelledby="bye-law">
        <h2 id="bye-law">The bye-law in force</h2>
        {project === null ? (
          <p>Each project has its own. Open a project first, then come back here.</p>
        ) : note !== null ? (
          <Notice role={note.role}>
            {note.words} <Button onClick={() => void look()}>Try again</Button>
          </Notice>
        ) : found === null ? (
          <p>Looking.</p>
        ) : now === null ? (
          <p>
            {found.own
              ? "A rule sheet of your own governs this project. The agents work with its values."
              : "None is chosen for this project yet. The agents then say that they compared nothing. Choose it in the Rules panel of the drawing."}
          </p>
        ) : (
          <>
            <p>
              {now.authority}, {buildingUse(now.use)}, version {now.version}.{" "}
              {now.confirmed.length === 0
                ? "You have confirmed none of its values yet: they say “unverified”."
                : `You have confirmed ${String(now.confirmed.length)} of its values; the others say “unverified”.`}
            </p>
            {found.update !== null && (
              <p>A newer version, {found.update.version}, waits for you in the Rules panel.</p>
            )}
          </>
        )}
        <p>
          The agents read these values and never change one. Its open questions are answered by you,
          in the Rules panel.
        </p>
        <Button onClick={openByeLaws}>Open the bye-laws</Button>
      </section>
      <section className="settings-card" aria-label="What is still to come">
        <PlannedRow
          icon="report"
          label="Your own files: reports, briefs, standards"
          later="B1"
          control="settings.arcazar-ai.knowledge-sources"
        />
      </section>
    </>
  );
}
