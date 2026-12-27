/** The AI settings of the person, read once and changed one at a time (B0.29 R1, R2). */
import { useCallback, useEffect, useState } from "react";
import type { AiChoice, AiSettingsAnswer } from "../state/server.js";
import type { KeysServer } from "./agentsContext.js";
import { useQueue, useTask } from "./useTask.js";

export const ANTHROPIC = "anthropic";
export function useAiSettings(server: KeysServer) {
  const [found, setFound] = useState<AiSettingsAnswer | null>(null);
  const { note, busy, run } = useTask();
  const look = useCallback(async () => {
    setFound(await server.aiSettings());
  }, [server]);
  /** Changes only what is named: the server keeps the rest, also what another page changed. */
  const inTurn = useQueue();
  const choose = useCallback(
    (change: Partial<AiChoice>) =>
      inTurn(async () => {
        setFound(await server.chooseAi(change));
      }),
    [server, inTurn],
  );
  const again = () => run(async () => (await look(), null));
  useEffect(() => void again(), [look]);
  return { found, note, busy, run, look, take: setFound, choose, again };
}
export type AiSettingsTask = ReturnType<typeof useAiSettings>;

export const keyOf = (found: AiSettingsAnswer) => found.keys.find((k) => k.provider === ANTHROPIC);
