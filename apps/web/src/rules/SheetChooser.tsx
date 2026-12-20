/**
 * B0.6 module J (R9, R23): which sheet the project uses. With none attached: the account's
 * library, a sheet added from a file, and research. With one attached: what it is, its update
 * when the library holds a newer version (with what would change shown first), and detaching.
 * Attaching and updating go through the server's route; detaching is a command.
 */
import { useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import type { Note, Rules, ValueChange } from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";
import { ServerError, type LibrarySheet } from "../state/server.js";
import { shellStore } from "../shell/useShell.js";
import { useUnits } from "../state/units.js";
import { Research } from "./Research.js";
import { useRulesServer } from "./rulesContext.js";
import { showAmount } from "./shown.js";
import { useRules } from "./store.js";
import { keyLabel } from "./view.js";

const say = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

/** Sheets marked test-only stand for no authority and are never shown, except in the test
 * build (specification 8.1). */
const shownSheet = (s: LibrarySheet) => !s.test_only || import.meta.env.MODE === "testbuild";

function useLibrary(): [LibrarySheet[] | null, string | null, () => void] {
  const server = useRulesServer();
  const [sheets, setSheets] = useState<LibrarySheet[] | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (server === null) return;
    let live = true;
    server.sheets().then(
      (all) => {
        if (!live) return;
        setSheets(all.filter(shownSheet));
        setFault(null);
      },
      (e: unknown) => {
        if (live) setFault(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [server, n]);
  return [
    sheets,
    fault,
    () => {
      setN((x) => x + 1);
    },
  ];
}

const latest = (s: LibrarySheet) => s.versions[s.versions.length - 1];

/** The core's refusal of a state-wide sheet attached without the project's authority. */
const AUTHORITY_NEEDED = "core.model.rules_authority_needed";

function Library({ sheets, refresh }: { sheets: LibrarySheet[]; refresh: () => void }) {
  const server = useRulesServer();
  // The library entry whose attach the core refused for want of an authority, and the name typed.
  const [asking, setAsking] = useState<string | null>(null);
  const [authority, setAuthority] = useState("");
  const attach = (s: LibrarySheet, version: number, named?: string) => {
    server?.attach(s.id, version, false, named).then(
      () => {
        setAsking(null);
        // Said, so a refusal shown before (the authority asked for) does not stay.
        shellStore
          .getState()
          .setStatus(
            named === undefined
              ? `Attached ${s.sheet}.`
              : `Attached ${s.sheet} for ${named.trim()}.`,
          );
      },
      (e: unknown) => {
        if (e instanceof ServerError && e.module === AUTHORITY_NEEDED) {
          // A name typed for another sheet is not carried over (closing review of B0.6).
          if (asking !== s.id) setAuthority("");
          setAsking(s.id);
        }
        say(e);
      },
    );
  };
  const add = (file: File) => {
    file
      .text()
      .then((text) => server?.store(JSON.parse(text) as unknown))
      .then(refresh, (e: unknown) => {
        say(
          e instanceof SyntaxError
            ? new Error("That file is not a rule sheet: it is not JSON.")
            : e,
        );
      });
  };
  return (
    <section className="rules-section" aria-label="Rule sheet library">
      <p className="panel-note">No rule sheet is attached. Attach one from your library.</p>
      {sheets.length === 0 && <p className="panel-note">Your library has no sheets yet.</p>}
      <ul className="rules-library">
        {sheets.map((s) => {
          const v = latest(s);
          if (v === undefined) return null;
          return (
            <li key={s.id} data-sheet={s.sheet}>
              <span>
                {s.authority}, {s.use_type.replace(/-/g, " ")}, version {v.sheet_version}
              </span>
              <Button
                tone="accent"
                label={`Attach ${s.sheet}`}
                onClick={() => {
                  attach(s, v.version);
                }}
              >
                Attach
              </Button>
              {asking === s.id && (
                <div className="rules-authority">
                  <label className="rules-field">
                    The project&apos;s development authority
                    <input
                      value={authority}
                      onChange={(e) => {
                        setAuthority(e.target.value);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") attach(s, v.version, authority);
                      }}
                    />
                  </label>
                  <Button
                    tone="accent"
                    onClick={() => {
                      attach(s, v.version, authority);
                    }}
                  >
                    Attach for this authority
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <label className="rules-file">
        Add a sheet from a file
        <input
          type="file"
          accept="application/json,.json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file !== undefined) add(file);
            e.target.value = "";
          }}
        />
      </label>
      <Research refresh={refresh} />
    </section>
  );
}

function Attached({ rules, sheets }: { rules: Rules; sheets: LibrarySheet[] | null }) {
  const server = useRulesServer();
  const tools = useModelTools();
  const units = useUnits();
  const [preview, setPreview] = useState<{
    changes: ValueChange[];
    id: string;
    version: number;
  } | null>(null);
  const attached = rules.attached;
  if (attached == null) return null;
  const h = attached.sheet.header;
  const unitOf = (key: string) => attached.sheet.values.find((v) => v.key === key)?.unit ?? "";
  const entry = sheets?.find((s) => s.sheet === h.id);
  const newer = entry === undefined ? undefined : latest(entry);
  const canUpdate = newer !== undefined && newer.sheet_version !== h.version;
  const showUpdate = () => {
    if (server === null || tools === null || entry === undefined || newer === undefined) return;
    server
      .version(entry.id, newer.version)
      .then((sheet) => tools.query<ValueChange[]>("rules.update_preview", { sheet }))
      .then((changes) => {
        setPreview({ changes, id: entry.id, version: newer.version });
      }, say);
  };
  return (
    <section className="rules-section" aria-label="Attached sheet">
      <p className="rules-sheet" data-sheet={h.id}>
        <strong>{h.instrument}</strong>, {h.edition}. {attached.authority ?? h.authority}. Version{" "}
        {h.version}.
      </p>
      {preview === null ? (
        <div className="rules-actions">
          {canUpdate && (
            <Button onClick={showUpdate}>See the update to version {newer.sheet_version}</Button>
          )}
          <Button
            tone="quiet"
            onClick={() => {
              tools?.apply({ name: "rules.detach", version: 1, args: {} }).catch(say);
            }}
          >
            Detach the sheet
          </Button>
        </div>
      ) : (
        <div className="rules-preview" aria-label="What the update changes">
          {preview.changes.length === 0 ? (
            <p className="panel-note">The update changes no value.</p>
          ) : (
            <ul>
              {preview.changes.map((c) => (
                <li key={c.key} data-change={c.key}>
                  {keyLabel(c.key)}:{" "}
                  {c.before == null ? "none" : showAmount(c.before, unitOf(c.key), units)} to{" "}
                  {c.after == null ? "none" : showAmount(c.after, unitOf(c.key), units)}
                  {c.loses_confirmation && " (your confirmation is lost)"}
                </li>
              ))}
            </ul>
          )}
          <div className="rules-actions">
            <Button
              tone="accent"
              onClick={() => {
                server?.attach(preview.id, preview.version, true).then(() => {
                  setPreview(null);
                }, say);
              }}
            >
              Apply the update
            </Button>
            <Button
              tone="quiet"
              onClick={() => {
                setPreview(null);
              }}
            >
              Keep this version
            </Button>
          </div>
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

/** A list of the sheet's own notes, each with its clause (D-147 item 5); none, nothing shown. */
function Notes({ label, intro, notes }: { label: string; intro: string; notes: Note[] }) {
  if (notes.length === 0) return null;
  return (
    <section className="rules-notes" aria-label={label}>
      <h4>{label}</h4>
      <p className="panel-note">{intro}</p>
      <ul>
        {notes.map((n, i) => (
          // The sheet's own order; two notes may read the same.
          <li key={i}>
            <strong>{n.clause}</strong> {n.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SheetChooser() {
  const rules = useRules((s) => s.rules);
  const [sheets, fault, refresh] = useLibrary();
  return (
    <>
      {fault !== null && (
        <p role="status" className="panel-note">
          {fault}
        </p>
      )}
      {rules.attached == null ? (
        sheets !== null && <Library sheets={sheets} refresh={refresh} />
      ) : (
        <Attached rules={rules} sheets={sheets} />
      )}
    </>
  );
}
