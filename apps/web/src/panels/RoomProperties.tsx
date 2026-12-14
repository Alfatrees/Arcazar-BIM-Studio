/**
 * B0.18 R48 (D-122 item 4): the Properties of a selected room. A room is not drawn by the plan's
 * model, so its values are read from the core's `space` answer: its kind, its name, which can be
 * typed (one `object.set_properties` of `arc.name`), and its area, shown by the core in the
 * project's units.
 */
import { useEffect, useState } from "react";
import type {
  ElementPropertiesAnswer,
  ObjectAnswer,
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
  area: string;
}

export function RoomProperties({ id }: { id: string }) {
  const tools = useModelTools();
  const hash = useSnapshot()?.hash;
  const [room, setRoom] = useState<Room | null>(null);

  useEffect(() => {
    if (tools === null) return;
    let live = true;
    void (async () => {
      const o = await tools.query<ObjectAnswer>("object", { id });
      if (o.kind !== "space") return null;
      const s = await tools.query<SpaceInfo>("space", { id });
      const shown = await tools.query<ShowAnswer>("show", {
        values: [{ value: s.area, quantity: "area", context: "drawing" }],
      });
      return { id, name: s.name, area: shown.texts[0] ?? "–" };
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
  }, [tools, id, hash]);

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
      values={[
        { label: "Kind", value: "Room", editable: false },
        { label: "Name", value: room.name, editable: true },
        { label: "Area", value: room.area, editable: false },
      ]}
      onCommit={(label, text) => {
        if (label === "Name") rename(text);
      }}
    />
  );
}
