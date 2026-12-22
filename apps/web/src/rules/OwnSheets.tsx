/**
 * B0.20 module D: the way for a place the bye-law database does not hold: a sheet of the
 * account's own library, added from a file or found by research. The shipped sheets are not
 * listed here: they follow from the place and the use.
 */
import { useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import { useModelTools } from "../state/modelContext.js";
import { ServerError, type LibrarySheet } from "../state/server.js";
import { CoreRefusal } from "../state/worker/client.js";
import { shellStore } from "../shell/useShell.js";
import { Research } from "./Research.js";
import { useRulesServer } from "./rulesContext.js";
import { useRules } from "./store.js";
import { buildingUse } from "./view.js";

const say = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

/** Sheets marked test-only stand for no authority and are never shown, except in the test
 * build (specification 8.1). */
const shownSheet = (s: LibrarySheet) => !s.test_only || import.meta.env.MODE === "testbuild";

/** The account's own sheets, without versions of the shipped ones; how to read them again. */
export function useOwnSheets(): [LibrarySheet[] | null, string | null, () => void] {
  const server = useRulesServer();
  const [sheets, setSheets] = useState<LibrarySheet[] | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (server === null) return;
    let live = true;
    // A bye-law database that cannot be read does not hide the person's own sheets.
    let missed: string | null = null;
    const states = server.byeLaws().catch((e: unknown) => {
      missed = e instanceof Error ? e.message : String(e);
      return [];
    });
    Promise.all([server.sheets(), states]).then(
      ([all, states]) => {
        if (!live) return;
        const shipped = states.flatMap((s) => s.sheets.filter((x) => x.shipped).map((x) => x.id));
        setSheets(all.filter((s) => shownSheet(s) && !shipped.includes(s.sheet)));
        setFault(missed);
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

export const latest = (s: LibrarySheet) => s.versions[s.versions.length - 1];

/** The core's refusal of a state-wide sheet used without the project's authority. */
const AUTHORITY_NEEDED = "core.model.rules_authority_needed";

export function OwnSheets({
  sheets,
  refresh,
  done,
  confirmed,
}: {
  sheets: LibrarySheet[];
  refresh: () => void;
  done: () => void;
  /** How many values a person confirmed or corrected, which another sheet would drop. */
  confirmed: number;
}) {
  const server = useRulesServer();
  const tools = useModelTools();
  const now = useRules((s) => s.rules.attached);
  // The sheet the core refused for want of an authority, and the name typed.
  const [asking, setAsking] = useState<string | null>(null);
  const [authority, setAuthority] = useState("");
  // The sheet that waits for a yes, because it drops confirmed values.
  const [drops, setDrops] = useState<string | null>(null);
  const use = async (s: LibrarySheet, version: number, named?: string) => {
    if (server === null || tools === null) return;
    if (now != null && confirmed > 0 && drops !== s.id) {
      setDrops(s.id);
      return;
    }
    try {
      if (now == null) await server.attach(s.id, version, false, named);
      else {
        const sheet = await server.version(s.id, version);
        // The project keeps its authority. Without one the sheet's own is taken; a sheet for the
        // whole state names none, and the core then asks for it.
        const own = /^every /i.test(s.authority.trim()) ? "" : s.authority;
        const args = { sheet, authority: named ?? now.authority ?? own };
        await tools.apply({ name: "rules.govern", version: 2, args });
      }
      setAsking(null);
      shellStore.getState().setStatus(`${s.sheet} governs this project now.`);
      done();
    } catch (e) {
      const refused = e instanceof ServerError || e instanceof CoreRefusal;
      if (refused && e.module === AUTHORITY_NEEDED) {
        // A name typed for another sheet is not carried over (closing review of B0.6).
        if (asking !== s.id) setAuthority("");
        setAsking(s.id);
      }
      say(e);
    }
  };
  const add = (file: File) => {
    file
      .text()
      .then((text) => server?.store(JSON.parse(text) as unknown))
      .then(refresh, (e: unknown) => {
        say(
          e instanceof SyntaxError
            ? new Error("That file is not a bye-law sheet: it is not JSON.")
            : e,
        );
      });
  };
  return (
    <section className="rules-section" aria-label="Your own sheets">
      {sheets.length === 0 && <p className="panel-note">You have no sheets of your own yet.</p>}
      <ul className="rules-library">
        {sheets.map((s) => {
          const v = latest(s);
          if (v === undefined) return null;
          return (
            <li key={s.id} data-sheet={s.sheet}>
              <span>
                {s.authority}, {buildingUse(s.use_type).toLowerCase()}, version {v.sheet_version}
              </span>
              <Button
                tone="accent"
                label={drops === s.id ? undefined : `Use ${s.sheet}`}
                onClick={() => {
                  void use(s, v.version);
                }}
              >
                {drops === s.id ? "Drop them and use" : "Use"}
              </Button>
              {drops === s.id && (
                <p className="rules-warning" role="alert">
                  Values confirmed or corrected in this project: {confirmed}. Another sheet has its
                  own values, so these would go.
                </p>
              )}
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
                        if (e.key === "Enter") void use(s, v.version, authority);
                      }}
                    />
                  </label>
                  <Button
                    tone="accent"
                    onClick={() => {
                      void use(s, v.version, authority);
                    }}
                  >
                    Use for this authority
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
