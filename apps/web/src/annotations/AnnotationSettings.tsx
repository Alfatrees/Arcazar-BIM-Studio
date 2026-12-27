/** B0.21 (R9): what the plan's annotations show and how large: a card of Settings, Appearance; on
 * the new screen the part Labels. */
import { Checkbox } from "../design/parts.js";
import { SegmentedControl } from "../design/controls.js";
import type { PlanLabelsShown, SheetTextShown } from "../state/generated/core-api.js";
import { Setting } from "../shell/Setting.js";
import { SHEET_FIRST, SHEET_MM, useAnnotations, useSheetChoice, type Choice } from "./store.js";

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

const SIZES: [Choice<unknown>["size"], string][] = [
  ["small", "Small"],
  ["normal", "Normal"],
  ["large", "Large"],
];

function Shown<S extends object>(p: {
  words: [keyof S, string][];
  shown: S;
  onChange: (shown: S) => void;
}) {
  return p.words.map(([key, text]) => (
    <Checkbox
      key={String(key)}
      checked={p.shown[key] === true}
      onChange={(on) => {
        p.onChange({ ...p.shown, [key]: on });
      }}
    >
      {text}
    </Checkbox>
  ));
}

/** The present screen's card, under Appearance. */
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
          choose({ on });
        }}
      >
        Show annotations on the plan
      </Checkbox>
      <p>Text size</p>
      <SegmentedControl
        label="Text size"
        value={size}
        onChange={(size) => {
          choose({ size });
        }}
        segments={SIZES.map(([value, label]) => ({ value, label }))}
      />
      <fieldset className="annotation-choices">
        <legend>What is shown</legend>
        <Shown
          words={WORDS}
          shown={shown}
          onChange={(shown) => {
            choose({ shown });
          }}
        />
      </fieldset>
    </section>
  );
}

/** The new screen's, a part of its own (B0.29 R1). */
export function LabelSettings() {
  const { on, size, shown, choose } = useSheetChoice();
  return (
    <>
      <h1 className="settings-title" id="h-annotations" tabIndex={-1}>
        Labels
      </h1>
      <p className="settings-lead">
        Names and figures of the drawing, so high on a sheet at the project’s drawing scale. What
        you choose here is yours alone, on this browser.
      </p>
      <Setting
        id="labels-shown"
        title="On the drawing"
        what="Whether names and figures stand on the drawing."
        changed={on !== SHEET_FIRST.on}
        onBack={() => {
          choose({ on: SHEET_FIRST.on });
        }}
      >
        <Checkbox
          checked={on}
          onChange={(on) => {
            choose({ on });
          }}
        >
          Show labels in plan and 3D
        </Checkbox>
      </Setting>
      <Setting
        id="labels-size"
        title="Text size"
        what="How high the letters are on a printed sheet."
        changed={size !== SHEET_FIRST.size}
        onBack={() => {
          choose({ size: SHEET_FIRST.size });
        }}
      >
        <SegmentedControl
          label="Text size"
          value={size}
          onChange={(size) => {
            choose({ size });
          }}
          segments={SIZES.map(([value, word]) => ({
            value,
            label: `${word}, ${String(SHEET_MM[value])} mm`,
          }))}
        />
      </Setting>
      <Setting
        id="labels-what"
        title="What is shown"
        what="Which names and figures are written."
        changed={SHEET_WORDS.some(([key]) => shown[key] !== SHEET_FIRST.shown[key])}
        onBack={() => {
          choose({ shown: SHEET_FIRST.shown });
        }}
      >
        <fieldset className="annotation-choices" aria-labelledby="labels-what">
          <Shown
            words={SHEET_WORDS}
            shown={shown}
            onChange={(shown) => {
              choose({ shown });
            }}
          />
        </fieldset>
      </Setting>
    </>
  );
}
