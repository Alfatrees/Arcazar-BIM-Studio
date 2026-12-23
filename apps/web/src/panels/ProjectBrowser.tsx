/**
 * The Project browser: views by kind, with search (plan 9.1). In B0.5 the ground plan and the
 * south-east 3D view open as tabs in the status bar; the other kinds are listed greyed with
 * their phase (plan 9.9, View). T20 completes it.
 */
import { TextInput } from "../design/parts.js";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../design/controls.js";
import { Tree, type TreeRow } from "../design/Tree.js";
import { control } from "../shell/commands.js";
import type { ViewId } from "../shell/store.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { useSnapshot } from "../state/modelContext.js";

const OPENS: Record<string, ViewId> = { ground: "plan-ground", "south-east": "3d-south-east" };

export function ProjectBrowser() {
  const active = useShell((s) => s.activeView);
  const focusRequest = useShell((s) => s.focusRequest);
  const [query, setQuery] = useState("");
  const [shut, setShut] = useState<Set<string>>(new Set(["sections"]));
  const search = useRef<HTMLInputElement>(null);
  const searchControl = control("panels.project-browser.views-by-kind-with-search");

  useEffect(() => {
    if (focusRequest === "views-search") {
      search.current?.focus();
      shellStore.getState().clearFocusRequest();
    }
  }, [focusRequest]);

  const floors = Math.max(
    1,
    ...(useSnapshot()?.objects ?? []).map((o) => {
      const p = o.answer?.parameters as { floors?: unknown } | undefined;
      return o.kind === "block" && typeof p?.floors === "number" ? p.floors : 1;
    }),
  );
  const open = (id: string) => !shut.has(id);
  const rows: TreeRow[] = [
    { id: "views", label: "Views", depth: 0, open: open("views") },
    { id: "plans", label: "Plans", depth: 1, open: open("plans") },
    { id: "ground", label: "Ground", depth: 2, chosen: active === "plan-ground" },
    // The floors above the ground that the elements really have.
    ...(floors > 1
      ? [
          {
            id: "levels",
            label: floors === 2 ? "Level 1" : `Level 1 to ${String(floors - 1)}`,
            depth: 2 as const,
            later: "B2",
            note: "B2",
            fact: true,
          },
        ]
      : []),
    {
      id: "elevations",
      label: "Elevations",
      depth: 1,
      open: open("elevations"),
      later: "B3",
      note: "B3",
    },
    ...["North", "South", "East", "West"].map((side): TreeRow => ({
      id: side,
      label: side,
      depth: 2,
      later: "B3",
    })),
    {
      id: "sections",
      label: "Sections",
      depth: 1,
      open: open("sections"),
      later: "B3",
      note: "B3",
    },
    { id: "3d", label: "3D views", depth: 1, open: open("3d") },
    { id: "south-east", label: "South-east", depth: 2, chosen: active === "3d-south-east" },
    { id: "sheets", label: "Sheets", depth: 0, open: false, later: "B5", note: "B5" },
    { id: "schedules", label: "Schedules", depth: 0, open: false, later: "B2", note: "B2" },
    { id: "types", label: "Types and materials", depth: 0, open: false, later: "B2", note: "B2" },
    { id: "linked", label: "Linked files", depth: 0, open: false, later: "B3", note: "B3" },
  ];
  const parents: Record<string, string> = {
    plans: "views",
    ground: "plans",
    levels: "plans",
    elevations: "views",
    North: "elevations",
    South: "elevations",
    East: "elevations",
    West: "elevations",
    sections: "views",
    "3d": "views",
    "south-east": "3d",
  };
  const hidden = (id: string): boolean => {
    const parent = parents[id];
    return parent !== undefined && (!open(parent) || hidden(parent));
  };
  const needle = query.trim().toLowerCase();
  const visible = rows.filter((r) =>
    needle === "" ? !hidden(r.id) : r.label.toLowerCase().includes(needle),
  );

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
          data-control={searchControl.id}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
      </label>
      <Tree
        label="Views"
        rows={visible}
        onToggle={(id) => {
          const next = new Set(shut);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          setShut(next);
        }}
        onChoose={(id) => {
          const view = OPENS[id];
          if (view !== undefined) shellStore.getState().openView(view);
        }}
      />
    </>
  );
}
