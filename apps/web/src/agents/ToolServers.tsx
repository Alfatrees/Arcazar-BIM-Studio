/**
 * B0.29 R11 to R13: the tool servers of a project. A server is added with its address and its
 * sign-in; each of its tools is switched on here, for each agent, after the person has seen what
 * it says of itself and has ticked what it may be sent. What may be allowed is the server's to say.
 */
import { useCallback, useEffect, useState, type CSSProperties, type SyntheticEvent } from "react";
import { Fold } from "../design/boxes.js";
import { Button } from "../design/controls.js";
import { Checkbox, FormRow, Notice, Question, TextInput } from "../design/parts.js";
import type {
  ServerClient,
  ServerField,
  ServerTool,
  ToolServer,
  ToolServers as Found,
} from "../state/server.js";
import { when } from "./words.js";

const words = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

interface Note {
  role: "alert" | "status";
  words: string;
}
interface Props {
  server: ServerClient;
  project: string;
}
/** Does one change, shows what is there after it, and says how it went. */
type Do = (work: Promise<Found>, said: string) => Promise<boolean>;

export function ToolServers({ server, project }: Props) {
  const [found, setFound] = useState<Found | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  // The keyboard goes on from the button that opened the form.
  const [back, setBack] = useState(false);
  const close = () => {
    setBack(true);
    setAdding(false);
  };

  const look = useCallback(() => {
    server.toolServers(project).then(
      (now) => {
        setFound(now);
        setNote(null);
      },
      (e: unknown) => {
        setNote({ role: "alert", words: words(e) });
      },
    );
  }, [server, project]);
  useEffect(look, [look]);

  const work: Do = async (change, said) => {
    setBusy(true);
    try {
      setFound(await change);
      setNote({ role: "status", words: said });
      return true;
    } catch (e) {
      const why = words(e);
      try {
        // It may be another tool, or another list, than the one in sight.
        setFound(await server.toolServers(project));
      } catch {
        // The reason of the change says more than this one.
      }
      setNote({ role: "alert", words: why });
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (found === null)
    return (
      <Notice role={note?.role ?? "status"}>
        {note?.words ?? "Looking."} {note !== null && <Button onClick={look}>Try again</Button>}
      </Notice>
    );
  return (
    <>
      {found.servers.length === 0 && !adding && (
        <p className="server-none">No tool server is added to this project.</p>
      )}
      {found.servers.map((s) => (
        <OneServer
          key={s.id}
          s={s}
          found={found}
          busy={busy}
          onLook={() => work(server.lookToolServer(project, s.id), `${s.name} was asked again.`)}
          onRemove={async () => {
            const said = `${s.name} is removed, with its sign-in.`;
            const gone = await work(server.removeToolServer(project, s.id), said);
            if (gone)
              requestAnimationFrame(() =>
                document.querySelector<HTMLElement>('[data-control="servers.add"]')?.focus(),
              );
            return gone;
          }}
          onAllow={(tool, fields, agents) =>
            work(
              server.allowServerTool(project, s.id, tool, fields, agents),
              agents.length === 0
                ? `${tool.name} is switched off.`
                : `${tool.name} is switched on for ${names(found, agents)}.`,
            )
          }
        />
      ))}
      {adding ? (
        <Adding
          found={found}
          busy={busy}
          onCancel={close}
          onAdd={async (body) => {
            const said = `${body.name} is added. All of its tools are switched off.`;
            if (await work(server.addToolServer(project, body), said)) close();
          }}
        />
      ) : (
        <Button
          tone="accent"
          control="servers.add"
          autoFocus={back}
          onClick={() => {
            setAdding(true);
          }}
        >
          Add a tool server
        </Button>
      )}
      <Notice key={note?.role} role={note?.role ?? "status"} className="may-note">
        {note?.words ?? "A change holds at once, also for work that is under way."}
      </Notice>
    </>
  );
}

const names = (found: Found, agents: string[]) =>
  found.workers
    .filter((w) => agents.includes(w.id))
    .map((w) => w.name)
    .join(", ");

function Adding(p: {
  found: Found;
  busy: boolean;
  onCancel: () => void;
  onAdd: (body: Parameters<ServerClient["addToolServer"]>[1]) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [signIn, setSignIn] = useState("");
  const [inward, setInward] = useState(false);
  const send = (e: SyntheticEvent) => {
    e.preventDefault();
    if (p.busy) return;
    void p.onAdd({
      name: name.trim(),
      address: address.trim(),
      sign_in: signIn.trim() === "" ? null : signIn.trim(),
      inward,
    });
  };
  return (
    <section className="settings-card" aria-label="Add a tool server">
      <h2>Add a tool server</h2>
      <form className="server-form" onSubmit={send}>
        <FormRow label="Name">
          <TextInput
            autoFocus
            required
            maxLength={40}
            value={name}
            onChange={(e) => {
              setName(e.currentTarget.value);
            }}
          />
        </FormRow>
        <FormRow label="Address">
          <TextInput
            required
            maxLength={500}
            inputMode="url"
            placeholder="https://"
            value={address}
            onChange={(e) => {
              setAddress(e.currentTarget.value);
            }}
          />
        </FormRow>
        {p.found.keeps_sign_ins ? (
          <FormRow label="Sign-in (a token, if the server asks for one)">
            <TextInput
              type="password"
              autoComplete="off"
              maxLength={4000}
              value={signIn}
              onChange={(e) => {
                setSignIn(e.currentTarget.value);
              }}
            />
          </FormRow>
        ) : (
          <p>
            This server has no safe place for a sign-in, so only a tool server without one can be
            added.
          </p>
        )}
        {p.found.may_be_inward && (
          <Checkbox checked={inward} onChange={setInward}>
            {name.trim() === "" ? "This server" : `“${name.trim()}”`} runs on this computer or in my
            own network, and I allow it to be reached there.
          </Checkbox>
        )}
        <p className="ai-quiet">
          The address is asked for its tools now. The sign-in is sealed and never shown again.
        </p>
        <div className="actions">
          <Button type="submit" tone="accent" ready={!p.busy}>
            {p.busy ? "Asking the server" : "Add"}
          </Button>
          <Button ready={!p.busy} onClick={p.onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </section>
  );
}

function OneServer(p: {
  s: ToolServer;
  found: Found;
  busy: boolean;
  onLook: () => Promise<boolean>;
  onRemove: () => Promise<boolean>;
  onAllow: (tool: ServerTool, fields: string[], agents: string[]) => Promise<boolean>;
}) {
  const { s, busy } = p;
  const [asking, setAsking] = useState(false);
  const [asked, setAsked] = useState(false);
  const [open, setOpen] = useState<string[]>([]);
  return (
    <section className="settings-card server-card" aria-label={s.name} data-tool-server={s.id}>
      <h2>{s.name}</h2>
      <p>
        <span className="server-address">{s.address}</span>
        <br />
        <span className="ai-quiet">
          {s.sign_in ? "Its sign-in is kept, sealed." : "It has no sign-in."}
          {s.inward && " You allowed it to be on this computer or in your network."} Asked for its
          tools {when(s.looked_at)}.
        </span>
      </p>
      <div className="server-tools">
        {s.tools.length === 0 && <p>It has no tool that can be used here.</p>}
        {s.tools.map((t) => (
          <Fold
            key={t.name}
            title={t.name}
            note={
              t.changed
                ? "Changed: look at it again"
                : t.agents.length === 0
                  ? "Off"
                  : `On for ${names(p.found, t.agents)}`
            }
            open={open.includes(t.name)}
            onToggle={() => {
              setOpen(open.includes(t.name) ? open.filter((x) => x !== t.name) : [...open, t.name]);
            }}
          >
            {/* Another tool under the same name begins anew: nothing ticked for the old one stays. */}
            <OneTool
              key={t.fingerprint}
              t={t}
              server={s.name}
              workers={p.found.workers}
              busy={busy}
              onAllow={p.onAllow}
            />
          </Fold>
        ))}
        {s.left_out.length > 0 && (
          <p className="ai-quiet">
            Left out: {s.left_out.map((x) => `${x.name} (${x.why})`).join(", ")}.
          </p>
        )}
      </div>
      {asking ? (
        <Question label={`Remove ${s.name}`}>
          <p>
            Remove {s.name}? Its tools stop at once, and its sign-in and what you allowed are
            forgotten. The log of what was asked stays.
          </p>
          <div className="actions">
            <Button tone="accent" ready={!busy} onClick={() => void p.onRemove()}>
              Remove
            </Button>
            <Button
              autoFocus
              onClick={() => {
                setAsking(false);
              }}
            >
              Keep it
            </Button>
          </div>
        </Question>
      ) : (
        <div className="actions">
          <Button label={`Ask ${s.name} again`} ready={!busy} onClick={() => void p.onLook()}>
            Ask for its tools again
          </Button>
          <Button
            label={`Remove ${s.name}`}
            autoFocus={asked}
            onClick={() => {
              setAsked(true);
              setAsking(true);
            }}
          >
            Remove
          </Button>
        </div>
      )}
    </section>
  );
}

const KIND: Record<string, string> = {
  string: "text",
  number: "a number",
  integer: "a whole number",
  boolean: "yes or no",
  array: "a list",
  object: "several values",
};
const kinds = (all: string[]) => all.map((k) => KIND[k] ?? k).join(" or ");

/** What a field takes, in words. */
function takes(f: ServerField): string {
  if (f.choices.length > 0)
    return `one of: ${f.choices.map((c) => (c === null ? "nothing" : String(c))).join(", ")}`;
  if (f.anything) return "anything: you cannot see beforehand what will stand in it";
  return f.of.length > 0 ? `a list of ${kinds(f.of)}` : kinds(f.kinds);
}

function OneTool(p: {
  t: ServerTool;
  server: string;
  workers: Found["workers"];
  busy: boolean;
  onAllow: (tool: ServerTool, fields: string[], agents: string[]) => Promise<boolean>;
}) {
  const { t } = p;
  const [fields, setFields] = useState(t.allowed);
  const [agents, setAgents] = useState(t.agents);
  // What another window allowed meanwhile is shown, in place of what was ticked here.
  const now = JSON.stringify([t.allowed, t.agents]);
  const [saw, setSaw] = useState(now);
  if (saw !== now) {
    setSaw(now);
    setFields(t.allowed);
    setAgents(t.agents);
  }
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const missing = t.fields.filter((f) => f.needed && !f.heading && !fields.includes(f.path));
  const flip = (all: string[], one: string, on: boolean) =>
    on ? [...all, one] : all.filter((x) => x !== one);
  const why =
    agents.length > 0 && missing.length > 0
      ? `It cannot work without: ${missing.map((f) => f.path).join(", ")}.`
      : null;
  const unchanged = same(fields, t.allowed) && same(agents, t.agents);
  return (
    <div className="server-tool" data-server-tool={t.name}>
      {t.changed && (
        <Notice>
          {p.server} changed this tool, so it was switched off. Look at it as if it were new.
        </Notice>
      )}
      <h3>What it says of itself</h3>
      <p className="server-said">{t.description === "" ? "Nothing." : t.description}</p>
      <h3>What it may be sent</h3>
      {t.fields.length === 0 && <p>It takes nothing.</p>}
      <ul className="server-fields">
        {t.fields.map((f) => {
          const said = (
            <span>
              <strong>{f.path}</strong>
              {f.needed && " (it cannot work without this)"}
              <span className="ai-quiet">
                {f.heading ? "The fields below stand in this." : `Takes ${takes(f)}.`}
                {f.description !== "" && ` It says: ${f.description}`}
              </span>
            </span>
          );
          return (
            <li key={f.path} style={{ "--deep": f.path.split(".").length - 1 } as CSSProperties}>
              {f.heading ? (
                said
              ) : (
                <Checkbox
                  checked={fields.includes(f.path)}
                  onChange={(on) => {
                    setFields(flip(fields, f.path, on));
                  }}
                >
                  {said}
                </Checkbox>
              )}
            </li>
          );
        })}
      </ul>
      <h3>Which agents may use it</h3>
      <div className="server-agents">
        {p.workers.map((w) => (
          <Checkbox
            key={w.id}
            checked={agents.includes(w.id)}
            onChange={(on) => {
              setAgents(flip(agents, w.id, on));
            }}
          >
            {w.name}
            {!w.enabled && " (off)"}
          </Checkbox>
        ))}
      </div>
      <p className="ai-quiet">
        An agent writes into the ticked fields what it knows of this project, and nothing else is
        sent. Each call is in the log of the agent, with what was sent.
      </p>
      {why !== null && <p>{why}</p>}
      <Button
        tone="accent"
        label={`Save ${t.name}`}
        ready={!p.busy && why === null && (t.changed || !unchanged)}
        onClick={() => void p.onAllow(t, fields, agents)}
      >
        Save
      </Button>
    </div>
  );
}
