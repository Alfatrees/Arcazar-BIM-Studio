/**
 * Properties of the selection: a compact list of labelled values, each in its own box, editable
 * where the core allows (plan 9.1). The values come from the core's `object` query; until the
 * canvas (T18) selects something, the panel says how to choose an object.
 */
import type { ReactNode } from "react";
import { Button, Field } from "../design/controls.js";
import { control } from "../shell/commands.js";

export interface PropertyValue {
  label: string;
  /** Already formatted by the shared number function. */
  value: string;
  editable: boolean;
}

interface PropertiesProps {
  /** The object the values belong to. Each field is keyed by it and its label, so a change of
   * selection gives a new box: text typed for one object is never shown over, or sent to,
   * another. Text left by a click away was sent to its object by the leaving; text still in a box
   * when the selection changes some other way is dropped with the box (B0.18 T22). */
  object?: string;
  values?: PropertyValue[];
  onCommit?: (label: string, text: string) => void;
  /** Only the values: what else belongs to them stands elsewhere (Parameters, B0.24). */
  bare?: boolean;
  /** Opens Arcazar AI with the chosen object named in its box (B0.7). */
  onAskAi?: (name: string | undefined) => void;
  /** More of the panel under the values: the levels and questions (B0.11 D1). */
  children?: ReactNode;
}

export function Properties({
  object,
  values,
  onCommit,
  onAskAi,
  bare = false,
  children,
}: PropertiesProps) {
  const later = (id: string) => control(`panels.properties.${id}`);
  const composition = later("composition-and-quantities");
  const ai = later("change-with-ai");
  return (
    <>
      {values === undefined || values.length === 0 ? (
        <p className="panel-note">
          Nothing is selected. Pick an object on the plan to see its values.
        </p>
      ) : (
        values.map((v) => (
          <Field
            key={`${object ?? ""}:${v.label}`}
            label={v.label}
            value={v.value}
            {...(v.editable && onCommit
              ? {
                  onCommit: (text: string) => {
                    onCommit(v.label, text);
                  },
                }
              : {})}
          />
        ))
      )}
      {children}
      {!bare && (
        <div className="panel-actions">
          <Button later={composition.phase} control={composition.id}>
            {composition.label}
          </Button>
          <Button
            control={ai.id}
            onClick={() => {
              onAskAi?.(values?.find((v) => v.label === "Name")?.value);
            }}
          >
            {ai.label}
          </Button>
        </div>
      )}
    </>
  );
}
