/**
 * B0.28 R9, R10: the settings of the view on the screen, below the list of the Views panel. Each
 * is kept with the project for this view alone; the first choice of each list gives it back.
 */
import { formatScale } from "../format.js";
import { useSheet } from "../annotations/sheetStore.js";
import { useSheetChoice } from "../annotations/store.js";
import { Button, Field } from "../design/controls.js";
import { Checkbox, FormRow, Select } from "../design/parts.js";
import { showView } from "../shell/frame/views.js";
import type { WindowKind } from "../shell/store.js";
import { shellStore, useShell } from "../shell/useShell.js";
import type { View, ViewSettings as Settings } from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";
import { formatQuantity, parseQuantity, useUnits } from "../state/units.js";
import { newId } from "../concept-canvas/tools.js";
import { useLook, usePlanShows } from "./look.js";
import { keepSettings, copyName, dropView, keepView, placeOf, useViews } from "./store.js";

const SCALES = [20, 50, 100, 200, 500, 1000];
const say = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};

export function ViewSettings({ view, kind }: { view: View; kind: WindowKind }) {
  const tools = useModelTools();
  const units = useUnits();
  const look = useLook(kind);
  const list = useViews((s) => s.list);
  const plan = usePlanShows();
  const usual = useShell((s) => s.styles[kind] ?? "shaded");
  const labels = useSheetChoice((s) => s.on);
  const projectScale = useSheet((s) => s.answer?.project_scale ?? null);
  if (tools === null || units === null) return null;
  const own = view.settings ?? {};
  const keep = (change: Partial<Settings>) => {
    keepSettings(tools, view, change).catch(say);
  };
  const choice = (
    label: string,
    value: string,
    all: [string, string][],
    set: (v: string) => void,
  ) => (
    <FormRow label={label}>
      <Select
        aria-label={`${label} of this view`}
        value={value}
        onChange={(e) => {
          set(e.currentTarget.value);
        }}
      >
        {all.map(([v, words]) => (
          <option key={v} value={v}>
            {words}
          </option>
        ))}
      </Select>
    </FormRow>
  );
  /** A length typed in the project's units; an empty field gives it back. */
  const length = (label: string, name: "cut_height" | "depth", shown: string, words: string) => (
    <div className="view-setting">
      <Field
        label={label}
        name={`${label} of this view`}
        value={shown}
        onCommit={(text) => {
          try {
            keep({ [name]: text.trim() === "" ? null : parseQuantity(text, "length", units) });
          } catch (e) {
            say(e);
          }
        }}
      />
      <p>{words}</p>
    </div>
  );
  const flat = kind !== "3d";
  const level = kind === "plan" && (view.levels ?? []).length > 0;
  const scales = [...new Set([...SCALES, ...(own.scale == null ? [] : [own.scale])])].sort(
    (a, b) => a - b,
  );
  const changed = view.own_name != null || Object.keys(own).length > 0;
  return (
    <div className="view-settings">
      <Field
        label="Name"
        name="Name of this view"
        value={view.name}
        onCommit={(name) => {
          keepView(tools, view, { name: name.trim() === "" ? null : name }).catch(say);
        }}
      />
      {choice(
        "Drawing scale",
        own.scale == null ? "" : String(own.scale),
        [
          [
            "",
            own.scale == null && projectScale !== null
              ? `As the project, ${formatScale(projectScale)}`
              : "As the project",
          ],
          ...scales.map((n): [string, string] => [String(n), formatScale(n)]),
        ],
        (v) => {
          keep({ scale: v === "" ? null : Number(v) });
        },
      )}
      {choice(
        "Drawn as",
        own.style ?? "",
        [
          ["", `As the other views, ${usual}`],
          ["shaded", "Shaded"],
          ["wireframe", "Wireframe"],
        ],
        (v) => {
          keep({ style: v === "" ? null : (v as "shaded" | "wireframe") });
        },
      )}
      {choice(
        "Labels",
        own.labels == null ? "" : own.labels ? "on" : "off",
        [
          ["", `As the other views, ${labels ? "shown" : "not shown"}`],
          ["on", "Shown"],
          ["off", "Not shown"],
        ],
        (v) => {
          keep({ labels: v === "" ? null : v === "on" });
        },
      )}
      {(kind === "plan" || kind === "3d") && (
        <Checkbox
          checked={look.grid}
          onChange={(on) => {
            keep({ grid: on ? null : false });
          }}
        >
          Reference grid
        </Checkbox>
      )}
      {level && (
        <>
          <Checkbox
            checked={own.below === true}
            onChange={(on) => {
              keep({ below: on ? true : null });
            }}
          >
            Rooms of the level below, faint
          </Checkbox>
          {length(
            "Height of the cut",
            "cut_height",
            plan?.cut_height == null ? "" : formatQuantity(plan.cut_height, "length", units),
            "Above the floor of this level. Lower elements are drawn faint, those that begin higher are left out.",
          )}
        </>
      )}
      {flat &&
        view.line != null &&
        length(
          "Depth",
          "depth",
          own.depth == null ? "" : formatQuantity(own.depth, "length", units),
          "How far behind its line it looks. Empty: as far as the model goes.",
        )}
      <div className="actions">
        {view.line != null && (
          <Button
            onClick={() => {
              showView(shellStore.getState(), "plan");
              useViews.getState().choose(view.key);
            }}
          >
            Show its line
          </Button>
        )}
        {view.line != null && (
          <Button
            onClick={() => {
              const key = newId();
              keepView(tools, view, {
                key,
                name: copyName(list, view.name),
                place: placeOf(view.kind, view.line as [[number, number], [number, number]]),
              })
                .then(() => {
                  showView(shellStore.getState(), view.kind as "elevation" | "section", key);
                })
                .catch(say);
            }}
          >
            Copy
          </Button>
        )}
        {view.added ? (
          <Button
            onClick={() => {
              dropView(tools, view.key).catch(say);
            }}
          >
            Delete
          </Button>
        ) : (
          changed && (
            <Button
              onClick={() => {
                dropView(tools, view.key).catch(say);
              }}
            >
              Back to how it was
            </Button>
          )
        )}
      </div>
    </div>
  );
}
