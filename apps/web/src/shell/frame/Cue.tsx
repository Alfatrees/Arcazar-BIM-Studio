/**
 * What the tool in hand asks for, over the drawing at the bottom middle, with Discard for
 * unfinished work and a way out of the tool (B0.19, B0.24 R16). The words are told to a screen
 * reader; "Ready" and the name of what is chosen are told only.
 */
import { Button, IconButton } from "../../design/controls.js";
import { StatusMessage } from "../../design/StatusBar.js";
import { READY } from "../store.js";
import { shellStore, useShell } from "../useShell.js";

export function Cue() {
  const status = useShell((s) => s.status);
  const activeTool = useShell((s) => s.activeTool);
  const selection = useShell((s) => s.selection);
  const unfinished = useShell((s) => Object.keys(s.works).length > 0);
  const queued = useShell((s) => s.queue.length > 0);
  const plain = status === READY || status === `Selected ${selection ?? ""}.`;
  const quiet = plain && activeTool === null && !unfinished && !queued;
  const s = shellStore.getState();
  return (
    <div className={`cue${quiet ? " is-quiet" : ""}`} data-cue>
      <StatusMessage>{status}</StatusMessage>
      {!quiet && unfinished && (
        <Button
          tone="chip"
          label="Discard the unfinished work"
          onClick={() => {
            s.discard();
          }}
        >
          Discard
        </Button>
      )}
      {!quiet && queued && (
        <Button
          tone="chip"
          label="Clear the queue"
          onClick={() => {
            s.clearQueue();
          }}
        >
          Clear the queue
        </Button>
      )}
      {!quiet && (
        <IconButton
          icon="close"
          size="sm"
          label={activeTool === null ? "Close the message" : "Leave the tool"}
          onClick={() => {
            if (activeTool === null) s.setStatus(READY);
            else s.stopTool();
          }}
        />
      )}
    </div>
  );
}
