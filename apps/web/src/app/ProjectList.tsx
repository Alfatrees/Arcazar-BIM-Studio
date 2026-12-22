/**
 * The person's projects (B0.5 T9, R1): only those of their own account, as the server lists them.
 * A project is created here, and opens once made (B0.18 R18), or is opened from here. B0.11 D1 (R14, D-097): a new project asks for
 * its units; the choice becomes the project's first commands. B0.18 R46: one unit system
 * drop-down; areas and the plot area follow it and are not chosen.
 */
import { useEffect, useState } from "react";
import type { Session } from "../auth/signIn.js";
import { Brand } from "../design/controls.js";
import { systemOf, UnitSystemFields } from "../plot-entry/unitSystem.js";
import { openByeLaws } from "../rules/byeLawsPage.js";
import { ServerError, type ProjectRecord, type ServerClient } from "../state/server.js";
import type { ShownLength } from "../state/units.js";

const clientId = () => crypto.randomUUID().replaceAll("-", "");

/** A project's number as people read it: P- and at least four digits, P-0001 (B0.13 R26). */
function projectNumber(n: number): string {
  return `P-${String(n).padStart(4, "0")}`;
}

interface ProjectListProps {
  server: ServerClient;
  session: Session;
  open: (project: string) => void;
  onSignOut: () => void;
  onSignedOut: () => void;
}

export function ProjectList({ server, session, open, onSignOut, onSignedOut }: ProjectListProps) {
  const [projects, setProjects] = useState<ProjectRecord[] | null>(null);
  const [name, setName] = useState("");
  const [units, setUnits] = useState<ShownLength>("m");
  const [error, setError] = useState<string | null>(null);
  const fail = (e: unknown) => {
    if (e instanceof ServerError && e.signedOut) onSignedOut();
    else setError(e instanceof Error ? e.message : String(e));
  };
  useEffect(() => {
    let live = true;
    server.projects().then((found) => {
      if (live) setProjects(found);
    }, fail);
    return () => {
      live = false;
    };
  }, [server]);
  const create = async () => {
    setError(null);
    try {
      const made = await server.createProject(name.trim());
      // The chosen units, with the core's default number format, and the unit system question
      // answered (D-090 item 3): two ordinary commands in the project's history.
      await server.command(
        made.id,
        {
          name: "project.set_info",
          version: 1,
          args: {
            name: made.name,
            units,
            number_format: { decimals: 2, grouping: "international" },
          },
        },
        clientId(),
      );
      await server.command(
        made.id,
        {
          name: "object.set_properties",
          version: 1,
          args: {
            lines: [
              {
                element: "project",
                property: "arc.project.unit_system",
                value: systemOf(units),
                seen_at: 0,
              },
            ],
          },
        },
        clientId(),
      );
      // Creating a project opens it (B0.18 R18).
      open(made.id);
    } catch (e) {
      fail(e);
    }
  };
  return (
    <main className="entry" data-page="projects">
      <section className="entry-card entry-wide" aria-labelledby="projects-title">
        <div className="entry-head">
          <Brand />
          <span className="entry-person">{session.person}</span>
          <button type="button" className="button tone-quiet" onClick={openByeLaws}>
            Bye-laws
          </button>
          <button type="button" className="button tone-quiet" onClick={onSignOut}>
            Sign out
          </button>
        </div>
        <h1 id="projects-title" className="entry-title">
          Your projects
        </h1>
        {projects === null && error === null && <p className="entry-lead">Loading…</p>}
        {projects?.length === 0 && <p className="entry-lead">You have no projects yet.</p>}
        {projects !== null && projects.length > 0 && (
          <ul className="project-list" aria-label="Projects">
            {projects.map((p) => (
              <li key={p.id}>
                <a
                  className="project-row"
                  href={`/projects/${p.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    open(p.id);
                  }}
                >
                  <span className="project-name">
                    <span className="project-number">{projectNumber(p.project_number)}</span>{" "}
                    {p.name}
                  </span>
                  <span className="project-date">
                    Created {new Date(p.created_at).toLocaleDateString()}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        <form
          className="entry-form"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <label className="entry-field">
            <span>New project name</span>
            <input
              value={name}
              required
              maxLength={200}
              onChange={(e) => {
                setName(e.target.value);
              }}
            />
          </label>
          <UnitSystemFields look="entry" length={units} onChange={setUnits} />
          <button type="submit" className="button tone-accent">
            Create project
          </button>
        </form>
        {error !== null && (
          <p className="entry-alert" role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
