/**
 * The row of tools of the new screen (B0.24 R16): "Select and edit" at the left of every tab, then
 * the groups of the open tab. What finds no room stands behind its group's arrow (`fit.ts`); a
 * planned tool is always in sight or one press away, grey, with its phase.
 */
import { useSheetChoice } from "../../annotations/store.js";
import { ToolBox } from "../../design/boxes.js";
import { IconButton } from "../../design/controls.js";
import type { MenuItem } from "../../design/Menu.js";
import {
  control,
  controls,
  controlsOf,
  laterOnNew,
  RIBBON_TABS,
  type Control,
} from "../commands.js";
import { fitRow, type RowGroup, type RowPart } from "../fit.js";
import { isOn } from "../Ribbon.js";
import { groupOff, toolOff } from "../switches.js";
import { shellStore, useShell } from "../useShell.js";
import { Drop } from "./Drop.js";
import { twoLines, type FrameSizes } from "./measure.js";

/** Shorter words for the row; the list and the name on hover have the full ones. */
const SHORT: Record<string, string> = {
  "mechanical.mechanical.systems-including-heating-ventilation-and-air-conditioning": "Systems",
  "site.context.roads-and-neighbouring-buildings": "Roads, neighbours",
  "site.edges.edge-roles-and-road-widths": "Front and roads",
  "analyze.analyze.quantities-and-bill-of-quantities": "Quantities",
  "analyze.analyze.feasibility-and-rough-cost": "Rough cost",
  "analyze.analyze.cost-plan-and-programme": "Cost plan",
  "analyze.analyze.clash-check-and-review": "Clash check",
  "analyze.analyze.exchange-of-issues-with-consultants": "Issue exchange",
  "analyze.analyze.comments-and-review-by-others": "Comments",
  "render.render.ai-render-from-the-live-view": "AI render",
  "render.render.high-resolution-output-and-film": "Film, high resolution",
  "electrical.electrical.containment-tray-and-conduit": "Tray and conduit",
  "view.views.plan-of-the-ground-level": "Ground plan",
  "manage.manage.project-information-and-units": "Project and units",
  "manage.manage.building-status-existing-proposed-demolished": "Building status",
};

/** F58: where this row stands, the screen is open, so the tool would do nothing. The way back from
 * the other two states is F4, the settings button and "Show the tools". */
const SCREEN_OPEN = "view.screen-state.open";

/** The tools of the open tab by group. Concept's own Edit group is the box at the left. */
export function groupsOf(tab: string): { name: string; label: string; tools: Control[] }[] {
  return (RIBBON_TABS.find((t) => t.name === tab)?.groups ?? [])
    .filter((g) => !groupOff(tab, g.name) && !(tab === "Concept" && g.name === "Edit"))
    .map((g) => ({
      name: g.name,
      label: g.label,
      tools: controlsOf(tab, g.name).filter((c) => !toolOff(c.id) && c.id !== SCREEN_OPEN),
    }))
    .filter((g) => g.tools.length > 0);
}

function press(c: Control) {
  shellStore.getState().use(c);
}

const item = (c: Control): MenuItem => {
  const later = laterOnNew(c);
  return {
    id: c.id,
    label: c.label,
    control: c.id,
    ...(later === undefined ? {} : { later }),
    // F55: folded into the list of its group, it opens its own list there.
    ...(c.id === PLANNED ? { items: plannedList() } : {}),
    onSelect: () => {
      press(c);
    },
  };
};

/** Lists of tools under the names of their groups. */
const listOf = (groups: { label: string; tools: Control[] }[]): MenuItem[] =>
  groups.flatMap((g) =>
    g.tools.map((c, i) => (i === 0 ? { ...item(c), heading: g.label } : item(c))),
  );

const PLANNED = "view.panels.planned-tools";

/** Every tool that arrives later, by tab: on the new screen they show without being asked for. */
const plannedList = (): MenuItem[] =>
  listOf(
    RIBBON_TABS.map((t) => ({
      label: t.name,
      tools: controls.filter((c) => c.tab === t.name && laterOnNew(c) !== undefined),
    })),
  );

/** One tool with its word. */
function Tool({ c, sizes }: { c: Control; sizes: FrameSizes }) {
  const state = useShell((s) => s);
  useSheetChoice((s) => s.on);
  const later = laterOnNew(c);
  const word = twoLines(SHORT[c.id] ?? c.label, sizes.small);
  if (c.id === PLANNED)
    return (
      <Drop
        label="Planned tools"
        items={plannedList()}
        button={(open, onClick) => (
          <ToolBox
            icon={c.icon}
            word={twoLines("Planned tools", sizes.small)}
            label="Planned tools"
            control={c.id}
            expanded={open}
            onClick={onClick}
          />
        )}
      />
    );
  const on = isOn(c, state);
  return (
    <ToolBox
      icon={c.icon}
      word={word}
      label={c.label}
      control={c.id}
      // With no tool in hand a click selects, and Select says so.
      inHand={state.activeTool === c.id || (c.id === SELECT && state.activeTool === null)}
      {...(on === undefined ? {} : { on })}
      {...(later === undefined ? {} : { later })}
      onClick={() => {
        press(c);
      }}
    />
  );
}

const SELECT = "home.select.select";
const EDIT_GROUPS = ["Clipboard", "Select", "Modify", "Measure"];

/** Select, Move, and the list of the other tools that work on what is chosen. */
function EditGroup({ sizes }: { sizes: FrameSizes }) {
  const activeTool = useShell((s) => s.activeTool);
  const inRow = [SELECT, "home.modify.move"];
  const held =
    activeTool?.startsWith("home.") === true && !inRow.includes(activeTool)
      ? control(activeTool)
      : null;
  return (
    <div className="tool-set" role="group" aria-label="Select and edit">
      <div className="tool-set-row">
        {inRow.map((id) => (
          <Tool key={id} c={control(id)} sizes={sizes} />
        ))}
        <Drop
          label="Edit"
          items={listOf(EDIT_GROUPS.map((g) => ({ label: g, tools: controlsOf("Home", g) })))}
          button={(open, onClick) => (
            <ToolBox
              icon={held?.icon ?? "props"}
              word={held?.label ?? "Edit"}
              label={held === null ? "Edit" : `Edit: ${held.label}`}
              expanded={open}
              inHand={held !== null}
              onClick={onClick}
            />
          )}
        />
      </div>
      <span className="tool-set-name" aria-hidden="true">
        Select and edit
      </span>
    </div>
  );
}

function ToolSet(p: { label: string; tools: Control[]; part: RowPart; sizes: FrameSizes }) {
  const { label, tools, part, sizes } = p;
  const all = `All ${String(tools.length)} tools of ${label}`;
  const [first] = tools;
  return (
    <div className="tool-set" role="group" aria-label={label}>
      <div className="tool-set-row">
        {part.shut ? (
          <Drop
            label={all}
            items={tools.map(item)}
            button={(open, onClick) => (
              <ToolBox
                icon={first?.icon ?? "more"}
                word={label}
                label={all}
                expanded={open}
                onClick={onClick}
              />
            )}
          />
        ) : (
          <>
            {tools
              .filter((c) => part.words.includes(c.id))
              .map((c) => (
                <Tool key={c.id} c={c} sizes={sizes} />
              ))}
            {part.signs.length > 0 && (
              <div className="tool-signs">
                {tools
                  .filter((c) => part.signs.includes(c.id))
                  .map((c) => (
                    <IconButton
                      key={c.id}
                      kind="tool"
                      icon={c.icon}
                      label={c.label}
                      control={c.id}
                      later={laterOnNew(c) ?? c.phase}
                    />
                  ))}
              </div>
            )}
            {part.signs.length + part.hidden > 0 && (
              <Drop
                label={all}
                items={tools.map(item)}
                button={(open, onClick) => (
                  <span className="tool-more" data-open={open}>
                    <IconButton icon="chevronDown" size="sm" label={all} onClick={onClick}>
                      {part.hidden > 0 && <span className="tool-more-count">+{part.hidden}</span>}
                    </IconButton>
                  </span>
                )}
              />
            )}
          </>
        )}
      </div>
      <span className="tool-set-name" aria-hidden="true">
        {part.shut ? `${String(tools.length)} tools` : label}
      </span>
    </div>
  );
}

export function ToolsRow({ sizes }: { sizes: FrameSizes }) {
  const tab = useShell((s) => s.ribbonTab);
  const groups = groupsOf(tab);
  const { token, small } = sizes;
  const edge = token("--space-4") * 2;
  const box = (word: string) =>
    Math.max(token("--tool-word"), ...twoLines(word, small).split("\n").map(small)) + edge;
  const row: RowGroup[] = groups.map((g) => ({
    name: g.name,
    label: small(g.label),
    tools: g.tools.map((c) => ({
      id: c.id,
      width: box(SHORT[c.id] ?? c.label),
      later: laterOnNew(c) !== undefined,
    })),
  }));
  // The first group, its edges and the button that folds the row.
  const first = box("Select") + box("Move") + box("Bearings") + edge * 2;
  const room = sizes.width - first - token("--control-height") - edge * 2;
  const parts = sizes.phone
    ? []
    : fitRow(row, room, {
        sign: token("--tool-sign"),
        arrow: token("--tool-arrow"),
        shut: token("--tool-word") + edge,
        pad: edge + token("--hairline"),
        signs: !sizes.touch,
      });
  const total = groups.reduce((n, g) => n + g.tools.length, 0);
  return (
    <div className="tools-row" data-bar="tools" role="tabpanel" aria-label={`${tab} tools`}>
      <EditGroup sizes={sizes} />
      {sizes.phone ? (
        <div className="tool-set" role="group" aria-label={`${tab} tools`}>
          <div className="tool-set-row">
            <Drop
              label={`${tab} tools`}
              items={listOf(groups)}
              button={(open, onClick) => (
                <ToolBox icon="more" word={`${tab} tools`} expanded={open} onClick={onClick} />
              )}
            />
          </div>
          <span className="tool-set-name" aria-hidden="true">
            {total} in all
          </span>
        </div>
      ) : (
        groups.map((g, i) => {
          const part = parts[i];
          return part === undefined ? null : (
            <ToolSet key={`${tab}/${g.name}`} {...g} part={part} sizes={sizes} />
          );
        })
      )}
      <span className="tools-fold">
        <IconButton
          icon="expand"
          label="Fold the row of tools"
          tip="Fold the row of tools (F4)"
          onClick={() => {
            shellStore.getState().toggleCollapsed();
          }}
        />
      </span>
    </div>
  );
}
