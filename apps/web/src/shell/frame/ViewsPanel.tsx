/**
 * The panel Views (B0.24 R35): the plan of each level, the 3D view, both, and the tables of the
 * programme, each opened by one press, with a search over all of them. What later packages build
 * stands in its group, grey, with its phase.
 */
import { useEffect, useRef, useState } from "react";
import { Fold, PlannedRow } from "../../design/boxes.js";
import { Icon, IconButton } from "../../design/controls.js";
import type { IconName } from "../../design/icons.js";
import { Empty, ListItem, TextInput } from "../../design/parts.js";
import { usePlanning } from "../../planning/store.js";
import { control, laterOf } from "../commands.js";
import type { ProgrammeTab } from "../store.js";
import { isOff } from "../switches.js";
import { shellStore, useShell } from "../useShell.js";
import { usePlanLevel } from "../WindowHost.js";
import { chosenView, chooseView } from "./views.js";

interface Row {
  id: string;
  label: string;
  icon: IconName;
  /** Undefined for what comes later. */
  open?: () => void;
  on?: boolean;
  /** A level of the model, which has Parameters of its own. */
  level?: boolean;
  later?: string;
  control?: string;
}

const planned = (id: string, icon: IconName, label = control(id).label): Row => {
  const later = laterOf(control(id));
  return { id, label, icon, control: id, ...(later === undefined ? {} : { later }) };
};

const TABLES: [ProgrammeTab, string, IconName][] = [
  ["schedule", "Area schedule", "areas"],
  ["rooms", "Room list", "roomList"],
  ["targets", "Area targets", "targets"],
  ["matrix", "Adjacency matrix", "matrix"],
];

export function ViewsPanel() {
  const windows = useShell((s) => s.windows);
  const views = useShell((s) => s.views);
  const activeView = useShell((s) => s.activeView);
  const programmeTab = useShell((s) => s.programmeTab);
  const focusRequest = useShell((s) => s.focusRequest);
  const levels = usePlanning((p) => p.levels);
  const level = usePlanning((p) => p.choice.level);
  const inPlan = usePlanLevel();
  const [query, setQuery] = useState("");
  const [shut, setShut] = useState<string[]>([]);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusRequest !== "views-search") return;
    search.current?.focus();
    shellStore.getState().clearFocusRequest();
  }, [focusRequest]);

  const now = chosenView({ windows, views, activeView });
  const s = shellStore.getState();
  const planShown = now === "plan" || now === "both" || now === "plan-programme";
  const openPlan = (id?: string) => () => {
    if (id !== undefined) usePlanning.getState().choose({ level: id });
    if (!planShown) chooseView(shellStore.getState(), "plan");
  };
  const groups: { id: string; title: string; rows: Row[] }[] = [
    {
      id: "plans",
      title: "Plans",
      rows:
        levels.length === 0
          ? [{ id: "ground", label: inPlan, icon: "planView", on: planShown, open: openPlan() }]
          : levels.map((l) => ({
              id: l.id,
              level: true,
              label: l.label,
              icon: "planView" as const,
              on: planShown && (level === "" ? l.label === inPlan : l.id === level),
              open: openPlan(l.id),
            })),
    },
    {
      id: "model",
      title: "3D",
      rows: [
        {
          id: "3d",
          label: "Whole project",
          icon: "view3d",
          on: now === "3d",
          open: () => {
            chooseView(s, "3d");
          },
        },
        {
          id: "both",
          label: "Plan and 3D side by side",
          icon: "twoWindows",
          on: now === "both",
          open: () => {
            chooseView(s, "both");
          },
        },
        planned("view.views.saved-3d-views", "camera"),
      ],
    },
    {
      id: "facades",
      title: "Elevations and sections",
      rows: [
        planned("view.views.elevations", "elevation"),
        planned("view.views.sections", "section"),
      ],
    },
    {
      id: "tables",
      title: "Tables",
      rows: [
        ...(isOff("web.programme")
          ? []
          : TABLES.map(([tab, label, icon]) => ({
              id: tab,
              label,
              icon,
              on: (now === "programme" || now === "plan-programme") && programmeTab === tab,
              open: () => {
                s.runScreenAction(`programme.${tab}`);
              },
            }))),
        planned("view.views.schedules", "schedules"),
      ],
    },
    {
      id: "sheets",
      title: "Sheets and linked files",
      rows: [
        planned("annotate.annotate.sheets-and-title-blocks", "sheets"),
        planned("file.import.ifc-as-a-reference", "link"),
      ],
    },
  ];
  const needle = query.trim().toLowerCase();
  const found = groups
    .map((g) => ({ ...g, rows: g.rows.filter((r) => r.label.toLowerCase().includes(needle)) }))
    .filter((g) => g.rows.length > 0);
  return (
    <>
      <label className="search-box">
        <Icon name="search" size="sm" />
        <TextInput
          look="bare"
          ref={search}
          type="search"
          aria-label="Search views"
          placeholder="Search views"
          data-control="panels.project-browser.views-by-kind-with-search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
      </label>
      {found.length === 0 && <Empty>No view has this name.</Empty>}
      {found.map((g) => (
        <Fold
          key={g.id}
          title={g.title}
          open={needle !== "" || !shut.includes(g.id)}
          onToggle={() => {
            setShut(shut.includes(g.id) ? shut.filter((x) => x !== g.id) : [...shut, g.id]);
          }}
        >
          {g.rows.map((r) =>
            r.open === undefined ? (
              <PlannedRow
                key={r.id}
                icon={r.icon}
                label={r.label}
                later={r.later ?? ""}
                {...(r.control === undefined ? {} : { control: r.control })}
              />
            ) : (
              <div key={r.id} className="shelf-pair">
                <ListItem
                  className="shelf-row"
                  aria-current={r.on === true ? "page" : undefined}
                  onClick={r.open}
                >
                  <Icon name={r.icon} />
                  <span>{r.label}</span>
                </ListItem>
                {r.level === true && (
                  <IconButton
                    icon="settings"
                    size="sm"
                    label={`Parameters of ${r.label}`}
                    onClick={() => {
                      shellStore.getState().choose(r.id, r.label);
                    }}
                  />
                )}
              </div>
            ),
          )}
        </Fold>
      ))}
    </>
  );
}
