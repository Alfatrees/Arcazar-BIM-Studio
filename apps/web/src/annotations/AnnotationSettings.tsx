/** B0.21 (R9): what the plan's annotations show and how large, a card of Settings, Appearance. */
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
      <label className="settings-check">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            choose({ on: e.target.checked });
          }}
        />
        Show annotations on the plan
      </label>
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
          <label key={key} className="settings-check">
            <input
              type="checkbox"
              checked={shown[key]}
              onChange={(e) => {
                choose({ shown: { ...shown, [key]: e.target.checked } });
              }}
            />
            {words}
          </label>
        ))}
      </fieldset>
    </section>
  );
}
