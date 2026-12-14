/**
 * B0.18 T10 review (R13): a count typed in the Room list. It is read on screen before anything
 * is sent: a whole number of 1 or more, or the plain words below. Reading the digits typed is
 * not a calculation; the core still checks the programme it is sent.
 */

/** What the Room list says for a count it cannot read. */
export const COUNT_WORDS = "Give a count of 1 or more, as a whole number.";

/** The count typed, or the words that refuse it. */
export function readCount(text: string): number | { refused: string } {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return { refused: COUNT_WORDS };
  const n = Number.parseInt(t, 10);
  return n >= 1 ? n : { refused: COUNT_WORDS };
}
