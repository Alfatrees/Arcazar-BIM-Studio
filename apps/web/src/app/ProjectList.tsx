/**
 * The person's projects (B0.5 T9, R1): only those of their own account, as the server lists them.
 * A project is created here and opened from here.
 */
import { useEffect, useState } from "react";
import type { Session } from "../auth/signIn.js";
import { Brand } from "../design/controls.js";
import { ServerError, type ProjectRecord, type ServerClient } from "../state/server.js";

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
      setProjects((before) => [...(before ?? []), made]);
      setName("");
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
                  <span className="project-name">{p.name}</span>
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
