/**
 * The foot of the new screen (B0.24 R16): the figures against their limits, the level, how things
 * are drawn, snap, labels, the drawing scale with zoom and fit, and the units. Every figure and
 * limit is the core's. What has no room stands in one list.
 */
import { useSyncExternalStore } from "react";
import { ANNOTATION_SETTINGS } from "../../annotations/AnnotationSwitch.js";
import { useSheet } from "../../annotations/sheetStore.js";
import { useSheetChoice } from "../../annotations/store.js";
import { drawnScale, gridBus, scaleBus } from "../../concept-canvas/scaleBus.js";
import { SwitchButton } from "../../design/boxes.js";
import { Icon, IconButton } from "../../design/controls.js";
import type { MenuItem } from "../../design/Menu.js";
import { PlainButton } from "../../design/parts.js";
import { formatNumber, formatScale } from "../../format.js";
import { areaName, lengthName } from "../../plot-entry/unitSystem.js";
import { usePlanning } from "../../planning/store.js";
import { showFigure } from "../../rules/shown.js";
import { useShownResults } from "../../rules/store.js";
import { BY_ANSWER, limitRows } from "../../rules/view.js";
import { useModelTools, useSnapshot } from "../../state/modelContext.js";
import { formatQuantity, useUnits, type ProjectUnits } from "../../state/units.js";
import { setLook, useLook, type Look } from "../../views/look.js";
import { ofKind, useViews } from "../../views/store.js";
import { control } from "../commands.js";
import type { VisualStyle, WindowKind } from "../store.js";
import { isOff } from "../switches.js";
import { shellStore, useShell } from "../useShell.js";
import { usePlanLevel } from "../WindowHost.js";
import { Drop } from "./Drop.js";
import { SHORT, type FrameSizes } from "./measure.js";
import { isOpen, panelBoxes } from "./panels.js";
import { SaveState } from "./TopRow.js";
import { useKindInHand } from "./inHand.js";
import { openPlan } from "./views.js";

/** The scales offered for the drawing; the core takes any from 1:10 to 1:50,000. */
const SCALES = [50, 100, 200, 500, 1000, 2000, 5000];

/** The spacing of the reference grid in words: "1 m", "250 mm", "1′-0″". */
function gridWords(step: number, units: ProjectUnits): string {
  if (units.system === "imperial") return formatQuantity(step, "length", units);
  return step >= 1 ? `${String(step)} m` : `${String(Math.round(step * 1000))} mm`;
}

/** Under this width the foot writes the units as signs. */
const ROOMY = 1200;

/** One press of the zoom buttons. */
const CLOSER = 1.25;
/** From this width the foot has room for the limits beside the figures; a press shows them all. */
const LIMITS_FROM = 1240;

/** The limits, and the marks their values carry. */
function useLimits() {
  const results = useShownResults();
  const rows = results === null || isOff("web.rules") ? [] : limitRows(results);
  const marks = [
    ...(rows.some((r) => r.marked) ? [UNVERIFIED] : []),
    ...(rows.some((r) => r.answer !== undefined) ? [BY_ANSWER] : []),
  ].join(", ");
  return { results, rows, marks };
}
const UNVERIFIED = "unverified";

function Figures({ sizes }: { sizes: FrameSizes }) {
  const totals = useSnapshot()?.totals ?? {};
  const { results, rows, marks } = useLimits();
  const units = useUnits();
  const row = (name: "far" | "coverage" | "height") => rows.find((r) => r.name === name);
  const height = row("height");
  const number = (v: number | undefined) => (v === undefined ? "–" : formatNumber(v, 2));
  // The limits as ratios are the core's: the screen divides nothing (backlog 148).
  const limit = (v: number | null | undefined) =>
    v == null || rows.length === 0 ? null : formatNumber(v, 2);
  const all = [
    {
      name: "far",
      word: "FAR",
      value: number(totals.far_achieved),
      of: limit(results?.check.far.base_ratio),
    },
    {
      name: "coverage",
      word: "Coverage",
      value: number(totals.ground_coverage),
      of: limit(results?.check.coverage.ratio),
    },
    ...(height === undefined
      ? []
      : [
          {
            name: "height",
            word: "Height",
            value: showFigure(height.used, "length", units),
            of: height.limit === null ? null : showFigure(height.limit, "length", units),
          },
        ]),
  ].map((f) => ({ ...f, over: rows.some((r) => r.name === f.name && r.outcome === "fail") }));
  // Where there is room for one, the one that breaks its limit is the one to see.
  const shown = sizes.phone ? [all.find((f) => f.over) ?? all[0]] : all;
  const note = rows.length === 0 ? "no limits yet" : marks;
  const words = all
    .map(
      (f) => `${f.word} ${f.value}${f.of === null ? "" : ` of ${f.of}`}${f.over ? ", over" : ""}`,
    )
    .join(", ");
  return (
    <PlainButton
      className="foot-figures"
      aria-label={`Figures: ${words}${note === "" ? "" : `, ${note}`}`}
      data-control="panels.figures.plot-area-footprint-built-up-area-coverage-floor-area-ratio-achieved"
      onClick={() => {
        shellStore.getState().runScreenAction("panel.figures");
      }}
    >
      {shown.map((f) =>
        f === undefined ? null : (
          <span
            key={f.name}
            className={`foot-figure${f.over ? " is-over" : ""}`}
            data-foot={f.name}
          >
            {f.over && <Icon name="warn" size="sm" />}
            {f.word} <b>{f.value}</b>
            {f.of !== null && sizes.width >= LIMITS_FROM && <span> of {f.of}</span>}
          </span>
        ),
      )}
      {note !== "" && !sizes.phone && <span className="foot-note">{note}</span>}
    </PlainButton>
  );
}

function Level({ sizes, all }: { sizes: FrameSizes; all: boolean }) {
  const levels = usePlanning((p) => p.levels);
  const chosen = usePlanning((p) => p.choice.level);
  const list = useViews((s) => s.list);
  const inPlan = usePlanLevel();
  // The 3D view alone shows every level.
  const name = all ? "All levels" : inPlan;
  const label = `Level: ${name}`;
  const face = (
    <>
      {!sizes.phone && <Icon name="level" />}
      <span className="foot-level-name">{name}</span>
    </>
  );
  if (all || levels.length === 0)
    return (
      <span className="foot-reading" data-level aria-label={label} role="note">
        {face}
      </span>
    );
  return (
    <Drop
      label="Level"
      items={ofKind(list, "plan")
        .filter((v) => (v.levels ?? []).length > 0)
        .map((v) => ({
          id: v.key,
          label: v.name,
          checked: v.levels?.includes(chosen) === true,
          onSelect: () => {
            openPlan(shellStore.getState(), v);
          },
        }))}
      button={(open, onClick) => (
        <PlainButton
          className="foot-button"
          aria-label={label}
          aria-expanded={open}
          data-level
          onClick={onClick}
        >
          {face}
          <Icon name="expand" size="sm" />
        </PlainButton>
      )}
    />
  );
}

function styleItems(drawing: WindowKind, now: Look, set: (style: VisualStyle) => void): MenuItem[] {
  return [
    ...(["shaded", "wireframe"] as const).map((style) => ({
      id: style,
      label: style === "shaded" ? "Shaded" : "Wireframe",
      checked: now.style === style,
      onSelect: () => {
        set(style);
      },
    })),
    { id: "detail", label: "Detail", later: "B2" },
  ];
}

const labelSettings = () => {
  shellStore.setState({ focusRequest: ANNOTATION_SETTINGS });
};
const unitSettings = () => {
  shellStore.getState().use(control("manage.manage.project-information-and-units"));
};

export function Foot({ sizes }: { sizes: FrameSizes }) {
  // A longer mark than the usual one takes its room from the switches at the right.
  const free = sizes.width - Math.max(0, sizes.small(useLimits().marks) - sizes.small(UNVERIFIED));
  const short = sizes.short || free < SHORT;
  const state = useShell((s) => s);
  const tools = useModelTools();
  const sheet = useSheet((x) => x.answer);
  const drawing = useKindInHand();
  const look = useLook(drawing ?? "plan");
  const labels = look.labels;
  const seen = drawing === "elevation" || drawing === "section" ? drawnScale[drawing] : scaleBus;
  const scale = useSyncExternalStore(seen.subscribe, seen.get);
  const units = useUnits();
  const grids = gridBus[drawing === "3d" ? "3d" : "plan"];
  const spacing = useSyncExternalStore(grids.subscribe, grids.get);
  const reading =
    spacing === null || units === null || (drawing !== "plan" && drawing !== "3d")
      ? null
      : `Grid ${gridWords(spacing, units)}`;
  // The project's drawing scale: a change like any other, which the history keeps.
  const setProjectScale = (n: number | null) => () => {
    tools
      ?.apply({ name: "project.set_drawing_scale", version: 1, args: { scale: n } })
      .catch((e: unknown) => {
        shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
      });
  };
  // A view with a scale of its own keeps one: the project's is then not on the screen.
  const setScale = (n: number | null) => () => {
    setLook(tools, look, { scale: n }, setProjectScale(n));
  };
  const setStyle = (style: VisualStyle) => {
    setLook(tools, look, { style }, () => {
      if (drawing !== null) shellStore.getState().setStyle(drawing, style);
    });
  };
  const scaled = look.own.scale ?? sheet?.project_scale ?? null;
  const proposed = look.own.scale == null && sheet?.project_proposed === true;
  const scales: MenuItem[] =
    sheet === null
      ? []
      : [
          {
            id: "proposed",
            // A view with its own goes back to that of the project.
            label: look.own.scale == null ? "From the size of the plot" : "As the project",
            heading: "Drawing scale",
            checked: proposed,
            onSelect: setScale(null),
          },
          ...SCALES.map((n) => ({
            id: `1:${String(n)}`,
            label: formatScale(n),
            checked: !proposed && scaled === n,
            onSelect: setScale(n),
          })),
        ];
  const s = shellStore.getState();
  const setLabels = () => {
    setLook(tools, look, { labels: !labels }, () => {
      useSheetChoice.getState().choose({ on: !labels });
    });
  };
  const unitWords =
    units === null ? null : `${lengthName(units.length)}, ${areaName(units.system).toLowerCase()}`;
  const unitSigns = units?.system === "imperial" ? "ft, ft²" : `${units?.length ?? "m"}, m²`;
  const zoom = (factor: number) => () => {
    if (drawing !== null) s.zoomView(drawing, factor);
  };
  const fit = () => {
    if (drawing !== null) s.fitView(drawing);
  };
  const zoomCell = drawing !== null && (
    <div className="foot-cell has-spare" role="group" aria-label="Zoom">
      <IconButton icon="minus" size="sm" label="Zoom out" onClick={zoom(1 / CLOSER)} />
      <span className="foot-reading" data-plan-scale>
        {drawing === "3d" ? "3D" : scale === null ? "–" : formatScale(scale)}
      </span>
      <IconButton icon="plus" size="sm" label="Zoom in" onClick={zoom(CLOSER)} />
      {reading !== null && !short && (
        <span className="foot-spare">
          <span className="foot-reading" data-grid-reading role="note" aria-label={reading}>
            {reading}
          </span>
        </span>
      )}
      <PlainButton className="foot-button" aria-label="Fit" onClick={fit}>
        Fit
      </PlainButton>
    </div>
  );
  const list: MenuItem[] = [
    {
      id: "snap",
      label: "Snap",
      hint: `${state.snap ? "on" : "off"}${reading === null ? "" : `, ${reading.toLowerCase()}`}`,
      onSelect: () => {
        s.setSnap(!state.snap);
      },
    },
    { id: "labels", label: "Labels", hint: labels ? "on" : "off", onSelect: setLabels },
    { id: "label-settings", label: "What the labels show", onSelect: labelSettings },
    ...scales,
    ...(drawing === null
      ? []
      : styleItems(drawing, look, setStyle).map((x, i) =>
          i === 0 ? { ...x, heading: "Drawn as" } : x,
        )),
    ...(sizes.phone && drawing !== null
      ? [
          { id: "in", label: "Zoom in", heading: "Zoom", onSelect: zoom(CLOSER) },
          { id: "out", label: "Zoom out", onSelect: zoom(1 / CLOSER) },
          { id: "fit", label: "Fit", onSelect: fit },
        ]
      : []),
    ...(unitWords === null
      ? []
      : [
          {
            id: "units",
            label: "Units",
            hint: unitWords,
            separatorBefore: true,
            onSelect: unitSettings,
          },
        ]),
  ];
  return (
    <footer className="foot" data-bar="status">
      {sizes.phone && (
        <Drop
          label="Panels"
          items={[
            ...panelBoxes().map((b) => ({
              id: b.id,
              label: b.word,
              checked: isOpen(state, b.id),
              ...(b.control === undefined ? {} : { control: b.control }),
              onSelect: () => {
                shellStore.getState().pressShelf(b.id);
              },
            })),
            {
              id: "ai",
              label: "Arcazar AI",
              checked: s.isLit("ai"),
              onSelect: () => {
                s.runScreenAction("panel.ai");
              },
            },
          ]}
          button={(open, onClick) => (
            <PlainButton className="foot-button" aria-expanded={open} onClick={onClick}>
              <Icon name="layers" />
              Panels
            </PlainButton>
          )}
        />
      )}
      {sizes.phone && <SaveState />}
      <Figures sizes={sizes} />
      <Level sizes={sizes} all={drawing !== null && drawing !== "plan"} />
      <span className="foot-gap" />
      {short ? (
        <>
          {!sizes.phone && zoomCell}
          <Drop
            label="Drawing"
            items={list}
            button={(open, onClick) => (
              <span data-open={open}>
                <IconButton icon="props" label="Snap, labels, style and units" onClick={onClick} />
              </span>
            )}
          />
        </>
      ) : (
        <>
          {drawing !== null && (
            <Drop
              label="Drawn as"
              items={styleItems(drawing, look, setStyle)}
              button={(open, onClick) => (
                <PlainButton
                  className="foot-button"
                  aria-label={`Drawn as: ${look.style}`}
                  aria-expanded={open}
                  onClick={onClick}
                >
                  {look.style === "wireframe" ? "Wireframe" : "Shaded"}
                  <Icon name="expand" size="sm" />
                </PlainButton>
              )}
            />
          )}
          <SwitchButton
            icon="snap"
            word="Snap"
            on={state.snap}
            onClick={() => {
              s.setSnap(!state.snap);
            }}
          />
          <span className="foot-cell">
            <SwitchButton
              icon="text"
              word="Labels"
              on={labels}
              control="view.annotations.show-annotations"
              onClick={setLabels}
            />
            <IconButton
              icon="settings"
              size="sm"
              label="What the labels show"
              control="view.annotations.annotation-settings"
              onClick={labelSettings}
            />
            {scaled !== null && (
              <Drop
                label="Drawing scale"
                items={scales}
                button={(open, onClick) => (
                  <PlainButton
                    className="foot-button"
                    aria-label={`Drawing scale: ${formatScale(scaled)}${proposed ? ", from the size of the plot" : ""}`}
                    aria-expanded={open}
                    data-drawing-scale
                    onClick={onClick}
                  >
                    Sheet {formatScale(scaled)}
                    <Icon name="expand" size="sm" />
                  </PlainButton>
                )}
              />
            )}
          </span>
          {zoomCell}
          {unitWords !== null && (
            <PlainButton
              className="foot-button"
              aria-label={`Units: ${unitWords}. Change them`}
              onClick={unitSettings}
            >
              {free < ROOMY ? unitSigns : unitWords}
            </PlainButton>
          )}
        </>
      )}
    </footer>
  );
}
