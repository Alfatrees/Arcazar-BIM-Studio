/**
 * B0.5 T19, B0.18 T17: the view cube, top right of the 3D window, within 72 by 72 px (R41).
 * Its six faces lie unfolded as on a plan, north up: Top in the middle, Back (from the north)
 * above it, Front (from the south) below, Left (from the west) and Right (from the east) beside
 * it, Bottom at the lower left; the corner button at the lower right goes back to the
 * south-east view the window opens with. Every face can be clicked at any time, so each of the
 * six views is one click away, and its letter is never mirrored (R30). The face nearest the
 * camera's direction is marked current (R43). Keyboard: Tab to the cube, the arrow keys move
 * between the faces, Enter chooses.
 */
import { PlainButton } from "../design/parts.js";
import { useRef, type KeyboardEvent } from "react";
import { tooltip } from "../design/Tooltip.js";
import type { Orbit } from "./orbit.js";
import { nearestFace, SOUTH_EAST, type FaceId, FACE_VIEWS } from "./orbit.js";

interface ViewCubeProps {
  orbit: Orbit;
  /** The middle of the drawn model, from which the current face is judged (R43). */
  centre?: [number, number, number];
  onChoose: (azimuth: number, elevation: number) => void;
}

/** The faces in keyboard order, with the letter drawn, the name (D-125 item 2) and the cell. */
const FACES: { id: FaceId; letter: string; name: string }[] = [
  { id: "top", letter: "Top", name: "Top, from above" },
  { id: "front", letter: "S", name: "Front, from the south" },
  { id: "right", letter: "E", name: "Right, from the east" },
  { id: "back", letter: "N", name: "Back, from the north" },
  { id: "left", letter: "W", name: "Left, from the west" },
  { id: "bottom", letter: "Btm", name: "Bottom, from below" },
];

const HELP = "View cube: Tab to it, the arrow keys move between the six faces, Enter chooses.";

export function ViewCube({ orbit, centre, onChoose }: ViewCubeProps) {
  const current = nearestFace(orbit, centre);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const stop = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
  };
  const choose = (id: FaceId) => {
    const v = FACE_VIEWS[id];
    onChoose(v.azimuth ?? orbit.azimuth, v.elevation);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    // The 3D window's own keys (turn, pan, zoom) stay with the window, not the cube.
    e.stopPropagation();
    if (step === undefined) return;
    e.preventDefault();
    refs.current[(i + step + FACES.length) % FACES.length]?.focus();
  };
  const at = Math.max(
    0,
    FACES.findIndex((f) => f.id === current),
  );
  return (
    <div
      className="view-cube"
      role="group"
      aria-label="View cube"
      aria-description={HELP}
      onPointerDown={stop}
      onPointerUp={stop}
      onWheel={stop}
    >
      {FACES.map((f, i) => (
        <PlainButton
          key={f.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className={`view-cube-face is-${f.id}`}
          aria-label={f.name}
          aria-current={f.id === current ? "true" : undefined}
          tabIndex={i === at ? 0 : -1}
          {...tooltip(f.name)}
          onClick={() => {
            choose(f.id);
          }}
          onKeyDown={(e) => {
            onKeyDown(e, i);
          }}
        >
          <span data-letter>{f.letter}</span>
        </PlainButton>
      ))}
      <PlainButton
        className="view-cube-home"
        aria-label="South-east"
        {...tooltip("South-east, the opening view")}
        onKeyDown={stop}
        onClick={() => {
          onChoose(SOUTH_EAST.azimuth, SOUTH_EAST.elevation);
        }}
      >
        <span>SE</span>
      </PlainButton>
    </div>
  );
}
