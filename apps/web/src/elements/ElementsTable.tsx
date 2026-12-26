/**
 * B0.11 D2 (R12, D-098): the register's rows, grouped by kind, each with the level reached and the
 * target and its cells: the properties with a value or an open question. Labels and shown values
 * come from the core in the project's units. An entered cell is a field: Enter reads the text in
 * the core and sends the line through the register's route. A computed cell is read-only. A
 * proposed value is marked, with Confirm. A value outside its usual range carries the core's
 * note: a reference, never a refusal (D-100). B0.18 R29: a level that is not set reads "not set"
 * ("Level Brief, target LOD 100"), and an element without a name is named by the core by its kind
 * and number. B0.18 T22 (try-out faults F10, F20): every choice is chosen from its list, named as
 * the catalogue names its values, and a room's type from the space-type library's names; the code
 * is stored. A typed value the core refuses is said on its row, in plain words. B0.18 T22 (F25):
 * the site's coverage and floor area ratio are shown as Figures shows them, to two decimals.
 */
import { useEffect, useState } from "react";
import { PlainButton } from "../design/parts.js";
import { planted } from "../panels/PanelBoundary.js";
import { plainRefusal, stage } from "../panels/plain.js";
import type {
  ElementPropertiesAnswer,
  Row,
  ShownProperty,
  ValueAnswer,
} from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { type ProjectUnits, useUnits } from "../state/units.js";
import { areaName, lengthName, SYSTEMS } from "../plot-entry/unitSystem.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { PropertyCell, readable, useSpaceTypes } from "./PropertyCell.js";
import { useRegister } from "./registerContext.js";

const tell = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

/** B0.18 R21 (try-out fault F4): the project's units, in the plain names of the projects page
 * and Manage > Project information and units. Areas follow the system, as in the core's unit
 * choice (D-127 item 3), stored or not. Shown, not edited here: they are changed in Manage >
 * Project information and units, which keeps the system and the length unit together. */
const UNIT_NAMES: Partial<Record<string, (u: ProjectUnits) => string>> = {
  "arc.project.unit_system": (u) => SYSTEMS.find(([s]) => s === u.system)?.[1] ?? "",
  "arc.project.length_unit": (u) => lengthName(u.length),
  "arc.project.area_unit": (u) => areaName(u.system),
  "arc.project.plot_area_unit": (u) => areaName(u.system),
};

export function ElementsTable({ rows }: { rows: Row[] }) {
  if (planted("web.elements.table")) throw new Error("A fault planted by a test.");
  const tools = useModelTools();
  const register = useRegister();
  const revision = useSnapshot()?.revision;
  const units = useUnits();
  const newScreen = useShell((s) => s.newScreen);
  const [shown, setShown] = useState<Record<string, ShownProperty[]>>({});
  const spaceTypes = useSpaceTypes();
  // The core's refusal of a typed value, by element and property, until a value is taken.
  const [refused, setRefused] = useState<Record<string, string>>({});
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
  }, [tools, elements, revision]);

  if (tools === null || register === null) return null;
  const say = (row: Row, property: string, words: string | null) => {
    const key = `${row.element} ${property}`;
    setRefused((all) => {
      const rest = Object.fromEntries(Object.entries(all).filter(([k]) => k !== key));
      return words === null ? rest : { ...rest, [key]: words };
    });
  };
  const kinds = [...new Set(rows.map((r) => r.kind))];

  const send = (row: Row, p: ShownProperty, text: string) => {
    const property = p.property;
    void (async () => {
      const read = await tools.query<ValueAnswer>("read_property", {
        element: row.element,
        property,
        text,
      });
      await register.edit([
        { element: row.element, property, value: read.value, changed_at: row.changed_at },
      ]);
      say(row, property, null);
    })().catch((e: unknown) => {
      const words = plainRefusal(e, p.label, units);
      say(row, property, words);
      tell(words);
    });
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
          <h3 className="elements-kind">
            {newScreen && kind === "block"
              ? "Elements"
              : kind.charAt(0).toUpperCase() + kind.slice(1)}
          </h3>
          {rows
            .filter((r) => r.kind === kind)
            .map((r) => {
              const open = new Set(r.missing.map((m) => m.property));
              const cells = (shown[r.element] ?? [])
                .map((p) => {
                  const name = r.element === "project" ? UNIT_NAMES[p.property] : undefined;
                  return name === undefined || units === null
                    ? readable(p)
                    : { ...p, text: name(units), computed: true };
                })
                .filter((p) => p.text !== "" || open.has(p.property));
              return (
                <div key={r.element} className="elements-row" data-element-row={r.element}>
                  <div className="elements-row-head">
                    {newScreen && r.element !== "project" ? (
                      <PlainButton
                        className="link elements-name"
                        aria-label={`Parameters of ${r.name}`}
                        onClick={() => {
                          shellStore.getState().choose(r.element, r.name);
                        }}
                      >
                        {r.name}
                      </PlainButton>
                    ) : (
                      <span className="elements-name">{r.name}</span>
                    )}
                    <span>
                      {newScreen ? "Detail " : "Level "}
                      <span data-level-reached>{stage(r.reached_lod)}</span>
                      {", target "}
                      <span data-level-target>{stage(r.target_lod)}</span>
                    </span>
                  </div>
                  {cells.map((p) => {
                    return (
                      <PropertyCell
                        key={p.property}
                        shown={p}
                        name={`${r.name}: ${p.label}`}
                        spaceTypes={spaceTypes}
                        refused={refused[`${r.element} ${p.property}`]}
                        onSend={(text) => {
                          send(r, p, text);
                        }}
                        onConfirm={() => {
                          confirm(r, p.property);
                        }}
                      />
                    );
                  })}
                </div>
              );
            })}
        </section>
      ))}
    </div>
  );
}
