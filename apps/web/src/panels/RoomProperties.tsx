/**
 * B0.18 R48 (D-122 item 4): the Properties of a selected room. A room is not drawn by the plan's
 * model, so its values are read from the core's `space` answer: its kind, its name, which can be
 * typed (one `object.set_properties` of `arc.name`), and its area, shown by the core in the
 * project's units. B0.18 review of T14: a selected grid shows its kind and the core's name for it
 * ("Grid 1").
 */
import { useEffect, useState } from "react";
import type {
  ElementPropertiesAnswer,
  ObjectAnswer,
  Readiness,
  ShowAnswer,
  SpaceInfo,
} from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { shellStore } from "../shell/useShell.js";
import { Properties } from "./Properties.js";

const failure = (e: unknown) => (e instanceof Error ? e.message : String(e));

interface Room {
  id: string;
  name: string;
  /** Null for a grid, which has no area. */
  area: string | null;
  kind: "Room" | "Grid";
}

export function RoomProperties({ id }: { id: string }) {
  const tools = useModelTools();
  const revision = useSnapshot()?.revision;
  const [room, setRoom] = useState<Room | null>(null);

  useEffect(() => {
    if (tools === null) return;
    let live = true;
    void (async () => {
      const o = await tools.query<ObjectAnswer>("object", { id });
      if (o.kind === "grid") {
        // A grid is named by the core: its name, or its kind and number (B0.18 R29).
        const [ready] = await tools.query<Readiness[]>("readiness", { element: id });
        return { id, name: ready?.name ?? "", area: null, kind: "Grid" as const };
      }
      if (o.kind !== "space") return null;
      const s = await tools.query<SpaceInfo>("space", { id });
      const shown = await tools.query<ShowAnswer>("show", {
        values: [{ value: s.area, quantity: "area", context: "drawing" }],
      });
      return { id, name: s.name, area: shown.texts[0] ?? "–", kind: "Room" as const };
    })().then(
      (r) => {
        if (live) setRoom(r);
      },
      () => {
        if (live) setRoom(null);
      },
    );
    return () => {
      live = false;
    };
  }, [tools, id, revision]);

  if (tools === null || room === null || room.id !== id) return <Properties />;
  const rename = (text: string) => {
    void (async () => {
      const seen = await tools.query<ElementPropertiesAnswer>("element_properties", {
        element: id,
      });
      await tools.apply({
        name: "object.set_properties",
        version: 1,
        args: {
          lines: [
            { element: id, property: "arc.name", value: text.trim(), seen_at: seen.position },
          ],
        },
      });
    })().catch((e: unknown) => {
      shellStore.getState().setStatus(`Name: ${failure(e)}`);
    });
  };
  return (
    <Properties
      object={id}
      values={
        room.area === null
          ? [
              { label: "Kind", value: room.kind, editable: false },
              { label: "Name", value: room.name, editable: false },
            ]
          : [
              { label: "Kind", value: room.kind, editable: false },
              { label: "Name", value: room.name, editable: true },
              { label: "Area", value: room.area, editable: false },
            ]
      }
      onCommit={(label, text) => {
        if (label === "Name") rename(text);
      }}
    />
  );
}
