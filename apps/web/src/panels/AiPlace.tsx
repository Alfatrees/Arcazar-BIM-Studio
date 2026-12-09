/**
 * The place of Arcazar AI, reserved at the bottom of the right dock. The assistant itself
 * arrives in B0.7: until then its box is greyed and says so.
 */
import { Icon } from "../design/controls.js";
import { greyed } from "../design/Tooltip.js";
import { control } from "../shell/commands.js";

export function AiPlace() {
  const chat = control("panels.arcazar-ai.chat-attach-voice");
  return (
    <div
      className="ai-place is-later"
      role="textbox"
      tabIndex={0}
      aria-label={chat.label}
      data-control={chat.id}
      {...greyed(chat.label, chat.phase)}
    >
      <Icon name="ai" size="sm" />
      <span>Ask Arcazar AI: arrives in {chat.phase}</span>
    </div>
  );
}
