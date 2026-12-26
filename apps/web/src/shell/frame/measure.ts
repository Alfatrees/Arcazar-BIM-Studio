/**
 * The sizes the frame is laid out by: the window, the kind of pointer, the type sizes of the
 * tokens, and how wide a word is in them. Read from the page, so no size is written here.
 */
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useShell } from "../useShell.js";

let context: CanvasRenderingContext2D | null = null;

function textWidth(text: string, size: number, weight: string, family: string): number {
  context ??= document.createElement("canvas").getContext("2d");
  if (context === null) return text.length * size;
  context.font = `${weight} ${String(size)}px ${family}`;
  return Math.ceil(context.measureText(text).width);
}

export interface FrameSizes {
  width: number;
  touch: boolean;
  /** A phone, or a window as narrow: one button for the tools and one for the panels. */
  phone: boolean;
  /** Too narrow for every switch of the foot. */
  short: boolean;
  /** A token's number of pixels. */
  token: (name: string) => number;
  /** The width of a small word, such as a tool's. */
  small: (text: string) => number;
  /** The width of a tab's word when it is the chosen one. */
  tab: (text: string) => number;
}

/** Under this width the rows take the form of a phone. */
const PHONE = 700;
/** Under this width the foot keeps its switches in a list. */
export const SHORT = 1000;

function measure(): FrameSizes {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => Number.parseFloat(style.getPropertyValue(name));
  const family = style.getPropertyValue("--font-family");
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const width = window.innerWidth;
  return {
    width,
    touch,
    phone: width < PHONE,
    short: width < (touch ? SHORT * 1.3 : SHORT),
    token,
    small: (text) =>
      textWidth(text, token("--font-xs"), style.getPropertyValue("--weight-medium"), family),
    tab: (text) =>
      textWidth(text, token("--font-md"), style.getPropertyValue("--weight-strong"), family),
  };
}

/** The sizes now, read again when the window, the pointer, the type or the density changes. */
export function useFrameSizes(): FrameSizes {
  useShell((s) => s.density);
  const [, setSeen] = useState(0);
  useEffect(() => {
    const again = () => {
      setSeen((n) => n + 1);
    };
    // At once: a window made narrow is never drawn in the form of a wide one.
    const resized = () => {
      flushSync(again);
    };
    const pointer = window.matchMedia("(pointer: coarse)");
    window.addEventListener("resize", resized);
    pointer.addEventListener("change", again);
    // The widths are those of our own type, once it is there.
    void document.fonts.ready.then(again);
    return () => {
      window.removeEventListener("resize", resized);
      pointer.removeEventListener("change", again);
    };
  }, []);
  return measure();
}

/** A name on at most two lines, broken where the longer line is shortest. */
export function twoLines(name: string, width: (text: string) => number): string {
  const words = name.split(" ");
  let best = name;
  let least = width(name);
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const wide = Math.max(...lines.map(width));
    if (wide < least) {
      least = wide;
      best = lines.join("\n");
    }
  }
  return best;
}
