/**
 * B0.20 module D (R4, R5, R6, R9): the bye-law that governs the project. Nobody attaches a
 * sheet: the site's pin gives the state, the nearest authority is proposed and the person
 * confirms it, and the building's use gives the sheet. A newer version is offered with what it
 * would change, and nothing changes until the person approves it.
 */
import { useCallback, useEffect, useState } from "react";
import { Button, SegmentedControl } from "../design/controls.js";
import type { Rules, SheetChange } from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import {
  ServerError,
  type Governing as Found,
  type GoverningChoice,
  type LibrarySheet,
} from "../state/server.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { openByeLaws } from "./byeLawsPage.js";
import { Notes } from "./Notes.js";
import { latest, OwnSheets, useOwnSheets } from "./OwnSheets.js";
import { useRulesServer } from "./rulesContext.js";
import { useRules } from "./store.js";
import { buildingUse, byCategory, keyLabel } from "./view.js";

const say = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

const DROPS = "server.library.drops_confirmations";

/** What the server says governs, asked again once each change of this page is saved there, so the
 * answer is never of an older pin or an older version of the project. `busy` until then. */
function useGoverning(): { found: Found | null; fault: string | null; busy: boolean } {
  const server = useRulesServer();
  const hash = useSnapshot()?.hash;
  const saved = useShell((s) => s.link.unsent === 0);
  const [found, setFound] = useState<Found | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  const [of, setOf] = useState<string | null>(null);
  useEffect(() => {
    if (server === null || hash === undefined || !saved) return;
    let live = true;
    server.governing().then(
      (answer) => {
        if (!live) return;
        setFound(answer);
        setFault(null);
        setOf(hash);
      },
      (e: unknown) => {
        if (live) setFault(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [server, hash, saved]);
  return { found, fault, busy: !saved || of !== hash };
}

const OTHER = "other";

/** The person's choice: the state near an edge, the authority, and the building's use. */
function Choice({ found, busy, done }: { found: Found; busy: boolean; done: () => void }) {
  const server = useRulesServer();
  const [there, setThere] = useState<string | null>(null);
  const [authority, setAuthority] = useState<string | null>(null);
  const [named, setNamed] = useState("");
  const [use, setUse] = useState(found.governing?.use ?? "");
  const [drops, setDrops] = useState<string | null>(null);
  const mustSay = found.states.some((s) => s.ask) || found.states.length > 1;
  const state = mustSay ? found.states.find((s) => s.name === there) : found.states[0];
  const known = state?.authorities.find((a) => a.name === found.governing?.authority);
  const chosen = authority ?? (known ?? state?.authorities[0])?.name ?? OTHER;
  const one = state?.authorities.find((a) => a.name === chosen);
  const apply = (drop: boolean) => {
    if (server === null || state === undefined) return;
    const choice: GoverningChoice = {
      authority: one?.name ?? named,
      use,
      state: state.name,
      unlisted: one === undefined,
      sequence: found.sequence,
      drop_confirmed: drop,
    };
    server.govern(choice).then(done, (e: unknown) => {
      if (e instanceof ServerError && e.code === DROPS) setDrops(e.message);
      else say(e);
    });
  };
  return (
    <section className="rules-section" aria-label="Choose the bye-law" aria-busy={busy}>
      {mustSay && (
        <SegmentedControl
          label="Which state is the site in?"
          value={there ?? ""}
          segments={[
            ...found.states.map((s) => ({ value: s.name, label: s.name })),
            { value: OTHER, label: "Another state" },
          ]}
          onChange={setThere}
        />
      )}
      {mustSay && there === null && (
        <p className="panel-note">
          The site is near a state&apos;s edge. Say which state it is in.
        </p>
      )}
      {there === OTHER && <p className="panel-note">No bye-laws are held yet for another state.</p>}
      {state !== undefined && (
        <>
          <label className="rules-field">
            Authority
            <select
              value={chosen}
              onChange={(e) => {
                setAuthority(e.target.value);
              }}
            >
              {state.authorities.map((a, i) => (
                <option key={a.name} value={a.name}>
                  {i === 0 && a.distance !== null ? `${a.name} (nearest)` : a.name}
                </option>
              ))}
              <option value={OTHER}>Another development authority</option>
            </select>
          </label>
          {one === undefined ? (
            <label className="rules-field">
              Name of the development authority
              <input
                value={named}
                onChange={(e) => {
                  setNamed(e.target.value);
                }}
              />
            </label>
          ) : (
            one.kind === "development" &&
            found.governing === null && (
              <p className="panel-note">
                Proposed from the site&apos;s pin. Check that it is yours.
              </p>
            )
          )}
          {one !== undefined && one.kind !== "development" ? (
            <p className="panel-note" role="status" data-no-rules>
              No bye-laws are held yet for {one.name}.{" "}
              {one.kind === "industrial"
                ? `It follows ${state.other_regulations}, not the state's bye-laws.`
                : "It works under an Act of its own, and whether the state's bye-laws bind it is not settled."}
            </p>
          ) : (
            <>
              <label className="rules-field">
                Building use
                <select
                  value={use}
                  onChange={(e) => {
                    setUse(e.target.value);
                    setDrops(null);
                  }}
                >
                  <option value="">Choose the building use</option>
                  {byCategory(state.uses).map(([category, uses]) => (
                    <optgroup key={category} label={category}>
                      {uses.map((u) => (
                        <option key={u.use} value={u.use}>
                          {buildingUse(u.use)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              {drops !== null && (
                <p className="rules-warning" role="alert">
                  {drops}
                </p>
              )}
              <div className="rules-actions">
                <Button
                  tone="accent"
                  onClick={() => {
                    if (busy) say("Your last change is being saved. Try again in a moment.");
                    else if (use === "") say("Choose the building use first.");
                    else if (one === undefined && named.trim() === "")
                      say("Type the name of the development authority first.");
                    else apply(drops !== null);
                  }}
                >
                  {drops === null ? "Apply these bye-laws" : "Drop them and apply"}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

function Changes({
  changes,
  approve,
  keep,
}: {
  changes: SheetChange[];
  approve: () => void;
  keep: () => void;
}) {
  return (
    <div className="rules-preview" role="region" aria-label="What the update changes">
      {changes.length === 0 ? (
        <p className="panel-note">The update changes no value.</p>
      ) : (
        <ul>
          {changes.map((c) => (
            <li key={c.key} data-change={c.key}>
              {keyLabel(c.key)}
              {c.lines.length === 0 && ": the same figures, another status or clause"}
              {c.loses_confirmation && " (your confirmation is lost)"}
              <ul>
                {c.lines.map((l, i) => (
                  // Two lines may read the same.
                  <li key={i}>
                    {l.applies_to ?? "Always"}: {l.before ?? "none"} to {l.after ?? "none"}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <div className="rules-actions">
        <Button tone="accent" onClick={approve}>
          Apply the update
        </Button>
        <Button tone="quiet" onClick={keep}>
          Keep this version
        </Button>
      </div>
    </div>
  );
}

/** A newer version of the sheet in force, and how it is approved. */
interface Newer {
  version: string;
  changes: () => Promise<SheetChange[]>;
  approve: () => Promise<void>;
}

function InForce({
  rules,
  found,
  own,
  change,
}: {
  rules: Rules;
  found: Found | null;
  own: LibrarySheet[] | null;
  change: (() => void) | null;
}) {
  const server = useRulesServer();
  const tools = useModelTools();
  const [preview, setPreview] = useState<SheetChange[] | null>(null);
  const attached = rules.attached;
  if (attached == null) return null;
  const h = attached.sheet.header;
  const authority = attached.authority ?? h.authority;
  const newer = ((): Newer | null => {
    if (server === null || tools === null) return null;
    const update = found?.governing?.version === h.version ? found.update : null;
    if (update != null) {
      const state = found?.states[0]?.name;
      return {
        version: update.version,
        changes: () => Promise.resolve(update.changes),
        approve: () =>
          server.govern({
            authority,
            use: h.use_type,
            version: update.version,
            ...(found === null ? {} : { sequence: found.sequence }),
            ...(state === undefined ? {} : { state }),
          }),
      };
    }
    // A sheet of the account's own, outside the database.
    const entry = own?.find((s) => s.sheet === h.id);
    const last = entry === undefined ? undefined : latest(entry);
    if (entry === undefined || last === undefined || last.sheet_version === h.version) return null;
    return {
      version: last.sheet_version,
      changes: async () =>
        tools.query<SheetChange[]>("rules.update_preview", {
          sheet: await server.version(entry.id, last.version),
        }),
      approve: () => server.attach(entry.id, last.version, true),
    };
  })();
  return (
    <section className="rules-section" aria-label="Bye-law in force">
      <p className="rules-sheet" data-sheet={h.id}>
        <strong>{h.instrument}</strong>, {h.edition}. {authority}. {buildingUse(h.use_type)}.
        Version {h.version}.
      </p>
      {newer !== null && preview !== null ? (
        <Changes
          changes={preview}
          approve={() => {
            newer.approve().then(() => {
              setPreview(null);
            }, say);
          }}
          keep={() => {
            setPreview(null);
          }}
        />
      ) : (
        <div className="rules-actions">
          {newer !== null && (
            <Button
              onClick={() => {
                newer.changes().then(setPreview, say);
              }}
            >
              See the update to version {newer.version}
            </Button>
          )}
          {change !== null && (
            <Button tone="quiet" onClick={change}>
              Change authority or use
            </Button>
          )}
          <Button tone="quiet" onClick={openByeLaws}>
            Open the bye-law database
          </Button>
        </div>
      )}
      <Notes
        label="Not checked by this sheet"
        intro="Parts of the bye-law this sheet does not express. Check them yourself."
        notes={h.not_expressed ?? []}
      />
      <Notes
        label="Where the bye-law disagrees with itself"
        intro="Places where the bye-law is inconsistent, and the reading this sheet follows."
        notes={h.instrument_notes ?? []}
      />
    </section>
  );
}

export function Governing() {
  const rules = useRules((s) => s.rules);
  const { found, fault, busy } = useGoverning();
  const [own, ownFault, refresh] = useOwnSheets();
  const [changing, setChanging] = useState(false);
  const done = useCallback(() => {
    setChanging(false);
  }, []);
  const governed = rules.attached != null;
  const held = found !== null && found.states.length > 0;
  const said = fault ?? found?.problem?.message ?? ownFault;
  return (
    <>
      {said !== null && (
        <p role="status" className="panel-note">
          {said}
        </p>
      )}
      {governed && (
        <InForce
          rules={rules}
          found={found}
          own={own}
          change={
            changing
              ? null
              : () => {
                  setChanging(true);
                }
          }
        />
      )}
      {(!governed || changing) && found !== null && (
        <>
          {!governed && !held && found.problem === null && (
            <p className="panel-note" data-place={found.pin ? "unknown" : "unset"}>
              {found.pin
                ? "The site's place is not in the bye-law database."
                : "Set the site's pin first: the bye-law follows from the place."}
            </p>
          )}
          {held && (
            <Choice key={found.governing?.sheet ?? ""} found={found} busy={busy} done={done} />
          )}
          {own !== null && (
            <details className="rules-own" open={!held}>
              <summary>Use a sheet of your own</summary>
              <OwnSheets
                sheets={own}
                refresh={refresh}
                done={done}
                confirmed={found.governing?.confirmed.length ?? 0}
              />
            </details>
          )}
          {changing && (
            <div className="rules-actions">
              <Button tone="quiet" onClick={done}>
                Keep the bye-law in force
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
