/**
 * B0.8 module E: a read whose answer is passed on only if no later read has started, so an
 * older answer that arrives last cannot put back what a newer one replaced.
 */
export function latestOnly<A>(read: () => Promise<A>, take: (a: A) => void): () => Promise<void> {
  let latest = 0;
  return async () => {
    const n = ++latest;
    const answer = await read();
    if (n === latest) take(answer);
  };
}
