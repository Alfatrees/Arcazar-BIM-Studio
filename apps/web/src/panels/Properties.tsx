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
  values?: PropertyValue[];
  onCommit?: (label: string, text: string) => void;
  /** More of the panel under the values: the levels and questions (B0.11 D1). */
  children?: ReactNode;
}

export function Properties({ values, onCommit, children }: PropertiesProps) {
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
            key={v.label}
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
      <div className="panel-actions">
        <Button later={composition.phase} control={composition.id}>
          {composition.label}
        </Button>
        <Button later={ai.phase} control={ai.id}>
          {ai.label}
        </Button>
      </div>
    </>
  );
}
