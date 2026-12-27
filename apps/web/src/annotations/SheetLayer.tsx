/**
 * The text of the drawing in the plan (B0.24 point 13): each label at the core's place, height
 * and angle, seen through the plan's camera, so it grows and shrinks with the building (R26).
 * The key keeps its size on the screen (R28).
 */
import { planted } from "../panels/PanelBoundary.js";
import type { SheetTextLabel } from "../state/generated/core-api.js";
import { LEAST_PX, useSheet } from "./sheetStore.js";
import { setLabel, type Typeface } from "./typeface.js";
import "./annotations.css";

/** The text is laid out so many units to a text height, then scaled: a browser draws type of
 * less than a few pixels badly before scaling. */
const UNITS = 100;
/** The ground kept clear about each letter, so that a line beneath does not run into it. */
const HALO = 0.3;

function Label({
  l,
  at,
  px,
  face,
  room,
}: {
  l: SheetTextLabel;
  at: [number, number];
  /** The height of its capitals on the screen. */
  px: number;
  face: Typeface;
  /** Whether it stands on a room's colour. */
  room: boolean;
}) {
  const { pieces, frame } = setLabel(l, face);
  const [width, height] = [(l.size[0] / l.height) * UNITS, (l.size[1] / l.height) * UNITS];
  return (
    <g
      className={`sheet-label${room ? " is-room" : ""}`}
      data-sheet-label={l.item}
      {...(l.marker == null ? {} : { "data-marker": l.marker })}
      data-height={l.height}
      data-angle={l.angle}
      transform={`translate(${at.join(" ")}) rotate(${String(-l.angle)}) scale(${String(px / UNITS)})`}
    >
      <rect className="sheet-box" x={-width / 2} y={-height / 2} width={width} height={height} />
      {frame !== null && (
        <rect
          className="sheet-frame"
          x={frame.x * UNITS}
          y={frame.y * UNITS}
          width={frame.width * UNITS}
          height={frame.height * UNITS}
        />
      )}
      {pieces.map((p, i) => (
        <text
          key={i}
          className={`sheet-${p.style}`}
          x={p.x * UNITS}
          y={p.y * UNITS}
          textAnchor={p.anchor}
          fontSize={face.size * UNITS}
          strokeWidth={HALO * UNITS}
        >
          {p.text}
        </text>
      ))}
    </g>
  );
}

export function SheetLayer({
  sp,
  ppm,
  rooms,
  hidden,
}: {
  /** A point of the site to the window's pixels. */
  sp: (p: [number, number]) => [number, number];
  ppm: number;
  /** The rooms drawn at full strength, whose names stand on their colour. */
  rooms: string[];
  /** Whether an item's label waits, because the item is being dragged. */
  hidden: (item: string) => boolean;
}) {
  if (planted("web.annotations.view")) throw new Error("A fault planted by a test.");
  const { answer, revision, face, moving } = useSheet();
  if (answer === null || face === null) return null;
  return (
    <>
      <svg className="sheet-text" data-sheet={revision} data-sheet-scale={answer.scale}>
        {answer.labels
          .filter((l) => l.height * ppm >= LEAST_PX && l.item !== moving && !hidden(l.item))
          .map((l) => (
            <Label
              key={l.item}
              l={l}
              at={sp([l.at[0], l.at[1]] as [number, number])}
              px={l.height * ppm}
              face={face}
              room={rooms.includes(l.item)}
            />
          ))}
      </svg>
      <SheetKey />
    </>
  );
}

/** The lines of the labels that stand as a number, and how many had no room for one. */
export function SheetKey() {
  const answer = useSheet((s) => s.answer);
  const lines = (answer?.labels ?? []).filter((l) => l.marker != null);
  const without = answer?.left_out ?? 0;
  // Labels that say the same share one line, with every number.
  const said = new Map<string, typeof lines>();
  for (const l of lines) {
    const words = [...l.name, "", ...l.figures].join("\n");
    said.set(words, [...(said.get(words) ?? []), l]);
  }
  if (lines.length === 0 && without === 0) return null;
  return (
    <div className="annotation-key-place">
      <div className="annotation-key" role="group" aria-label="Key of the labels" tabIndex={0}>
        <ol>
          {[...said].map(([words, [l, ...same]]) =>
            l === undefined ? null : (
              <li key={words} data-sheet-key={[l, ...same].map((x) => x.item).join(" ")}>
                <span className="annotation-number">
                  {[l, ...same].map((x) => x.marker).join(", ")}
                </span>
                <span>
                  <span className="annotation-name">{l.name.join(" ")}</span>
                  {l.figures.map((f) => (
                    <span key={f} className="annotation-figure">
                      {f}
                    </span>
                  ))}
                </span>
              </li>
            ),
          )}
        </ol>
        {without > 0 && (
          <p data-sheet-left-out>
            {without === 1
              ? "1 label has no room at this drawing scale."
              : `${String(without)} labels have no room at this drawing scale.`}
          </p>
        )}
      </div>
    </div>
  );
}
