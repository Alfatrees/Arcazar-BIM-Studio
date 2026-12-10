/**
 * B0.5 T19: the view cube, top right of the 3D window. It turns with the camera; a click on a
 * face, or on a compass letter round it, looks from that side. Top looks straight down, and the
 * corner button goes back to the south-east view the window opens with.
 */
import type { CSSProperties } from "react";
import type { Orbit } from "./orbit.js";
import { SOUTH_EAST } from "./orbit.js";

interface ViewCubeProps {
  orbit: Orbit;
  onChoose: (azimuth: number, elevation: number) => void;
}

/** How far round the cube the compass letters sit, in % of its size from its centre. */
const RING = 74;

const SIDES = [
  { name: "North", letter: "N", azimuth: 0 },
  { name: "East", letter: "E", azimuth: 90 },
  { name: "South", letter: "S", azimuth: 180 },
  { name: "West", letter: "W", azimuth: 270 },
];

/** The faces of the cube: where each sits, and the view it gives. */
const FACES = [
  { face: "top", text: "TOP", azimuth: null, elevation: 90 },
  { face: "north", text: "N", azimuth: 0, elevation: 0 },
  { face: "east", text: "E", azimuth: 90, elevation: 0 },
  { face: "south", text: "S", azimuth: 180, elevation: 0 },
  { face: "west", text: "W", azimuth: 270, elevation: 0 },
];

export function ViewCube({ orbit, onChoose }: ViewCubeProps) {
  const stop = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
  };
  const turned: CSSProperties = {
    transform: `rotateX(${String(90 - orbit.elevation)}deg) rotateZ(${String(180 - orbit.azimuth)}deg)`,
  };
  return (
    <div
      className="view-cube"
      role="group"
      aria-label="View cube"
      onPointerDown={stop}
      onPointerUp={stop}
      onWheel={stop}
    >
      <div className="view-cube-stage" aria-hidden="true">
        <div className="view-cube-body" style={turned}>
          {FACES.map((f) => (
            <div
              key={f.face}
              className={`view-cube-face is-${f.face}`}
              onClick={() => {
                onChoose(f.azimuth ?? orbit.azimuth, f.elevation);
              }}
            >
              {f.text}
            </div>
          ))}
        </div>
      </div>
      {SIDES.map((s) => {
        // Where the side appears round the cube, seen from the camera's bearing.
        const at = ((s.azimuth - orbit.azimuth + 180) * Math.PI) / 180;
        return (
          <button
            key={s.name}
            type="button"
            className="view-cube-side"
            aria-label={s.name}
            style={{
              left: `${String(50 + RING * Math.sin(at))}%`,
              top: `${String(50 - RING * Math.cos(at))}%`,
            }}
            onClick={() => {
              onChoose(s.azimuth, 0);
            }}
          >
            {s.letter}
          </button>
        );
      })}
      <div className="view-cube-buttons">
        <button
          type="button"
          className="view-cube-button"
          aria-label="Top"
          onClick={() => {
            onChoose(orbit.azimuth, 90);
          }}
        >
          Top
        </button>
        <button
          type="button"
          className="view-cube-button"
          aria-label="South-east"
          onClick={() => {
            onChoose(SOUTH_EAST.azimuth, SOUTH_EAST.elevation);
          }}
        >
          SE
        </button>
      </div>
    </div>
  );
}
