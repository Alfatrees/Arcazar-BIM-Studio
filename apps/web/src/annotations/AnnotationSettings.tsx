/** B0.21 (R9): what the plan's annotations show and how large, a card of Settings, Appearance. */
import { Checkbox } from "../design/parts.js";
import { SegmentedControl } from "../design/controls.js";
import type { PlanLabelsShown, SheetTextShown } from "../state/generated/core-api.js";
import { useShell } from "../shell/useShell.js";
import { SHEET_MM, useAnnotations, useSheetChoice, type Choice } from "./store.js";

const WORDS: [keyof PlanLabelsShown, string][] = [
  ["names", "Names of elements and rooms"],
  ["areas", "Areas of elements and rooms"],
  ["heights", "Heights of elements"],
  ["sides", "Lengths of the plot's sides"],
  ["plot", "Area of the plot"],
  ["setbacks", "Setbacks"],
  ["envelope", "Area of the buildable envelope"],
  ["ratios", "Floor area ratio and ground coverage"],
];

/** The new screen's: a room's size is a text of its own (B0.24 R26). */
const SHEET_WORDS: [keyof SheetTextShown, string][] = [
  ["names", "Names of elements and rooms"],
  ["sizes", "Sizes of rooms"],
  ...WORDS.filter((w): w is [keyof PlanLabelsShown, string] => w[0] !== "names"),
];

export function AnnotationSettings() {
  const newScreen = useShell((s) => s.newScreen);
  const present = useAnnotations();
  const sheet = useSheetChoice();
  return newScreen ? (
    <Card words={SHEET_WORDS} title="Labels" sizes={SHEET_MM} {...sheet} />
  ) : (
    <Card words={WORDS} title="Annotations" {...present} />
  );
}

function Card<S extends object>({
  words,
  title,
  sizes,
  on,
  size,
  shown,
  choose,
}: Choice<S> & {
  words: [keyof S, string][];
  title: string;
  /** The height of each text size on the sheet, mm. */
  sizes?: typeof SHEET_MM;
  choose: (change: Partial<Choice<S>>) => void;
}) {
  const segment = (value: Choice<S>["size"], word: string) => ({
    value,
    label: sizes === undefined ? word : `${word}, ${String(sizes[value])} mm`,
  });
  return (
    <section className="settings-card" aria-labelledby="h-annotations">
      <h2 id="h-annotations" tabIndex={-1}>
        {title}
      </h2>
      <p>
        {sizes === undefined
          ? "Names and figures on the plan. They are yours alone, on this browser."
          : "Names and figures of the drawing, so high on a sheet at the project’s drawing scale. What you choose here is yours alone, on this browser."}
      </p>
      <Checkbox
        checked={on}
        onChange={(on) => {
          choose({ on: on });
        }}
      >
        {sizes === undefined ? "Show annotations on the plan" : "Show labels in plan and 3D"}
      </Checkbox>
      <p>Text size</p>
      <SegmentedControl
        label="Text size"
        value={size}
        onChange={(v) => {
          choose({ size: v });
        }}
        segments={[
          segment("small", "Small"),
          segment("normal", "Normal"),
          segment("large", "Large"),
        ]}
      />
      <fieldset className="annotation-choices">
        <legend>What is shown</legend>
        {words.map(([key, text]) => (
          <Checkbox
            key={String(key)}
            checked={shown[key] === true}
            onChange={(on) => {
              choose({ shown: { ...shown, [key]: on } });
            }}
          >
            {text}
          </Checkbox>
        ))}
      </fieldset>
    </section>
  );
}
