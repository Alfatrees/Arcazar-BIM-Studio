/**
 * Shown in a drawing window when the browser cannot draw 3D graphics (WebGL switched off or
 * missing): the window says why it cannot draw, and the rest of the workspace keeps working
 * (B0.5 T26). It stands in the part of the window that the docked panels leave clear.
 */
import { Notice } from "../design/parts.js";
import "./noGraphics.css";

export function NoGraphics({ what }: { what: string }) {
  return (
    <Notice className="no-graphics" data-no-graphics>
      This browser cannot draw the {what}: its 3D graphics (WebGL) are switched off or not
      available. Turn on hardware acceleration in the browser&apos;s settings, or open the project
      in another browser. Everything else here still works.
    </Notice>
  );
}
