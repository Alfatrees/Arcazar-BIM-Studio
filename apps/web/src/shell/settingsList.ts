/**
 * B0.29 R1 to R3: every setting of the page: where it stands, its name, and the everyday words a
 * person may look for it by. `later` is the phase of one that does not work yet. The page itself
 * draws its settings by these identities (`Setting.tsx`), so the search never leads to nothing.
 */
export interface SettingEntry {
  /** The part of the page, as in its address. */
  part: string;
  /** The setting within it; none for the part as a whole. */
  id?: string;
  name: string;
  words: string;
  later?: string;
}

export const PART_NAMES: Record<string, string> = {
  account: "Account",
  notifications: "Notifications",
  appearance: "Appearance",
  units: "Units and number formats",
  labels: "Labels",
  snapping: "Snapping",
  overview: "Overview",
  keys: "Providers and keys",
  models: "Models",
  limits: "Spending and limits",
  agents: "Agents",
  approvals: "Approvals",
  permissions: "Tools and permissions",
  servers: "Tool servers (MCP)",
  outside: "Outside assistants",
  knowledge: "Knowledge",
  chat: "Chat",
  talks: "History and memory",
  privacy: "Privacy",
  log: "Log",
  computer: "This computer",
};

const at = (part: string, id: string | undefined, name: string, words: string): SettingEntry => ({
  part,
  ...(id === undefined ? {} : { id }),
  name,
  words,
});
const planned = (part: string, name: string, words: string, later: string): SettingEntry => ({
  part,
  name,
  words,
  later,
});

export const SETTINGS_LIST: readonly SettingEntry[] = [
  at("account", undefined, "Account and sign out", "user profile login log out leave email name"),
  at("notifications", "messages", "Messages of new issues", "alert notice tell bell"),
  at("notifications", "audit", "Self-audit", "faults check errors problems"),
  planned("account", "Billing", "invoice bill pay subscription", "B1"),
  planned("account", "Languages other than English", "hindi language translate", "B5"),

  at("appearance", "theme", "Theme", "dark light colour color night mode black white look"),
  at("appearance", "new-screen", "New screen", "old layout interface back classic"),
  at("appearance", "density", "Density", "compact comfortable spacing size bigger smaller"),
  at("appearance", "motion", "Motion", "animation movement reduce"),
  at("units", undefined, "Units", "feet inches metres meters square measure imperial metric"),
  planned("appearance", "Keyboard shortcuts", "keys hotkeys keyboard", "B2"),

  at("labels", "labels-shown", "Labels on the drawing", "annotations text names tags show hide"),
  at("labels", "labels-size", "Text size of the drawing", "font letters bigger small large"),
  at("labels", "labels-what", "What the labels show", "area height setback far room dimensions"),
  at("snapping", "snap", "Snap to points and lines", "magnet align grid exact"),

  at("overview", undefined, "What thinks, and who pays", "ai status connected overview attention"),
  at("keys", "key", "Key of Anthropic", "api key claude password secret token add"),
  at("keys", "pays", "Who pays for the agents", "plan subscription key account money"),
  planned("keys", "Keys of OpenAI, Google and OpenRouter", "chatgpt gpt gemini", "B1.13"),
  at("models", "model", "Model of the team", "opus sonnet haiku claude brain clever"),
  at("models", "spare", "When the model is down", "fallback spare second backup"),
  at("models", "thought", "How much thought", "thinking effort deep fast slow quality"),
  at("models", "length", "Longest answer", "tokens length short long answer"),
  at("models", "agent-models", "Model of one agent", "own different agent"),
  at("limits", "caps", "Caps in rupees", "budget limit cost money spend rupees maximum"),
  at("limits", "usage", "Usage of the month", "spent bill tokens cost history how much"),
  at("limits", "stop", "Stop all agents", "halt emergency cancel end stop"),
  planned("limits", "Payment by credits", "credit recharge top up buy", "B1"),
  at("agents", undefined, "The agents and their workspaces", "rules instructions prompt team"),
  at("approvals", undefined, "What always needs you", "approve permission confirm keep lock"),
  planned("approvals", "Suggest or Propose", "autonomy automatic", "B1"),
  at("permissions", undefined, "What each agent may do", "tools allow deny rights access"),
  at("servers", undefined, "Tool servers", "mcp connector plugin extension connect"),
  at("outside", undefined, "Your own assistants", "claude code connect external chatgpt token"),
  planned("agents", "Skills", "skill abilities teach", "B1"),
  at("knowledge", "bye-law", "The bye-law in force", "rules law authority fsi far regulation"),
  planned("knowledge", "Your own files", "upload pdf document reference", "B1"),
  at("chat", "first", "Who answers first", "agent supervisor question ask"),
  at("chat", "send", "Send with Enter", "enter key ctrl send line"),
  at("chat", "chat-length", "Length of answers", "short long answer words"),
  at("chat", "chat-text", "Size of text in the chat", "font letters bigger read"),
  at("chat", "glass", "How clear the chat is", "transparent see through opacity solid glass"),
  at("chat", "notify", "Tell me when a run is finished", "notification notice done ready alert"),
  at("chat", "invitation", "The line that invites to connect an AI", "invite hint line connect"),
  planned("chat", "Files and voice", "microphone speak attach voice file", "B1"),
  at("talks", "talks-time", "How long talks are kept", "history delete days forget old"),
  at("talks", "talks-list", "Talks of this project", "conversation chat export delete save"),
  planned("talks", "Memory", "remember memory", "B1"),
  at("privacy", "privacy-switch", "Arcazar AI in this project", "off disable switch data ai"),
  at("privacy", "privacy-run", "What the last run sent", "data sent provider share secret"),
  planned("overview", "Images and renders", "picture render image photo", "B1"),
  at("log", undefined, "Everything the agents did", "log record activity errors calls audit"),
];

/** Of the installed application alone (B1.22 R34). */
export const ON_THIS_COMPUTER = at(
  "computer",
  undefined,
  "This computer",
  "folder files data disk size space free where version address log program",
);

const plain = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w !== "");
/** Words that say nothing of what is looked for. */
const EMPTY = new Set(
  "a an and the of to in on for my is it i how do what where which can change set setting settings".split(
    " ",
  ),
);

/** The settings that hold every word looked for, at the beginning of one of theirs; those found by
 * their name first. */
export function findSettings(
  asked: string,
  list: readonly SettingEntry[] = SETTINGS_LIST,
): SettingEntry[] {
  const typed = plain(asked);
  const said = typed.filter((w) => !EMPTY.has(w));
  const wanted = said.length > 0 ? said : typed;
  if (wanted.length === 0) return [];
  const holds = (text: string) => {
    const words = plain(text);
    return wanted.every((w) => words.some((x) => x.startsWith(w)));
  };
  const named = list.filter((s) => holds(s.name));
  const others = list.filter(
    (s) => !named.includes(s) && holds(`${s.name} ${s.words} ${PART_NAMES[s.part] ?? ""}`),
  );
  return [...named, ...others];
}
