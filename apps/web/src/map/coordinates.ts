/**
 * Reading a typed latitude or longitude (B0.5 T13): decimal degrees ("26.8467", "-33.5",
 * "33.5 S") or degrees, minutes and seconds ("26° 50′ 48.12″ N", `26°50'48.12"N`,
 * "26 50 48.12 N"). This is reading what a person typed, at the edge; the place itself is
 * converted to local coordinates by the core.
 */

export type Axis = "latitude" | "longitude";

export type Parsed = { value: number } | { problem: string };

const LETTERS: Record<Axis, { plus: string; minus: string; limit: number }> = {
  latitude: { plus: "N", minus: "S", limit: 90 },
  longitude: { plus: "E", minus: "W", limit: 180 },
};

const NUMBER = /^\d+(?:\.\d+)?$/;

/** Reads one coordinate in degrees, or says in plain words what is wrong with it. */
export function parseCoordinate(text: string, axis: Axis): Parsed {
  const { plus, minus, limit } = LETTERS[axis];
  let rest = text.trim().toUpperCase();
  if (rest === "") return { problem: `Type the ${axis}.` };
  const example =
    axis === "latitude" ? "such as 26.8467 or 26° 50′ 48″ N" : "such as 80.9462 or 80° 56′ 46″ E";
  const notOne = { problem: `“${text.trim()}” is not a ${axis}. Type degrees, ${example}.` };

  let sign = 1;
  const letter = /^([NSEW])|([NSEW])$/.exec(rest);
  if (letter !== null) {
    const l = letter[1] ?? letter[2] ?? "";
    if (l !== plus && l !== minus) {
      return { problem: `A ${axis} ends in ${plus} or ${minus}, not ${l}.` };
    }
    sign = l === minus ? -1 : 1;
    rest = rest.replace(/^[NSEW]|[NSEW]$/, "").trim();
  }
  if (rest.startsWith("-") || rest.startsWith("+")) {
    if (letter !== null && rest.startsWith("-")) {
      return { problem: `Use either a minus sign or ${minus}, not both.` };
    }
    if (rest.startsWith("-")) sign = -1;
    rest = rest.slice(1).trim();
  }

  const parts = rest
    .replace(/[°'′"″]/g, " ")
    .trim()
    .split(/\s+/);
  if (parts.length > 3 || !parts.every((p) => NUMBER.test(p))) return notOne;
  const [d, m = 0, s = 0] = parts.map(Number);
  if (d === undefined) return notOne;
  if (parts.length > 1 && !Number.isInteger(d)) {
    return { problem: "With minutes, the degrees are a whole number." };
  }
  if (m >= 60 || (parts.length > 2 && !Number.isInteger(m))) {
    return { problem: "The minutes are a whole number from 0 to 59." };
  }
  if (s >= 60) return { problem: "The seconds run from 0 to less than 60." };

  const value = sign * (d + m / 60 + s / 3600);
  if (Math.abs(value) > limit) {
    return { problem: `A ${axis} is between -${String(limit)} and ${String(limit)} degrees.` };
  }
  return { value };
}
