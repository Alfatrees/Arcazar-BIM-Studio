/**
 * The panel Layers of the new screen (B0.28 R11): the tree with a search. The eye shows and hides
 * a layer; its name opens what else can be done with it, in words. Show, faint and only this
 * belong to the view on the screen; a lock belongs to the project and holds for everybody.
 */
import { useState } from "react";
import { Fold } from "../design/boxes.js";
import { Button, Field, Icon, IconButton } from "../design/controls.js";
import { Notice, TextInput } from "../design/parts.js";
import { Tree, type TreeRow } from "../design/Tree.js";
import { LAYER_TREE } from "../panels/Layers.js";
import { layerShown } from "../shell/layers.js";
import { useInHand } from "../shell/frame/inHand.js";
import { shellStore } from "../shell/useShell.js";
import type { LayerStates } from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";
import {
  choiceOf,
  hideAll,
  isFaint,
  lineage,
  lockOf,
  showAll,
  toggleAlone,
  toggleFaint,
  toggleShown,
} from "./layers.js";

import { keepSettings, useViews } from "./store.js";

const say = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};
const nameOf = (id: string | undefined) => LAYER_TREE.find((r) => r.id === id)?.label ?? "";

export function LayersPanel() {
  const tools = useModelTools();
  const { view } = useInHand();
  const { locked, sets } = useViews((s) => s.layers);
  const [shut, setShut] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [setsOpen, setSetsOpen] = useState(true);
  if (tools === null) return null;
  const states = view?.settings?.layers ?? {};
  const keep = (layers: LayerStates) => {
    if (view === undefined) return;
    const none = Object.keys(layers).length === 0;
    keepSettings(tools, view, { layers: none ? null : layers }).catch(say);
  };
  const lock = (layer: string, on: boolean) => {
    tools.apply({ name: "layer.lock", version: 1, args: { layer, locked: on } }).catch(say);
  };
  const keepSet = (name: string, of: LayerStates | null) => {
    const args = { name, ...(of === null ? {} : { states: of }) };
    tools.apply({ name: "layer.keep_set", version: 1, args }).catch(say);
  };
  const needle = query.trim().toLowerCase();
  const found = LAYER_TREE.filter((r) => r.label.toLowerCase().includes(needle)).map((r) => r.id);
  const inSight = (r: (typeof LAYER_TREE)[number]) =>
    needle === ""
      ? !lineage(r.id)
          .slice(1)
          .some((l) => shut.includes(l))
      : found.some((id) => lineage(id).includes(r.id)) ||
        lineage(r.id).some((l) => found.includes(l));
  const choice = choiceOf(states);
  const rows = LAYER_TREE.filter(inSight).map(({ id, label, depth, later, branch }): TreeRow => {
    if (later !== undefined) return { id, label, depth, later, note: later };
    const held = lockOf(locked, id);
    const says = [
      ...(states.solo === id ? ["only this"] : []),
      ...(isFaint(states, id) ? ["faint"] : []),
      ...(held === undefined ? [] : ["locked"]),
    ];
    return {
      id,
      label,
      depth,
      ...(branch === true ? { open: !shut.includes(id) } : {}),
      ...(says.length === 0 ? {} : { note: says.join(", ") }),
      ...(id === chosen ? { chosen: true } : {}),
      ...(view === undefined ? {} : { visible: layerShown(choice, id) }),
    };
  });
  const more = (id: string) => {
    const held = lockOf(locked, id);
    return (
      <div className="layer-more" role="group" aria-label={nameOf(id)}>
        {view !== undefined && (
          <>
            <Button
              pressed={isFaint(states, id)}
              onClick={() => {
                keep(toggleFaint(states, id));
              }}
            >
              Faint
            </Button>
            <Button
              pressed={states.solo === id}
              onClick={() => {
                keep(toggleAlone(states, id));
              }}
            >
              Only this
            </Button>
          </>
        )}
        {/* The buildable volume follows the rules and the plot: there is nothing in it to lock. */}
        {id === "envelope" ? null : held === undefined || held === id ? (
          <Button
            pressed={held === id}
            onClick={() => {
              lock(id, held === undefined);
            }}
          >
            {held === id ? "Unlock" : "Lock"}
          </Button>
        ) : (
          <span className="panel-note">Locked with {nameOf(held)}</span>
        )}
      </div>
    );
  };
  return (
    <>
      <label className="search-box">
        <Icon name="search" size="sm" />
        <TextInput
          look="bare"
          type="search"
          aria-label="Search layers"
          placeholder="Search layers"
          value={query}
          onChange={(e) => {
            setQuery(e.currentTarget.value);
          }}
        />
      </label>
      {view === undefined ? (
        <Notice>Open a plan, an elevation, a section or 3D to choose what it shows.</Notice>
      ) : (
        <>
          <p className="panel-note">
            What <strong>{view.name}</strong> shows. Each view keeps its own; a lock is the
            project’s and holds for everybody, the agents too.
          </p>
          <div className="actions">
            <Button
              onClick={() => {
                keep(showAll(states));
              }}
            >
              Show all
            </Button>
            <Button
              onClick={() => {
                keep(hideAll(states));
              }}
            >
              Hide all
            </Button>
          </div>
        </>
      )}
      {rows.length === 0 && <p className="panel-note">No layer has this name.</p>}
      <Tree
        label="Layers"
        rows={rows}
        more={more}
        onToggle={(id) => {
          setShut(shut.includes(id) ? shut.filter((x) => x !== id) : [...shut, id]);
        }}
        onChoose={(id) => {
          setChosen(chosen === id ? null : id);
        }}
        onVisible={(id) => {
          keep(toggleShown(states, id));
        }}
      />
      {view !== undefined && (
        <Fold
          title="Kept sets"
          {...(sets.length === 0 ? {} : { note: String(sets.length) })}
          open={setsOpen}
          onToggle={() => {
            setSetsOpen(!setsOpen);
          }}
        >
          <p className="panel-note">
            Keep what is shown now under a name, and use it in any view of this project.
          </p>
          {sets.map((s) => (
            <div key={s.name} className="shelf-pair">
              <Button
                tone="quiet"
                className="shelf-row"
                label={`Use the set ${s.name}`}
                onClick={() => {
                  keep(s.states);
                }}
              >
                {s.name}
              </Button>
              <IconButton
                icon="del"
                label={`Delete the set ${s.name}`}
                onClick={() => {
                  keepSet(s.name, null);
                }}
              />
            </div>
          ))}
          <Field
            label="Keep as"
            name="Name of a new set of layers"
            value=""
            onCommit={(name) => {
              if (name.trim() !== "") keepSet(name, states);
            }}
          />
        </Fold>
      )}
    </>
  );
}
