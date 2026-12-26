/**
 * One property of an element, as the Elements table and Parameters show it (B0.11 D2, B0.24
 * point 12). A choice is chosen from its list, by its names, and the code is stored (B0.18 R28,
 * T22); a room's type comes from the space-type library; anything else is typed and read by the
 * core. A computed value is read-only. A refusal stands below the value, in plain words.
 */
import { useEffect, useState } from "react";
import { Button, Field } from "../design/controls.js";
import { Notice, Select } from "../design/parts.js";
import { formatNumber } from "../format.js";
import { choiceOptions, type ChoiceOption } from "../panels/plain.js";
import { shellStore } from "../shell/useShell.js";
import type { ShownProperty, SpaceTypeInfo } from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";

/** B0.18 T22 (F25): the site's ratios, shown by the shared function to two decimals as in
 * Figures, not as the core's full text ("0.08333333333333333"). Formatting only. */
const RATIOS = new Set(["arc.site.ground_coverage", "arc.site.far_achieved"]);

export const readable = (p: ShownProperty): ShownProperty =>
  RATIOS.has(p.property) && p.text !== "" ? { ...p, text: formatNumber(Number(p.text), 2) } : p;

/** The names of the space-type library, for a room's type. */
export function useSpaceTypes(): ChoiceOption[] {
  const tools = useModelTools();
  const [types, setTypes] = useState<ChoiceOption[]>([]);
  useEffect(() => {
    if (tools === null) return;
    let live = true;
    tools.query<SpaceTypeInfo[]>("space_types", {}).then(
      (all) => {
        if (live) setTypes(all.map((t) => ({ value: t.type, label: t.label })));
      },
      (e: unknown) => {
        shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [tools]);
  return types;
}

/** The core shows and reads a yes or no in these words. */
const YES_NO: ChoiceOption[] = [
  { value: "Yes", label: "Yes" },
  { value: "No", label: "No" },
];

/** A cell's list; null for a cell that is typed. A stored value the list does not hold is kept,
 * named by itself. */
function listOf(p: ShownProperty, spaceTypes: ChoiceOption[]): ChoiceOption[] | null {
  const list =
    choiceOptions(p) ??
    (p.data_type === "space_type" ? spaceTypes : p.data_type === "bool" ? YES_NO : null);
  if (list === null || p.text === "" || list.some((o) => o.value === p.text)) return list;
  return [...list, { value: p.text, label: p.text }];
}

interface PropertyCellProps {
  shown: ShownProperty;
  /** The name for assistive technology, with the element's own where several stand together. */
  name: string;
  spaceTypes: ChoiceOption[];
  /** The core's refusal of what was typed last, in plain words. */
  refused: string | undefined;
  onSend: (text: string) => void;
  onConfirm: () => void;
}

export function PropertyCell({
  shown: p,
  name,
  spaceTypes,
  refused,
  onSend,
  onConfirm,
}: PropertyCellProps) {
  const list = p.computed ? null : listOf(p, spaceTypes);
  return (
    <div className="elements-cell" data-cell={p.property}>
      {list !== null ? (
        <label className="field">
          <span className="field-label">{p.label}</span>
          <Select
            look="row"
            aria-label={name}
            value={p.text}
            onChange={(e) => {
              const value = e.currentTarget.value;
              if (value !== "") onSend(value);
            }}
          >
            {/* Once a value is set, "not set" would do nothing: it is not offered. */}
            <option value="" disabled={p.text !== ""}>
              not set
            </option>
            {list.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </label>
      ) : (
        <Field
          label={p.label}
          name={name}
          value={p.text}
          {...(p.computed ? {} : { onCommit: onSend })}
        />
      )}
      {refused !== undefined && (
        <Notice role="alert" data-refusal={p.property}>
          {refused}
        </Notice>
      )}
      {p.note != null && (
        <p className="panel-note" data-note={p.property}>
          {p.note}
        </p>
      )}
      {p.proposed && (
        <Button tone="accent" label={`Confirm ${name}`} onClick={onConfirm}>
          Confirm
        </Button>
      )}
    </div>
  );
}
