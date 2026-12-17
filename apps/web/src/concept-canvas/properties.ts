/**
 * B0.5 T18: a value typed into Properties, as the one command that sets it. Width and depth
 * resize a box; rotation turns it (the typed angle is turned into radians by the core's `angle`
 * function before it arrives here); the rest are the core's named parameters.
 */
import type { RawCommand } from "../state/generated/core-api.js";
import type { Shape } from "./gestures.js";

const PARAMETERS = new Set(["label", "name", "target_area", "area", "floors", "floor_height"]);

export function propertyCommand(
  id: string,
  shape: Shape | null,
  name: string,
  value: number | string,
): RawCommand {
  if (PARAMETERS.has(name)) {
    return { name: "object.set_parameter", version: 1, args: { id, name, value } };
  }
  if (shape?.type === "box" && typeof value === "number") {
    if (name === "width" || name === "depth") {
      const size = { width: shape.width, depth: shape.depth, [name]: value };
      return { name: "object.transform", version: 1, args: { id, size } };
    }
    if (name === "rotation") {
      return {
        name: "object.transform",
        version: 1,
        args: { id, rotate: value - shape.rotation, with_contents: true },
      };
    }
  }
  throw new Error(`no property ${name} here`);
}
