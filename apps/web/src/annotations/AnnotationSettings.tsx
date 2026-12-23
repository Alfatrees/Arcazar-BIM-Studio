/** B0.21 (R9): what the plan's annotations show and how large, a card of Settings, Appearance. */
import { Checkbox } from "../design/parts.js";
import { SegmentedControl } from "../design/controls.js";
import type { PlanLabelsShown } from "../state/generated/core-api.js";
import { useAnnotations } from "./store.js";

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

export function AnnotationSettings() {
  const { on, size, shown, choose } = useAnnotations();
  return (
    <section className="settings-card" aria-labelledby="h-annotations">
      <h2 id="h-annotations" tabIndex={-1}>
        Annotations
      </h2>
      <p>Names and figures on the plan. They are yours alone, on this browser.</p>
      <Checkbox
        checked={on}
        onChange={(on) => {
          choose({ on: on });
        }}
      >
        Show annotations on the plan
      </Checkbox>
      <p>Text size</p>
      <SegmentedControl
        label="Text size"
        value={size}
        onChange={(v) => {
          choose({ size: v });
        }}
        segments={[
          { value: "small", label: "Small" },
          { value: "normal", label: "Normal" },
          { value: "large", label: "Large" },
        ]}
      />
      <fieldset className="annotation-choices">
        <legend>What is shown</legend>
        {WORDS.map(([key, words]) => (
          <Checkbox
            key={key}
            checked={shown[key]}
            onChange={(on) => {
              choose({ shown: { ...shown, [key]: on } });
            }}
          >
            {words}
          </Checkbox>
        ))}
      </fieldset>
    </section>
  );
}
