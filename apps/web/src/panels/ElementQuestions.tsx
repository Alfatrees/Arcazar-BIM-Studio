/**
 * B0.11 D1 (R26, D-097): the selected element's level, its open questions and an agent's proposed
 * values. A typed answer is read by the core (`read_property`) and sent as one
 * `object.set_properties`; Confirm sends one `property.confirm`. Every label and value comes from
 * the core, shown in the project's units.
 */
import { useEffect, useState } from "react";
import { Button, Field } from "../design/controls.js";
import type {
  ElementPropertiesAnswer,
  Readiness,
  ValueAnswer,
} from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { shellStore } from "../shell/useShell.js";

/** The stages' names (D-070): naming only. */
const STAGES: Record<string, string> = {
  brief: "Brief",
  lod100: "LOD 100",
  lod200: "LOD 200",
  lod300: "LOD 300",
  lod350: "LOD 350",
};
const stage = (s?: string | null) => (s == null ? "None" : (STAGES[s] ?? s));

const failure = (e: unknown) => (e instanceof Error ? e.message : String(e));
const tell = (e: unknown) => {
  shellStore.getState().setStatus(failure(e));
};

/** True when a browser test planted a fault in `part` for this tab (V29): the session setting
 * `arcazar.plant` lists the parts, separated by commas. */
function planted(part: string): boolean {
  try {
    return (sessionStorage.getItem("arcazar.plant") ?? "").split(",").includes(part);
  } catch {
    return false;
  }
}

interface Found {
  ready: Readiness;
  shown: ElementPropertiesAnswer;
}

export function ElementQuestions({ element }: { element: string }) {
  if (planted("web.properties.questions")) throw new Error("A fault planted by a test.");
  const tools = useModelTools();
  const hash = useSnapshot()?.hash;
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
  }, [tools, element, hash]);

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
      {ready.missing.map((m) => (
        <div key={m.property} className="panel-question" data-question={m.property}>
          <p className="panel-note">{m.question}</p>
          <Field
            label={m.label}
            value={line(m.property)?.text ?? ""}
            onCommit={(text) => {
              answer(m.property, text);
            }}
          />
        </div>
      ))}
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
