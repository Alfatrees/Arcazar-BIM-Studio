/**
 * The text of the drawing as it is set (B0.24 point 13): how wide each word is, and where each
 * line of a label stands in the core's box. Every size here is in text heights, the height of a
 * capital being 1; the core says how high that is in metres.
 */
import type { SheetTextLabel } from "../state/generated/core-api.js";

/** The letters are measured, and drawn before they are scaled, with capitals about so high, px. */
const SAMPLE = 100;
/** From one line to the next, and between a side's name and its length: as the core has them
 * (`crates/drawing/src/sheet.rs`). */
const PITCH = 1.75;
const APART = 0.9;
/** The flag about a side's number, beyond its letters. */
const FLAG = 0.22;

export type Style = "name" | "figure";

export interface Typeface {
  family: string;
  weights: Record<Style, string>;
  /** The size of a type whose capitals are 1 high. */
  size: number;
  /** How wide a text is. */
  width: (text: string, style: Style) => number;
}

let kept: Typeface | null = null;

/** The page's typeface, measured once it is loaded. */
export async function typeface(): Promise<Typeface> {
  if (kept !== null) return kept;
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name).trim();
  const family = token("--font-family");
  const weights = { name: token("--weight-strong"), figure: token("--weight-regular") };
  const font = (style: Style) => `${weights[style]} ${String(SAMPLE)}px ${family}`;
  await Promise.all([document.fonts.load(font("name")), document.fonts.load(font("figure"))]);
  const pen = document.createElement("canvas").getContext("2d");
  if (pen === null) throw new Error("this browser cannot measure text");
  pen.font = font("name");
  const capital = pen.measureText("H").actualBoundingBoxAscent;
  kept = {
    family,
    weights,
    size: SAMPLE / capital,
    width: (text, style) => {
      pen.font = font(style);
      return pen.measureText(text).width / capital;
    },
  };
  return kept;
}

/** One text of a label: its baseline's start or middle, from the middle of the box, y down. */
export interface Piece {
  text: string;
  style: Style;
  x: number;
  y: number;
  anchor: "start" | "middle";
}

export interface Set {
  pieces: Piece[];
  /** The flag about a side's number, or the frame of a number that stands for a label. */
  frame: { x: number; y: number; width: number; height: number } | null;
}

/** Where the lines of a label stand. */
export function setLabel(l: SheetTextLabel, face: Typeface): Set {
  if (l.marker != null) {
    const [width, height] = [l.size[0] / l.height, l.size[1] / l.height];
    return {
      pieces: [{ text: String(l.marker), style: "name", x: 0, y: 0.5, anchor: "middle" }],
      frame: { x: -width / 2, y: -height / 2, width, height },
    };
  }
  if (l.item.startsWith("plot.edge.")) {
    const name = l.name.join(" ");
    const figure = l.figures.join(" ");
    const wide = name === "" ? 0 : face.width(name, "name");
    const all = wide + (wide > 0 && figure !== "" ? APART : 0) + face.width(figure, "figure");
    const start = -all / 2;
    return {
      pieces: [
        { text: name, style: "name" as const, x: start, y: 0.5, anchor: "start" as const },
        {
          text: figure,
          style: "figure" as const,
          x: start + all - face.width(figure, "figure"),
          y: 0.5,
          anchor: "start" as const,
        },
      ].filter((p) => p.text !== ""),
      frame:
        wide === 0
          ? null
          : {
              x: start - FLAG,
              y: -0.5 - FLAG,
              width: wide + 2 * FLAG,
              height: 1 + 2 * FLAG,
            },
    };
  }
  const lines = [
    ...l.name.map((text) => ({ text, style: "name" as const })),
    ...l.figures.map((text) => ({ text, style: "figure" as const })),
  ];
  const first = (1 - (lines.length - 1) * PITCH) / 2;
  return {
    pieces: lines.map((p, i) => ({ ...p, x: 0, y: first + i * PITCH, anchor: "middle" })),
    frame: null,
  };
}
