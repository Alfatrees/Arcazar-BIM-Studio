/**
 * B0.12 module F (R17): rooms, grids and conflicts drawn over the plan. Each room is filled with
 * its type's colour from the catalogue, with its name and the area the core measured; each grid
 * line carries its labelled bubbles; each conflict is a marker at the crossing the core found.
 * Positions come from the core in site metres and are only placed on the screen here.
 */
import { formatArea } from "../format.js";
import { planted } from "../panels/PanelBoundary.js";
import { groundRooms, usePlanning } from "./store.js";
import "./planning.css";

type Point = [number, number];

/** The middle of a room's extent on the screen, where its name and area are placed. */
function middle(points: Point[]): Point {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

export function PlanningLayer({ sp }: { sp: (p: Point) => Point }) {
  if (planted("web.planning.view")) throw new Error("A fault planted by a test.");
  const levels = usePlanning((s) => s.levels);
  const spaces = usePlanning((s) => s.spaces);
  const grids = usePlanning((s) => s.grids);
  const shown = groundRooms({ levels, spaces });
  const conflicts = usePlanning((s) => s.conflicts).filter((c) =>
    shown.some((r) => r.id === c.space),
  );
  const rooms = shown.flatMap((s) =>
    s.outline == null ? [] : [{ ...s, at: s.outline.map((v) => sp([v[0], v[1]])) }],
  );
  return (
    <div className="planning-layer">
      <svg aria-hidden="true">
        {rooms.map((r) => (
          <polygon
            key={r.id}
            className="planning-room"
            data-space={r.id}
            fill={r.colour ?? undefined}
            points={r.at.map((p) => p.join(",")).join(" ")}
          />
        ))}
        {grids.map((g) => (
          <g key={g.id} data-grid={g.id}>
            {g.lines.map((l) => {
              const [x1, y1] = sp(l.start);
              const [x2, y2] = sp(l.end);
              return (
                <g key={`${l.axis}-${l.label}`}>
                  <line className="planning-grid-line" x1={x1} y1={y1} x2={x2} y2={y2} />
                  {l.bubbles.map((b, i) => {
                    const [cx, cy] = sp(b);
                    return (
                      <g key={i} data-grid-bubble className="planning-bubble">
                        <circle cx={cx} cy={cy} />
                        <text x={cx} y={cy}>
                          {l.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      {rooms.map((r) => {
        const [x, y] = middle(r.at);
        return (
          <span
            key={r.id}
            className="planning-label"
            data-space-label={r.id}
            style={{ left: x, top: y }}
          >
            <span>{r.name}</span>
            <span>{formatArea(r.area)}</span>
          </span>
        );
      })}
      <svg aria-hidden="true">
        {conflicts.map((c, i) => {
          const [x, y] = sp(c.point);
          return (
            <g key={i} data-conflict className={`planning-conflict is-${c.severity}`}>
              <circle cx={x} cy={y} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
