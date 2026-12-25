/**
 * B0.24, the colours of the new screen (R9, D-196 item 5; design-system.md section 5, rule 3):
 * text at 4.5 to 1, signs, planned tools and the edges of controls at 3 to 1, light and dark. The
 * numbers are worked out here by the formula of WCAG 2.2 from the values in `tokens.css`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

function tokensOf(selector: string): Record<string, string> {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) throw new Error(`No block ${selector}`);
  const block = css.slice(at, css.indexOf("}", at));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1] ?? "", m[2] ?? ""]),
  );
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const TEXT: [string, string][] = [
  ...["surface", "bar", "bg", "field", "raised"].map((on): [string, string] => ["text", on]),
  ...["surface", "bar", "bg", "field", "raised"].map((on): [string, string] => ["muted", on]),
  ...["surface", "bar", "field"].map((on): [string, string] => ["faint", on]),
  ["sel-ink", "sel"],
  ["sel-text", "sel-soft"],
  ["text", "sel-soft"],
  ["text", "warn-soft"],
  ["warn", "surface"],
  ["warn", "warn-soft"],
];
const SIGNS: [string, string][] = [
  ["plan-ink", "surface"],
  ["plan-ink", "bar"],
  ["off-ink", "surface"],
  ["off-ink", "bar"],
  ["field-line", "surface"],
  ["sel", "surface"],
  ["sel", "sel-soft"],
  ["focus", "surface"],
  ["focus", "bg"],
];

describe.each(["light", "dark"])("the new screen's colours, %s", (theme) => {
  const t = tokensOf(`[data-look="new"][data-theme="${theme}"]`);
  const of = (name: string) => {
    const value = t[name];
    if (value === undefined) throw new Error(`No colour --${name}`);
    return value;
  };
  test.each(TEXT)("%s on %s can be read, 4.5 to 1", (ink, on) => {
    expect(contrast(of(ink), of(on))).toBeGreaterThanOrEqual(4.5);
  });
  test.each(SIGNS)("%s on %s can be seen, 3 to 1", (ink, on) => {
    expect(contrast(of(ink), of(on))).toBeGreaterThanOrEqual(3);
  });
  test("the chat's text can be read over anything that lies behind it (R30)", () => {
    const at = css.indexOf(`[data-look="new"][data-theme="${theme}"] {`);
    const [r, g, b, cover] = (/--chat-glass: rgba\(([^)]+)\)/.exec(css.slice(at))?.[1] ?? "")
      .split(",")
      .map(Number) as [number, number, number, number];
    for (const behind of [0, 255]) {
      const on = `#${[r, g, b]
        .map((v) => Math.round(v * cover + behind * (1 - cover)))
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("")}`;
      for (const ink of ["text", "muted"])
        expect(contrast(of(ink), on), `${ink} on ${on}`).toBeGreaterThanOrEqual(4.5);
      for (const ink of ["sel", "focus"])
        expect(contrast(of(ink), on), `${ink} on ${on}`).toBeGreaterThanOrEqual(3);
    }
  });
  test("one accent, pink, and it is the owner's", () => {
    expect(of("sel")).toBe(theme === "light" ? "#b3245f" : "#ea6a9f");
  });
});

test("both themes of the new screen name the same tokens", () => {
  const [light, dark] = ["light", "dark"].map((theme) => {
    const at = css.indexOf(`[data-look="new"][data-theme="${theme}"] {`);
    return [...css.slice(at, css.indexOf("}", at)).matchAll(/--[\w-]+(?=:)/g)].map((m) => m[0]);
  });
  expect(light?.length).toBeGreaterThan(30);
  expect(light).toEqual(dark);
});
