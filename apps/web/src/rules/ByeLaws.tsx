/**
 * B0.20 module D (R2, D-156): the bye-law database, a page of its own at `/bye-laws`, opened
 * from the projects page and the Rules panel. It stays in the background: here a person looks up a state's bye-laws, reads each value with its clause and
 * order, opens the orders themselves, and adds a newer version. Projects are never changed from
 * here: each is offered the newer version, and a person approves it there (R9).
 */
import { FileButton, FormRow, Notice, Select } from "../design/parts.js";
import { useCallback, useEffect, useState } from "react";
import "./rules.css";
import { Brand, Button } from "../design/controls.js";
import {
  ServerError,
  type ByeLawSheet,
  type ByeLawState,
  type OrderNamed,
  type ServerClient,
} from "../state/server.js";
import { openOrder } from "./byeLawsPage.js";
import { Notes } from "./Notes.js";
import { RuleRows } from "./RuleRows.js";
import { buildingUse, byCategory, day, editionAfter } from "./view.js";

const words = (e: unknown) => (e instanceof Error ? e.message : String(e));

const KIND = {
  development: "",
  industrial: "Its own industrial regulations; none held yet",
  special_area: "Under an Act of its own; which bye-laws bind it is not settled",
};

function Sheet({ sheet }: { sheet: ByeLawSheet }) {
  const h = sheet.header;
  const open = sheet.rules.filter((r) => r.status === "unverified").length;
  return (
    <>
      <section className="settings-card" aria-labelledby="h-values">
        <h2 id="h-values">{buildingUse(h.use_type)}</h2>
        <p>
          {h.instrument}
          {editionAfter(h)}. Version {h.version}.
        </p>
        {open > 0 && (
          <p className="rules-unverified-note">
            {open} of {sheet.rules.length} rows are unverified: check each against its source before
            relying on it.
          </p>
        )}
        <RuleRows rules={sheet.rules} values={sheet.values} />
      </section>
      <section className="settings-card" aria-labelledby="h-sources">
        <h2 id="h-sources">Orders and sources</h2>
        <ul className="list">
          {h.sources.map((s) => (
            <li key={s.id}>
              {s.url.startsWith("http") ? (
                <a href={s.url} target="_blank" rel="noreferrer noopener">
                  {s.title}
                </a>
              ) : (
                s.title
              )}
              {s.order != null && <span className="rules-reference">{s.order}</span>}
            </li>
          ))}
        </ul>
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
    </>
  );
}

/** What became of a sheet added from a file, read from the database as it then is. */
function added(was: ByeLawState[] | null, now: ByeLawState[], id: string, version: string): string {
  const held = (states: ByeLawState[] | null) =>
    states?.flatMap((s) => s.sheets).find((s) => s.id === id)?.version;
  const best = held(now);
  if (best === undefined)
    return "The sheet is kept with your own sheets. It is not one of a state held here, so no project is offered it.";
  if (best !== version)
    return `Version ${version} is kept, but version ${best} is newer and stays in use. Nothing changes.`;
  if (held(was) === version) return `Version ${version} is held already. Nothing changes.`;
  return `Version ${version} is in your database. Each project that uses it is offered the update.`;
}

export function ByeLaws({
  server,
  onBack,
  onSignedOut,
}: {
  server: ServerClient;
  onBack: () => void;
  onSignedOut: () => void;
}) {
  const [states, setStates] = useState<ByeLawState[] | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [chosen, setChosen] = useState("");
  const [sheet, setSheet] = useState<ByeLawSheet | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [orders, setOrders] = useState<OrderNamed[]>([]);
  const [tick, setTick] = useState(0);
  const say = useCallback(
    (e: unknown) => {
      if (e instanceof ServerError && e.signedOut) onSignedOut();
      else setSaid(words(e));
    },
    [onSignedOut],
  );
  useEffect(() => {
    let live = true;
    server.byeLaws().then((s) => {
      if (live) setStates(s);
    }, say);
    return () => {
      live = false;
    };
  }, [server, tick, say]);
  useEffect(() => {
    let live = true;
    server.openQuestions().then((q) => {
      if (live) setOrders(q.orders);
    }, say);
    return () => {
      live = false;
    };
  }, [server, say]);
  useEffect(() => {
    if (chosen === "") return;
    let live = true;
    server.byeLaw(chosen).then((s) => {
      if (live) setSheet(s);
    }, say);
    return () => {
      live = false;
    };
  }, [server, chosen, tick, say]);
  const state = states?.find((s) => s.name === name) ?? states?.[0];
  const store = async (file: File) => {
    setSaid(null);
    try {
      const sheet = JSON.parse(await file.text()) as { header?: { id?: string } } | null;
      const kept = await server.storeRuleSheet(sheet);
      const now = await server.byeLaws();
      setSaid(added(states, now, sheet?.header?.id ?? "", kept.sheet_version));
      setTick((n) => n + 1);
    } catch (e) {
      if (e instanceof SyntaxError)
        setSaid(
          "That file is not a bye-law sheet: it cannot be read as one (a sheet is a .json file).",
        );
      else say(e);
    }
  };
  return (
    <div className="settings" data-page="byelaws">
      <nav className="settings-nav" aria-label="Bye-laws">
        <Brand name="Bye-laws" />
        <a
          className="settings-back"
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
        >
          Back
        </a>
      </nav>
      <main className="settings-body">
        <h1 className="settings-title">Bye-laws</h1>
        <p className="settings-lead">
          The bye-laws held, by state. A project finds its own from the site&apos;s place and the
          building&apos;s use.
        </p>
        <section className="settings-card" aria-labelledby="h-database">
          <h2 id="h-database">Database</h2>
          <FormRow label="State">
            {" "}
            <Select
              value={state?.name ?? ""}
              onChange={(e) => {
                setName(e.target.value);
                setChosen("");
                setSheet(null);
              }}
            >
              {(states ?? []).map((s) => (
                <option key={s.name}>{s.name}</option>
              ))}
            </Select>
          </FormRow>
          <FormRow label="Building use">
            {" "}
            <Select
              value={chosen}
              onChange={(e) => {
                setChosen(e.target.value);
                setSheet(null);
                setSaid(null);
              }}
            >
              <option value="">Choose the building use</option>
              {byCategory(state?.sheets ?? []).map(([category, sheets]) => (
                <optgroup key={category} label={category}>
                  {sheets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {buildingUse(s.use)}, version {s.version}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </FormRow>
          <FileButton accept="application/json,.json" onFile={(file) => void store(file)}>
            Add a newer version from a file
          </FileButton>
          {said !== null && <Notice>{said}</Notice>}
        </section>
        {sheet !== null && <Sheet sheet={sheet} />}
        {orders.length > 0 && (
          <section className="settings-card" aria-labelledby="h-orders">
            <h2 id="h-orders">Orders in English</h2>
            <ul className="list">
              {orders.map((o) => (
                <li key={o.id}>
                  {o.title}
                  <span className="rules-reference">
                    {o.order}, {day(o.date)}, from the {o.language}
                  </span>
                  <Button
                    onClick={() => {
                      openOrder(o.id);
                    }}
                  >
                    Read it beside the original
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {state !== undefined && (
          <section className="settings-card" aria-labelledby="h-authorities">
            <h2 id="h-authorities">Authorities in {state.name}</h2>
            <ul className="list">
              {state.authorities.map((a) => (
                <li key={a.name}>
                  {a.name}
                  {a.kind !== "development" && (
                    <span className="rules-reference">{KIND[a.kind]}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
