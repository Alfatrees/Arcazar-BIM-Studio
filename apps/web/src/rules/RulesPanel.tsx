/**
 * B0.6 module J, B0.20 module D: the Rules panel. The bye-law that governs; the site facts the
 * rules need; the core's results (the envelope, the limits, the blocks outside, and any
 * conditions); the rules that govern the chosen element; and the sheet's values with their marks.
 * Every number is the core's. Each action is a published command or a server route, so an agent
 * can do the same (R23). Advice only: nothing is refused (R5).
 */
import { FormRow, Notice, TextInput } from "../design/parts.js";
import { useState, type CSSProperties, type ReactNode } from "react";
import "./rules.css";
import { SegmentedControl } from "../design/controls.js";
import { planted } from "../panels/PanelBoundary.js";
import type { AreaClass, Facts, RuleResults, Trace } from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";
import { formatQuantity, parseQuantity, useInUnits, useUnits } from "../state/units.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { formatNumber } from "../format.js";
import { EdgeRoles } from "./EdgeRoles.js";
import { ElementRules } from "./ElementRules.js";
import { Governing } from "./Governing.js";
import { showFigure } from "./shown.js";
import { useRules, useShownResults } from "./store.js";
import { Questions } from "./Questions.js";
import { ValueList } from "./ValueList.js";
import {
  answerOf,
  because,
  BY_ANSWER,
  brokenFirst,
  conditions,
  limitRows,
  OUTCOME,
  outsideBlocks,
} from "./view.js";

const say = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

const NO_FACTS: Facts = {};
const NOTHING_USED: Trace = { used: [], unverified: false, notes: [] };

export function SiteFacts() {
  const tools = useModelTools();
  // The store's own object, or one empty object for all renders: a new one on each read would
  // re-render without end.
  const facts = useRules((s) => s.rules.facts) ?? NO_FACTS;
  const [rate, setRate] = useState<string | null>(null);
  const set = (next: Facts) => {
    tools?.apply({ name: "rules.set_facts", version: 1, args: { facts: next } }).catch(say);
  };
  // In a project in feet the rate is for a square foot, shown and read by the core (D-182).
  const units = useUnits();
  const feet = units?.system === "imperial" ? units : null;
  const shownRate =
    rate ??
    (facts.circle_rate == null
      ? ""
      : feet === null
        ? String(facts.circle_rate)
        : formatQuantity(facts.circle_rate, "rupees_per_area", feet));
  const sendRate = () => {
    if (rate === null) return;
    const text = rate.trim();
    const value = Number(text);
    setRate(null);
    if (text === "") set({ ...facts, circle_rate: null });
    else if (feet !== null) {
      try {
        set({ ...facts, circle_rate: parseQuantity(text, "rupees_per_area", feet) });
      } catch (e) {
        say(e);
      }
    } else if (Number.isFinite(value) && value >= 0) set({ ...facts, circle_rate: value });
    else shellStore.getState().setStatus("Type the circle rate as a number of rupees per m².");
  };
  return (
    <section className="rules-section" aria-label="Site facts">
      <h3>Site facts</h3>
      <SegmentedControl<AreaClass | "unknown">
        label="Area class"
        value={facts.area_class ?? "unknown"}
        segments={[
          { value: "built_up", label: "Built-up area" },
          { value: "non_built_up", label: "Non-built-up area" },
          { value: "unknown", label: "Not known" },
        ]}
        onChange={(v) => {
          set({ ...facts, area_class: v === "unknown" ? null : v });
        }}
      />
      <FormRow label={`Circle rate, rupees per ${feet === null ? "m²" : "ft²"}`}>
        {" "}
        <TextInput
          inputMode="decimal"
          value={shownRate}
          onChange={(e) => {
            setRate(e.target.value);
          }}
          onBlur={sendRate}
          onKeyDown={(e) => {
            if (e.key === "Enter") sendRate();
            if (e.key === "Escape") setRate(null);
          }}
        />
      </FormRow>
    </section>
  );
}

/** Whether the use may stand here at all, before any figure (B0.22 R3). The words are the core's. */
function Permission({ results }: { results: RuleResults }) {
  const { outcome, trace } = results.check.permission;
  const clauses = [...new Set(trace.used.map((u) => u.clause))].join(", ");
  const answer = answerOf(trace);
  // The answer stands out; its reason follows in plain letters.
  const [said, ...why] = useInUnits()(results.permission).split(": ");
  return (
    <Notice
      tone={outcome === "permitted" ? "good" : outcome === "not_permitted" ? "warn" : "plain"}
      data-permission={outcome}
    >
      <strong>
        {said}
        {why.length > 0 ? ":" : "."}
      </strong>
      {why.length > 0 && ` ${why.join(": ")}.`}
      {clauses !== "" && ` Clause ${clauses}.`}
      {trace.unverified && <span className="rules-mark"> unverified</span>}
      {answer !== undefined && (
        <span className="rules-by-answer" data-by-answer={answer.question}>
          {BY_ANSWER}: {answer.source}
        </span>
      )}
    </Notice>
  );
}

function Results() {
  const results = useShownResults();
  const none = useRules((s) => s.none);
  const attached = useRules((s) => s.rules.attached != null);
  const units = useUnits();
  const shown = useInUnits();
  // The earlier screen stays as it was approved (D-207).
  const newScreen = useShell((s) => s.newScreen);
  if (!attached) return null;
  if (results === null) {
    if (none === null) return null;
    return (
      <Notice data-rules-none={none.code}>
        {none.code === "core.rules.plot_invalid"
          ? `Draw the plot to see the rules applied. ${shown(none.message)}`
          : none.quiet
            ? shown(none.message)
            : `The rules could not be applied. ${shown(none.message)}`}
      </Notice>
    );
  }
  const envelope = results.envelope;
  const outside = outsideBlocks(results);
  const far = results.check.far;
  return (
    <section className="rules-section" aria-label="Results">
      <Permission results={results} />
      <h3>Limits</h3>
      <ul className="rules-limits">
        {brokenFirst(limitRows(results)).map((l) => (
          <li key={l.name} data-limit={l.name} data-outcome={l.outcome}>
            {newScreen && l.name === "far" && far.base_ratio != null && far.used_ratio != null && (
              // What an architect asks first: a number of all floors over the site, never m².
              <>
                <span>Floor area ratio (FAR)</span>
                <span className="rules-figure" data-far={far.used_ratio}>
                  <strong>{formatNumber(far.used_ratio, 2)}</strong> of{" "}
                  {formatNumber(far.base_ratio, 2)}
                </span>
              </>
            )}
            <span>{l.label}</span>
            <span className="rules-figure">
              <strong>{showFigure(l.used, l.quantity, units)}</strong>
              {l.limit !== null && ` of ${showFigure(l.limit, l.quantity, units)}`}
            </span>
            {l.limit !== null && (
              <span
                className="rules-meter"
                style={{ "--used": l.used, "--limit": l.limit } as CSSProperties}
              />
            )}
            <span className={`rules-outcome is-${l.outcome}`}>
              {OUTCOME[l.outcome]}
              {l.marked && (
                <>
                  , <span className="rules-mark">unverified</span>
                </>
              )}
            </span>
            {l.clause !== undefined && <span className="rules-clause">Clause {l.clause}</span>}
            {l.answer !== undefined && (
              <span className="rules-by-answer" data-by-answer={l.answer.question}>
                {BY_ANSWER}: {l.answer.source}
              </span>
            )}
            {l.reason !== undefined && <span className="rules-reason">{shown(l.reason)}</span>}
          </li>
        ))}
      </ul>
      <h3>Buildable area</h3>
      {envelope != null ? (
        <p className="rules-row" data-envelope-area={envelope.area}>
          <span>
            Inside the setbacks
            {envelope.trace.unverified && <span className="rules-mark"> unverified</span>}
            {answerOf(envelope.trace) !== undefined && ` ${BY_ANSWER}`}
          </span>
          <strong>{showFigure(envelope.area, "area", units)}</strong>
        </p>
      ) : (
        <p className="panel-note" data-rules-none="envelope">
          The envelope is not drawn. {shown(because(results.check.envelope_reason).reason ?? "")}
        </p>
      )}
      {conditions(
        envelope?.trace ?? NOTHING_USED,
        results.permissible.base_floor_area.trace,
        results.permissible.height.trace,
      ).map((c) => (
        <p key={c.text} className="panel-note" data-condition={c.clause}>
          On a condition: {shown(c.text)}. Clause {c.clause}.
        </p>
      ))}
      <p className="panel-note" data-not-checked>
        Not checked by this application: {results.not_checked.join(", ").toLowerCase()}.
      </p>
      {outside.map((o, i) => (
        <p key={i} className="rules-warning" data-outside={o.area}>
          An element reaches outside the envelope by {showFigure(o.area, "area", units)}. It is kept
          as drawn.
        </p>
      ))}
      {(results.storeys ?? []).map((s) => (
        <p key={s.object} className="rules-warning" data-storeys={s.over ? "over" : "look"}>
          An element has {s.said}.
        </p>
      ))}
      {far.outcome === "fail" &&
        far.obligations
          .filter((o) => o.met === false)
          .map((o) => (
            <p key={o.text} className="rules-warning" data-not-met={o.clause}>
              Floor area above the base cannot be bought here. {shown(o.text)} ({o.clause}).
            </p>
          ))}
      {far.outcome === "pass_with_conditions" && (
        <div className="rules-conditions" aria-label="Conditions">
          <p>
            Within the limit only by buying the floor area above the base:{" "}
            {showFigure(far.purchasable, "area", units)}
            {far.charge != null && `, charge ₹${formatNumber(far.charge, 2)}`}.
          </p>
          <ul>
            {far.obligations.map((o, i) => (
              <li key={i}>
                {shown(o.text)} ({o.clause})
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** On the new screen the site's edges and facts stand in the panel Site (`site` false), and
 * `children`, the figures, under the results. */
export function RulesPanel({ site = true, children }: { site?: boolean; children?: ReactNode }) {
  if (planted("web.rules.panel")) throw new Error("A fault planted by a test.");
  // What follows the results waits for them, so that it does not move under a click (B0.26 F7).
  const results = useShownResults();
  const waiting = useRules((s) => s.rules.attached != null && s.none === null) && results === null;
  return (
    <div className="rules-panel">
      <Governing />
      <Results />
      {!waiting && children}
      {!site && <Questions />}
      {site ? <SiteFactsIfAttached /> : <ElementRulesIfAttached />}
      <ValueList />
    </div>
  );
}

function SiteFactsIfAttached() {
  const attached = useRules((s) => s.rules.attached != null);
  return attached ? (
    <>
      <EdgeRoles />
      <SiteFacts />
      <ElementRules />
    </>
  ) : null;
}

function ElementRulesIfAttached() {
  const attached = useRules((s) => s.rules.attached != null);
  return attached ? <ElementRules /> : null;
}
