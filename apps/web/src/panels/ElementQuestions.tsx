/**
 * B0.11 D1 (R26, D-097): the selected element's level, its open questions and an agent's proposed
 * values. A typed answer, or an entry chosen from a choice's named list (B0.18 R28), is read by
 * the core (`read_property`) and sent as one `object.set_properties`; Confirm sends one
 * `property.confirm`. Every label and value comes from the core, shown in the project's units.
 */
import { Select } from "../design/parts.js";
import { useEffect, useState } from "react";
import { Button, Field } from "../design/controls.js";
import type {
  ElementPropertiesAnswer,
  Readiness,
  ValueAnswer,
} from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { shellStore } from "../shell/useShell.js";
import { planted } from "./PanelBoundary.js";
import { choiceOptions, stage } from "./plain.js";

const failure = (e: unknown) => (e instanceof Error ? e.message : String(e));
const tell = (e: unknown) => {
  shellStore.getState().setStatus(failure(e));
};

interface Found {
  ready: Readiness;
  shown: ElementPropertiesAnswer;
}

export function ElementQuestions({ element }: { element: string }) {
  if (planted("web.properties.questions")) throw new Error("A fault planted by a test.");
  const tools = useModelTools();
  const revision = useSnapshot()?.revision;
  const [found, setFound] = useState<Found | null>(null);

  useEffect(() => {
    if (tools === null) return;
    let live = true;
    void Promise.all([
      tools.query<Readiness[]>("readiness", { element }),
      tools.query<ElementPropertiesAnswer>("element_properties", { element }),
    ]).then(([ready, shown]) => {
      const one = ready[0];
      if (live && one !== undefined) setFound({ ready: one, shown });
    }, tell);
    return () => {
      live = false;
    };
  }, [tools, element, revision]);

  if (tools === null || found === null || !found.ready.assessed) return null;
  const { ready, shown } = found;
  const line = (property: string) => shown.properties.find((p) => p.property === property);

  const answer = (property: string, text: string) => {
    void (async () => {
      const read = await tools.query<ValueAnswer>("read_property", { element, property, text });
      await tools.apply({
        name: "object.set_properties",
        version: 1,
        args: { lines: [{ element, property, value: read.value, seen_at: shown.position }] },
      });
    })().catch(tell);
  };
  const accept = (property: string) => {
    tools
      .apply({ name: "property.confirm", version: 1, args: { lines: [{ element, property }] } })
      .catch(tell);
  };

  return (
    <section className="panel-questions" data-questions aria-label="Levels and questions">
      <dl className="figures">
        <div className="figure-row">
          <dt>Level reached</dt>
          <dd data-level-reached>{stage(ready.reached)}</dd>
        </div>
        <div className="figure-row">
          <dt>Target</dt>
          <dd data-level-target>{stage(ready.target)}</dd>
        </div>
      </dl>
      {ready.problem != null && <p className="panel-note">{ready.problem.message}</p>}
      {shown.properties
        .filter((p) => p.note != null)
        .map((p) => (
          <p key={p.property} className="panel-note" data-note={p.property}>
            {p.label}: {p.text}. {p.note}
          </p>
        ))}
      {ready.missing.map((m) => {
        const l = line(m.property);
        // A choice is chosen from its named entries, never typed (B0.18 R28).
        const options = l === undefined ? null : choiceOptions(l);
        return (
          <div key={m.property} className="panel-question" data-question={m.property}>
            <p className="panel-note">{m.question}</p>
            {options === null ? (
              <Field
                label={m.label}
                value={l?.text ?? ""}
                onCommit={(text) => {
                  answer(m.property, text);
                }}
              />
            ) : (
              <label className="field">
                <span className="field-label">{m.label}</span>
                <Select
                  look="row"
                  aria-label={m.label}
                  value={l?.text ?? ""}
                  onChange={(e) => {
                    const value = e.currentTarget.value;
                    if (value !== "") answer(m.property, value);
                  }}
                >
                  <option value="">not set</option>
                  {options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </label>
            )}
          </div>
        );
      })}
      {ready.proposed.map((property) => {
        const l = line(property);
        const name = l?.label ?? property;
        return (
          <div key={property} className="panel-proposed" data-proposed={property}>
            <span className="panel-proposed-text">
              {name}: {l?.text ?? ""} <span className="panel-proposed-mark">(proposed)</span>
            </span>
            <Button
              tone="accent"
              label={`Confirm ${name}`}
              onClick={() => {
                accept(property);
              }}
            >
              Confirm
            </Button>
          </div>
        );
      })}
    </section>
  );
}
