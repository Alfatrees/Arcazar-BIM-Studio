/**
 * B0.29 R19: the one button beside a state in which no AI answers: the setting that puts it right,
 * or "Try again". What only the provider can say is over is asked of it by the free test of the key.
 */
import { useState } from "react";
import { Button } from "../design/controls.js";
import { openSettings } from "../shell/settingsPath.js";
import type { KeysServer } from "./agentsContext.js";
import { asksProvider, remedy, type ChatState } from "./chatState.js";
import { ANTHROPIC } from "./useAiSettings.js";

interface Props {
  state: ChatState;
  server: Pick<KeysServer, "testAiKey"> | null;
  look: () => void;
}

export function Remedy({ state, server, look }: Props) {
  const [busy, setBusy] = useState(false);
  const setting = remedy(state);
  if (setting !== null)
    return (
      <Button
        onClick={() => {
          openSettings(setting.part, setting.setting);
        }}
      >
        {setting.words}
      </Button>
    );
  if (state.kind !== "attention" && state.kind !== "unreachable") return null;
  const again = async () => {
    setBusy(true);
    // Whatever the test says, the look after it tells the state in words.
    if (asksProvider(state)) await server?.testAiKey(ANTHROPIC).catch(() => undefined);
    setBusy(false);
    look();
  };
  return (
    <Button ready={!busy} onClick={() => void again()}>
      Try again
    </Button>
  );
}
