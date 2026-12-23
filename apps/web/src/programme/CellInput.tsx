import { useState } from "react";
import { fieldLeft, fieldSends, type FieldEnd } from "../design/controls.js";
import { TextInput } from "../design/parts.js";

/** A value typed in place: Enter or leaving the box sends it, Escape puts the shown one back;
 * leaving the window or tab keeps it unsent. The same rule as the Properties fields (B0.18 T22). */
export function CellInput({
  name,
  value,
  className,
  look = "row",
  numeric = false,
  onCommit,
}: {
  name: string;
  value: string;
  className?: string;
  look?: "row" | "box";
  numeric?: boolean;
  onCommit: (text: string) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const finish = (end: FieldEnd, text: string | null) => {
    if (end !== "away") setTyped(null);
    const sent = fieldSends(end, text, value);
    if (sent !== null) onCommit(sent);
  };
  return (
    <TextInput
      look={look}
      className={className}
      aria-label={name}
      inputMode={numeric ? "numeric" : undefined}
      value={typed ?? value}
      onChange={(e) => {
        setTyped(e.currentTarget.value);
      }}
      onBlur={() => {
        finish(fieldLeft(document.hasFocus()), typed);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish("enter", e.currentTarget.value);
        if (e.key === "Escape") finish("escape", typed);
      }}
    />
  );
}
