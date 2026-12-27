/**
 * The panel Views (B0.24 R35, B0.28 R10): every plan, elevation and section, the 3D view, plan and
 * 3D, and the tables of the programme, each opened by one press, with a search over all of them;
 * below them the settings of the view on the screen. What later packages build
 * stands in its group, grey, with its phase.
 */
import { useEffect, useRef, useState } from "react";
import { Fold, PlannedRow } from "../../design/boxes.js";
import { Icon, IconButton } from "../../design/controls.js";
import type { IconName } from "../../design/icons.js";
import { Empty, ListItem, TextInput } from "../../design/parts.js";
import { usePlanning } from "../../planning/store.js";
import { control, laterOnNew } from "../commands.js";
import type { DrawnKind, ProgrammeTab, ViewKind } from "../store.js";
import { isOff } from "../switches.js";
import { shellStore, useShell } from "../useShell.js";
import type { View } from "../../state/generated/core-api.js";
import { ofKind, openOf, planOf, useViews } from "../../views/store.js";
import { useInHand } from "./inHand.js";
import { ViewSettings } from "../../views/ViewSettings.js";
import { chosenView, chooseView, kindsShown, openPlan, showView } from "./views.js";

interface Row {
  id: string;
  label: string;
  icon: IconName;
  /** Undefined for what comes later. */
  open?: () => void;
  on?: boolean;
  /** The level of the model, which has Parameters of its own. */
  level?: string;
  later?: string;
  control?: string;
}

const planned = (id: string, icon: IconName, label = control(id).label): Row => {
  const later = laterOnNew(control(id));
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
  const list = useViews((v) => v.list);
  const drawn = useShell((s) => s.drawn);
  const [query, setQuery] = useState("");
  const [shut, setShut] = useState<string[]>(["settings"]);
  const settings = useRef<HTMLDivElement>(null);
  const settingsOpen = !shut.includes("settings");
  // Closed, their line stays in sight at the lower edge; opened, they come into view.
  useEffect(() => {
    if (settingsOpen) settings.current?.scrollIntoView({ block: "start" });
  }, [settingsOpen]);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusRequest !== "views-search") return;
    search.current?.focus();
    shellStore.getState().clearFocusRequest();
  }, [focusRequest]);

  const { kind, view: open } = useInHand();
  const now = chosenView({ windows, views, activeView });
  const s = shellStore.getState();
  const kinds = useShell(kindsShown).split(" ") as ViewKind[];
  const planShown = kinds.includes("plan");
  const plan = planOf(list, level);
  const planRow = (v: View): Row => ({
    id: v.key,
    label: v.name,
    icon: "planView",
    on: planShown && v.key === plan?.key,
    open: () => {
      openPlan(shellStore.getState(), v);
    },
    ...levelOf(v),
  });
  /** The level itself, which has Parameters: that of the element worked on, else the first. */
  const levelOf = (v: View) => {
    const all = levels.filter((l) => v.levels?.includes(l.id) === true);
    const one = all.find((l) => l.id === level) ?? all[0];
    return one === undefined ? {} : { level: one.id };
  };
  const drawnRows = (kind: DrawnKind): Row[] => [
    ...ofKind(list, kind).map((v): Row => ({
      id: v.key,
      label: v.name,
      icon: kind,
      on: kinds.includes(kind) && openOf(list, kind, drawn[kind])?.key === v.key,
      open: () => {
        showView(shellStore.getState(), kind, v.key);
      },
    })),
    {
      id: `draw-${kind}`,
      label: kind === "elevation" ? "Draw an elevation line" : "Draw a section line",
      icon: "plus",
      open: () => {
        shellStore.getState().use(control(`view.views.${kind}-line`));
      },
    },
  ];
  const plans = ofKind(list, "plan");
  const groups: { id: string; title: string; rows: Row[] }[] = [
    {
      id: "site",
      title: "Site plan",
      rows: plans.filter((v) => (v.levels ?? []).length === 0).map(planRow),
    },
    {
      id: "plans",
      title: "Plans",
      rows: plans.filter((v) => (v.levels ?? []).length > 0).map(planRow),
    },
    {
      id: "model",
      title: "3D",
      rows: [
        {
          id: "3d",
          label: "Whole project",
          icon: "view3d",
          on: now !== "both" && kinds.includes("3d"),
          open: () => {
            showView(s, "3d");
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
      rows: [...drawnRows("elevation"), ...drawnRows("section")],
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
  const toggle = (id: string) => {
    setShut(shut.includes(id) ? shut.filter((x) => x !== id) : [...shut, id]);
  };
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
            toggle(g.id);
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
                {r.level !== undefined && (
                  <IconButton
                    icon="settings"
                    size="sm"
                    label={`Parameters of ${r.label}`}
                    onClick={() => {
                      shellStore.getState().choose(r.level ?? r.id, r.label);
                    }}
                  />
                )}
              </div>
            ),
          )}
        </Fold>
      ))}
      {open !== undefined && kind !== null && needle === "" && (
        <div ref={settings} className="view-settings-line" data-open={settingsOpen}>
          <Fold
            title={`Settings of ${open.name}`}
            open={settingsOpen}
            onToggle={() => {
              toggle("settings");
            }}
          >
            <ViewSettings key={open.key} view={open} kind={kind} />
          </Fold>
        </div>
      )}
    </>
  );
}
