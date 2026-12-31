/**
 * B0.20 module D (R4, R5, R6, R9): the bye-law that governs the project. Nobody attaches a
 * sheet: the site's pin gives the state, the nearest authority is proposed and the person
 * confirms it, and the building's use gives the sheet. A newer version is offered with what it
 * would change, and nothing changes until the person approves it.
 */
import { Checkbox, FormRow, Notice, Select, TextInput } from "../design/parts.js";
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
import { buildingUse, byCategory, editionAfter, keyLabel } from "./view.js";
import { useInUnits } from "../state/units.js";

const say = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

const DROPS = "server.library.drops_confirmations";

/** What the server says governs, asked again once each change of this page is saved there, so the
 * answer is never of an older pin or an older version of the project. `busy` until then. */
function useGoverning(): {
  found: Found | null;
  fault: string | null;
  busy: boolean;
  again: () => void;
} {
  const server = useRulesServer();
  const revision = useSnapshot()?.revision;
  const saved = useShell((s) => s.link.unsent === 0);
  const [found, setFound] = useState<Found | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  const [of, setOf] = useState<number | null>(null);
  const [asks, setAsks] = useState(0);
  useEffect(() => {
    if (server === null || revision === undefined || !saved) return;
    let live = true;
    server.governing().then(
      (answer) => {
        if (!live) return;
        setFound(answer);
        setFault(null);
        setOf(revision);
      },
      (e: unknown) => {
        if (live) setFault(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [server, revision, saved, asks]);
  const again = useCallback(() => {
    setFault(null);
    setAsks((n) => n + 1);
  }, []);
  return { found, fault, busy: !saved || of !== revision, again };
}

const OTHER = "other";

/** The person's choice: the state near an edge, the authority, and the building's use. */
function Choice({ found, busy, done }: { found: Found; busy: boolean; done: () => void }) {
  const server = useRulesServer();
  const [there, setThere] = useState<string | null>(null);
  const [authority, setAuthority] = useState<string | null>(null);
  const now = found.governing;
  const [use, setUse] = useState(now?.use ?? "");
  const [replace, setReplace] = useState(false);
  const [drops, setDrops] = useState<string | null>(null);
  const mustSay = found.states.some((s) => s.ask) || found.states.length > 1;
  const state = mustSay ? found.states.find((s) => s.name === there) : found.states[0];
  // The authority in force stays chosen, by any of its names; one the list does not hold stays
  // as the person named it. Only a project with none is offered the nearest.
  const current = now?.authority.toLowerCase();
  const known = state?.authorities.find((a) =>
    [a.name, ...a.aliases].some((n) => n.toLowerCase() === current),
  );
  const first = now === null ? state?.authorities[0] : known;
  const chosen = authority ?? first?.name ?? OTHER;
  const [named, setNamed] = useState(now?.authority ?? "");
  const one = state?.authorities.find((a) => a.name === chosen);
  const mayReplace = found.own && use === now?.use;
  const replacing = mayReplace && replace;
  const apply = (drop: boolean) => {
    if (server === null || state === undefined) return;
    const choice: GoverningChoice = {
      authority: one?.name ?? named,
      use,
      state: state.name,
      unlisted: one === undefined,
      sequence: found.sequence,
      drop_confirmed: drop,
      replace_own: replacing,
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
          <FormRow label="Authority">
            {" "}
            <Select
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
            </Select>
          </FormRow>
          {one === undefined ? (
            <FormRow label="Name of the development authority">
              {" "}
              <TextInput
                value={named}
                onChange={(e) => {
                  setNamed(e.target.value);
                }}
              />
            </FormRow>
          ) : (
            one.kind === "development" &&
            now === null && (
              <p className="panel-note">
                Proposed from the site&apos;s pin. Check that it is yours.
              </p>
            )
          )}
          {one !== undefined && one.kind !== "development" ? (
            <Notice data-no-rules>
              No bye-laws are held yet for {one.name}.{" "}
              {one.kind === "industrial"
                ? `It follows ${state.other_regulations}, not the state's bye-laws.`
                : "It works under an Act of its own, and whether the state's bye-laws bind it is not settled."}
            </Notice>
          ) : (
            <>
              <FormRow label="Building use">
                {" "}
                <Select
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
                </Select>
              </FormRow>
              {mayReplace && (
                <Checkbox
                  checked={replace}
                  onChange={(on) => {
                    setReplace(on);
                    setDrops(null);
                  }}
                >
                  Use the state&apos;s own bye-law in place of your sheet
                </Checkbox>
              )}
              {drops !== null && (
                <Notice tone="warn" role="alert">
                  {drops}
                </Notice>
              )}
              <div className="actions">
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
  const shown = useInUnits();
  return (
    <div className="rules-preview" role="region" aria-label="What the update changes">
      {changes.length === 0 ? (
        <p className="panel-note">The update changes no value.</p>
      ) : (
        <ul>
          {changes.map((c) => (
            <li key={c.key} data-change={c.key}>
              {keyLabel(c.key)}
              {c.also !== undefined && `. Also changed: ${c.also.join(", ")}`}
              {c.loses_confirmation && " (your confirmation is lost)"}
              <ul>
                {c.lines.map((l, i) => (
                  // Two lines may read the same.
                  <li key={i}>
                    {shown(l.applies_to ?? "Always")}: {l.before ?? "none"} to {l.after ?? "none"}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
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

/** A newer version of the sheet in force, and how it is approved. `of` is the state of the project
 * and the two versions it was read for. */
interface Newer {
  of: string;
  version: string;
  /** What the version in force has wrong. */
  corrects: string[];
  changes: () => Promise<SheetChange[]>;
  approve: () => Promise<void>;
}

function InForce({
  rules,
  found,
  own,
  busy,
  again,
  change,
}: {
  rules: Rules;
  found: Found | null;
  /** The answer in `found` is not of the project as it now is. */
  busy: boolean;
  again: () => void;
  own: LibrarySheet[] | null;
  change: (() => void) | null;
}) {
  const server = useRulesServer();
  const tools = useModelTools();
  const revision = useSnapshot()?.revision ?? "";
  // What the person is shown, kept whole: approving it sends that version and no other (R9).
  const [preview, setPreview] = useState<{ newer: Newer; changes: SheetChange[] } | null>(null);
  const attached = rules.attached;
  if (attached == null) return null;
  const h = attached.sheet.header;
  const authority = attached.authority ?? h.authority;
  const newer = ((): Newer | null => {
    if (server === null || tools === null) return null;
    const update = !busy && found?.governing?.version === h.version ? found.update : null;
    const of = (version: string) => [revision, h.id, h.version, version].join(" ");
    if (update != null) {
      const state = found?.states[0]?.name;
      return {
        of: of(update.version),
        version: update.version,
        corrects: update.corrects,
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
      of: of(last.sheet_version),
      version: last.sheet_version,
      corrects: [],
      changes: async () =>
        tools.query<SheetChange[]>("rules.update_preview", {
          sheet: await server.version(entry.id, last.version),
        }),
      approve: () => server.attach(entry.id, last.version, true),
    };
  })();
  // A change of the project or of the newest version since then: it is read again first.
  const stale = preview !== null && preview.newer.of !== newer?.of;
  return (
    <section className="rules-section" aria-label="Bye-law in force">
      <p className="rules-sheet" data-sheet={h.id}>
        <strong>{h.instrument}</strong>
        {editionAfter(h)}. {authority}. {buildingUse(h.use_type)}. Version {h.version}.
      </p>
      {newer !== null && newer.corrects.length > 0 && (
        <Notice tone="warn" data-corrects={newer.version}>
          <p>
            Version {newer.version} corrects version {h.version}. This project keeps version{" "}
            {h.version} until you apply the update.
          </p>
          <ul>
            {newer.corrects.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </Notice>
      )}
      {stale && !busy && (
        <Notice>
          The project or the bye-law has changed since you saw the update. See it again.
        </Notice>
      )}
      {preview !== null && !stale ? (
        <Changes
          changes={preview.changes}
          approve={() => {
            preview.newer.approve().then(
              () => {
                setPreview(null);
              },
              (e: unknown) => {
                // Such as a version newer than the one shown: nothing was changed.
                setPreview(null);
                say(e);
                again();
              },
            );
          }}
          keep={() => {
            setPreview(null);
          }}
        />
      ) : (
        <div className="actions">
          {newer !== null && (
            <Button
              onClick={() => {
                newer.changes().then((changes) => {
                  setPreview({ newer, changes });
                }, say);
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
  const { found, fault, busy, again } = useGoverning();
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
      {said !== null && <Notice>{said}</Notice>}
      {(fault ?? found?.problem ?? ownFault) != null && (
        <div className="actions">
          <Button
            onClick={() => {
              again();
              refresh();
            }}
          >
            Try again
          </Button>
        </div>
      )}
      {!governed && found === null && said === null && (
        <p className="panel-note">Reading the bye-laws of this place…</p>
      )}
      {governed && (
        <InForce
          rules={rules}
          found={found}
          own={own}
          busy={busy}
          again={again}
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
            <Choice
              // Chosen afresh for another bye-law, authority or place.
              key={[
                found.governing?.sheet,
                found.governing?.authority,
                ...found.states.map((s) => s.name),
              ].join("|")}
              found={found}
              busy={busy}
              done={done}
            />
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
            <div className="actions">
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
