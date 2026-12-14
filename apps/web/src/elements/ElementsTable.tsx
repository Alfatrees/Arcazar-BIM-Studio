/**
 * B0.11 D2 (R12, D-098): the register's rows, grouped by kind, each with the level reached and the
 * target and its cells: the properties with a value or an open question. Labels and shown values
 * come from the core in the project's units. An entered cell is a field: Enter reads the text in
 * the core and sends the line through the register's route. A computed cell is read-only. A
 * proposed value is marked, with Confirm. A value outside its usual range carries the core's
 * note: a reference, never a refusal (D-100). B0.18 R29: a level that is not set reads "not set"
 * ("Level Brief, target LOD 100"), and an element without a name is named by the core by its kind
 * and number.
 */
import { useEffect, useState } from "react";
import { Button, Field } from "../design/controls.js";
import { planted } from "../panels/PanelBoundary.js";
import { choiceOptions, stage } from "../panels/plain.js";
import type {
  ElementPropertiesAnswer,
  Row,
  ShownProperty,
  ValueAnswer,
} from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { shellStore } from "../shell/useShell.js";
import { useRegister } from "./registerContext.js";

const tell = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

export function ElementsTable({ rows }: { rows: Row[] }) {
  if (planted("web.elements.table")) throw new Error("A fault planted by a test.");
  const tools = useModelTools();
  const register = useRegister();
  const hash = useSnapshot()?.hash;
  const [shown, setShown] = useState<Record<string, ShownProperty[]>>({});
  const elements = rows.map((r) => r.element).join(",");

  useEffect(() => {
    if (tools === null || elements === "") return;
    let live = true;
    const ids = elements.split(",");
    void Promise.all(
      ids.map((element) =>
        tools.query<ElementPropertiesAnswer>("element_properties", { element }).then(
          (a) => [element, a.properties] as const,
          () => [element, []] as const,
        ),
      ),
    ).then((pairs) => {
      if (live) setShown(Object.fromEntries(pairs) as Record<string, ShownProperty[]>);
    });
    return () => {
      live = false;
    };
  }, [tools, elements, hash]);

  if (tools === null || register === null) return null;
  const kinds = [...new Set(rows.map((r) => r.kind))];

  const send = (row: Row, property: string, text: string) => {
    void (async () => {
      const read = await tools.query<ValueAnswer>("read_property", {
        element: row.element,
        property,
        text,
      });
      await register.edit([
        { element: row.element, property, value: read.value, changed_at: row.changed_at },
      ]);
    })().catch(tell);
  };
  const confirm = (row: Row, property: string) => {
    tools
      .apply({
        name: "property.confirm",
        version: 1,
        args: { lines: [{ element: row.element, property }] },
      })
      .catch(tell);
  };

  return (
    <div className="elements-groups">
      {kinds.map((kind) => (
        <section key={kind} className="elements-group" data-kind-group={kind} aria-label={kind}>
          <h3 className="elements-kind">{kind.charAt(0).toUpperCase() + kind.slice(1)}</h3>
          {rows
            .filter((r) => r.kind === kind)
            .map((r) => {
              const open = new Set(r.missing.map((m) => m.property));
              const cells = (shown[r.element] ?? []).filter(
                (p) => p.text !== "" || open.has(p.property),
              );
              return (
                <div key={r.element} className="elements-row" data-element-row={r.element}>
                  <div className="elements-row-head">
                    <span className="elements-name">{r.name}</span>
                    <span>
                      {"Level "}
                      <span data-level-reached>{stage(r.reached_lod)}</span>
                      {", target "}
                      <span data-level-target>{stage(r.target_lod)}</span>
                    </span>
                  </div>
                  {cells.map((p) => (
                    <div key={p.property} className="elements-cell" data-cell={p.property}>
                      {p.choice_labels != null && !p.computed ? (
                        // A choice with names is chosen from its list; the letter is stored
                        // (B0.18 R28).
                        <label className="field">
                          <span className="field-label">{p.label}</span>
                          <select
                            className="field-value"
                            aria-label={`${r.name}: ${p.label}`}
                            value={p.text}
                            onChange={(e) => {
                              const value = e.currentTarget.value;
                              if (value !== "") send(r, p.property, value);
                            }}
                          >
                            <option value="">not set</option>
                            {(choiceOptions(p) ?? []).map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <Field
                          label={p.label}
                          name={`${r.name}: ${p.label}`}
                          value={p.text}
                          {...(p.computed
                            ? {}
                            : {
                                onCommit: (text: string) => {
                                  send(r, p.property, text);
                                },
                              })}
                        />
                      )}
                      {p.note != null && (
                        <p className="panel-note" data-note={p.property}>
                          {p.note}
                        </p>
                      )}
                      {p.proposed && (
                        <Button
                          tone="accent"
                          label={`Confirm ${r.name}: ${p.label}`}
                          onClick={() => {
                            confirm(r, p.property);
                          }}
                        >
                          Confirm
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
        </section>
      ))}
    </div>
  );
}
