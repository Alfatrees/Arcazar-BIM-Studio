/**
 * The new screen's box that turns the 3D view (B0.24 R33): 42 by 44 px at the top right, drawn as
 * the camera sees it, north where north is. A side in sight can be pressed; "Look from" lists all
 * six and the opening view, each large enough for a finger.
 */
import { useState } from "react";
import { Button } from "../design/controls.js";
import { Menu } from "../design/Menu.js";
import { Placed } from "../design/Placed.js";
import { FACE_VIEWS, nearestFace, SOUTH_EAST, type FaceId, type Orbit } from "./orbit.js";

interface ViewBoxProps {
  orbit: Orbit;
  centre?: [number, number, number];
  onChoose: (azimuth: number, elevation: number) => void;
}

const NAMES: Record<FaceId, string> = {
  top: "Top, from above",
  front: "Front, from the south",
  right: "Right, from the east",
  back: "Back, from the north",
  left: "Left, from the west",
  bottom: "Bottom, from below",
};
const FACES = Object.keys(NAMES) as FaceId[];

const WIDTH = 42;
const HEIGHT = 44;
/** Half a side of the box: its longest diagonal then stays inside the drawing. */
const HALF = 12;

type Corner = [number, number, number];

/** The four corners of a face, in order round it: x east, y north, z up, each −1 or 1. */
function cornersOf(out: Corner): Corner[] {
  const axis = out.findIndex((v) => v !== 0);
  const round = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  return round.map(([a, b]) => {
    const corner: number[] = [a, b];
    corner.splice(axis, 0, out[axis] ?? 0);
    return corner as Corner;
  });
}

export function ViewBox({ orbit, centre, onChoose }: ViewBoxProps) {
  const [open, setOpen] = useState(false);
  const current = nearestFace(orbit, centre);
  const a = (orbit.azimuth * Math.PI) / 180;
  const e = (orbit.elevation * Math.PI) / 180;
  const [sa, ca, se, ce] = [Math.sin(a), Math.cos(a), Math.sin(e), Math.cos(e)];
  /** How far a direction points towards the camera. */
  const towards = ([x, y, z]: Corner) => (x * sa + y * ca) * ce + z * se;
  const at = ([x, y, z]: Corner): [number, number] => [
    WIDTH / 2 + (y * sa - x * ca) * HALF,
    HEIGHT / 2 - (z * ce - (x * sa + y * ca) * se) * HALF,
  ];
  const choose = (id: FaceId) => {
    const view = FACE_VIEWS[id];
    onChoose(view.azimuth ?? orbit.azimuth, view.elevation);
  };
  const stop = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
  };
  return (
    <div
      className="view-box"
      onPointerDown={stop}
      onPointerUp={stop}
      onWheel={stop}
      onKeyDown={stop}
    >
      <svg
        className="view-box-drawing"
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
        role="group"
        aria-label="View box"
      >
        {FACES.filter((id) => towards(FACE_VIEWS[id].out) > 0.02).map((id) => {
          const corners = cornersOf(FACE_VIEWS[id].out).map(at);
          const [x, y] = at(FACE_VIEWS[id].out);
          return (
            <g
              key={id}
              role="button"
              tabIndex={-1}
              aria-label={NAMES[id]}
              aria-current={id === current ? "true" : undefined}
              data-face={id}
              className="view-box-face"
              onClick={() => {
                choose(id);
              }}
            >
              <title>{NAMES[id]}</title>
              <polygon points={corners.map((p) => p.join(",")).join(" ")} />
              {towards(FACE_VIEWS[id].out) > 0.45 && (
                <text x={x} y={y}>
                  {id.charAt(0).toUpperCase()}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <span className="anchor">
        <Button
          tone="quiet"
          label="Look from"
          onClick={() => {
            setOpen(!open);
          }}
        >
          Look from
        </Button>
        {open && (
          <Placed>
            <Menu
              label="Look from"
              onClose={() => {
                setOpen(false);
              }}
              items={[
                ...FACES.map((id) => ({
                  id,
                  label: NAMES[id],
                  checked: id === current,
                  onSelect: () => {
                    choose(id);
                  },
                })),
                {
                  id: "home",
                  label: "South-east, the opening view",
                  separatorBefore: true,
                  onSelect: () => {
                    onChoose(SOUTH_EAST.azimuth, SOUTH_EAST.elevation);
                  },
                },
              ]}
            />
          </Placed>
        )}
      </span>
    </div>
  );
}
