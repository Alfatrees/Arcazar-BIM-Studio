import type { Row2 } from "../state/generated/core-api.js";

/** One value of a row was changed: its type, or anything else while its type or name stayed. */
const edited = (was: Row2, now: Row2) =>
  was.type === now.type ||
  (now.name != null && was.name === now.name) ||
  JSON.stringify({ ...was, type: "" }) === JSON.stringify({ ...now, type: "" });

/**
 * For each row of a changed programme, the row it was before, or null for a new one. It only
 * says what stays open on screen: which drawn rooms follow which row is the core's to say.
 */
export function keptRows(before: readonly Row2[], after: readonly Row2[]): (number | null)[] {
  const was = before.map((r) => JSON.stringify(r));
  const now = after.map((r) => JSON.stringify(r));
  const kept: (number | null)[] = after.map(() => null);
  const least = Math.min(was.length, now.length);
  let start = 0;
  while (start < least && was[start] === now[start]) kept[start] = start++;
  let end = 0;
  while (end < least - start && was[was.length - 1 - end] === now[now.length - 1 - end]) {
    kept[now.length - 1 - end] = was.length - 1 - end;
    end++;
  }
  // Between them: the same row elsewhere, then the row in its place with a value changed.
  const left = new Map<string, number[]>();
  for (let i = start; i < was.length - end; i++) {
    const key = was[i] ?? "";
    left.set(key, [...(left.get(key) ?? []), i]);
  }
  const taken = new Set<number>();
  for (let j = start; j < now.length - end; j++) {
    const i = left.get(now[j] ?? "")?.shift();
    if (i !== undefined) {
      kept[j] = i;
      taken.add(i);
    }
  }
  if (was.length === now.length)
    for (let j = start; j < now.length - end; j++) {
      const [a, b] = [before[j], after[j]];
      if (kept[j] === null && !taken.has(j) && a !== undefined && b !== undefined && edited(a, b))
        kept[j] = j;
    }
  return kept;
}
