/**
 * B0.29 R6: the caps in rupees that a key may cost, confirmed by a person who is told that it costs
 * money. The server refuses every paid call without them; what is typed is checked there too.
 */
import { useState } from "react";
import { Button } from "../design/controls.js";
import { FormRow, Notice, TextInput } from "../design/parts.js";
import { formatNumber } from "../format.js";
import type { AiCaps, AiSettingsAnswer } from "../state/server.js";

const LINES: [keyof AiCaps, string][] = [
  ["run", "One run, ₹"],
  ["day", "One day in each project, ₹"],
  ["month", "One month, all projects together, ₹"],
];
/** The caps that are proposed at first (B0.29 part 1). */
export const PROPOSED: AiCaps = { run: 150, day: 500, month: 3000 };
const MOST: Omit<AiCaps, "run"> = { day: 100_000, month: 1_000_000 };

interface Props {
  caps: AiSettingsAnswer["caps"];
  busy: boolean;
  /** Whether the proposed caps are filled in, in place of those that hold. */
  back?: boolean;
  /** Whether `caps` hold already: with nothing else typed there is nothing left to confirm, and
   * the button no longer asks for it. */
  hold?: boolean;
  /** The words of the button that confirms. */
  confirm: string;
  onConfirm: (caps: AiCaps) => void;
}

/** What is wrong with what is typed, in words; null when nothing is. */
function wrong(typed: Record<keyof AiCaps, string>, mostRun: number): string | null {
  for (const [what, name] of LINES) {
    if (!/^\d{1,7}$/.test(typed[what].trim()) || Number(typed[what]) < 1)
      return `“${name.replace(", ₹", "")}” needs a whole number of rupees, at least 1.`;
  }
  const [run, day, month] = [Number(typed.run), Number(typed.day), Number(typed.month)];
  if (run > mostRun)
    return `The highest cap for one run is ₹${formatNumber(mostRun, 0)}. The server holds to it, so that no mistake in one run can cost more.`;
  if (day > MOST.day) return `One day may cost at most ₹${formatNumber(MOST.day, 0)}.`;
  if (month > MOST.month) return `One month may cost at most ₹${formatNumber(MOST.month, 0)}.`;
  if (run > day || day > month)
    return "A run’s cap is at most a day’s, and a day’s at most a month’s.";
  return null;
}

export function CapsForm({ caps, back = false, hold = false, busy, confirm, onConfirm }: Props) {
  const words = (c: AiCaps) => ({ run: String(c.run), day: String(c.day), month: String(c.month) });
  const [typed, setTyped] = useState(() => words(back ? PROPOSED : caps));
  const [fault, setFault] = useState<string | null>(null);
  const proposed = LINES.every(([what]) => typed[what].trim() === String(PROPOSED[what]));
  const settled = hold && LINES.every(([what]) => typed[what].trim() === String(caps[what]));
  return (
    <form
      className="caps"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        const found = wrong(typed, caps.most_run);
        setFault(found);
        if (found === null)
          onConfirm({
            run: Number(typed.run),
            day: Number(typed.day),
            month: Number(typed.month),
          });
      }}
    >
      {LINES.map(([what, name]) => (
        <FormRow key={what} label={name}>
          <TextInput
            inputMode="numeric"
            value={typed[what]}
            maxLength={7}
            onChange={(e) => {
              setTyped({ ...typed, [what]: e.currentTarget.value });
              setFault(null);
            }}
          />
        </FormRow>
      ))}
      {fault !== null && <Notice role="alert">{fault}</Notice>}
      <div className="actions">
        <Button tone={settled ? "chip" : "accent"} type="submit" ready={!busy}>
          {confirm}
        </Button>
        {!proposed && (
          <Button
            onClick={() => {
              setTyped(words(PROPOSED));
              setFault(null);
            }}
          >
            Fill in the proposed caps
          </Button>
        )}
      </div>
    </form>
  );
}
